import { useEffect, useRef, useState } from 'react';
import {
  BookOpen,
  FileText,
  FolderClock,
  Mic,
  MicOff,
  Paperclip,
  Plus,
  Send,
  Sparkles,
  X,
} from 'lucide-react';
import { getTopicLabelAr } from '../engine/rules.ts';
import { PRESET_SCENARIOS } from '../engine/seedData.ts';
import type { CaseFacts, ChatMessage, ReferralCard } from '../engine/types.ts';
import { AnswerCard } from './AnswerCard.tsx';
import { OfficialSourcesModal } from './OfficialSourcesModal.tsx';

export interface PendingAttachment {
  name: string;
  mimeType: string;
  base64Data: string;
  sizeBytes: number;
}

interface InvestorWorkspaceProps {
  caseId: string;
  facts: CaseFacts;
  messages: ChatMessage[];
  referrals: ReferralCard[];
  isSending: boolean;
  statusBanner: string | null;
  errorBanner: string | null;
  hadPiiWarning: boolean;
  onSendMessage: (
    text: string,
    attachments: PendingAttachment[],
    channel: 'text' | 'voice' | 'file',
    options?: { resetCase?: boolean }
  ) => Promise<void>;
  onNewCase: () => void;
  onUpdateFactsAndReevaluate: (updatedFacts: CaseFacts) => Promise<void>;
  onFeedback: (messageId: string, feedback: 'up' | 'down') => void;
  onRequestHumanReview: (messageId: string) => void;
}

