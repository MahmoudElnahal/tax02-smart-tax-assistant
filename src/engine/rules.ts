import rulesData from '../data/law6Rules.json' with { type: 'json' };
import { KNOWLEDGE_CHUNKS } from '../data/knowledgeChunks.ts';
import {
  createEmptyActivitySplittingFacts,
  detectCaseContradictions,
  detectHypotheticalScenario,
  detectRequestIntents,
  evaluateActivitySplittingCase,
  extractActivitySplittingFacts,
  mergeActivitySplittingFacts,
} from './activitySplitting.ts';
import {
  extractEconomicIndependenceFacts,
  hasEconomicIndependenceSignals,
} from './economicIndependence.ts';
import type {
  CaseFacts,
  ContradictionReport,
  LanguageCode,
  LegalCitation,
  LegalLayersBreakdown,
  OptOutCalculationResult,
  RequestedTopic,
  RuleEvaluationOutput,
  SubQuestionAnswer,
  TaxCalculationResult,
} from './types.ts';

export {
  detectCaseContradictions,
  detectHypotheticalScenario,
  detectRequestIntents,
  extractActivitySplittingFacts,
  extractEconomicIndependenceFacts,
  hasEconomicIndependenceSignals,
  mergeActivitySplittingFacts,
};

export const MANDATORY_ABSTENTION_AR = `غير مغطى
لا تتوافر لدينا حاليًا قاعدة قانونية موثقة تغطي هذه الحالة ضمن المصادر المعتمدة. سيتم إحالة استفسارك إلى الموظف المختص لمراجعته والرد عليك.`;

export const MANDATORY_ABSTENTION_EN = `Not Covered
We currently do not have a documented legal rule covering this specific case within the approved sources (Law 6 of 2025 & Ministerial Decree 420 of 2025). Your inquiry will be escalated to a specialized tax officer for review and response.`;

export const CONSTANT_DISCLAIMER_AR = 'إجابة استرشادية وليست رأيًا ملزمًا أو فتوى ضريبية';
export const CONSTANT_DISCLAIMER_EN = 'Advisory guidance only — not a binding tax ruling or formal fatwa';

export const EXCLUSIVE_BOOKKEEPING_RECORDS: readonly string[] = [
  'سجل الأصول الثابتة',
  'سجل مخزون الخامات',
  'دفتر يومية المبيعات',
  'دفتر يومية المشتريات',
  'دفتر ملخص الضريبة',
  'الفاتورة / الإيصال الإلكتروني',
];

export const EXCLUSIVE_BOOKKEEPING_RECORDS_EN: readonly string[] = [
  'Fixed Assets Register',
  'Raw Materials Inventory Register',
  'Daily Sales Journal',
  'Daily Purchases Journal',
  'Tax Summary Ledger',
  'E-Invoice / E-Receipt',
];

/**
 * Scrubs potential National IDs (14 digits) or Tax Registration Numbers (9 digits)
 * to enforce compliance with Egypt Data Protection Law 151/2020.
 */
export function redactSensitivePII(text: string): { cleanText: string; hadSensitiveData: boolean } {
  let hadSensitiveData = false;
  let cleanText = text;

  // 14-digit Egyptian National ID
  cleanText = cleanText.replace(/\b\d{14}\b/g, () => {
    hadSensitiveData = true;
    return '[محجوب لحماية البيانات — قانون 151/2020]';
  });

  // 9-digit Tax Registration Number (formatted or unformatted when explicitly labeled or 3-3-3)
  cleanText = cleanText.replace(/\b\d{3}[-\s]?\d{3}[-\s]?\d{3}\b/g, (match) => {
    // Only mask if it does not look like a turnover number ending in 000000
    const digitsOnly = match.replace(/\D/g, '');
    if (digitsOnly.endsWith('000000') || digitsOnly.endsWith('00000')) {
      return match;
    }
    hadSensitiveData = true;
    return '[رقم تسجيل محجوب — قانون 151/2020]';
  });

  return { cleanText, hadSensitiveData };
}

export function detectLanguageHeuristic(text: string): LanguageCode {
  const arabicChars = (text.match(/[\u0600-\u06FF]/g) || []).length;
  const latinChars = (text.match(/[A-Za-z]/g) || []).length;
  if (latinChars > arabicChars && latinChars >= 6) {
    return 'en';
  }
  return 'ar';
}

export function createEmptyCaseFacts(): CaseFacts {
  return {
    activityNature: null,
    annualTurnover: null,
    turnoverCriterionKnown: null,
    registrationStatus: null,
    requestedTopic: null,
    incidentDate: null,
    availableDocuments: [],
    concentratedConsultingPercent: null,
    concentratedClientCount: null,
    isFirstExceedanceIn5Years: null,
    activitySplittingMentioned: null,
    missingFieldPromptCount: 0,
    activitySplittingFacts: createEmptyActivitySplittingFacts(),
  };
}

export function mergeCaseFacts(prev: CaseFacts, incoming: Partial<CaseFacts>): CaseFacts {
  return {
    activityNature: incoming.activityNature ?? prev.activityNature,
    annualTurnover:
      typeof incoming.annualTurnover === 'number' && !Number.isNaN(incoming.annualTurnover)
        ? incoming.annualTurnover
        : prev.annualTurnover,
    turnoverCriterionKnown:
      incoming.turnoverCriterionKnown !== undefined && incoming.turnoverCriterionKnown !== null
        ? incoming.turnoverCriterionKnown
        : prev.turnoverCriterionKnown,
    registrationStatus: incoming.registrationStatus ?? prev.registrationStatus,
    requestedTopic: incoming.requestedTopic ?? prev.requestedTopic,
    incidentDate: incoming.incidentDate ?? prev.incidentDate,
    availableDocuments:
      incoming.availableDocuments && incoming.availableDocuments.length > 0
        ? Array.from(new Set([...prev.availableDocuments, ...incoming.availableDocuments]))
        : prev.availableDocuments,
    concentratedConsultingPercent:
      typeof incoming.concentratedConsultingPercent === 'number'
        ? incoming.concentratedConsultingPercent
        : prev.concentratedConsultingPercent,
    concentratedClientCount:
      typeof incoming.concentratedClientCount === 'number'
        ? incoming.concentratedClientCount
        : prev.concentratedClientCount,
    isFirstExceedanceIn5Years:
      incoming.isFirstExceedanceIn5Years !== undefined &&
      incoming.isFirstExceedanceIn5Years !== null
        ? incoming.isFirstExceedanceIn5Years
        : prev.isFirstExceedanceIn5Years,
    activitySplittingMentioned:
      incoming.activitySplittingMentioned !== undefined &&
      incoming.activitySplittingMentioned !== null
        ? incoming.activitySplittingMentioned
        : prev.activitySplittingMentioned,
    missingFieldPromptCount:
      typeof incoming.missingFieldPromptCount === 'number'
        ? incoming.missingFieldPromptCount
        : prev.missingFieldPromptCount,
    activitySplittingFacts: mergeActivitySplittingFacts(
      prev.activitySplittingFacts,
      incoming.activitySplittingFacts
    ),
  };
}

function getRuleMeta(ruleId: string): LegalCitation {
  const found = rulesData.rules.find((r) => r.id === ruleId);
  if (!found) {
    return {
      ruleId,
      lawName: 'القانون رقم 6 لسنة 2025',
      article: 'غير محدد في المرجع',
      effectiveDate: 'غير محدد في المرجع',
      sourceUrl: '/assets/aistudio/law_no.6.of_.2025__1__d3d0ea59.pdf',
      trustStatus: 'معلّق',
      isDraftUntilApproved: true,
    };
  }
  return {
    ruleId: found.id,
    lawName: found.lawName,
    article: found.article,
    effectiveDate: found.effectiveDate,
    sourceUrl: found.sourceUrl,
    officialPortalUrl: (found as { officialPortalUrl?: string }).officialPortalUrl,
    trustStatus: found.trustStatus as 'موثق' | 'جزئي' | 'معلّق',
    isDraftUntilApproved: true,
  };
}

export function getRuleFullText(ruleId: string): string {
  const chunk = KNOWLEDGE_CHUNKS.find((c) => c.ruleId === ruleId);
  return chunk?.textAr ?? 'النص الكامل غير متوافر في المرجع المحلي — يتطلب مراجعة المختص.';
}

/**
 * Deterministic TAX-001: Calculate simplified tax bracket on annual turnover (<= 20M EGP).
 */
export function calculateTaxBracket(annualTurnover: number): TaxCalculationResult {
  if (annualTurnover < 0 || !Number.isFinite(annualTurnover)) {
    throw new Error('Turnover must be a valid non-negative number');
  }

  let ratePercent = 0.4;
  let bracketLabel = 'أقل من 500,000 جنيه (0.4%)';

  if (annualTurnover < 500_000) {
    ratePercent = 0.4;
    bracketLabel = 'أقل من 500,000 جنيه (0.4%)';
  } else if (annualTurnover < 2_000_000) {
    ratePercent = 0.5;
    bracketLabel = 'من 500,000 إلى أقل من 2,000,000 جنيه (0.5%)';
  } else if (annualTurnover < 3_000_000) {
    ratePercent = 0.75;
    bracketLabel = 'من 2,000,000 إلى أقل من 3,000,000 جنيه (0.75%)';
  } else if (annualTurnover < 10_000_000) {
    ratePercent = 1;
    bracketLabel = 'من 3,000,000 إلى أقل من 10,000,000 جنيه (1%)';
  } else {
    ratePercent = 1.5;
    bracketLabel = 'من 10,000,000 حتى 20,000,000 جنيه (1.5%)';
  }

  const estimatedTax = Math.round(annualTurnover * (ratePercent / 100));

  return {
    turnover: annualTurnover,
    ratePercent,
    estimatedTax,
    bracketLabel,
    label: 'تقدير استرشادي غير ملزم',
  };
}

/**
 * Deterministic TAX-002: Evaluate turnover exceeding 20M EGP.
 */
export function evaluateTurnoverExceedance(
  annualTurnover: number,
  isFirstExceedanceIn5Years: boolean | null
): {
  status: 'within_20m' | 'need_first_time_clarification' | 'continue_1_5_percent' | 'exit_next_year';
  exceedancePercent: number;
  calculation?: TaxCalculationResult;
} {
  if (annualTurnover <= 20_000_000) {
    return {
      status: 'within_20m',
      exceedancePercent: 0,
      calculation: calculateTaxBracket(annualTurnover),
    };
  }

  const exceedancePercent = Number((((annualTurnover - 20_000_000) / 20_000_000) * 100).toFixed(2));

  if (exceedancePercent > 20) {
    return {
      status: 'exit_next_year',
      exceedancePercent,
    };
  }

  if (isFirstExceedanceIn5Years === null) {
    return {
      status: 'need_first_time_clarification',
      exceedancePercent,
    };
  }

  if (isFirstExceedanceIn5Years) {
    return {
      status: 'continue_1_5_percent',
      exceedancePercent,
      calculation: {
        turnover: annualTurnover,
        ratePercent: 1.5,
        estimatedTax: Math.round(annualTurnover * 0.015),
        bracketLabel: 'تجاوز ≤ 20% لأول مرة خلال 5 سنوات — استمرار بشريحة 1.5%',
        exceedancePercent,
        label: 'تقدير استرشادي غير ملزم',
      },
    };
  }

  return {
    status: 'exit_next_year',
    exceedancePercent,
  };
}

/**
 * Deterministic EXIT-001: Calculate earliest opt-out date (5 years from day following application date).
 */
export function calculateOptOutDates(applicationDateIso: string): OptOutCalculationResult | null {
  const parsed = new Date(`${applicationDateIso}T00:00:00Z`);
  if (Number.isNaN(parsed.getTime())) return null;

  const effectiveStart = new Date(parsed);
  effectiveStart.setUTCDate(effectiveStart.getUTCDate() + 1);

  const earliestOptOut = new Date(effectiveStart);
  earliestOptOut.setUTCFullYear(earliestOptOut.getUTCFullYear() + 5);

  const fmt = (d: Date) => d.toISOString().slice(0, 10);
  return {
    applicationDate: fmt(parsed),
    effectiveStartDate: fmt(effectiveStart),
    earliestOptOutDate: fmt(earliestOptOut),
  };
}

/**
 * Deterministic heuristic fallback extractor if Gemini structured JSON missed obvious patterns
 * or for offline unit tests. Always preserves Gemini-extracted values when present.
 */
