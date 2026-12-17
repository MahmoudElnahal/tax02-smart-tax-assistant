import 'dotenv/config';
import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import mammoth from 'mammoth';
import {
  createEmptyCaseFacts,
  redactSensitivePII,
} from './src/engine/rules.ts';
import type { CaseFacts } from './src/engine/types.ts';
import {
  runTaxIntelligencePipeline,
  transcribeAudioBuffer,
  type AttachmentPayload,
} from './src/server/geminiPipeline.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const MAX_FILE_SIZE_BYTES = 5 * 1024 * 1024; // 5 MB limit

const ALLOWED_MIME_TYPES = new Set([
  'application/pdf',
  'image/png',
  'image/jpeg',
  'image/webp',
  'text/plain',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/msword',
]);

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '15mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({
      ok: true,
      geminiConfigured: Boolean(process.env.GEMINI_API_KEY),
    });
  });

  app.post('/api/transcribe', async (req, res) => {
    try {
      const { audioBase64, mimeType } = req.body as {
        audioBase64?: string;
        mimeType?: string;
      };

      if (!audioBase64 || !mimeType) {
        res.status(400).json({
          error: 'لم يظهر صوت في التسجيل. يرجى إعادة التسجيل أو كتابة السؤال.',
          code: 'E-AU-01',
        });
        return;
      }

      const transcript = await transcribeAudioBuffer(audioBase64, mimeType);
      if (!transcript) {
        res.status(422).json({
          error: 'لم يظهر صوت واضح في التسجيل. يرجى إعادة التسجيل أو كتابة السؤال.',
          code: 'E-AU-01',
        });
        return;
      }

      const { cleanText, hadSensitiveData } = redactSensitivePII(transcript);
      res.json({ transcript: cleanText, hadSensitiveData });
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      if (msg === 'MISSING_API_KEY') {
        res.status(503).json({
          error: 'تعذر تحويل التسجيل الصوتي حاليًا؛ تأكد من إعداد مفتاح الخدمة في Settings > Secrets.',
          code: 'E-AU-04',
        });
        return;
      }
      res.status(500).json({
        error: 'تعذر تحويل التسجيل إلى نص بسبب مشكلة مؤقتة. يمكنك المحاولة مرة أخرى أو كتابة السؤال.',
        code: 'E-AU-04',
      });
    }
  });

  app.post('/api/analyze', async (req, res) => {
    try {
      const {
        caseId,
        message,
        prevFacts,
        attachments = [],
        historySummary = '',
      } = req.body as {
        caseId?: string;
        message?: string;
        prevFacts?: CaseFacts;
        attachments?: Array<{
          name: string;
          mimeType: string;
          base64Data: string;
          sizeBytes: number;
        }>;
        historySummary?: string;
      };

      const rawText = (message ?? '').trim();
      if (!rawText && attachments.length === 0) {
        res.status(400).json({
          error: 'اكتب سؤالك أو أرفق مستندًا حتى نتمكن من مساعدتك.',
          code: 'E-IN-01',
        });
        return;
      }

      if (rawText.length > 4000) {
        res.status(400).json({
          error: 'رسالتك طويلة. يمكنك إرسالها على أجزاء أو إرفاقها في ملف.',
          code: 'E-IN-03',
        });
        return;
      }

      const processedAttachments: AttachmentPayload[] = [];
      for (const att of attachments) {
        if (att.sizeBytes > MAX_FILE_SIZE_BYTES) {
          res.status(400).json({
            error: `حجم الملف "${att.name}" أكبر من الحد المسموح (5 ميجابايت). يرجى ضغط الملف أو تقسيمه.`,
            code: 'E-FL-02',
          });
          return;
        }
        if (!ALLOWED_MIME_TYPES.has(att.mimeType) && !att.name.toLowerCase().endsWith('.docx')) {
          res.status(400).json({
            error: `نوع الملف "${att.name}" غير مدعوم حاليًا. يرجى رفع PDF أو Word أو صورة واضحة.`,
            code: 'E-FL-01',
          });
          return;
        }

        if (
          att.mimeType ===
            'application/vnd.openxmlformats-officedocument.wordprocessingml.document' ||
          att.name.toLowerCase().endsWith('.docx')
        ) {
          const buf = Buffer.from(att.base64Data, 'base64');
          const extracted = await mammoth.extractRawText({ buffer: buf });
          const { cleanText } = redactSensitivePII(extracted.value || '');
          processedAttachments.push({
            name: att.name,
            mimeType: att.mimeType,
            extractedText: cleanText,
          });
        } else if (att.mimeType === 'text/plain') {
          const textContent = Buffer.from(att.base64Data, 'base64').toString('utf8');
          const { cleanText } = redactSensitivePII(textContent);
          processedAttachments.push({
            name: att.name,
            mimeType: att.mimeType,
            extractedText: cleanText,
          });
        } else {
          processedAttachments.push({
            name: att.name,
            mimeType: att.mimeType,
            base64Data: att.base64Data,
          });
        }
      }

      // Redact any accidental National ID or Tax Registration Number (Law 151/2020)
      const { cleanText: scrubbedMessage, hadSensitiveData } = redactSensitivePII(rawText);

      const safeCaseId = caseId || `CASE-2026-${Math.floor(1000 + Math.random() * 9000)}`;
      const safePrevFacts = prevFacts ?? createEmptyCaseFacts();

      const result = await runTaxIntelligencePipeline({
        caseId: safeCaseId,
        userMessage: scrubbedMessage,
        prevFacts: safePrevFacts,
        attachments: processedAttachments,
        historySummary,
      });

      res.json({
        ...result,
        scrubbedMessage,
        hadSensitiveData,
      });
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      console.error('[/api/analyze error]', msg);
      if (msg === 'MISSING_API_KEY') {
        res.status(503).json({
          error:
            'الخدمة الذكية غير مهيأة حاليًا بمفتاح التشغيل. يرجى التحقق من Settings > Secrets.',
          code: 'E-SY-03',
        });
        return;
      }
      res.status(500).json({
        error:
          'لم نتمكن من إتمام معالجة رسالتك بسبب مشكلة مؤقتة. لم يتم فقدان بياناتك المسجلة؛ يرجى المحاولة مرة أخرى.',
        code: 'E-SY-08',
      });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('/{*path}', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  const port = Number(process.env.PORT || 3000);
  app.listen(port, '0.0.0.0', () => {
    console.log(`Server listening on http://localhost:${port}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