export function InvestorWorkspace({
  caseId,
  facts,
  messages,
  referrals,
  isSending,
  statusBanner,
  errorBanner,
  hadPiiWarning,
  onSendMessage,
  onNewCase,
  onUpdateFactsAndReevaluate,
  onFeedback,
  onRequestHumanReview,
}: InvestorWorkspaceProps) {
  const [inputText, setInputText] = useState('');
  const [attachments, setAttachments] = useState<PendingAttachment[]>([]);
  const [fileError, setFileError] = useState<string | null>(null);
  const [showScenarios, setShowScenarios] = useState(false);
  const [showMyRequests, setShowMyRequests] = useState(false);
  const [showSources, setShowSources] = useState(false);
  const [isRecording, setIsRecording] = useState(false);
  const [isTranscribing, setIsTranscribing] = useState(false);

  // Editable state for side summary panel (allowing user correction per Section 6.4)
  const [editingFacts, setEditingFacts] = useState(false);
  const [draftTurnover, setDraftTurnover] = useState('');
  const [draftActivity, setDraftActivity] = useState('');
  const [draftReg, setDraftReg] = useState<CaseFacts['registrationStatus']>(null);
  const [draftDate, setDraftDate] = useState('');

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);

  const handleOpenFactEditor = () => {
    setDraftTurnover(facts.annualTurnover !== null ? String(facts.annualTurnover) : '');
    setDraftActivity(facts.activityNature ?? '');
    setDraftReg(facts.registrationStatus);
    setDraftDate(facts.incidentDate ?? '');
    setEditingFacts(true);
  };

  const handleSaveFacts = async () => {
    const parsedNum = draftTurnover.trim() ? Number(draftTurnover.trim()) : null;
    const updated: CaseFacts = {
      ...facts,
      annualTurnover: parsedNum !== null && !Number.isNaN(parsedNum) ? parsedNum : null,
      activityNature: draftActivity.trim() || null,
      registrationStatus: draftReg,
      incidentDate: draftDate.trim() || null,
    };
    setEditingFacts(false);
    await onUpdateFactsAndReevaluate(updated);
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    setFileError(null);
    const files = Array.from(e.target.files ?? []);
    if (files.length === 0) return;

    const next: PendingAttachment[] = [];
    for (const file of files) {
      if (file.size > 5 * 1024 * 1024) {
        setFileError(`حجم الملف "${file.name}" أكبر من الحد المسموح (5 ميجابايت).`);
        continue;
      }
      const base64Data = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => {
          const res = String(reader.result ?? '');
          const commaIdx = res.indexOf(',');
          resolve(commaIdx >= 0 ? res.slice(commaIdx + 1) : res);
        };
        reader.onerror = () => reject(new Error('File read error'));
        reader.readAsDataURL(file);
      });
      next.push({
        name: file.name,
        mimeType: file.type || 'application/octet-stream',
        base64Data,
        sizeBytes: file.size,
      });
    }

    setAttachments((prev) => [...prev, ...next]);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handleVoiceToggle = async () => {
    setFileError(null);
    if (isRecording) {
      mediaRecorderRef.current?.stop();
      setIsRecording(false);
      return;
    }

    // Prefer Web Speech API if available for instant Arabic/English dictation,
    // else fall back to MediaRecorder + /api/transcribe (Gemini 3.5 Transcribe)
    const SpeechRec =
      (window as unknown as { SpeechRecognition?: new () => unknown; webkitSpeechRecognition?: new () => unknown })
        .SpeechRecognition ||
      (window as unknown as { webkitSpeechRecognition?: new () => unknown }).webkitSpeechRecognition;

    if (SpeechRec && navigator.mediaDevices === undefined) {
      try {
        const recognition = new SpeechRec() as {
          lang: string;
          interimResults: boolean;
          onresult: (ev: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void;
          onerror: () => void;
          onend: () => void;
          start: () => void;
        };
        recognition.lang = 'ar-EG';
        recognition.interimResults = false;
        setIsRecording(true);
        recognition.onresult = (event) => {
          const transcript = event.results[0]?.[0]?.transcript ?? '';
          if (transcript) {
            setInputText((prev) => (prev ? `${prev} ${transcript}` : transcript));
          }
        };
        recognition.onerror = () => setIsRecording(false);
        recognition.onend = () => setIsRecording(false);
        recognition.start();
        return;
      } catch {
        setIsRecording(false);
      }
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const recorder = new MediaRecorder(stream);
      audioChunksRef.current = [];

      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) audioChunksRef.current.push(ev.data);
      };

      recorder.onstop = async () => {
        stream.getTracks().forEach((t) => t.stop());
        const blob = new Blob(audioChunksRef.current, { type: recorder.mimeType || 'audio/webm' });
        if (blob.size < 200) {
          setFileError('لم يظهر صوت في التسجيل. يرجى إعادة التسجيل أو كتابة السؤال.');
          return;
        }
        setIsTranscribing(true);
        try {
          const base64Audio = await new Promise<string>((resolve) => {
            const reader = new FileReader();
            reader.onload = () => {
              const res = String(reader.result ?? '');
              const comma = res.indexOf(',');
              resolve(comma >= 0 ? res.slice(comma + 1) : res);
            };
            reader.readAsDataURL(blob);
          });
          const resp = await fetch('/api/transcribe', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ audioBase64: base64Audio, mimeType: blob.type || 'audio/webm' }),
          });
          const data = await resp.json();
          if (!resp.ok) {
            setFileError(data.error || 'تعذر تحويل التسجيل إلى نص.');
          } else if (data.transcript) {
            setInputText((prev) => (prev ? `${prev} ${data.transcript}` : data.transcript));
          }
        } catch {
          setFileError('تعذر تحويل التسجيل إلى نص بسبب مشكلة مؤقتة.');
        } finally {
          setIsTranscribing(false);
        }
      };

      mediaRecorderRef.current = recorder;
      recorder.start();
      setIsRecording(true);
    } catch {
      setFileError('تعذر الوصول للميكروفون. يمكنك كتابة سؤالك مباشرة.');
    }
  };

  const handleSubmit = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const trimmed = inputText.trim();
    if (!trimmed && attachments.length === 0) {
      setFileError('اكتب سؤالك أو أرفق مستندًا حتى نتمكن من مساعدتك.');
      return;
    }
    const channel: 'text' | 'voice' | 'file' = attachments.length > 0 ? 'file' : 'text';
    const currentAttachments = [...attachments];
    setInputText('');
    setAttachments([]);
    setFileError(null);
    await onSendMessage(trimmed, currentAttachments, channel);
  };

  const handleTriggerScenario = async (prompt: string) => {
    setShowScenarios(false);
    setFileError(null);
    await onSendMessage(prompt, [], 'text', { resetCase: true });
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6">
      {/* Workspace Toolbar */}
      <div className="mb-5 flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 pb-4 dark:border-slate-800">
        <div className="flex flex-wrap items-center gap-3 text-xs text-slate-600 dark:text-slate-400">
          <span className="font-mono font-semibold tabular-nums text-emerald-900 dark:text-amber-300">
            {caseId}
          </span>
          <span aria-hidden="true">·</span>
          <span>النطاق: القانون 6 لسنة 2025 وقرار 420 لسنة 2025</span>
          <span aria-hidden="true">·</span>
          <span>البيانات الشخصية محمية (قانون 151/2020)</span>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {/* Preset Scenarios Button */}
          <div className="relative">
            <button
              type="button"
              onClick={() => {
                setShowScenarios((prev) => !prev);
                setShowMyRequests(false);
              }}
              aria-expanded={showScenarios}
              className="inline-flex items-center gap-2 rounded-lg border border-amber-300 bg-amber-50 px-3.5 py-2 text-xs font-semibold text-amber-950 transition-colors hover:bg-amber-100 whitespace-nowrap shrink-0 dark:border-amber-700/70 dark:bg-amber-950/40 dark:text-amber-200 dark:hover:bg-amber-900/50"
            >
              <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
              <span>سيناريوهات جاهزة ({PRESET_SCENARIOS.length})</span>
            </button>

            {showScenarios && (
              <div
                role="menu"
                aria-label="سيناريوهات الاختبار الجاهزة"
                className="absolute left-0 z-30 mt-2 w-80 rounded-xl border border-slate-200 bg-white p-2 shadow-lg sm:w-96 dark:border-slate-700 dark:bg-slate-900"
              >
                <div className="flex items-center justify-between border-b border-slate-100 px-2.5 py-2 dark:border-slate-800">
                  <span className="text-xs font-bold text-slate-900 dark:text-slate-100">
                    اختر سيناريو لاختبار محرك القواعد:
                  </span>
                  <button
                    type="button"
                    aria-label="إغلاق السيناريوهات"
                    onClick={() => setShowScenarios(false)}
                    className="rounded p-1 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
                <div className="mt-1 max-h-80 space-y-1 overflow-y-auto">
                  {PRESET_SCENARIOS.map((sc) => (
                    <button
                      key={sc.id}
                      type="button"
                      disabled={isSending}
                      onClick={() => handleTriggerScenario(sc.prompt)}
                      className="flex w-full flex-col rounded-lg px-2.5 py-2 text-right transition-colors hover:bg-stone-100 disabled:opacity-50 dark:hover:bg-slate-800"
                    >
                      <span className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                        {sc.labelAr}
                      </span>
                      <span className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                        {sc.expectedRule}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={() => {
              setShowSources(true);
              setShowScenarios(false);
              setShowMyRequests(false);
            }}
            className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 transition-colors hover:bg-stone-100 whitespace-nowrap shrink-0 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />
            <span>المصادر المعتمدة (16)</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setShowMyRequests((prev) => !prev);
              setShowScenarios(false);
            }}
            aria-expanded={showMyRequests}
            className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 transition-colors hover:bg-stone-100 whitespace-nowrap shrink-0 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            <FolderClock className="h-3.5 w-3.5" aria-hidden="true" />
            <span>طلباتي ({referrals.length})</span>
          </button>

          <button
            type="button"
            onClick={onNewCase}
            className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-900 px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-emerald-800 whitespace-nowrap shrink-0 dark:bg-amber-600 dark:text-slate-950 dark:hover:bg-amber-500"
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            <span>حالة جديدة</span>
          </button>
        </div>
      </div>

      <OfficialSourcesModal open={showSources} onClose={() => setShowSources(false)} />

      {/* My Requests Tracker Drawer (طلباتي) */}
      {showMyRequests && (
        <section
          aria-label="متابعة طلباتي المحالة"
          className="mb-5 rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900"
        >
          <div className="mb-3 flex items-center justify-between border-b border-slate-100 pb-2 dark:border-slate-800">
            <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">
              طلباتي والإحالات المسجلة
            </h2>
            <button
              type="button"
              onClick={() => setShowMyRequests(false)}
              className="text-xs text-slate-500 hover:text-slate-800 dark:hover:text-slate-200"
            >
              إغلاق
            </button>
          </div>
          {referrals.length === 0 ? (
            <p className="text-xs text-slate-500">لا توجد إحالات مسجلة بعد.</p>
          ) : (
            <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
              {referrals.map((ref) => (
                <div
                  key={ref.id}
                  className="rounded-lg border border-slate-200 bg-stone-50 p-3 text-xs dark:border-slate-800 dark:bg-slate-950/60"
                >
                  <div className="flex items-center justify-between font-mono text-[11px] text-slate-500">
                    <span>{ref.id}</span>
                    <span className="font-sans font-semibold text-emerald-900 dark:text-amber-300">
                      {ref.status}
                    </span>
                  </div>
                  <p className="mt-1.5 line-clamp-2 font-medium text-slate-900 dark:text-slate-100">
                    {ref.questionText}
                  </p>
                  {ref.officerDraftResponse && (
                    <p className="mt-2 border-t border-slate-200 pt-1.5 text-[11px] text-emerald-800 dark:border-slate-800 dark:text-emerald-300">
                      رد الموظف: {ref.officerDraftResponse}
                    </p>
                  )}
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {/* Main 2-column workspace: Chat on Right (RTL start), Live Case Facts Sidebar on Left (RTL end) */}
      <div className="grid gap-6 lg:grid-cols-12">
        {/* Chat Column */}
        <section className="flex flex-col lg:col-span-8">
          {hadPiiWarning && (
            <div
              role="status"
              className="mb-4 rounded-lg border border-amber-300 bg-amber-50 px-4 py-2.5 text-xs text-amber-950 dark:border-amber-700 dark:bg-amber-950/40 dark:text-amber-200"
            >
              تم إخفاء أرقام قومية أو أرقام تسجيل ضريبية تلقائيًا لحماية بياناتك وفقًا للقانون 151 لسنة 2020. المنصة لا تطلب ولا تخزن بيانات شخصية حساسة.
            </div>
          )}

          {errorBanner && (
            <div
              role="alert"
              className="mb-4 rounded-lg border border-rose-300 bg-rose-50 px-4 py-3 text-xs font-medium text-rose-900 dark:border-rose-800 dark:bg-rose-950/40 dark:text-rose-200"
            >
              {errorBanner}
            </div>
          )}

          {/* Conversation Stream */}
          <div className="min-h-[420px] space-y-4">
            {messages.length === 0 ? (
              <div className="rounded-xl border border-slate-200 bg-white p-8 dark:border-slate-800 dark:bg-slate-900">
                <h2 className="text-xl font-bold text-slate-950 dark:text-white">
                  كيف يمكننا مساعدتك؟
                </h2>
                <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-400">
                  اسأل بالعامية المصرية أو الفصحى أو بالإنجليزية عن النظام الضريبي المبسط (القانون 6 لسنة 2025 وقرار 420 لسنة 2025 للمشروعات حتى 20 مليون جنيه). يمكنك الكتابة أو التسجيل الصوتي أو إرفاق ملف (PDF / Word / صورة).
                </p>

                <div className="mt-6 grid gap-2.5 sm:grid-cols-2">
                  {PRESET_SCENARIOS.slice(0, 4).map((sc) => (
                    <button
                      key={sc.id}
                      type="button"
                      disabled={isSending}
                      onClick={() => handleTriggerScenario(sc.prompt)}
                      className="rounded-lg border border-slate-200 bg-stone-50 p-3 text-right transition-colors hover:border-emerald-400 hover:bg-emerald-50/40 dark:border-slate-800 dark:bg-slate-950/50 dark:hover:border-amber-600"
                    >
                      <p className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                        {sc.prompt}
                      </p>
                      <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                        {sc.expectedRule}
                      </p>
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              messages.map((msg) =>
                msg.sender === 'user' ? (
                  <div key={msg.id} className="flex justify-start">
                    <div className="max-w-2xl rounded-xl border border-emerald-800/20 bg-emerald-900 px-4 py-3 text-sm text-white dark:border-emerald-700/40 dark:bg-emerald-950">
                      <p className="leading-relaxed whitespace-pre-wrap">{msg.rawInput}</p>
                      {msg.attachmentNames && msg.attachmentNames.length > 0 && (
                        <div className="mt-2 flex flex-wrap gap-2 border-t border-white/15 pt-2 text-xs text-emerald-100">
                          {msg.attachmentNames.map((name) => (
                            <span key={name} className="inline-flex items-center gap-1">
                              <FileText className="h-3.5 w-3.5" aria-hidden="true" />
                              <span>{name}</span>
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                ) : (
                  <AnswerCard
                    key={msg.id}
                    message={msg}
                    onFollowUpClick={(q) => onSendMessage(q, [], 'text')}
                    onFeedback={onFeedback}
                    onRequestHumanReview={onRequestHumanReview}
                  />
                )
              )
            )}

            {isSending && (
              <div
                role="status"
                className="rounded-xl border border-slate-200 bg-white px-4 py-3 text-xs font-medium text-emerald-900 dark:border-slate-800 dark:bg-slate-900 dark:text-amber-300"
              >
                {statusBanner || 'تم استلام رسالتك — جارٍ فهم موضوع الاستفسار ومراجعة المصادر المعتمدة...'}
              </div>
            )}
          </div>

          {/* Composer Box */}
          <form
            onSubmit={handleSubmit}
            className="mt-5 rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900"
          >
            {attachments.length > 0 && (
              <div className="mb-3 flex flex-wrap gap-2 border-b border-slate-100 pb-2.5 dark:border-slate-800">
                {attachments.map((att, idx) => (
                  <div
                    key={`${att.name}-${idx}`}
                    className="inline-flex items-center gap-2 rounded-md border border-slate-200 bg-stone-50 px-2.5 py-1 text-xs text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                  >
                    <FileText className="h-3.5 w-3.5 text-emerald-800 dark:text-amber-400" />
                    <span>{att.name}</span>
                    <button
                      type="button"
                      aria-label={`حذف المرفق ${att.name}`}
                      onClick={() =>
                        setAttachments((prev) => prev.filter((_, i) => i !== idx))
                      }
                      className="text-slate-400 hover:text-rose-600"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}

            {fileError && (
              <p className="mb-2 text-xs font-medium text-rose-700 dark:text-rose-400">
                {fileError}
              </p>
            )}

            <label htmlFor="investor-chat-input" className="sr-only">
              اكتب استفسارك الضريبي هنا
            </label>
            <textarea
              id="investor-chat-input"
              rows={2}
              value={inputText}
              onChange={(e) => setInputText(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  void handleSubmit();
                }
              }}
              placeholder="اكتب استفسارك هنا (مثال: عندي مشروع مبيعاته 4 مليون جنيه، أدفع كام؟)..."
              className="w-full resize-none bg-transparent text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none dark:text-slate-100"
            />

            <div className="mt-3 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-3 dark:border-slate-800">
              <div className="flex items-center gap-2">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".pdf,.docx,.doc,.png,.jpg,.jpeg,.webp,.txt"
                  onChange={handleFileChange}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:bg-stone-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
                >
                  <Paperclip className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>إرفاق ملف (PDF/Word/صورة)</span>
                </button>

                <button
                  type="button"
                  onClick={handleVoiceToggle}
                  disabled={isTranscribing}
                  className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors ${
                    isRecording
                      ? 'border-rose-400 bg-rose-50 text-rose-800 dark:border-rose-700 dark:bg-rose-950/50 dark:text-rose-200'
                      : 'border-slate-200 text-slate-700 hover:bg-stone-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800'
                  }`}
                >
                  {isRecording ? (
                    <>
                      <MicOff className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>إيقاف التسجيل</span>
                    </>
                  ) : (
                    <>
                      <Mic className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>{isTranscribing ? 'جارٍ التفريغ...' : 'رسالة صوتية'}</span>
                    </>
                  )}
                </button>
              </div>

              <button
                type="submit"
                disabled={isSending}
                className="inline-flex items-center gap-2 rounded-lg bg-emerald-900 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-emerald-800 disabled:opacity-50 whitespace-nowrap shrink-0 dark:bg-amber-600 dark:text-slate-950 dark:hover:bg-amber-500"
              >
                <Send className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{isSending ? 'جارٍ المعالجة...' : 'إرسال الاستفسار'}</span>
              </button>
            </div>
          </form>
        </section>

        {/* Side Case Facts Summary Panel (editable for user control) */}
        <aside className="lg:col-span-4">
          <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3 dark:border-slate-800">
              <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                ملخص بيانات الحالة الحالية
              </h2>
              {!editingFacts ? (
                <button
                  type="button"
                  onClick={handleOpenFactEditor}
                  className="text-xs font-medium text-emerald-800 hover:underline dark:text-amber-400"
                >
                  تعديل البيانات
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => setEditingFacts(false)}
                  className="text-xs text-slate-500 hover:text-slate-800"
                >
                  إلغاء
                </button>
              )}
            </div>

            {!editingFacts ? (
              <dl className="mt-4 space-y-3 text-xs">
                <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-2 dark:border-slate-800">
                  <dt className="text-slate-500 dark:text-slate-400">طبيعة النشاط</dt>
                  <dd className="font-medium text-slate-900 dark:text-slate-100">
                    {facts.activityNature || 'غير محددة بعد'}
                  </dd>
                </div>
                <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-2 dark:border-slate-800">
                  <dt className="text-slate-500 dark:text-slate-400">حجم الأعمال السنوي</dt>
                  <dd
                    className={`font-semibold text-slate-900 dark:text-slate-100 ${
                      facts.annualTurnover !== null ? 'font-mono tabular-nums' : ''
                    }`}
                  >
                    {facts.annualTurnover !== null
                      ? `${facts.annualTurnover.toLocaleString('en-US')} جنيه`
                      : 'غير محدد بعد'}
                  </dd>
                </div>
                <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-2 dark:border-slate-800">
                  <dt className="text-slate-500 dark:text-slate-400">حالة التسجيل</dt>
                  <dd className="font-medium text-slate-900 dark:text-slate-100">
                    {facts.registrationStatus === 'registered'
                      ? 'مسجل ضريبيًا'
                      : facts.registrationStatus === 'unregistered'
                        ? 'غير مسجل'
                        : facts.registrationStatus === 'in_progress'
                          ? 'قيد التسجيل'
                          : 'غير محددة'}
                  </dd>
                </div>
                <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-2 dark:border-slate-800">
                  <dt className="text-slate-500 dark:text-slate-400">الموضوع المصنّف</dt>
                  <dd className="font-medium text-emerald-900 dark:text-amber-300">
                    {getTopicLabelAr(facts.requestedTopic)}
                  </dd>
                </div>
                <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-2 dark:border-slate-800">
                  <dt className="text-slate-500 dark:text-slate-400">تاريخ الواقعة / الطلب</dt>
                  <dd
                    className={`text-slate-900 dark:text-slate-100 ${
                      facts.incidentDate ? 'font-mono tabular-nums' : ''
                    }`}
                  >
                    {facts.incidentDate || 'غير محدد'}
                  </dd>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <dt className="text-slate-500 dark:text-slate-400">المستندات المرفقة</dt>
                  <dd className="font-medium text-slate-900 dark:text-slate-100">
                    {facts.availableDocuments.length > 0
                      ? facts.availableDocuments.join('، ')
                      : 'لا يوجد'}
                  </dd>
                </div>
              </dl>
            ) : (
              <div className="mt-4 space-y-3 text-xs">
                <div>
                  <label className="block text-slate-600 dark:text-slate-400">
                    حجم الأعمال السنوي (بالجنيه)
                  </label>
                  <input
                    type="number"
                    value={draftTurnover}
                    onChange={(e) => setDraftTurnover(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 font-mono text-xs dark:border-slate-700 dark:bg-slate-950"
                  />
                </div>
                <div>
                  <label className="block text-slate-600 dark:text-slate-400">طبيعة النشاط</label>
                  <input
                    type="text"
                    value={draftActivity}
                    onChange={(e) => setDraftActivity(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-950"
                  />
                </div>
                <div>
                  <label className="block text-slate-600 dark:text-slate-400">حالة التسجيل</label>
                  <select
                    value={draftReg ?? ''}
                    onChange={(e) =>
                      setDraftReg(
                        (e.target.value || null) as CaseFacts['registrationStatus']
                      )
                    }
                    className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-950"
                  >
                    <option value="">غير محددة</option>
                    <option value="registered">مسجل ضريبيًا</option>
                    <option value="unregistered">غير مسجل</option>
                    <option value="in_progress">قيد التسجيل</option>
                  </select>
                </div>
                <div>
                  <label className="block text-slate-600 dark:text-slate-400">
                    تاريخ تقديم الطلب (YYYY-MM-DD)
                  </label>
                  <input
                    type="date"
                    value={draftDate}
                    onChange={(e) => setDraftDate(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 font-mono text-xs dark:border-slate-700 dark:bg-slate-950"
                  />
                </div>
                <button
                  type="button"
                  onClick={handleSaveFacts}
                  className="w-full rounded-lg bg-emerald-900 px-3 py-2 text-xs font-semibold text-white hover:bg-emerald-800 dark:bg-amber-600 dark:text-slate-950"
                >
                  حفظ وإعادة تطبيق القاعدة
                </button>
              </div>
            )}

            <div className="mt-5 border-t border-slate-100 pt-3 text-[11px] leading-relaxed text-slate-500 dark:border-slate-800 dark:text-slate-400">
              يُحفظ سياق المحادثة تلقائيًا لدمج البيانات عبر الأسئلة المتعددة دون الحاجة لإعادة إدخالها.
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}