export function extractDeterministicSignals(
  userMessage: string,
  prevFacts: CaseFacts
): Partial<CaseFacts> {
  const text = userMessage.toLowerCase();
  const patch: Partial<CaseFacts> = {};

  // Detect Arabic/English numbers with "مليون" or "million" or "ألف"
  const millionMatch = userMessage.match(/(\d+(?:[.,]\d+)?)\s*(?:مليون|million|m\b)/i);
  const thousandMatch = userMessage.match(/(\d+(?:[.,]\d+)?)\s*(?:ألف|الف|thousand|k\b)/i);
  const rawEgpMatch = userMessage.match(/(\d{4,9})\s*(?:جنيه|ج\.م|egp)/i);

  if (millionMatch) {
    const val = parseFloat(millionMatch[1].replace(',', '.'));
    if (!Number.isNaN(val)) patch.annualTurnover = Math.round(val * 1_000_000);
  } else if (thousandMatch) {
    const val = parseFloat(thousandMatch[1].replace(',', '.'));
    if (!Number.isNaN(val)) patch.annualTurnover = Math.round(val * 1_000);
  } else if (rawEgpMatch) {
    const val = parseFloat(rawEgpMatch[1]);
    if (!Number.isNaN(val)) patch.annualTurnover = Math.round(val);
  } else if (/^\s*\d{4,9}\s*$/.test(userMessage.trim())) {
    // User replied directly with a number when asked for turnover
    patch.annualTurnover = parseInt(userMessage.trim(), 10);
  }

  // Detect date YYYY-MM-DD
  const dateMatch = userMessage.match(/\b(20\d{2}-\d{2}-\d{2})\b/);
  if (dateMatch) {
    patch.incidentDate = dateMatch[1];
  }

  // Detect first-time exceedance answer
  if (
    prevFacts.requestedTopic === 'turnover_exceedance' ||
    (prevFacts.annualTurnover && prevFacts.annualTurnover > 20_000_000)
  ) {
    if (/(أول مرة|لاول مرة|نعم|ايوه|أيوه|first time|yes)/i.test(text)) {
      patch.isFirstExceedanceIn5Years = true;
    } else if (/(تكرر|ثاني|تاني|مش أول|لا|repeated|second|no\b)/i.test(text)) {
      patch.isFirstExceedanceIn5Years = false;
    }
  }

  // Detect registration status
  if (/(مسجل|عندي بطاقة ضريبية|registered)/i.test(text)) {
    patch.registrationStatus = 'registered';
  } else if (/(غير مسجل|مش مسجل|لسه مسجلتش|unregistered)/i.test(text)) {
    patch.registrationStatus = 'unregistered';
  }

  // Detect consulting concentration (EXCL-001)
  if (/(استشارات|مكتب استشارات|consulting)/i.test(text)) {
    patch.activityNature = prevFacts.activityNature ?? 'استشارات مهنية';
    if (/(عميلين|عميل واحد|شخصين|شخص واحد|two clients|one client)/i.test(text)) {
      patch.concentratedClientCount = /(واحد|one)/i.test(text) ? 1 : 2;
      if (/(كل شغلي|جميع|90|95|100|معظم|all my work|90%|entirely)/i.test(text)) {
        patch.concentratedConsultingPercent = 95;
      }
    }
  }

  // Detect activity splitting detailed facts
  const splitPatch = extractActivitySplittingFacts(userMessage);
  if (Object.keys(splitPatch).length > 0) {
    patch.activitySplittingFacts = mergeActivitySplittingFacts(
      prevFacts.activitySplittingFacts,
      splitPatch
    );
  }

  // Detect topic priority (most specific first)
  const hasActivitySplittingSignals =
    /(تجزئة|تقسيم\s*النشاط|المادة\s*\(?4\)?\s*(?:بند|فقرة)\s*\(?2\)?|(?:ال)?مبرر\s*(?:ال)?اقتصادي|عبء\s*الإثبات|نشاطين\s*متشابهين|نفس\s*الموردين|وسيلة\s*النقل|شركتان|سجل\s*تجاري\s*مستقل|activity\s*splitting)/i.test(
      text
    ) ||
    hasEconomicIndependenceSignals(userMessage, splitPatch) ||
    Boolean(
      splitPatch.hasFamilyRelationship &&
        (splitPatch.hasSharedSuppliers ||
          splitPatch.hasSharedTransport ||
          splitPatch.hasSeparateCommercialReg !== undefined)
    );

  if (
    /(قانون\s*5|القانون\s*5|قانون\s*7|القانون\s*7|قانون\s*148|القانون\s*148|قانون\s*151|القانون\s*151|قانون\s*152|القانون\s*152|قانون\s*153|القانون\s*153|تسوية\s*الأوضاع|إنهاء\s*المنازعات|تصرفات\s*عقارية|رسم\s*المغادرة|القائمة\s*البيضاء|كروت\s*التميز|البطاقة\s*الضريبية\s*المؤقتة|المقاصة\s*الإلكترونية|تعليمات\s*(17|25|8)|law\s*5|law\s*7|law\s*148|law\s*151|law\s*152|law\s*153|white\s*list|settlement)/i.test(
      text
    )
  ) {
    patch.requestedTopic = 'law5_or_instructions';
  } else if (/(رقم\s*نموذج\s*الإقرار|نموذج\s*الإقرار|الإقرار\s*السنوي|return\s*form)/i.test(text)) {
    patch.requestedTopic = 'return_form';
  } else if (hasActivitySplittingSignals) {
    patch.requestedTopic = 'activity_splitting';
    patch.activitySplittingMentioned = true;
  } else if (
    /(المادة\s*11|المادة\s*12|ربع\s*سنوي|كل\s*(3|ثلاثة)\s*أشهر|إقرار\s*(?:ضريبة\s*)?القيمة\s*المضافة|التسوية\s*السنوية|إقرار\s*المرتبات|مواعيد\s*الفحص|فحص\s*بعد\s*(5|خمس)\s*سنوات|الخصم\s*والتحصيل|الدفعات\s*المقدمة|رصيد\s*دائن|رد\s*الضريبة|قانون\s*149|quarterly\s*vat|payroll\s*reconciliation|5.?year\s*audit|withholding|advance\s*payment|vat\s*refund)/i.test(
      text
    )
  ) {
    patch.requestedTopic = 'procedural_facilitations';
  } else if (
    /(سفريات|خصم\s*مصاريف|مصاريف\s*السفر|بونص|مرتبات|إيجار|ضريبة\s*قيمة\s*مضافة|قيمة\s*مضافة|جمارك|travel\s*expense|deduct\s*expense)/i.test(
      text
    )
  ) {
    patch.requestedTopic = 'out_of_scope';
  } else if (
    patch.concentratedClientCount !== undefined ||
    /(استشارات.*عميل|90%.*عميل)/i.test(text)
  ) {
    patch.requestedTopic = 'consulting_exception';
  } else if (/(عدول|أخرج من النظام|انسحاب|إلغاء الاستفادة|opt.?out|withdraw)/i.test(text)) {
    patch.requestedTopic = 'opt_out';
  } else if (/(دفاتر|سجلات|أمسك إيه|المادة\s*13|bookkeeping|ledgers|records)/i.test(text)) {
    patch.requestedTopic = 'bookkeeping';
  } else if (
    /(دمغة|رسم\s*تنمية|توثيق|شهر|المادة\s*7|المادة\s*8|المادة\s*9|أرباح\s*رأسمالية|توزيعات\s*الأرباح|stamp\s*duty|article\s*7|capital\s*gains|dividends|exempt)/i.test(
      text
    )
  ) {
    patch.requestedTopic = 'exemptions';
  } else if (/(أنضم|انضمام|أشترك|طلب الاستفادة|join|enroll|how to apply)/i.test(text)) {
    patch.requestedTopic = 'joining_regime';
  } else if (/(معيار|المادة\s*\(?2\)?(?!\d)|تحديد حجم الأعمال)/i.test(text)) {
    patch.requestedTopic = 'turnover_criterion';
  } else if (
    (patch.annualTurnover && patch.annualTurnover > 20_000_000) ||
    /(تجاوز.*20|أكتر من 20|exceed.*20)/i.test(text)
  ) {
    patch.requestedTopic = 'turnover_exceedance';
  } else if (
    /(أدفع كام|كام الضريبة|احسب|حساب الضريبة|شريحة|مبيعاتي|حجم أعمالي|tax rate|how much tax|calculate)/i.test(
      text
    )
  ) {
    patch.requestedTopic = 'tax_calculation';
  } else if (!prevFacts.requestedTopic) {
    patch.requestedTopic = 'general_inquiry';
  }

  return patch;
}

/**
 * Detects ALL distinct legal topics requested inside a compound inquiry
 * so no sub-question is dropped or replaced.
 */
export function detectAllRequestedTopics(userMessage: string): RequestedTopic[] {
  const t = userMessage.toLowerCase();
  const topics: RequestedTopic[] = [];

  if (
    /(قانون\s*5|القانون\s*5|قانون\s*7|القانون\s*7|قانون\s*148|قانون\s*151|قانون\s*152|قانون\s*153|تسوية\s*الأوضاع|إنهاء\s*المنازعات|تعليمات\s*(17|25|8)|القائمة\s*البيضاء|كروت\s*التميز)/i.test(
      t
    )
  ) {
    topics.push('law5_or_instructions');
  }
  if (/(رقم\s*نموذج\s*الإقرار|نموذج\s*الإقرار\s*السنوي|return\s*form)/i.test(t)) {
    topics.push('return_form');
  }
  if (
    /(تجزئة|تقسيم\s*النشاط|المادة\s*\(?4\)?\s*(?:بند|فقرة)\s*\(?2\)?|(?:ال)?مبرر\s*(?:ال)?اقتصادي|عبء\s*الإثبات|نشاطين\s*متشابهين|نفس\s*الموردين|وسيلة\s*النقل|activity\s*splitting)/i.test(
      t
    ) ||
    hasEconomicIndependenceSignals(userMessage)
  ) {
    topics.push('activity_splitting');
  }
  if (/(استشارات.*(?:عميل|شخص)|90%.*عميل)/i.test(t)) {
    topics.push('consulting_exception');
  }
  if (/(تجاوز.*20|أكتر من 20|تخطى.*20|exceed.*20)/i.test(t)) {
    topics.push('turnover_exceedance');
  }
  if (
    /(أدفع كام|كام الضريبة|احسب|حساب الضريبة|شرائح الضريبة|شريحة الضريبة|نسبة الضريبة|مبيعاتي\s*\d|حجم أعمالي\s*\d|tax rate|how much tax|calculate)/i.test(
      t
    )
  ) {
    topics.push('tax_calculation');
  }
  if (/(أنضم|انضمام|أشترك|طلب الاستفادة|نموذج\s*1\/10|join|enroll)/i.test(t)) {
    topics.push('joining_regime');
  }
  if (
    /(دمغة|رسم\s*تنمية|توثيق|شهر\s*عقاري|أرباح\s*رأسمالية|توزيعات\s*الأرباح|المادة\s*7|المادة\s*8|المادة\s*9|stamp\s*duty|exempt)/i.test(
      t
    )
  ) {
    topics.push('exemptions');
  }
  if (/(دفاتر|سجلات|أمسك إيه|المادة\s*13|bookkeeping|records|ledgers)/i.test(t)) {
    topics.push('bookkeeping');
  }
  if (/(عدول|أخرج من النظام|انسحاب|إلغاء الاستفادة|5\s*سنوات|خمس\s*سنوات|opt.?out|withdraw)/i.test(t)) {
    if (!/(تجاوز|فحص)/i.test(t) || /(عدول|انسحاب|أخرج|opt.?out)/i.test(t)) {
      topics.push('opt_out');
    }
  }
  if (
    /(المادة\s*11|المادة\s*12|ربع\s*سنوي|إقرار\s*(?:ضريبة\s*)?القيمة\s*المضافة|التسوية\s*السنوية|إقرار\s*المرتبات|مواعيد\s*الفحص|الخصم\s*والتحصيل|الدفعات\s*المقدمة|رصيد\s*دائن|رد\s*الضريبة)/i.test(
      t
    )
  ) {
    topics.push('procedural_facilitations');
  }
  if (/(معيار|المادة\s*\(?2\)?(?!\d)|تحديد\s*حجم\s*الأعمال)/i.test(t)) {
    topics.push('turnover_criterion');
  }
  if (/(سفريات|خصم\s*مصاريف|مصاريف\s*السفر|جمارك|travel\s*expense|deduct\s*expense)/i.test(t)) {
    topics.push('out_of_scope');
  }

  return Array.from(new Set(topics));
}

function verifyEvaluationConsistency(
  facts: CaseFacts,
  output: RuleEvaluationOutput
): RuleEvaluationOutput {
  const issues: string[] = [];

  // Invariant 1: Never label as ABSTAIN_OUT_OF_SCOPE when a valid Law 6 rule (except SOURCE-001) is matched
  if (
    output.decision === 'ABSTAIN_OUT_OF_SCOPE' &&
    output.matchedRuleIds.some((id) => id !== 'SOURCE-001' && id !== 'TAX-001')
  ) {
    issues.push('تعديل التصنيف إلى مغطى جزئيًا لتوافر قاعدة قانونية معتمدة');
    output.decision = 'PARTIALLY_COVERED';
    output.coverageStatusAr = 'مغطى جزئيًا';
  }

  // Invariant 2: Ensure citations match matchedRuleIds
  if (output.matchedRuleIds.length > 0 && output.citations.length === 0) {
    output.citations = output.matchedRuleIds.map((id) => getRuleMeta(id));
  }

  // Invariant 3: Scrub any accidental PII in output summaries
  output.resultSummaryAr = redactSensitivePII(output.resultSummaryAr).cleanText;
  output.explanationAr = redactSensitivePII(output.explanationAr).cleanText;

  // Invariant 4: Attach default coverageStatusAr
  if (!output.coverageStatusAr) {
    if (output.decision === 'ANSWERED') output.coverageStatusAr = 'مغطى بالكامل';
    else if (output.decision === 'PARTIALLY_COVERED' || output.decision === 'NEED_DATA')
      output.coverageStatusAr = 'مغطى جزئيًا';
    else if (output.decision === 'ABSTAIN_CONFLICT') output.coverageStatusAr = 'معلق لتعارض';
    else if (output.decision === 'ABSTAIN_OUT_OF_SCOPE') output.coverageStatusAr = 'خارج النطاق';
    else output.coverageStatusAr = 'مغطى جزئيًا';
  }

  // Invariant 5: Ensure activity_splitting / economic_independence never drops burden of proof
  if (
    (facts.requestedTopic === 'activity_splitting' ||
      output.economicIndependenceAnalysis?.triggered) &&
    output.matchedRuleIds.includes('EXCL-002') &&
    !output.burdenOfProofAr
  ) {
    issues.push('إضافة نص عبء الإثبات');
    output.burdenOfProofAr =
      'يقع عبء الإثبات على مصلحة الضرائب المصرية بصريح نص المادة (4) بند (2) من القانون 6 لسنة 2025.';
  }

  if (
    output.economicIndependenceAnalysis?.triggered &&
    output.decision === 'ABSTAIN_OUT_OF_SCOPE'
  ) {
    issues.push('تصحيح تصنيف الاستقلال الاقتصادي إلى مغطى جزئيًا');
    output.decision = 'PARTIALLY_COVERED';
    output.coverageStatusAr = 'مغطى جزئيًا';
  }

  output.verificationCheck = {
    passed: issues.length === 0,
    notesAr:
      issues.length === 0
        ? 'تم التحقق من تطابق السؤال والوقائع والسند القانوني والنتيجة دون إضافة معلومات غير مسندة.'
        : `تم التصحيح التلقائي للاتساق: ${issues.join('، ')}`,
  };

  return output;
}

export interface EvaluateTaxCaseOptions {
  userMessage?: string;
  prevFacts?: CaseFacts;
  contradiction?: ContradictionReport | null;
  hypotheticalIsolated?: boolean;
  extraTopics?: RequestedTopic[];
}

