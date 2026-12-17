import rulesData from '../data/law6Rules.json' with { type: 'json' };
import { KNOWLEDGE_CHUNKS } from '../data/knowledgeChunks.ts';
import type {
  CaseFacts,
  LanguageCode,
  LegalCitation,
  OptOutCalculationResult,
  RuleEvaluationOutput,
  TaxCalculationResult,
} from './types.ts';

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

  // Detect topic priority (most specific first)
  if (
    /(قانون\s*5|القانون\s*5|قانون\s*7|القانون\s*7|قانون\s*148|القانون\s*148|قانون\s*151|القانون\s*151|قانون\s*152|القانون\s*152|قانون\s*153|القانون\s*153|تسوية\s*الأوضاع|إنهاء\s*المنازعات|تصرفات\s*عقارية|رسم\s*المغادرة|القائمة\s*البيضاء|كروت\s*التميز|البطاقة\s*الضريبية\s*المؤقتة|المقاصة\s*الإلكترونية|تعليمات\s*(17|25|8)|law\s*5|law\s*7|law\s*148|law\s*151|law\s*152|law\s*153|white\s*list|settlement)/i.test(
      text
    )
  ) {
    patch.requestedTopic = 'law5_or_instructions';
  } else if (/(رقم\s*نموذج\s*الإقرار|نموذج\s*الإقرار|الإقرار\s*السنوي|return\s*form)/i.test(text)) {
    patch.requestedTopic = 'return_form';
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
  } else if (/(تجزئة|تقسيم النشاط|activity splitting)/i.test(text)) {
    patch.requestedTopic = 'activity_splitting';
    patch.activitySplittingMentioned = true;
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
  } else if (/(معيار|المادة\s*2|تحديد حجم الأعمال)/i.test(text)) {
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
 * Core Deterministic Rule Engine (No LLM logic allowed here).
 * Evaluates merged CaseFacts against Law 6/2025 and Decree 420/2025 rules.
 */
export function evaluateTaxCase(
  facts: CaseFacts,
  language: LanguageCode = 'ar'
): RuleEvaluationOutput {
  const topic = facts.requestedTopic ?? 'general_inquiry';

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
      missingFields: [],
      resultSummaryAr:
        'إحالة للمراجعة المختصة: استشارات مهنية مركزة لعميل أو عميلين قد تستحق استثناءً من وزير المالية.',
      resultSummaryEn:
        'Escalated for Specialist Review: Concentrated professional consulting (1-2 clients) may qualify for a Ministerial exception.',
      explanationAr:
        'إذا كانت نسبة 90% فأكثر من حجم الأعمال عبارة عن استشارات مهنية مقدمة لشخص أو شخصين، فلا يرفض النظام الطلب آليًا، لأن القانون يجيز استثناء هذه الحالة بقرار من وزير المالية.',
      explanationEn:
        'When 90% or more of turnover derives from professional consulting for 1 or 2 clients, the system never auto-rejects, as the Minister of Finance may issue a specific exception.',
      requiredActionAr:
        'تم إنشاء بطاقة إحالة آلية للموظف المختص بمصلحة الضرائب لمراجعة طبيعة العقود والنظر في إمكانية تطبيق قرار الاستثناء.',
      requiredActionEn:
        'An automated referral card has been opened for a tax officer to review contract concentration and potential Ministerial exception eligibility.',
      limitationsAr:
        'قاعدة استرشادية موثقة المصدر حتى اعتماد المختص. البت النهائي في الاستثناء معقود بقرار وزير المالية والمراجعة البشرية.',
      limitationsEn:
        'Advisory guidance pending officer review. Final exception determination rests with the Minister of Finance.',
      citations: [getRuleMeta('EXCL-001')],
      legalReviewPoint: 'تقييم مدى انطباق الاستبعاد المهني (90%+ لعميل أو عميلين) وإمكانية الاستثناء الوزاري (EXCL-001).',
      needsReferral: true,
    };
  }

  // 2. Check EXCL-002: Activity splitting -> NEVER auto-trigger, burden on ETA -> ESCALATE
  if (topic === 'activity_splitting' || facts.activitySplittingMentioned) {
    return {
      decision: 'ESCALATE_REVIEW',
      matchedRuleIds: ['EXCL-002'],
      trustStatus: 'جزئي',
      missingFields: [],
      resultSummaryAr: 'إحالة للمراجعة: ادعاء تجزئة النشاط لا يُفعَّل آليًا وعبء الإثبات على المصلحة.',
      resultSummaryEn:
        'Escalated for Review: Activity splitting is never auto-triggered; the burden of proof lies on the Tax Authority.',
      explanationAr:
        'طبقًا لضوابط القانون 6 لسنة 2025، لا يقوم النظام بتفعيل حالة تجزئة النشاط بشكل آلي، ويقع عبء الإثبات على مصلحة الضرائب المصرية بعد الفحص البشري.',
      explanationEn:
        'Under Law 6/2025 safeguards, activity splitting cannot be triggered automatically; the Egyptian Tax Authority bears the burden of proof.',
      requiredActionAr: 'تُحال الحالة إلى الموظف المختص للفحص المستندي وتقدير الموقف القانوني.',
      requiredActionEn: 'Case is referred to a specialized officer for documentary review.',
      limitationsAr: 'غير محدد في المرجع الآلي — يتطلب فحصًا بشريًا للوقائع الفعلية.',
      limitationsEn: 'Requires human factual verification by the Tax Authority.',
      citations: [getRuleMeta('EXCL-002')],
      legalReviewPoint: 'فحص شبهة تجزئة النشاط مع مراعاة أن عبء الإثبات على المصلحة (EXCL-002).',
      needsReferral: true,
    };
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
        trustStatus: 'موثق',
        missingFields: [
          {
            field: 'annualTurnover',
            labelAr: 'حجم الأعمال السنوي (بالجنيه)',
            labelEn: 'Annual Turnover (EGP)',
            promptAr: 'ما هو إجمالي حجم أعمالك السنوي المتوقع أو الفعلي بالجنيه المصري؟',
            promptEn: 'What is your annual business turnover in EGP?',
          },
        ],
        resultSummaryAr: 'بيانات لازمة مطلوبة: يُرجى تحديد حجم الأعمال السنوي بالجنيه.',
        resultSummaryEn: 'Additional Information Required: Please specify your annual turnover in EGP.',
        explanationAr: 'لتطبيق قاعدة تجاوز حد الـ 20 مليون جنيه (TAX-002)، يلزم معرفة رقم الأعمال السنوي أولاً.',
        explanationEn: 'To apply the 20M threshold exceedance rule (TAX-002), annual turnover is required.',
        requiredActionAr: 'أدخل قيمة حجم الأعمال السنوي فقط لاستكمال التقييم.',
        requiredActionEn: 'Please provide your annual turnover figure.',
        limitationsAr: 'لا يصدر حكم ضريبي قبل استيفاء البيانات اللازمة.',
        limitationsEn: 'No ruling issued before required facts are collected.',
        citations: [getRuleMeta('TAX-002')],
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
        trustStatus: 'موثق',
        missingFields: [
          {
            field: 'isFirstExceedanceIn5Years',
            labelAr: 'هل هذا التجاوز هو الأول خلال 5 سنوات؟',
            labelEn: 'Is this the first exceedance within 5 years?',
            promptAr: `حجم أعمالك (${facts.annualTurnover.toLocaleString('en-US')} جنيه) يتجاوز حد الـ 20 مليون بنسبة ${exceedance.exceedancePercent}% (وهي ≤ 20%). هل هذه هي المرة الأولى التي تتجاوز فيها هذا الحد خلال 5 سنوات؟`,
            promptEn: `Your turnover (${facts.annualTurnover.toLocaleString('en-US')} EGP) exceeds EGP 20M by ${exceedance.exceedancePercent}% (≤ 20%). Is this the first occurrence within 5 years?`,
          },
        ],
        resultSummaryAr: `نسبة التجاوز ${exceedance.exceedancePercent}% (≤ 20%) — يلزم بيان واحد قبل إصدار الحكم.`,
        resultSummaryEn: `Exceedance is ${exceedance.exceedancePercent}% (≤ 20%) — one clarification needed before issuing guidance.`,
        explanationAr:
          'وفق القاعدة (TAX-002): إذا لم تتجاوز نسبة الزيادة عن 20 مليون جنيه حد 20%، فإن استمرار الممول في النظام المبسط بشريحة 1.5% يتوقف على كونها المرة الأولى خلال 5 سنوات.',
        explanationEn:
          'Under TAX-002, when turnover exceeds EGP 20M by ≤ 20%, continuation at the 1.5% rate depends on whether this is the first occurrence in 5 years.',
        requiredActionAr: 'أجب بنعم (أول مرة خلال 5 سنوات) أو لا (تكرر التجاوز).',
        requiredActionEn: 'Please specify whether this is the first exceedance in 5 years.',
        limitationsAr: 'تقدير معلق لحين تأكيد شرط عدم التكرار خلال 5 سنوات.',
        limitationsEn: 'Pending confirmation of first-time exceedance within 5 years.',
        citations: [getRuleMeta('TAX-002')],
        needsReferral: false,
      };
    }

    if (exceedance.status === 'continue_1_5_percent' && exceedance.calculation) {
      return {
        decision: 'ANSWERED',
        matchedRuleIds: ['TAX-002', 'TAX-001'],
        trustStatus: 'موثق',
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
        needsReferral: false,
      };
    }

    return {
      decision: 'ANSWERED',
      matchedRuleIds: ['TAX-002'],
      trustStatus: 'موثق',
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
        trustStatus: 'موثق',
        missingFields: [
          {
            field: 'annualTurnover',
            labelAr: 'حجم الأعمال السنوي (بالجنيه)',
            labelEn: 'Annual Turnover (EGP)',
            promptAr: 'لتحديد الشريحة الضريبية المبسطة وحساب الضريبة الاسترشادية، ما هو حجم أعمالك (مبيعاتك/إيراداتك) السنوي بالجنيه المصري؟',
            promptEn: 'To determine your simplified tax bracket, what is your annual turnover in EGP?',
          },
        ],
        resultSummaryAr: 'بيانات ناقصة: يلزم تحديد حجم الأعمال السنوي فقط لحساب الشريحة.',
        resultSummaryEn: 'Missing Data: Annual turnover is required to calculate your tax bracket.',
        explanationAr:
          'تعتمد ضريبة القانون 6 لسنة 2025 على حجم الأعمال السنوي (وليس الربح)، لذا لا يمكن إصدار رقم تقديري قبل معرفة حجم الأعمال.',
        explanationEn:
          'Law 6/2025 tax is calculated strictly on annual turnover (not net profit), so the turnover figure is required first.',
        requiredActionAr: 'أدخل إجمالي حجم أعمالك السنوي بالجنيه.',
        requiredActionEn: 'Please provide your total annual turnover in EGP.',
        limitationsAr: 'لا يصدر حكم قبل استيفاء البيان اللازم.',
        limitationsEn: 'No tax calculation issued until turnover is provided.',
        citations: [getRuleMeta('TAX-001'), getRuleMeta('CRIT-001')],
        needsReferral: false,
      };
    }

    const calc = calculateTaxBracket(facts.annualTurnover);
    return {
      decision: 'ANSWERED',
      matchedRuleIds: ['TAX-001', 'CRIT-001'],
      trustStatus: 'موثق',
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
      needsReferral: false,
    };
  }

  // 8. Check JOIN-001: Joining simplified regime
  if (topic === 'joining_regime') {
    return {
      decision: 'ANSWERED',
      matchedRuleIds: ['JOIN-001', 'CRIT-001'],
      trustStatus: 'موثق',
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
        expiryAlert: `تنبيه المهلة القانونية: لا يُسمح بالعدول قبل ${calc.earliestOptOutDate}`,
        needsReferral: false,
      };
    }

    return {
      decision: 'ANSWERED',
      matchedRuleIds: ['EXIT-001'],
      trustStatus: 'موثق',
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
      needsReferral: false,
    };
  }

  // 10. Check BOOK-001: Exclusive simplified bookkeeping list
  if (topic === 'bookkeeping') {
    return {
      decision: 'ANSWERED',
      matchedRuleIds: ['BOOK-001'],
      trustStatus: 'موثق',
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
      needsReferral: false,
    };
  }

  // 11. Check EXEMPT-001: Stamp duty, development fee, notarization, capital gains & dividends (Articles 7-9)
  if (topic === 'exemptions') {
    return {
      decision: 'ANSWERED',
      matchedRuleIds: ['EXEMPT-001'],
      trustStatus: 'موثق',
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
      needsReferral: false,
    };
  }

  // 12. Check FACIL-001: Quarterly VAT, Annual Jan Payroll, 5-year Audit, No Withholding, 3-month VAT refund (Arts. 11-12 + Law 149/2026 Art. 30)
  if (topic === 'procedural_facilitations') {
    return {
      decision: 'ANSWERED',
      matchedRuleIds: ['FACIL-001'],
      trustStatus: 'موثق',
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
      needsReferral: false,
    };
  }

  // 13. Check CRIT-001: Turnover criterion (Article 2)
  if (topic === 'turnover_criterion') {
    return {
      decision: 'ANSWERED',
      matchedRuleIds: ['CRIT-001'],
      trustStatus: 'موثق',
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
      needsReferral: false,
    };
  }

  // 13. General inquiry -> Check if turnover is needed or provide general Law 6 summary / escalate if ambiguous
  if (facts.missingFieldPromptCount >= 2) {
    return buildEscalationForInsufficientData('تعذر استيفاء البيانات اللازمة بعد سؤالين استيضاحيين.');
  }

  return {
    decision: 'NEED_DATA',
    matchedRuleIds: ['TAX-001', 'JOIN-001'],
    trustStatus: 'موثق',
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
    resultSummaryAr: 'استكمال بيانات الحالة: يُرجى تحديد حجم الأعمال ونوع التيسير المطلوب.',
    resultSummaryEn: 'Case Details Needed: Please specify your annual turnover and requested topic.',
    explanationAr:
      'تشترط قواعد النظام الضريبي المبسط تحديد حجم الأعمال السنوي وطبيعة الطلب لتطبيق القاعدة الحتمية المناسبة دون تخمين.',
    explanationEn:
      'The simplified tax rules require knowing your annual turnover and specific inquiry topic before applying a deterministic rule.',
    requiredActionAr: 'أدخل حجم الأعمال السنوي وحدد استفسارك.',
    requiredActionEn: 'Provide your annual turnover and question.',
    limitationsAr: 'لا يصدر حكم ضريبي قبل استيفاء البيانات اللازمة.',
    limitationsEn: 'No ruling issued until required facts are supplied.',
    citations: [getRuleMeta('TAX-001')],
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
  // Never show confident follow-ups on abstention/escalation!
  if (
    evaluation.needsReferral ||
    evaluation.decision === 'ABSTAIN_OUT_OF_SCOPE' ||
    evaluation.decision === 'ABSTAIN_CONFLICT' ||
    evaluation.decision === 'ESCALATE_REVIEW' ||
    evaluation.decision === 'SUSPEND_SOURCE'
  ) {
    return [];
  }

  if (evaluation.decision === 'NEED_DATA') {
    return [];
  }

  const ruleIds = evaluation.matchedRuleIds;

  if (language === 'en') {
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
    NEED_DATA: 'استكمال بيانات',
    ESCALATE_REVIEW: 'إحالة لمختص',
    ABSTAIN_CONFLICT: 'امتناع (تعارض مصادر)',
    ABSTAIN_OUT_OF_SCOPE: 'غير مغطى (خارج النطاق)',
    SUSPEND_SOURCE: 'تعليق للمراجعة',
  };
  return map[decision] || decision;
}