/**
 * Core Deterministic Rule Engine (No LLM logic allowed here).
 * Evaluates merged CaseFacts against Law 6/2025 and Decree 420/2025 rules.
 */
export function evaluateTaxCase(
  facts: CaseFacts,
  language: LanguageCode = 'ar',
  options?: EvaluateTaxCaseOptions
): RuleEvaluationOutput {
  const userMessage = options?.userMessage ?? '';
  const prevFacts = options?.prevFacts;
  const contradiction = options?.contradiction ?? null;
  const hypotheticalIsolated = Boolean(options?.hypotheticalIsolated);

  // Detect compound cross-topic queries (Rule 2 of Request 1)
  const detectedTopics =
    options?.extraTopics && options.extraTopics.length > 0
      ? options.extraTopics
      : userMessage
        ? detectAllRequestedTopics(userMessage)
        : [];

  if (detectedTopics.length >= 2 && !contradiction?.detected) {
    return verifyEvaluationConsistency(
      facts,
      evaluateCompoundTopics({
        topics: detectedTopics,
        facts,
        prevFacts,
        language,
        userMessage,
        hypotheticalIsolated,
      })
    );
  }

  const singleResult = evaluateSingleTopicCase(facts, language, {
    userMessage,
    prevFacts,
    contradiction,
    hypotheticalIsolated,
  });

  return verifyEvaluationConsistency(facts, singleResult);
}

function getTopicSubQuestionLabel(topic: RequestedTopic, lang: LanguageCode): string {
  const labelsAr: Record<RequestedTopic, string> = {
    tax_calculation: 'حساب الضريبة النسبية وفق حجم الأعمال (المادة 10)',
    joining_regime: 'شروط ونموذج الانضمام للنظام المبسط (المادتان 1 و3 وقرار 420)',
    exemptions: 'الإعفاءات من الدمغة ورسم التنمية والتوثيق والأرباح الرأسمالية وتوزيعات الأرباح (المواد 7–9)',
    bookkeeping: 'السجلات والدفاتر المبسطة المطلوبة (المادة 13 وقرار 420)',
    return_form: 'رقم نموذج الإقرار الضريبي السنوي',
    opt_out: 'مدة الالتزام وضوابط العدول عن النظام المبسط (المادة 5)',
    turnover_exceedance: 'حكم تجاوز حد الـ 20 مليون جنيه (المادة 10 فقرة 2)',
    activity_splitting: 'تجزئة النشاط وعبء الإثبات والمبرر الاقتصادي (المادة 4 بند 2)',
    consulting_exception: 'الاستشارات المهنية المركزة وإمكانية الاستثناء الوزاري (المادة 4 بند 1)',
    procedural_facilitations: 'التيسيرات الإجرائية للقيمة المضافة والمرتبات والفحص (المادتان 11 و12)',
    law5_or_instructions: 'أحكام القوانين الأخرى أو التعليمات خارج القانون 6',
    turnover_criterion: 'معيار تحديد حجم الأعمال السنوي (المادة 2)',
    out_of_scope: 'مسألة خارج نطاق النظام الضريبي المبسط',
    general_inquiry: 'الاستفسار العام حول النظام المبسط',
  };
  const labelsEn: Record<RequestedTopic, string> = {
    tax_calculation: 'Simplified Tax Calculation (Art. 10)',
    joining_regime: 'Joining Conditions & Form (Arts. 1 & 3, Decree 420)',
    exemptions: 'Tax & Fee Exemptions (Arts. 7–9)',
    bookkeeping: 'Exclusive Simplified Bookkeeping Records (Art. 13)',
    return_form: 'Annual Tax Return Form Number',
    opt_out: '5-Year Opt-Out Lock-In Rule (Art. 5)',
    turnover_exceedance: 'Turnover Exceeding EGP 20M (Art. 10)',
    activity_splitting: 'Activity Splitting & Burden of Proof (Art. 4(2))',
    consulting_exception: 'Concentrated Consulting & Ministerial Exception (Art. 4(1))',
    procedural_facilitations: 'Procedural Facilitations & Filing Schedules (Arts. 11–12)',
    law5_or_instructions: 'Other Laws / Executive Instructions Outside Law 6',
    turnover_criterion: 'Turnover Determination Criteria (Art. 2)',
    out_of_scope: 'Matter Outside Simplified Tax Regime Scope',
    general_inquiry: 'General Simplified Regime Inquiry',
  };
  return lang === 'en' ? labelsEn[topic] : labelsAr[topic];
}

function evaluateCompoundTopics(params: {
  topics: RequestedTopic[];
  facts: CaseFacts;
  prevFacts?: CaseFacts;
  language: LanguageCode;
  userMessage: string;
  hypotheticalIsolated: boolean;
}): RuleEvaluationOutput {
  const { topics, facts, prevFacts, language, userMessage, hypotheticalIsolated } = params;
  const subEvaluations = topics.map((t) => ({
    topic: t,
    eval: evaluateSingleTopicCase(
      { ...facts, requestedTopic: t },
      language,
      { userMessage, prevFacts, hypotheticalIsolated }
    ),
  }));

  const subQuestionAnswers: SubQuestionAnswer[] = [];
  const allRuleIds = new Set<string>();
  const citationsMap = new Map<string, LegalCitation>();
  let calculation: TaxCalculationResult | undefined;
  let optOutCalculation: OptOutCalculationResult | undefined;
  let exclusiveBookkeepingList: string[] | undefined;
  let anyReferral = false;
  let anyPartialOrNeedData = false;
  let anyCoveredAnswer = false;
  const referralReasons: string[] = [];
  const reviewPoints: string[] = [];
  const clarifyingQuestionsAr: string[] = [];
  const clarifyingQuestionsEn: string[] = [];

  for (const item of subEvaluations) {
    const ev = item.eval;
    ev.matchedRuleIds.forEach((id) => allRuleIds.add(id));
    ev.citations.forEach((c) => citationsMap.set(c.ruleId, c));
    if (ev.calculation && !calculation) calculation = ev.calculation;
    if (ev.optOutCalculation && !optOutCalculation) optOutCalculation = ev.optOutCalculation;
    if (ev.exclusiveBookkeepingList && !exclusiveBookkeepingList) {
      exclusiveBookkeepingList = ev.exclusiveBookkeepingList;
    }

    if (ev.decision === 'ANSWERED') anyCoveredAnswer = true;
    if (ev.decision === 'PARTIALLY_COVERED' || ev.decision === 'NEED_DATA') {
      anyPartialOrNeedData = true;
      if (ev.clarifyingQuestionsAr) clarifyingQuestionsAr.push(...ev.clarifyingQuestionsAr);
      if (ev.clarifyingQuestionsEn) clarifyingQuestionsEn.push(...ev.clarifyingQuestionsEn);
      ev.missingFields.forEach((mf) => {
        clarifyingQuestionsAr.push(mf.promptAr);
        clarifyingQuestionsEn.push(mf.promptEn);
      });
    }
    if (ev.needsReferral) {
      anyReferral = true;
      if (ev.abstentionReason) referralReasons.push(ev.abstentionReason);
      if (ev.legalReviewPoint) reviewPoints.push(ev.legalReviewPoint);
    }

    // If sub-evaluation itself already has granular sub-questions (like Art 4(2)), preserve them;
    // otherwise create a clear sub-question entry for this topic.
    if (ev.subQuestionAnswers && ev.subQuestionAnswers.length > 0) {
      subQuestionAnswers.push(...ev.subQuestionAnswers);
    } else {
      const cit = ev.citations[0];
      subQuestionAnswers.push({
        id: `SQ-${item.topic}`,
        subQuestionAr: getTopicSubQuestionLabel(item.topic, 'ar'),
        subQuestionEn: getTopicSubQuestionLabel(item.topic, 'en'),
        answerAr: `${ev.resultSummaryAr} — ${ev.explanationAr}`,
        answerEn: `${ev.resultSummaryEn} — ${ev.explanationEn}`,
        ruleId: ev.matchedRuleIds[0] || 'OUT-OF-SCOPE',
        lawCitation: cit ? `${cit.lawName} — ${cit.article}` : 'خارج نطاق القانون 6 لسنة 2025',
      });
    }
  }

  // Rule 8 & 9: Never label overall response «غير مغطى» if at least one sub-question is covered by Law 6!
  const overallDecision: RuleEvaluationOutput['decision'] =
    anyReferral || anyPartialOrNeedData
      ? anyCoveredAnswer || anyPartialOrNeedData
        ? 'PARTIALLY_COVERED'
        : 'ABSTAIN_OUT_OF_SCOPE'
      : 'ANSWERED';

  const citations = Array.from(citationsMap.values());
  const firstActivityEval = subEvaluations.find((s) => s.topic === 'activity_splitting')?.eval;

  return {
    decision: overallDecision,
    matchedRuleIds: Array.from(allRuleIds),
    trustStatus: anyReferral ? 'جزئي' : anyPartialOrNeedData ? 'جزئي' : 'موثق',
    coverageStatusAr: overallDecision === 'ANSWERED' ? 'مغطى بالكامل' : 'مغطى جزئيًا',
    missingFields: [],
    resultSummaryAr:
      overallDecision === 'ANSWERED'
        ? `تمت الإجابة عن جميع النقاط (${subQuestionAnswers.length} نقاط) وربط كل نقطة بسندها القانوني في القانون 6 لسنة 2025.`
        : `مغطى جزئيًا: تمت الإجابة عن النقاط التي يغطيها القانون 6 لسنة 2025 (${subQuestionAnswers.length} نقاط)، مع بيان النقاط غير المحسومة أو التي تستلزم مراجعة مختصة.`,
    resultSummaryEn:
      overallDecision === 'ANSWERED'
        ? `All ${subQuestionAnswers.length} points answered and grounded in Law 6 of 2025.`
        : `Partially Covered: Covered points (${subQuestionAnswers.length}) have been answered with legal citations; unresolved or out-of-scope points are clearly separated.`,
    explanationAr: subQuestionAnswers
      .map((sq, idx) => `(${idx + 1}) ${sq.subQuestionAr}: ${sq.answerAr}`)
      .join('\n'),
    explanationEn: subQuestionAnswers
      .map((sq, idx) => `(${idx + 1}) ${sq.subQuestionEn}: ${sq.answerEn}`)
      .join('\n'),
    requiredActionAr:
      clarifyingQuestionsAr.length > 0
        ? `لاستكمال النقاط الناقصة: ${clarifyingQuestionsAr.join(' ')}`
        : anyReferral
          ? `تمت الإجابة عن الأجزاء المشمولة بالقانون 6، وأُحيل الجزء غير المحسوم للمختص (${referralReasons.join('؛ ')}).`
          : 'مراجعة الضوابط المرتبطة بكل بند وتطبيقها وفق المستندات الإلكترونية للمنشأة.',
    requiredActionEn:
      clarifyingQuestionsEn.length > 0
        ? `To complete unresolved points: ${clarifyingQuestionsEn.join(' ')}`
        : anyReferral
          ? 'Covered points have been answered; unresolved points were escalated for specialist review.'
          : 'Follow each statutory requirement per ETA electronic filing guidelines.',
    limitationsAr:
      'إجابة استرشادية تفصيلية لكل بند من الاستفسار المركب وليست فتوى أو رأيًا ملزمًا للمصلحة.',
    limitationsEn: 'Advisory point-by-point guidance only — not a binding tax ruling.',
    citations,
    calculation,
    optOutCalculation,
    exclusiveBookkeepingList,
    subQuestionAnswers,
    detectedIntents: ['compound_inquiry'],
    legalLayers: firstActivityEval?.legalLayers ?? {
      explicitLegalTextAr: citations.map((c) => `${c.lawName} (${c.article})`).join(' · '),
      explicitLegalTextEn: citations.map((c) => `${c.lawName} (${c.article})`).join(' · '),
      legalInterpretationAr: 'تم تحليل كل نقطة في الاستفسار المركب استنادًا إلى القاعدة الخاصة بها دون خلط أو دمج تعسفي.',
      legalInterpretationEn: 'Each sub-question in the compound inquiry was evaluated against its dedicated statutory rule.',
      factApplicationAr: subQuestionAnswers.map((s) => s.answerAr).join(' | '),
      factApplicationEn: subQuestionAnswers.map((s) => s.answerEn).join(' | '),
      unresolvedOrMissingAr:
        clarifyingQuestionsAr.join(' · ') ||
        (anyReferral ? referralReasons.join(' · ') : 'لا توجد وقائع ناقصة جوهرية في البنود المجاب عنها.'),
      unresolvedOrMissingEn:
        clarifyingQuestionsEn.join(' · ') ||
        (anyReferral ? referralReasons.join(' · ') : 'No material missing facts on answered points.'),
    },
    burdenOfProofAr: firstActivityEval?.burdenOfProofAr,
    burdenOfProofEn: firstActivityEval?.burdenOfProofEn,
    advisoryIndicatorsNoticeAr: firstActivityEval?.advisoryIndicatorsNoticeAr,
    advisoryIndicatorsNoticeEn: firstActivityEval?.advisoryIndicatorsNoticeEn,
    clarifyingQuestionsAr: Array.from(new Set(clarifyingQuestionsAr)),
    clarifyingQuestionsEn: Array.from(new Set(clarifyingQuestionsEn)),
    economicIndependenceAnalysis: firstActivityEval?.economicIndependenceAnalysis,
    hypotheticalIsolated,
    needsReferral: anyReferral,
    abstentionReason: referralReasons.join('؛ ') || undefined,
    legalReviewPoint: reviewPoints.join('؛ ') || undefined,
  };
}

function evaluateSingleTopicCase(
  facts: CaseFacts,
  language: LanguageCode = 'ar',
  options?: {
    userMessage?: string;
    prevFacts?: CaseFacts;
    contradiction?: ContradictionReport | null;
    hypotheticalIsolated?: boolean;
  }
): RuleEvaluationOutput {
  const topic = facts.requestedTopic ?? 'general_inquiry';
  const userMessage = options?.userMessage ?? '';
  const prevFacts = options?.prevFacts;
  const contradiction = options?.contradiction ?? null;
  const hypotheticalIsolated = Boolean(options?.hypotheticalIsolated);

  // 0. If user input has an explicit factual contradiction on non-activity-splitting topics, pause and ask targeted clarification (Rule 7 of Request 2)
  if (contradiction?.detected && topic !== 'activity_splitting') {
    const fallbackRuleId =
      topic === 'tax_calculation' || topic === 'turnover_exceedance' ? 'TAX-001' : 'JOIN-001';
    return {
      decision: 'PARTIALLY_COVERED',
      matchedRuleIds: [fallbackRuleId],
      trustStatus: 'جزئي',
      coverageStatusAr: 'مغطى جزئيًا',
      missingFields: [],
      resultSummaryAr:
        'توقّف للاستيضاح (تعارض في البيانات): رُصدت عبارات متعارضة في وقائع الحالة، ويُرجى حسمها قبل إصدار النتيجة النهائية.',
      resultSummaryEn:
        'Clarification Required (Factual Contradiction): Conflicting statements were detected in case facts before issuing a final result.',
      explanationAr: `رُصد التعارض التالي: ${contradiction.conflictingStatementsAr.join(' | ')}`,
      explanationEn: `Detected contradiction: ${contradiction.conflictingStatementsEn.join(' | ')}`,
      requiredActionAr: contradiction.clarifyingQuestionAr,
      requiredActionEn: contradiction.clarifyingQuestionEn,
      limitationsAr: 'لا يصدر تقدير ضريبي نهائي عند تعارض الوقائع الأساسية قبل تأكيد الممول.',
      limitationsEn: 'No final tax estimate issued when core facts conflict.',
      citations: [getRuleMeta(fallbackRuleId)],
      contradiction,
      clarifyingQuestionsAr: [contradiction.clarifyingQuestionAr],
      clarifyingQuestionsEn: [contradiction.clarifyingQuestionEn],
      detectedIntents: ['contradiction_detection'],
      legalLayers: {
        explicitLegalTextAr:
          'القانون رقم 6 لسنة 2025 — تشترط قواعد التقييم ثبات وصحة رقم الأعمال وحالة التسجيل وفق المادة (2) والمادة (10).',
        explicitLegalTextEn:
          'Law 6/2025 Articles 2 & 10 require verified turnover and registration facts.',
        legalInterpretationAr: 'عند تعارض الوقائع المصرح بها لا يجوز الترجيح أو افتراض أحد الرقمين دون تأكيد.',
        legalInterpretationEn: 'Conflicting stated facts cannot be guessed or resolved automatically.',
        factApplicationAr: contradiction.conflictingStatementsAr.join(' | '),
        factApplicationEn: contradiction.conflictingStatementsEn.join(' | '),
        unresolvedOrMissingAr: contradiction.clarifyingQuestionAr,
        unresolvedOrMissingEn: contradiction.clarifyingQuestionEn,
      },
      hypotheticalIsolated,
      needsReferral: false,
    };
  }

  // 1. Check EXCL-001: Concentrated consulting >= 90% for 1-2 clients -> NEVER auto-reject, ESCALATE
  if (
    topic === 'consulting_exception' ||
    ((facts.concentratedConsultingPercent ?? 0) >= 90 &&
      (facts.concentratedClientCount ?? 99) <= 2)
  ) {
    return {
      decision: 'ESCALATE_REVIEW',
      matchedRuleIds: ['EXCL-001'],
      trustStatus: 'جزئي',
      coverageStatusAr: 'مغطى جزئيًا',
      missingFields: [],
      resultSummaryAr:
        'إحالة للمراجعة المختصة: استشارات مهنية مركزة لعميل أو عميلين قد تستحق استثناءً من وزير المالية.',
      resultSummaryEn:
        'Escalated for Specialist Review: Concentrated professional consulting (1-2 clients) may qualify for a Ministerial exception.',
      explanationAr:
        'تنص المادة (4) بند (1) على عدم سريان القانون على أنشطة الاستشارات المهنية التي يتحقق 90% على الأقل من حجم أعمالها السنوي من تقديم استشارات لشخص أو شخصين؛ غير أن الفقرة الأخيرة من المادة (4) تجيز بقرار من وزير المالية استثناء بعض الأنشطة، لذا لا يرفض النظام الطلب آليًا بل يحيله لمراجعة المختص.',
      explanationEn:
        'Article 4(1) excludes consulting deriving ≥ 90% of turnover from 1–2 clients, while the final paragraph authorizes the Minister of Finance to exempt specific activities; therefore the system never auto-rejects and escalates for specialist review.',
      requiredActionAr:
        'تم إنشاء بطاقة إحالة آلية للموظف المختص بمصلحة الضرائب لمراجعة طبيعة العقود والنظر في إمكانية تطبيق قرار الاستثناء.',
      requiredActionEn:
        'An automated referral card has been opened for a tax officer to review contract concentration and potential Ministerial exception eligibility.',
      limitationsAr:
        'قاعدة استرشادية موثقة المصدر حتى اعتماد المختص. البت النهائي في الاستثناء معقود بقرار وزير المالية والمراجعة البشرية.',
      limitationsEn:
        'Advisory guidance pending officer review. Final exception determination rests with the Minister of Finance.',
      citations: [getRuleMeta('EXCL-001')],
      legalLayers: {
        explicitLegalTextAr:
          'المادة (4) بند (1) والفقرة الأخيرة من القانون 6 لسنة 2025: لا تسري أحكام القانون على أنشطة الاستشارات المهنية التي يتحقق 90% على الأقل من حجم أعمالها السنوي من شخص أو شخصين، ويجوز بقرار من وزير المالية استثناء بعض الأنشطة.',
        explicitLegalTextEn:
          'Article 4(1) & final paragraph of Law 6/2025 exclude ≥90% consulting for 1–2 clients unless exempted by Ministerial Decree.',
        legalInterpretationAr:
          'النص يجمع بين قاعدة استبعاد (≥90% لعميل أو عميلين) ورخصة استثناء بيد وزير المالية، ما يمنع الرفض الآلي.',
        legalInterpretationEn:
          'Combines a concentration threshold with Ministerial exception authority, prohibiting automatic rejection.',
        factApplicationAr: `الوقائع المذكورة تتضمن نشاط استشارات مهنية${facts.concentratedClientCount ? ` مع عدد (${facts.concentratedClientCount}) عميل/عملاء` : ''}${facts.concentratedConsultingPercent ? ` بنسبة تركيز (${facts.concentratedConsultingPercent}%)` : ''}.`,
        factApplicationEn: 'Stated facts involve concentrated professional consulting.',
        unresolvedOrMissingAr: 'مدى صدور أو انطباق قرار استثناء من وزير المالية على طبيعة النشاط الاستشاري المحدد.',
        unresolvedOrMissingEn: 'Whether a Ministerial exception applies to the specific consulting activity.',
      },
      hypotheticalIsolated,
      legalReviewPoint: 'تقييم مدى انطباق الاستبعاد المهني (90%+ لعميل أو عميلين) وإمكانية الاستثناء الوزاري (EXCL-001).',
      needsReferral: true,
    };
  }

  // 2. Check EXCL-002: Activity splitting & Economic Independence -> Dedicated analyzer
  if (topic === 'activity_splitting' || facts.activitySplittingMentioned) {
    return evaluateActivitySplittingCase({
      userMessage,
      facts,
      prevFacts,
      citation: getRuleMeta('EXCL-002'),
      language,
      contradiction,
      hypotheticalIsolated,
    });
  }

  // 3. Check RET-001: Annual return form number conflict (Decree 420 Form 20 vs Visual Guide Form 3)
  if (topic === 'return_form') {
    return {
      decision: 'ABSTAIN_CONFLICT',
      matchedRuleIds: ['RET-001'],
      trustStatus: 'معلّق',
      missingFields: [],
      resultSummaryAr: MANDATORY_ABSTENTION_AR,
      resultSummaryEn: MANDATORY_ABSTENTION_EN,
      explanationAr:
        'رُصد تعارض موثق بين مصدرين معتمدين حول رقم نموذج الإقرار الضريبي السنوي: يذكر قرار وزير المالية 420 لسنة 2025 نموذج (20 إقرارات)، بينما يظهر الدليل المصوّر نموذج (3 إقرارات). وبموجب المبدأ الحاكم، يمتنع النظام عن الترجيح أو الافتراض.',
      explanationEn:
        'A documented source conflict prevents an automated answer: Ministerial Decree 420/2025 refers to Form (20 Returns) while the illustrated guide displays Form (3 Returns). The system abstains rather than guessing.',
      requiredActionAr: 'تمت إحالة الاستفسار فورًا إلى الموظف المختص لتأكيد رقم النموذج المعمول به حاليًا.',
      requiredActionEn: 'Your inquiry has been escalated to a tax officer to confirm the currently active return form.',
      limitationsAr: 'حكم معلّق بسبب تعارض المصادر المعتمدة (RET-001).',
      limitationsEn: 'Suspended due to conflicting approved sources (RET-001).',
      citations: [getRuleMeta('RET-001')],
      abstentionReason: 'تعارض بين قرار 420 لسنة 2025 (نموذج 20 إقرارات) والدليل المصوّر (نموذج 3 إقرارات).',
      legalReviewPoint: 'حسم رقم نموذج الإقرار الضريبي السنوي المعتمد للنظام المبسط (RET-001).',
      needsReferral: true,
    };
  }

  // 4. Check SOURCE-001: Law 5 / Laws 148, 151, 152 of 2026 / Instructions 17, 25 (2025), 8 (2026) -> Out of scope + Escalate
  if (topic === 'law5_or_instructions') {
    return {
      decision: 'ABSTAIN_OUT_OF_SCOPE',
      matchedRuleIds: ['SOURCE-001'],
      trustStatus: 'معلّق',
      missingFields: [],
      resultSummaryAr: MANDATORY_ABSTENTION_AR,
      resultSummaryEn: MANDATORY_ABSTENTION_EN,
      explanationAr:
        'نطاق هذه المنصة يقتصر حصرًا على النظام الضريبي المبسط (القانون رقم 6 لسنة 2025 الساري من 1 مارس 2025 وقرار وزير المالية رقم 420 لسنة 2025). أما القانون رقم 5 لسنة 2025 (تسوية الأوضاع)، والتعليمات التنفيذية 17 و25 لسنة 2025 و8 لسنة 2026، والقوانين 148 و151 و152 لسنة 2026 فتقع خارج النظام الضريبي المبسط ولا تُطبَّق تلقائيًا داخل هذا النطاق.',
      explanationEn:
        'This platform exclusively covers the simplified tax regime (Law 6 of 2025 & Decree 420 of 2025). Law 5 of 2025 (tax settlement), Laws 148/151/152 of 2026, and Instructions 17/2025, 25/2025, and 8/2026 fall outside the simplified regime scope.',
      requiredActionAr: 'سيتم إحالة استفسارك إلى الموظف المختص للتعامل مع القانون أو التعليمات المشار إليها.',
      requiredActionEn: 'Your inquiry is escalated to a specialized officer for guidance outside Law 6.',
      limitationsAr: 'خارج نطاق النظام الضريبي المبسط (القانون 6 لسنة 2025).',
      limitationsEn: 'Out of scope of Law 6 of 2025.',
      citations: [getRuleMeta('SOURCE-001')],
      abstentionReason: 'استفسار خارج النطاق (القانون 5 / قوانين 148، 151، 152 لسنة 2026 / تعليمات تنفيذية).',
      legalReviewPoint: 'توجيه الممول بشأن القوانين خارج نطاق التبسيط أو التعليمات التنفيذية (SOURCE-001).',
      needsReferral: true,
    };
  }

  // 5. Check Out-of-scope questions (e.g., deducting travel expenses)
  if (topic === 'out_of_scope') {
    return {
      decision: 'ABSTAIN_OUT_OF_SCOPE',
      matchedRuleIds: [],
      trustStatus: 'معلّق',
      missingFields: [],
      resultSummaryAr: MANDATORY_ABSTENTION_AR,
      resultSummaryEn: MANDATORY_ABSTENTION_EN,
      explanationAr:
        'لا توجد قاعدة موثقة ضمن القانون 6 لسنة 2025 وقرار 420 لسنة 2025 تجيز خصم مصاريف السفريات أو المصروفات التشغيلية التفصيلية، علمًا بأن ضريبة النظام المبسط تُحسب كنسبة قطعية على حجم الأعمال السنوي وليس صافي الربح.',
      explanationEn:
        'No documented rule under Law 6/2025 or Decree 420/2025 covers deducting travel or operating expenses; simplified tax is levied on gross annual turnover rather than net profit.',
      requiredActionAr: 'تم تسجيل الاستفسار وإحالته للموظف المختص لمراجعته والرد عليك.',
      requiredActionEn: 'Your question has been logged and escalated to a tax officer.',
      limitationsAr: 'لا سند في قواعد النظام الضريبي المبسط المعتمدة.',
      limitationsEn: 'No direct legal grounding in the approved simplified regime rules.',
      citations: [getRuleMeta('TAX-001')],
      abstentionReason: 'لا سند قانوني يغطي الحالة ضمن قواعد القانون 6 وقرار 420.',
      legalReviewPoint: 'مراجعة استفسار الممول بشأن خصم المصروفات أو موضوع خارج نطاق التبسيط.',
      needsReferral: true,
    };
  }

  // 6. Check Turnover Exceedance (> 20M EGP) or TAX-002
  if (
    topic === 'turnover_exceedance' ||
    (facts.annualTurnover !== null && facts.annualTurnover > 20_000_000)
  ) {
    if (facts.annualTurnover === null) {
      if (facts.missingFieldPromptCount >= 2) {
        return buildEscalationForInsufficientData('لم يتوافر رقم الأعمال السنوي بعد سؤالين استيضاحيين.');
      }
      return {
        decision: 'NEED_DATA',
        matchedRuleIds: ['TAX-002'],
        trustStatus: 'جزئي',
        coverageStatusAr: 'مغطى جزئيًا',
        missingFields: [
          {
            field: 'annualTurnover',
            labelAr: 'حجم الأعمال السنوي (بالجنيه)',
            labelEn: 'Annual Turnover (EGP)',
            promptAr: 'ما هو إجمالي حجم أعمالك السنوي المتوقع أو الفعلي بالجنيه المصري؟',
            promptEn: 'What is your annual business turnover in EGP?',
          },
        ],
        resultSummaryAr: 'مغطى جزئيًا — بيانات لازمة مطلوبة: يُرجى تحديد حجم الأعمال السنوي بالجنيه.',
        resultSummaryEn: 'Partially Covered — Additional Information Required: Please specify your annual turnover in EGP.',
        explanationAr: 'لتطبيق قاعدة تجاوز حد الـ 20 مليون جنيه (TAX-002)، يلزم معرفة رقم الأعمال السنوي أولاً.',
        explanationEn: 'To apply the 20M threshold exceedance rule (TAX-002), annual turnover is required.',
        requiredActionAr: 'أدخل قيمة حجم الأعمال السنوي فقط لاستكمال التقييم.',
        requiredActionEn: 'Please provide your annual turnover figure.',
        limitationsAr: 'لا يصدر حكم ضريبي قبل استيفاء البيانات اللازمة.',
        limitationsEn: 'No ruling issued before required facts are collected.',
        citations: [getRuleMeta('TAX-002')],
        legalLayers: {
          explicitLegalTextAr:
            'المادة (10) فقرة (2) من القانون 6 لسنة 2025: حال تجاوز 20 مليون جنيه بنسبة ≤ 20% ولمرة واحدة خلال 5 سنوات يستمر المشروع بسعر 1.5%، وإلا تنتهي الاستفادة من السنة التالية.',
          explicitLegalTextEn: 'Law 6/2025 Art. 10(2): Exceeding EGP 20M by ≤ 20% once in 5 years continues at 1.5%.',
          legalInterpretationAr: 'تطبيق القاعدة يتوقف على نسبة التجاوز مقارنة بحد الـ 20 مليون وشرط عدم التكرار.',
          legalInterpretationEn: 'Rule application depends on percentage exceedance above EGP 20M and non-repetition.',
          factApplicationAr: 'لم يرد رقم حجم الأعمال السنوي الفعلي في الوقائع المتاحة بعد.',
          factApplicationEn: 'Actual annual turnover figure has not yet been provided.',
          unresolvedOrMissingAr: 'قيمة حجم الأعمال السنوي بالجنيه المصري.',
          unresolvedOrMissingEn: 'Annual business turnover in EGP.',
        },
        hypotheticalIsolated,
        needsReferral: false,
      };
    }

    const exceedance = evaluateTurnoverExceedance(
      facts.annualTurnover,
      facts.isFirstExceedanceIn5Years
    );

    if (exceedance.status === 'need_first_time_clarification') {
      if (facts.missingFieldPromptCount >= 2) {
        return buildEscalationForInsufficientData(
          `تجاوز رقم الأعمال حد 20 مليون جنيه بنسبة ${exceedance.exceedancePercent}% دون استيفاء ما إذا كان التجاوز للمرة الأولى خلال 5 سنوات.`
        );
      }
      return {
        decision: 'NEED_DATA',
        matchedRuleIds: ['TAX-002'],
        trustStatus: 'جزئي',
        coverageStatusAr: 'مغطى جزئيًا',
        missingFields: [
          {
            field: 'isFirstExceedanceIn5Years',
            labelAr: 'هل هذا التجاوز هو الأول خلال 5 سنوات؟',
            labelEn: 'Is this the first exceedance within 5 years?',
            promptAr: `حجم أعمالك (${facts.annualTurnover.toLocaleString('en-US')} جنيه) يتجاوز حد الـ 20 مليون بنسبة ${exceedance.exceedancePercent}% (وهي ≤ 20%). هل هذه هي المرة الأولى التي تتجاوز فيها هذا الحد خلال 5 سنوات؟`,
            promptEn: `Your turnover (${facts.annualTurnover.toLocaleString('en-US')} EGP) exceeds EGP 20M by ${exceedance.exceedancePercent}% (≤ 20%). Is this the first occurrence within 5 years?`,
          },
        ],
        resultSummaryAr: `مغطى جزئيًا — نسبة التجاوز ${exceedance.exceedancePercent}% (≤ 20%)، ويلزم بيان واحد قبل إصدار الحكم.`,
        resultSummaryEn: `Partially Covered — Exceedance is ${exceedance.exceedancePercent}% (≤ 20%); one clarification needed before issuing guidance.`,
        explanationAr:
          'وفق القاعدة (TAX-002): إذا لم تتجاوز نسبة الزيادة عن 20 مليون جنيه حد 20%، فإن استمرار الممول في النظام المبسط بشريحة 1.5% يتوقف على كونها المرة الأولى خلال 5 سنوات.',
        explanationEn:
          'Under TAX-002, when turnover exceeds EGP 20M by ≤ 20%, continuation at the 1.5% rate depends on whether this is the first occurrence in 5 years.',
        requiredActionAr: 'أجب بنعم (أول مرة خلال 5 سنوات) أو لا (تكرر التجاوز).',
        requiredActionEn: 'Please specify whether this is the first exceedance in 5 years.',
        limitationsAr: 'تقدير معلق لحين تأكيد شرط عدم التكرار خلال 5 سنوات.',
        limitationsEn: 'Pending confirmation of first-time exceedance within 5 years.',
        citations: [getRuleMeta('TAX-002')],
        legalLayers: {
          explicitLegalTextAr:
            'المادة (10) فقرة (2) من القانون 6 لسنة 2025: يستمر المشروع بسعر 1.5% إذا لم يجاوز التجاوز 20% ولمرة واحدة خلال مدة خمس سنوات من تاريخ طلب الاستفادة.',
          explicitLegalTextEn: 'Law 6/2025 Art. 10(2): Continues at 1.5% if exceedance ≤ 20% once in 5 years.',
          legalInterpretationAr: 'شرطان متلازمان للاستمرار: (أ) ألا تزيد نسبة التجاوز على 20% (بحد أقصى 24 مليون جنيه)، (ب) أن يكون التجاوز لمرة واحدة فقط خلال 5 سنوات.',
          legalInterpretationEn: 'Two cumulative conditions: exceedance ≤ 20% (max EGP 24M) and first occurrence in 5 years.',
          factApplicationAr: `تحقق شرط النسبة (${exceedance.exceedancePercent}% ≤ 20% عند حجم أعمال ${facts.annualTurnover.toLocaleString('en-US')} جنيه).`,
          factApplicationEn: `Percentage condition satisfied (${exceedance.exceedancePercent}% ≤ 20%).`,
          unresolvedOrMissingAr: 'هل هذا التجاوز هو الأول خلال مدة الـ 5 سنوات أم سبقه تجاوز آخر؟',
          unresolvedOrMissingEn: 'Whether this is the first exceedance within the 5-year period.',
        },
        hypotheticalIsolated,
        needsReferral: false,
      };
    }

    if (exceedance.status === 'continue_1_5_percent' && exceedance.calculation) {
      return {
        decision: 'ANSWERED',
        matchedRuleIds: ['TAX-002', 'TAX-001'],
        trustStatus: 'موثق',
        coverageStatusAr: 'مغطى بالكامل',
        missingFields: [],
        calculation: exceedance.calculation,
        resultSummaryAr: `تستمر الاستفادة بشريحة 1.5% — التقدير الاسترشادي غير الملزم: ${exceedance.calculation.estimatedTax.toLocaleString('en-US')} جنيه (نسبة التجاوز ${exceedance.exceedancePercent}% ≤ 20% وللمرة الأولى خلال 5 سنوات).`,
        resultSummaryEn: `Eligible to continue at 1.5% — Non-binding advisory estimate: EGP ${exceedance.calculation.estimatedTax.toLocaleString('en-US')} (exceedance ${exceedance.exceedancePercent}% ≤ 20%, first time in 5 years).`,
        explanationAr:
          'نظرًا لأن التجاوز عن حد 20 مليون جنيه جاء بنسبة ≤ 20% ولمرة واحدة خلال 5 سنوات، تستمر الاستفادة من النظام المبسط خلال هذه السنة وتُحسب الضريبة بنسبة 1.5% على حجم الأعمال.',
        explanationEn:
          'Because the exceedance over EGP 20M is ≤ 20% and occurred once within 5 years, you continue in the simplified regime at 1.5% of turnover.',
        requiredActionAr:
          'تقديم الإقرار وفق الضوابط الإلكترونية والالتزام بالسجلات المبسطة المقررة (BOOK-001) مع توثيق عدم تكرار التجاوز.',
        requiredActionEn: 'Maintain the exclusive simplified records and file electronically.',
        limitationsAr: 'هذا التقدير استرشادي غير ملزم؛ في حال تكرار التجاوز خلال 5 سنوات تنتهي الاستفادة من السنة التالية.',
        limitationsEn: 'Non-binding estimate; repeating the exceedance within 5 years ends eligibility the following year.',
        citations: [getRuleMeta('TAX-002'), getRuleMeta('TAX-001')],
        legalLayers: {
          explicitLegalTextAr: 'المادة (10) فقرة (2) وبند (1-5) من القانون 6 لسنة 2025.',
          explicitLegalTextEn: 'Law 6/2025 Art. 10(2) & (1)(5).',
          legalInterpretationAr: 'تُطبق شريحة 1.5% على إجمالي حجم الأعمال السنوي عند التجاوز ≤ 20% لمرة واحدة خلال 5 سنوات.',
          legalInterpretationEn: '1.5% applies to gross turnover when exceeding by ≤ 20% once in 5 years.',
          factApplicationAr: `حجم الأعمال (${facts.annualTurnover.toLocaleString('en-US')} جنيه) يمثل تجاوزًا بنسبة ${exceedance.exceedancePercent}% للمرة الأولى ← الضريبة المقدرة = ${exceedance.calculation.estimatedTax.toLocaleString('en-US')} جنيه.`,
          factApplicationEn: `Turnover exceeds by ${exceedance.exceedancePercent}% for the first time -> 1.5% = EGP ${exceedance.calculation.estimatedTax.toLocaleString('en-US')}.`,
          unresolvedOrMissingAr: 'لا توجد وقائع ناقصة جوهرية؛ يُراعى عدم تكرار التجاوز في السنوات المتبقية من مدة الـ 5 سنوات.',
          unresolvedOrMissingEn: 'No unresolved facts; avoid repeated exceedance in remaining lock-in years.',
        },
        hypotheticalIsolated,
        needsReferral: false,
      };
    }

    return {
      decision: 'ANSWERED',
      matchedRuleIds: ['TAX-002'],
      trustStatus: 'موثق',
      coverageStatusAr: 'مغطى بالكامل',
      missingFields: [],
      resultSummaryAr: `تنتهي الاستفادة من النظام المبسط اعتبارًا من السنة التالية (نسبة التجاوز ${exceedance.exceedancePercent}%${exceedance.exceedancePercent > 20 ? ' تتجاوز حد الـ 20%' : ' مع تكرار التجاوز خلال 5 سنوات'}).`,
      resultSummaryEn: `Simplified regime eligibility ends starting the following tax year (exceedance ${exceedance.exceedancePercent}%).`,
      explanationAr:
        exceedance.exceedancePercent > 20
          ? 'تجاوز رقم الأعمال حد 20 مليون جنيه بنسبة تزيد على 20% (أكثر من 24 مليون جنيه)، ومن ثم تنتهي الاستفادة من النظام الضريبي المبسط اعتبارًا من السنة الضريبية التالية.'
          : 'تكرر تجاوز حد 20 مليون جنيه خلال فترة 5 سنوات، ومن ثم تنتهي الاستفادة من النظام الضريبي المبسط اعتبارًا من السنة الضريبية التالية.',
      explanationEn:
        'Either the exceedance is greater than 20% or it occurred more than once within 5 years, ending eligibility from the following tax year.',
      requiredActionAr: 'الاستعداد للتحول إلى النظام الضريبي العام اعتبارًا من السنة الضريبية التالية ومراجعة المأمورية المختصة.',
      requiredActionEn: 'Prepare to transition to the standard tax regime starting the following tax year.',
      limitationsAr: 'مسودة موثقة المصدر من القانون 6 لسنة 2025 — إجابة استرشادية غير ملزمة.',
      limitationsEn: 'Advisory guidance grounded in Law 6 of 2025.',
      citations: [getRuleMeta('TAX-002')],
      legalLayers: {
        explicitLegalTextAr: 'المادة (10) فقرة (2) من القانون 6 لسنة 2025: إذا تم تجاوز نسبة 20% أو تكرار تحقق التجاوز تنتهي الاستفادة من السنة التالية.',
        explicitLegalTextEn: 'Law 6/2025 Art. 10(2): Exceeding > 20% or repeating ends eligibility from the next year.',
        legalInterpretationAr: 'زوال ميزة النظام المبسط يبدأ من السنة الضريبية التالية لسنة تحقق سبب الانتهاء.',
        legalInterpretationEn: 'Loss of simplified status takes effect from the following tax year.',
        factApplicationAr: `حجم الأعمال (${facts.annualTurnover.toLocaleString('en-US')} جنيه) يحقق نسبة تجاوز ${exceedance.exceedancePercent}%.`,
        factApplicationEn: `Turnover yields ${exceedance.exceedancePercent}% exceedance.`,
        unresolvedOrMissingAr: 'لا توجد وقائع ناقصة للحكم المبدئي؛ يتم تطبيق أحكام القوانين العامة اعتبارًا من السنة التالية.',
        unresolvedOrMissingEn: 'No missing facts; standard regime rules apply starting next year.',
      },
      hypotheticalIsolated,
      needsReferral: false,
    };
  }

  // 7. Check TAX-001: Tax Calculation
  if (
    topic === 'tax_calculation' ||
    (facts.annualTurnover !== null && topic === 'general_inquiry')
  ) {
    if (facts.annualTurnover === null) {
      if (facts.missingFieldPromptCount >= 2) {
        return buildEscalationForInsufficientData('نقص بيان حجم الأعمال السنوي بعد سؤالين.');
      }
      return {
        decision: 'NEED_DATA',
        matchedRuleIds: ['TAX-001'],
        trustStatus: 'جزئي',
        coverageStatusAr: 'مغطى جزئيًا',
        missingFields: [
          {
            field: 'annualTurnover',
            labelAr: 'حجم الأعمال السنوي (بالجنيه)',
            labelEn: 'Annual Turnover (EGP)',
            promptAr: 'لتحديد الشريحة الضريبية المبسطة وحساب الضريبة الاسترشادية، ما هو حجم أعمالك (مبيعاتك/إيراداتك) السنوي بالجنيه المصري؟',
            promptEn: 'To determine your simplified tax bracket, what is your annual turnover in EGP?',
          },
        ],
        resultSummaryAr: 'مغطى جزئيًا — بيانات ناقصة: يلزم تحديد حجم الأعمال السنوي فقط لحساب الشريحة.',
        resultSummaryEn: 'Partially Covered — Missing Data: Annual turnover is required to calculate your tax bracket.',
        explanationAr:
          'تعتمد ضريبة القانون 6 لسنة 2025 على حجم الأعمال السنوي (وليس الربح)، لذا لا يمكن إصدار رقم تقديري قبل معرفة حجم الأعمال.',
        explanationEn:
          'Law 6/2025 tax is calculated strictly on annual turnover (not net profit), so the turnover figure is required first.',
        requiredActionAr: 'أدخل إجمالي حجم أعمالك السنوي بالجنيه.',
        requiredActionEn: 'Please provide your total annual turnover in EGP.',
        limitationsAr: 'لا يصدر حكم قبل استيفاء البيان اللازم.',
        limitationsEn: 'No tax calculation issued until turnover is provided.',
        citations: [getRuleMeta('TAX-001'), getRuleMeta('CRIT-001')],
        legalLayers: {
          explicitLegalTextAr: 'المادة (10) بند (1) من القانون 6 لسنة 2025 تحدد الشرائح الخمس من 0.4% إلى 1.5% وفق حجم الأعمال السنوي.',
          explicitLegalTextEn: 'Law 6/2025 Art. 10(1) sets 5 turnover brackets from 0.4% to 1.5%.',
          legalInterpretationAr: 'تُفرض الضريبة بنسبة قطعية على إجمالي حجم الأعمال السنوي وفق المادة (2) لا على صافي الربح.',
          legalInterpretationEn: 'Flat percentage applies to gross annual turnover per Art. 2, not net profit.',
          factApplicationAr: `حالة التسجيل: ${facts.registrationStatus === 'registered' ? 'مسجل ضريبيًا' : facts.registrationStatus === 'unregistered' ? 'غير مسجل' : 'غير محددة'}، ولم يرد رقم حجم الأعمال السنوي بعد.`,
          factApplicationEn: 'Annual turnover has not been provided yet.',
          unresolvedOrMissingAr: 'قيمة حجم الأعمال السنوي (المبيعات/الإيرادات السنوية بالجنيه المصري).',
          unresolvedOrMissingEn: 'Annual turnover amount in EGP.',
        },
        hypotheticalIsolated,
        needsReferral: false,
      };
    }

    const calc = calculateTaxBracket(facts.annualTurnover);
    return {
      decision: 'ANSWERED',
      matchedRuleIds: ['TAX-001', 'CRIT-001'],
      trustStatus: 'موثق',
      coverageStatusAr: 'مغطى بالكامل',
      missingFields: [],
      calculation: calc,
      resultSummaryAr: `الشريحة المطبقة: ${calc.ratePercent}% على حجم الأعمال — الضريبة المقدرة: ${calc.estimatedTax.toLocaleString('en-US')} جنيه (${calc.label}).`,
      resultSummaryEn: `Applicable Bracket: ${calc.ratePercent}% of annual turnover — Estimated Tax: EGP ${calc.estimatedTax.toLocaleString('en-US')} (Non-binding advisory estimate).`,
      explanationAr: `بموجب المادة (10) بند (1) من القانون رقم 6 لسنة 2025، يقع حجم أعمالك البالغ ${calc.turnover.toLocaleString('en-US')} جنيه ضمن شريحة "${calc.bracketLabel}". تُحسب النسبة (${calc.ratePercent}%) على إجمالي حجم الأعمال السنوي وليس على صافي الربح.`,
      explanationEn: `Under Article 10(1) of Law 6 of 2025, an annual turnover of EGP ${calc.turnover.toLocaleString('en-US')} falls into the ${calc.ratePercent}% bracket. The tax is calculated on gross turnover, not net profit.`,
      requiredActionAr:
        facts.registrationStatus === 'unregistered'
          ? 'يلزم التسجيل الضريبي أولاً ثم تقديم طلب الاستفادة عبر نموذج (1/10 طلبات) على القناة الإلكترونية لمصلحة الضرائب.'
          : 'التأكد من تحديد حجم الأعمال وفق معيار المادة (2) والالتزام بالسجلات المبسطة وتقديم طلب الاستفادة عبر نموذج (1/10 طلبات) إلكترونيًا عند الانضمام.',
      requiredActionEn:
        'Verify annual turnover under Article 2 criteria and submit Form (1/10 Requests) via the ETA electronic portal if joining.',
      limitationsAr:
        'تقدير استرشادي غير ملزم ولا يُعد فتوى ضريبية. يخضع تحديد رقم الأعمال الفعلي لمعيار المادة (2) ومستندات المنظومة الإلكترونية.',
      limitationsEn:
        'Non-binding advisory estimate; actual turnover is verified per Article 2 electronic records.',
      citations: [getRuleMeta('TAX-001'), getRuleMeta('CRIT-001')],
      legalLayers: {
        explicitLegalTextAr: 'المادة (10) بند (1) والمادة (2) من القانون 6 لسنة 2025: 0.4% (<500 ألف)، 0.5% (500 ألف–<2 مليون)، 0.75% (2–<3 مليون)، 1% (3–<10 مليون)، 1.5% (10–20 مليون).',
        explicitLegalTextEn: 'Law 6/2025 Art. 10(1) & Art. 2: 0.4% to 1.5% progressive flat turnover brackets up to EGP 20M.',
        legalInterpretationAr: 'تُطبق نسبة الشريحة بالكامل على إجمالي حجم الأعمال السنوي المحدد وفق معيار المادة (2).',
        legalInterpretationEn: 'The bracket rate applies directly to total annual turnover defined under Art. 2.',
        factApplicationAr: `بتطبيق الشريحة على حجم الأعمال المصرح به (${calc.turnover.toLocaleString('en-US')} جنيه) ← نسبة ${calc.ratePercent}% = ${calc.estimatedTax.toLocaleString('en-US')} جنيه.`,
        factApplicationEn: `Applying ${calc.ratePercent}% to EGP ${calc.turnover.toLocaleString('en-US')} yields EGP ${calc.estimatedTax.toLocaleString('en-US')}.`,
        unresolvedOrMissingAr: 'مراعاة مطابقة حجم الأعمال الفعلي مع بيانات المنظومات الإلكترونية وآخر ربط/إقرار وفق المادة (2).',
        unresolvedOrMissingEn: 'Final turnover alignment with Art. 2 electronic records/assessments.',
      },
      hypotheticalIsolated,
      needsReferral: false,
    };
  }

  // 8. Check JOIN-001: Joining simplified regime
  if (topic === 'joining_regime') {
    return {
      decision: 'ANSWERED',
      matchedRuleIds: ['JOIN-001', 'CRIT-001'],
      trustStatus: 'موثق',
      coverageStatusAr: 'مغطى بالكامل',
      missingFields: [],
      resultSummaryAr:
        'الانضمام للنظام المبسط يتم بتقديم نموذج (1/10 طلبات) عبر القناة الإلكترونية لمصلحة الضرائب للمشروعات حتى 20 مليون جنيه.',
      resultSummaryEn:
        'Join the simplified regime by submitting Form (1/10 Requests) via the Egyptian Tax Authority electronic portal (for turnover ≤ EGP 20M).',
      explanationAr:
        'يشترط للاستفادة ألا يتجاوز رقم الأعمال السنوي 20 مليون جنيه (مقاسًا وفق معيار المادة 2). ويتم التقديم إلكترونيًا عبر نموذج (1/10 طلبات) المنصوص عليه في قرار وزير المالية 420 لسنة 2025. ولا توجد رسوم محددة مذكورة في المرجع.',
      explanationEn:
        'Eligibility requires annual turnover ≤ EGP 20M (Article 2 standard) and filing Form (1/10 Requests) electronically per Ministerial Decree 420/2025. No application fees are specified in the reference.',
      requiredActionAr:
        'الدخول إلى القناة الإلكترونية لمصلحة الضرائب المصرية، وتعبئة وتقديم نموذج (1/10 طلبات)، وتجهيز السجلات المبسطة المعتمدة.',
      requiredActionEn:
        'Access the ETA electronic portal and submit Form (1/10 Requests).',
      limitationsAr:
        'الرسوم: لا رسوم مذكورة في المرجع. أي مهلة غير محددة في القاعدة تُعد غير محددة في المرجع. يُراعى عدم الانطباق في حالات الاستبعاد الخاصة (مثل الاستشارات المركزة إلا باستثناء وزاري).',
      limitationsEn:
        'Fees: None specified in the reference. Deadlines not explicitly stated in the rule are unspecified in the reference.',
      citations: [getRuleMeta('JOIN-001'), getRuleMeta('CRIT-001')],
      legalLayers: {
        explicitLegalTextAr: 'المادتان (1) و(3) من القانون 6 لسنة 2025 وقرار وزير المالية 420 لسنة 2025 (نموذج 1/10 طلبات).',
        explicitLegalTextEn: 'Law 6/2025 Arts. 1 & 3 and Ministerial Decree 420/2025 (Form 1/10 Requests).',
        legalInterpretationAr: 'يشترط تقديم طلب الاستفادة إلكترونيًا والالتزام بالإقرارات والمنظومات الإلكترونية، ويشمل المسجلين وغير المسجلين (بعد التسجيل الضريبي).',
        legalInterpretationEn: 'Requires electronic application, e-invoicing/e-receipt compliance, and tax registration.',
        factApplicationAr: `حالة التسجيل الحالية: ${facts.registrationStatus === 'unregistered' ? 'غير مسجل (يلزم التسجيل الضريبي أولاً ثم تقديم الطلب)' : 'متاحة للتقديم عبر البوابة الإلكترونية'}.`,
        factApplicationEn: 'Application proceeds via the ETA electronic portal upon confirming turnover ≤ EGP 20M.',
        unresolvedOrMissingAr: facts.annualTurnover === null ? 'لم يُذكر حجم الأعمال السنوي للتحقق من عدم تجاوز 20 مليون جنيه.' : 'لا توجد وقائع ناقصة جوهرية.',
        unresolvedOrMissingEn: facts.annualTurnover === null ? 'Annual turnover not specified to confirm ≤ EGP 20M.' : 'No material missing facts.',
      },
      hypotheticalIsolated,
      needsReferral: false,
    };
  }

  // 9. Check EXIT-001: Opting out (5-year lock-in)
  if (topic === 'opt_out') {
    const calc = facts.incidentDate ? calculateOptOutDates(facts.incidentDate) : null;
    if (calc) {
      return {
        decision: 'ANSWERED',
        matchedRuleIds: ['EXIT-001'],
        trustStatus: 'موثق',
        coverageStatusAr: 'مغطى بالكامل',
        missingFields: [],
        optOutCalculation: calc,
        resultSummaryAr: `لا يجوز العدول قبل تاريخ ${calc.earliestOptOutDate} (5 سنوات من اليوم التالي لتقديم الطلب ${calc.effectiveStartDate}).`,
        resultSummaryEn: `Opt-out is not permitted before ${calc.earliestOptOutDate} (5 years from the day following application ${calc.effectiveStartDate}).`,
        explanationAr: `بموجب قاعدة العدول (EXIT-001)، يلتزم الممول بالاستمرار لمدة 5 سنوات تبدأ من اليوم التالي لتاريخ تقديم طلب الاستفادة (${calc.applicationDate} ← بداية المدة ${calc.effectiveStartDate} ← أقرب تاريخ للعدول ${calc.earliestOptOutDate}).`,
        explanationEn: `Under EXIT-001, the 5-year lock-in period starts on the day following application submission (${calc.effectiveStartDate}), making ${calc.earliestOptOutDate} the earliest opt-out date.`,
        requiredActionAr: 'الانتظار حتى انقضاء مدة الـ 5 سنوات الكاملة قبل تقديم طلب العدول.',
        requiredActionEn: 'Wait until the full 5-year period elapses before filing an opt-out request.',
        limitationsAr: 'مسودة موثقة المصدر من القانون 6 لسنة 2025 — إجابة استرشادية غير ملزمة.',
        limitationsEn: 'Advisory guidance grounded in Law 6 of 2025.',
        citations: [getRuleMeta('EXIT-001')],
        legalLayers: {
          explicitLegalTextAr: 'المادة (5) من القانون 6 لسنة 2025: لا يجوز للمشروعات الخاضعة العدول عن طلب الاستفادة قبل مضي خمس سنوات تبدأ من اليوم التالي لتقديم الطلب.',
          explicitLegalTextEn: 'Law 6/2025 Art. 5: No opt-out before 5 years from the day following application.',
          legalInterpretationAr: 'تحسب مدة الالتزام من اليوم التالي لتاريخ التقديم لا من يوم التقديم نفسه.',
          legalInterpretationEn: '5-year period starts the day after application submission.',
          factApplicationAr: `تاريخ الطلب (${calc.applicationDate}) ← بداية المدة (${calc.effectiveStartDate}) ← أقرب تاريخ للعدول (${calc.earliestOptOutDate}).`,
          factApplicationEn: `Application ${calc.applicationDate} -> start ${calc.effectiveStartDate} -> earliest opt-out ${calc.earliestOptOutDate}.`,
          unresolvedOrMissingAr: 'لا توجد وقائع ناقصة للحساب؛ المهل الإجرائية الإضافية لإخطار العدول غير محددة بالمرجع.',
          unresolvedOrMissingEn: 'No missing facts for date calculation.',
        },
        hypotheticalIsolated,
        expiryAlert: `تنبيه المهلة القانونية: لا يُسمح بالعدول قبل ${calc.earliestOptOutDate}`,
        needsReferral: false,
      };
    }

    return {
      decision: 'ANSWERED',
      matchedRuleIds: ['EXIT-001'],
      trustStatus: 'موثق',
      coverageStatusAr: 'مغطى بالكامل',
      missingFields: [],
      resultSummaryAr:
        'لا يجوز العدول عن النظام المبسط قبل مضي 5 سنوات من اليوم التالي لتقديم طلب الاستفادة.',
      resultSummaryEn:
        'Opt-out is not permitted before 5 years from the day following application submission.',
      explanationAr:
        'تشترط أحكام القانون 6 لسنة 2025 التزام الممول بالبقاء في النظام الضريبي المبسط لمدة 5 سنوات كاملة تُحسب من اليوم التالي لتاريخ تقديم طلب الاستفادة (نموذج 1/10 طلبات).',
      explanationEn:
        'Law 6 of 2025 mandates a 5-year commitment beginning the day after submitting the benefit request.',
      requiredActionAr:
        'إذا كنت قد قدّمت الطلب بالفعل، أرسل تاريخ تقديم الطلب (YYYY-MM-DD) لحساب أقرب تاريخ متاح للعدول بدقة.',
      requiredActionEn:
        'Provide your application submission date (YYYY-MM-DD) to compute the exact earliest opt-out date.',
      limitationsAr: 'أي مهلة إجرائية إضافية لتقديم إخطار العدول غير محددة في المرجع المتاح.',
      limitationsEn: 'Additional procedural notice deadlines are unspecified in the reference.',
      citations: [getRuleMeta('EXIT-001')],
      legalLayers: {
        explicitLegalTextAr: 'المادة (5) من القانون 6 لسنة 2025: حظر العدول قبل مضي خمس سنوات تبدأ من اليوم التالي لتقديم طلب الاستفادة.',
        explicitLegalTextEn: 'Law 6/2025 Art. 5: 5-year lock-in from the day following application.',
        legalInterpretationAr: 'لا يجوز الخروج الاختياري قبل انتهاء الـ 5 سنوات الكاملة.',
        legalInterpretationEn: 'Voluntary opt-out is prohibited prior to completing the full 5 years.',
        factApplicationAr: 'لم يُذكر تاريخ تقديم طلب الاستفادة لحساب التاريخ المحدد.',
        factApplicationEn: 'Application date not provided to compute exact calendar date.',
        unresolvedOrMissingAr: 'تاريخ تقديم طلب الاستفادة (YYYY-MM-DD) إذا كان قد قُدّم بالفعل.',
        unresolvedOrMissingEn: 'Application submission date (YYYY-MM-DD) if already filed.',
      },
      hypotheticalIsolated,
      needsReferral: false,
    };
  }

  // 10. Check BOOK-001: Exclusive simplified bookkeeping list
  if (topic === 'bookkeeping') {
    return {
      decision: 'ANSWERED',
      matchedRuleIds: ['BOOK-001'],
      trustStatus: 'موثق',
      coverageStatusAr: 'مغطى بالكامل',
      missingFields: [],
      exclusiveBookkeepingList:
        language === 'en' ? [...EXCLUSIVE_BOOKKEEPING_RECORDS_EN] : [...EXCLUSIVE_BOOKKEEPING_RECORDS],
      resultSummaryAr:
        'القائمة الحصرية للسجلات والدفاتر المبسطة تضم 6 عناصر فقط دون أي إضافات.',
      resultSummaryEn:
        'The exclusive simplified bookkeeping list contains strictly 6 required records.',
      explanationAr:
        'ألزم النظام المبسط الممولين بإمساك قائمة حصرية من السجلات والدفاتر المبسطة فقط: سجل الأصول الثابتة، سجل مخزون الخامات، دفتر يومية المبيعات، دفتر يومية المشتريات، دفتر ملخص الضريبة، والفاتورة / الإيصال الإلكتروني.',
      explanationEn:
        'Simplified taxpayers are strictly limited to 6 records: Fixed Assets Register, Raw Materials Inventory Register, Daily Sales Journal, Daily Purchases Journal, Tax Summary Ledger, and E-Invoice / E-Receipt.',
      requiredActionAr: 'الالتزام بإمساك هذه السجلات الستة فقط إلكترونيًا أو ورقيًا وفق طبيعة النشاط ومنظومة الفاتورة/الإيصال.',
      requiredActionEn: 'Maintain exclusively these 6 records along with e-invoicing/e-receipt compliance.',
      limitationsAr: 'قائمة حصرية — لا يجوز مطالبة الممول بسجلات إضافية خارجها في إطار النظام المبسط.',
      limitationsEn: 'Exclusive list — no additional bookkeeping ledgers apply under this regime.',
      citations: [getRuleMeta('BOOK-001')],
      legalLayers: {
        explicitLegalTextAr: 'المادة (13) من القانون 6 لسنة 2025 وقرار وزير المالية 420 لسنة 2025: الإعفاء من الدفاتر المنتظمة بقانون 206/2020 والاكتفاء بالدفاتر الستة المبسطة.',
        explicitLegalTextEn: 'Law 6/2025 Art. 13 & Decree 420/2025: Exemption from standard ledgers; strictly 6 simplified records apply.',
        legalInterpretationAr: 'القائمة حصرية ولا يجوز إلزام المشروعات الخاضعة بسجلات محاسبية معقدة خارجها.',
        legalInterpretationEn: 'Exclusive statutory list; no extra ledgers may be demanded.',
        factApplicationAr: 'تنطبق السجلات الستة المبسطة على المشروع بمجرد انضمامه للنظام المبسط.',
        factApplicationEn: 'All 6 records apply upon enrolling in the simplified regime.',
        unresolvedOrMissingAr: 'مراجعة مرحلة الإلزام الإلكترونية (فاتورة إلكترونية أو إيصال إلكتروني) وفق طبيعة النشاط.',
        unresolvedOrMissingEn: 'Confirm e-invoice vs e-receipt phase applicability by activity type.',
      },
      hypotheticalIsolated,
      needsReferral: false,
    };
  }

  // 11. Check EXEMPT-001: Stamp duty, development fee, notarization, capital gains & dividends (Articles 7-9)
  if (topic === 'exemptions') {
    return {
      decision: 'ANSWERED',
      matchedRuleIds: ['EXEMPT-001'],
      trustStatus: 'موثق',
      coverageStatusAr: 'مغطى بالكامل',
      missingFields: [],
      resultSummaryAr:
        'إعفاء من ضريبة الدمغة ورسم التنمية ورسوم التوثيق والشهر والأرباح الرأسمالية وتوزيعات الأرباح وفق المواد (7 و8 و9) من القانون 6 لسنة 2025.',
      resultSummaryEn:
        'Exemptions from Stamp Duty, State Development Fee, Notarization/Registration Fees, Capital Gains, and Dividends under Articles 7–9 of Law No. 6 of 2025.',
      explanationAr:
        'تنص المادة (7) من القانون رقم 6 لسنة 2025 (الساري من 1 مارس 2025) على إعفاء المشروعات الخاضعة (حتى 20 مليون جنيه سنويًا) من رسم تنمية الموارد المالية للدولة وضريبة الدمغة ورسوم التوثيق والشهر لعقود تأسيس الشركات والمنشآت، وعقود التسهيلات الائتمانية والرهن المرتبطة بأعمالها، وعقود تسجيل الأراضي اللازمة لإقامة المشروع. كما تعفي المادة (8) الأرباح الرأسمالية الناتجة عن التصرف في الأصول الثابتة أو الآلات أو معدات الإنتاج، وتعفي المادة (9) توزيعات الأرباح الناتجة عن نشاط المشروع.',
      explanationEn:
        'Under Articles 7–9 of Law No. 6 of 2025 (effective 1 March 2025), qualifying projects (turnover ≤ EGP 20M) are exempt from stamp duty, state development fee, and notarization/registration fees on incorporation, credit/mortgage facilities, and project land registration contracts (Art. 7), as well as capital gains on fixed assets/machinery (Art. 8) and project dividend distributions (Art. 9).',
      requiredActionAr:
        'تقديم ما يفيد الخضوع لأحكام القانون رقم 6 لسنة 2025 عند توثيق أو تسجيل العقود المشمولة بالإعفاء.',
      requiredActionEn:
        'Present proof of eligibility/enrollment under Law No. 6 of 2025 when notarizing or registering covered contracts.',
      limitationsAr:
        'الإعفاء مقيد بالمشروعات الخاضعة للقانون 6 (حتى 20 مليون جنيه) وبالعقود والأصول المحددة في المواد (7 و8 و9). إجابة استرشادية غير ملزمة.',
      limitationsEn:
        'Exemption is strictly bounded to qualifying projects (≤ EGP 20M) and transactions specified in Articles 7–9. Advisory guidance only.',
      citations: [getRuleMeta('EXEMPT-001')],
      legalLayers: {
        explicitLegalTextAr: 'المواد (7) و(8) و(9) من القانون 6 لسنة 2025: الإعفاء من الدمغة ورسم التنمية والتوثيق والشهر والأرباح الرأسمالية للأصول وتوزيعات الأرباح.',
        explicitLegalTextEn: 'Law 6/2025 Arts. 7, 8 & 9: Exemptions from stamp duty, development fee, notarization, capital gains, and dividends.',
        legalInterpretationAr: 'يشمل الإعفاء المشروع الخاضع للقانون دون تمييز على جنسية الشريك طالما المشروع مستوفٍ لشروط القانون 6.',
        legalInterpretationEn: 'Exemptions apply to qualifying Egyptian projects under Law 6 regardless of partner nationality.',
        factApplicationAr: 'يستفيد المشروع من الإعفاءات بمجرد ثبوت خضوعه لأحكام القانون 6 وتقديم طلب الاستفادة.',
        factApplicationEn: 'Exemptions apply upon enrolling under Law 6/2025.',
        unresolvedOrMissingAr: 'التحقق من استيفاء حد الأعمال (≤ 20 مليون جنيه) ونوع العقد المراد توثيقه.',
        unresolvedOrMissingEn: 'Confirm turnover ≤ EGP 20M and specific contract scope.',
      },
      hypotheticalIsolated,
      needsReferral: false,
    };
  }

  // 12. Check FACIL-001: Quarterly VAT, Annual Jan Payroll, 5-year Audit, No Withholding, 3-month VAT refund (Arts. 11-12 + Law 149/2026 Art. 30)
  if (topic === 'procedural_facilitations') {
    return {
      decision: 'ANSWERED',
      matchedRuleIds: ['FACIL-001'],
      trustStatus: 'موثق',
      coverageStatusAr: 'مغطى بالكامل',
      missingFields: [],
      resultSummaryAr:
        'تيسيرات المادتين (11 و12): قيمة مضافة ربع سنوية، تسوية مرتبات سنوية في يناير فقط، فحص بعد 5 سنوات، إعفاء من الخصم والدفعات المقدمة، ورد الرصيد الدائن بعد 3 أشهر.',
      resultSummaryEn:
        'Articles 11–12 Facilitations: Quarterly VAT returns, January annual payroll reconciliation only, 5-year audit deferral, withholding exemption, and >3-month VAT refund.',
      explanationAr:
        'تنص المادة (11) من القانون 6 لسنة 2025 على عدم خضوع المشروعات لنظام الخصم أو الدفعات المقدمة تحت حساب الضريبة. وتنص المادة (12) (كما يوضح الدليل التعريفي ص 21 و24) على: (1) تقديم إقرار ضريبة القيمة المضافة ربع سنويًا كل ثلاثة أشهر خلال الشهر التالي لانتهاء الفترة مقترنًا بالسداد، (2) اقتصار التزام ضريبة المرتبات على تقديم التسوية السنوية في يناير من العام التالي مع السداد دون نماذج سداد شهرية أو إقرارات ربع سنوية، (3) عدم إجراء الفحص الضريبي للدخل والقيمة المضافة إلا بعد مضي 5 سنوات من تاريخ طلب الاستفادة. كما يكتفى بمضي أكثر من 3 أشهر لرد الرصيد الدائن للقيمة المضافة وفق المادة (30/1/3) المعدلة بالقانون 149 لسنة 2026.',
      explanationEn:
        'Article 11 exempts projects from withholding and advance tax payments. Article 12 establishes quarterly VAT filing (during the month following each 3-month period with payment), limits payroll obligations to the annual January reconciliation return with payment, and defers income/VAT tax audits until 5 years after benefit application. Additionally, Law 149/2026 Art. 30 reduces the VAT credit balance refund wait to >3 months for Law 6 projects.',
      requiredActionAr:
        'الالتزام بمواعيد الإقرارات ربع السنوية للقيمة المضافة والتسوية السنوية للمرتبات في يناير والانضمام لمنظومة الفاتورة أو الإيصال الإلكتروني.',
      requiredActionEn:
        'File VAT returns quarterly, submit annual payroll reconciliation in January, and remain compliant with e-invoicing/e-receipting.',
      limitationsAr:
        'تشترط هذه التيسيرات الالتزام بالانضمام للمنظومات الإلكترونية وتقديم الإقرارات في مواعيدها القانونية (المادة 3). إجابة استرشادية غير ملزمة.',
      limitationsEn:
        'Requires timely filing and e-invoice/e-receipt enrollment per Article 3. Advisory guidance only.',
      citations: [getRuleMeta('FACIL-001')],
      legalLayers: {
        explicitLegalTextAr: 'المادتان (11) و(12) من القانون 6 لسنة 2025 + المادة (30/1/3) من قانون القيمة المضافة المعدلة بالقانون 149 لسنة 2026.',
        explicitLegalTextEn: 'Law 6/2025 Arts. 11–12 & Law 149/2026 Art. 30(1)(3).',
        legalInterpretationAr: 'تهدف التيسيرات إلى تخفيف الأعباء الإدارية وتوفير السيولة بتقليل دورية الإقرارات وتأجيل الفحص 5 سنوات.',
        legalInterpretationEn: 'Facilitations reduce administrative frequency and preserve cashflow via quarterly VAT, annual payroll, and 5-year audit deferral.',
        factApplicationAr: 'تستفيد المنشأة من كافة التيسيرات الإجرائية بمجرد انضمامها واستيفائها شروط المادة (3).',
        factApplicationEn: 'Facilitations apply upon compliant enrollment under Article 3.',
        unresolvedOrMissingAr: 'التحقق من سريان التسجيل في المنظومة الإلكترونية وتقديم الإقرارات في مواعيدها.',
        unresolvedOrMissingEn: 'Confirm active e-invoicing compliance.',
      },
      hypotheticalIsolated,
      needsReferral: false,
    };
  }

  // 13. Check CRIT-001: Turnover criterion (Article 2)
  if (topic === 'turnover_criterion') {
    return {
      decision: 'ANSWERED',
      matchedRuleIds: ['CRIT-001'],
      trustStatus: 'موثق',
      coverageStatusAr: 'مغطى بالكامل',
      missingFields: [],
      resultSummaryAr:
        'يتحدد حجم الأعمال وفق المادة (2) استنادًا إلى المعايير الرسمية الأربعة لدى مصلحة الضرائب (آخر ربط نهائي، آخر إقرار غير محاسب، إقرار بعد التسجيل، أو الفاتورة/الإيصال الإلكتروني).',
      resultSummaryEn:
        'Annual turnover is determined under Article 2 using four official ETA criteria (latest final assessment, unexamined return, post-enactment registration declaration, or e-invoice/e-receipt data).',
      explanationAr:
        'وفق المادة (2) من القانون 6 لسنة 2025 (الساري من 1 مارس 2025)، يتحدد رقم الأعمال السنوي وفق أي من أربعة معايير: (1) بيانات آخر ربط ضريبي نهائي، (2) بيانات آخر إقرار لم يُحاسب ضريبيًا حتى تاريخ العمل بالقانون، (3) بيانات الإقرار المقدم عند التسجيل بعد العمل بالقانون، (4) البيانات المتاحة عبر منظومة الفاتورة الإلكترونية أو الإيصال الإلكتروني.',
      explanationEn:
        'Under Article 2 of Law 6/2025 (effective 1 March 2025), turnover is established via: (1) latest final tax assessment, (2) latest unexamined return, (3) post-enactment registration declaration, or (4) e-invoice / e-receipt system data.',
      requiredActionAr: 'التأكد من انتظام إصدار الفواتير أو الإيصالات الإلكترونية ومطابقة الإقرارات.',
      requiredActionEn: 'Ensure consistent e-invoice/e-receipt issuance and return alignment.',
      limitationsAr: 'إجابة استرشادية وفق نص المادة (2) من القانون 6 لسنة 2025.',
      limitationsEn: 'Advisory guidance based on Article 2 of Law 6 of 2025.',
      citations: [getRuleMeta('CRIT-001')],
      legalLayers: {
        explicitLegalTextAr: 'المادة (2) من القانون 6 لسنة 2025: تحديد حجم الأعمال بأي من المعايير الأربعة المقررة لدى المصلحة.',
        explicitLegalTextEn: 'Law 6/2025 Art. 2: Four statutory criteria for determining annual turnover.',
        legalInterpretationAr: 'لا يتحدد حجم الأعمال بالتقدير الجزافي بل وفق المستندات والربط والإقرارات والمنظومات الإلكترونية.',
        legalInterpretationEn: 'Turnover relies strictly on official assessments, returns, or e-invoice records.',
        factApplicationAr: 'يُطبق المعيار الملائم لحالة التسجيل الضريبي الخاصة بالمنشأة.',
        factApplicationEn: 'Applicable criterion follows the taxpayer registration status.',
        unresolvedOrMissingAr: 'بيان أي المعايير الأربعة ينطبق على وضع المنشأة الحالي لدى المأمورية.',
        unresolvedOrMissingEn: 'Confirm which of the 4 criteria matches current registration history.',
      },
      hypotheticalIsolated,
      needsReferral: false,
    };
  }

  // 14. General inquiry -> Check if turnover is needed or provide general Law 6 summary / escalate if ambiguous
  if (facts.missingFieldPromptCount >= 2) {
    return buildEscalationForInsufficientData('تعذر استيفاء البيانات اللازمة بعد سؤالين استيضاحيين.');
  }

  return {
    decision: 'NEED_DATA',
    matchedRuleIds: ['TAX-001', 'JOIN-001'],
    trustStatus: 'جزئي',
    coverageStatusAr: 'مغطى جزئيًا',
    missingFields: [
      {
        field: 'annualTurnover',
        labelAr: 'حجم الأعمال السنوي (بالجنيه)',
        labelEn: 'Annual Turnover (EGP)',
        promptAr:
          'لمساعدتك بدقة وفق القانون 6 لسنة 2025: ما هو حجم أعمالك السنوي (بالجنيه)، وما الإجراء أو التيسير المطلوب تحديدًا (حساب الضريبة / الانضمام / السجلات / الإعفاءات)؟',
        promptEn:
          'To assist accurately under Law 6 of 2025, please share your annual turnover (EGP) and the specific tax facilitation you are asking about (tax rate, joining, records, or exemptions).',
      },
    ],
    resultSummaryAr: 'مغطى جزئيًا — استكمال بيانات الحالة: يُرجى تحديد حجم الأعمال ونوع التيسير المطلوب.',
    resultSummaryEn: 'Partially Covered — Case Details Needed: Please specify your annual turnover and requested topic.',
    explanationAr:
      'تشترط قواعد النظام الضريبي المبسط تحديد حجم الأعمال السنوي وطبيعة الطلب لتطبيق القاعدة الحتمية المناسبة دون تخمين.',
    explanationEn:
      'The simplified tax rules require knowing your annual turnover and specific inquiry topic before applying a deterministic rule.',
    requiredActionAr: 'أدخل حجم الأعمال السنوي وحدد استفسارك.',
    requiredActionEn: 'Provide your annual turnover and question.',
    limitationsAr: 'لا يصدر حكم ضريبي قبل استيفاء البيانات اللازمة.',
    limitationsEn: 'No ruling issued until required facts are supplied.',
    citations: [getRuleMeta('TAX-001')],
    legalLayers: {
      explicitLegalTextAr: 'القانون 6 لسنة 2025 يطبق على المشروعات التي لا يتجاوز حجم أعمالها السنوي 20 مليون جنيه (المادة 1).',
      explicitLegalTextEn: 'Law 6/2025 Art. 1 covers projects up to EGP 20M annual turnover.',
      legalInterpretationAr: 'تطبيق القاعدة المناسبة يستلزم معرفة حجم الأعمال والموضوع المطلوب.',
      legalInterpretationEn: 'Applying the matching rule requires turnover and requested topic.',
      factApplicationAr: 'السؤال الحالي عام ولم يحدد رقم الأعمال أو التيسير المطلوب بدقة.',
      factApplicationEn: 'Current prompt is general without turnover or specific topic.',
      unresolvedOrMissingAr: 'حجم الأعمال السنوي والخدمة أو القاعدة المستفسر عنها.',
      unresolvedOrMissingEn: 'Annual turnover and specific topic requested.',
    },
    hypotheticalIsolated,
    needsReferral: false,
  };
}

function buildEscalationForInsufficientData(reason: string): RuleEvaluationOutput {
  return {
    decision: 'ESCALATE_REVIEW',
    matchedRuleIds: [],
    trustStatus: 'معلّق',
    missingFields: [],
    resultSummaryAr: MANDATORY_ABSTENTION_AR,
    resultSummaryEn: MANDATORY_ABSTENTION_EN,
    explanationAr: `تعذر استكمال البيانات الأساسية اللازمة لإصدار حكم حتمي بعد طرح سؤالين استيضاحيين (${reason}). لذلك يتم تحويل الحالة للموظف المختص لاستكمال الفحص.`,
    explanationEn:
      'Essential case details remained incomplete after two clarification prompts, so the inquiry is escalated to a tax officer.',
    requiredActionAr: 'سيقوم الموظف المختص بمراجعة المرفقات والبيانات المسجلة والتواصل عبر مسار الإحالة.',
    requiredActionEn: 'A specialist officer will review the referral record.',
    limitationsAr: 'عدم كفاية البيانات بعد سؤالين استيضاحيين.',
    limitationsEn: 'Insufficient data after two clarification prompts.',
    citations: [],
    abstentionReason: reason,
    legalReviewPoint: 'استيفاء بيانات الممول الناقصة وتوجيهه للقاعدة المناسبة.',
    needsReferral: true,
  };
}

export function buildDeterministicFollowUps(
  evaluation: RuleEvaluationOutput,
  language: LanguageCode
): string[] {
  // Never show confident follow-ups on abstention/escalation or contradiction!
  if (
    evaluation.needsReferral ||
    evaluation.contradiction?.detected ||
    evaluation.decision === 'ABSTAIN_OUT_OF_SCOPE' ||
    evaluation.decision === 'ABSTAIN_CONFLICT' ||
    evaluation.decision === 'ESCALATE_REVIEW' ||
    evaluation.decision === 'SUSPEND_SOURCE' ||
    evaluation.decision === 'NEED_DATA'
  ) {
    return [];
  }

  if (evaluation.decision === 'PARTIALLY_COVERED') {
    if (evaluation.clarifyingQuestionsAr && evaluation.clarifyingQuestionsAr.length > 0) {
      return [];
    }
  }

  const ruleIds = evaluation.matchedRuleIds;

  if (language === 'en') {
    if (ruleIds.includes('EXCL-002')) {
      return [
        'Who bears the burden of proof under Article 4(2) of Law 6 of 2025?',
        'What facts are examined when evaluating economic justification?',
        'Does sharing suppliers or family ties prove activity splitting on its own?',
      ];
    }
    if (ruleIds.includes('EXEMPT-001')) {
      return [
        'What are the simplified tax rates on annual turnover up to EGP 20 million?',
        'How do I apply to join the simplified tax regime and which form is used?',
        'What is the exclusive list of simplified books and records required?',
      ];
    }
    return [
      'What happens if my turnover exceeds EGP 20 million by less than 20%?',
      'Which simplified records am I exclusively required to maintain?',
      'When can I opt out of the simplified tax regime?',
    ];
  }

  if (ruleIds.includes('EXCL-002')) {
    return [
      'على من يقع عبء إثبات تجزئة النشاط وفق المادة (4) بند (2)؟',
      'ما الوقائع التي تُفحص لتقدير وجود مبرر اقتصادي لتعدد الكيانات؟',
      'كيف تُحسب الشرائح الضريبية للمشروع المستقل حتى 20 مليون جنيه؟',
    ];
  }

  if (ruleIds.includes('FACIL-001')) {
    return [
      'ما هي شرائح الضريبة النسبية وفق المادة 10 بند 1؟',
      'ما هي السجلات والدفاتر الحصرية المطلوبة في النظام المبسط؟',
      'كيف أتقدم بطلب الانضمام للنظام المبسط عبر نموذج 1/10 طلبات؟',
    ];
  }

  if (ruleIds.includes('TAX-001') || ruleIds.includes('TAX-002')) {
    return [
      'ما هي القائمة الحصرية للسجلات والدفاتر المطلوبة في النظام المبسط؟',
      'كيف أتقدم بطلب الانضمام للنظام المبسط وما هو النموذج المستخدم؟',
      'متى يحق لي العدول عن الاستفادة من النظام الضريبي المبسط؟',
    ];
  }

  if (ruleIds.includes('JOIN-001')) {
    return [
      'ما هي شرائح الضريبة النسبية على حجم الأعمال في القانون 6 لسنة 2025؟',
      'ما السجلات والدفاتر المبسطة المطلوبة بعد الانضمام؟',
      'ما الإعفاءات المقررة لضريبة الدمغة ورسوم التوثيق في المادة 7؟',
    ];
  }

  if (ruleIds.includes('BOOK-001')) {
    return [
      'كيف أحسب الضريبة الاسترشادية على حجم أعمالي السنوي؟',
      'ما شروط تجاوز حد الـ 20 مليون جنيه بنسبة 20% فأقل؟',
      'ما هي شروط العدول عن النظام الضريبي المبسط؟',
    ];
  }

  if (ruleIds.includes('EXIT-001')) {
    return [
      'ما هي شرائح الضريبة النسبية المطبقة خلال سنوات الالتزام؟',
      'ماذا يحدث لو تجاوزت مبيعاتي 20 مليون جنيه أثناء مدة الـ 5 سنوات؟',
      'ما هي السجلات الحصرية المطلوب إمساكها؟',
    ];
  }

  return [
    'ما هي شرائح الضريبة النسبية وفق المادة 10 بند 1؟',
    'ما خطوات الانضمام للنظام المبسط ونموذج الطلب؟',
    'ما السجلات والدفاتر الحصرية المطلوبة؟',
  ];
}

export function getTopicLabelAr(topic: string | null | undefined): string {
  const map: Record<string, string> = {
    tax_calculation: 'حساب شرائح الضريبة (TAX-001)',
    joining_regime: 'الانضمام للنظام المبسط (JOIN-001)',
    exemptions: 'الإعفاءات وضريبة الدمغة (المادة 7)',
    bookkeeping: 'السجلات والدفاتر الحصرية (BOOK-001)',
    return_form: 'نموذج الإقرار السنوي (RET-001)',
    opt_out: 'ضوابط العدول — 5 سنوات (EXIT-001)',
    turnover_exceedance: 'تجاوز حد الـ 20 مليون (TAX-002)',
    activity_splitting: 'تجزئة النشاط (EXCL-002)',
    consulting_exception: 'الاستشارات المهنية المركزة (EXCL-001)',
    procedural_facilitations: 'التيسيرات الإجرائية والفحص (FACIL-001)',
    law5_or_instructions: 'نطاق القوانين الأخرى والتعليمات (SOURCE-001)',
    turnover_criterion: 'معيار تحديد حجم الأعمال (المادة 2)',
    out_of_scope: 'موضوع خارج نطاق التبسيط',
    general_inquiry: 'استفسار عام في النظام المبسط',
  };
  return (topic && map[topic]) || topic || 'استفسار عام';
}

export function getDecisionLabelAr(decision: string): string {
  const map: Record<string, string> = {
    ANSWERED: 'إجابة مسندة',
    PARTIALLY_COVERED: 'مغطى جزئيًا',
    NEED_DATA: 'استكمال بيانات',
    ESCALATE_REVIEW: 'إحالة لمختص',
    ABSTAIN_CONFLICT: 'امتناع (تعارض مصادر)',
    ABSTAIN_OUT_OF_SCOPE: 'غير مغطى (خارج النطاق)',
    SUSPEND_SOURCE: 'تعليق للمراجعة',
  };
  return map[decision] || decision;
}

