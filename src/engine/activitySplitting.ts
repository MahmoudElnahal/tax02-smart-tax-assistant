import {
  buildEconomicIndependenceMatrix,
  extractEconomicIndependenceFacts,
  hasEconomicIndependenceSignals,
} from './economicIndependence.ts';
import type {
  ActivitySplittingFacts,
  CaseFacts,
  ContradictionReport,
  LanguageCode,
  LegalCitation,
  LegalLayersBreakdown,
  RequestIntentType,
  RuleEvaluationOutput,
  SubQuestionAnswer,
} from './types.ts';

export const ARTICLE_4_2_EXPLICIT_TEXT_AR =
  'المادة (4) بند (2) من القانون رقم 6 لسنة 2025: «لا تسري أحكام هذا القانون على الحالات الآتية: ... 2- المشروعات التي تقوم بأي فعل أو سلوك بقصد الدخول تحت مظلة هذا القانون بغير وجه حق بما في ذلك تقسيم أو تجزئة النشاط القائم دون وجود مبرر اقتصادي ويقع عبء إثبات ذلك على المصلحة.»';

export const ARTICLE_4_2_EXPLICIT_TEXT_EN =
  'Article 4(2) of Law No. 6 of 2025: "The provisions of this Law shall not apply to: ... 2- Projects engaging in any act or conduct aimed at unlawfully entering under the umbrella of this Law, including dividing or splitting an existing activity without economic justification, and the burden of proving this rests on the Tax Authority."';

export const BURDEN_OF_PROOF_AR =
  'يقع عبء إثبات قيام فعل التحايل أو تقسيم/تجزئة النشاط القائم دون مبرر اقتصادي قانونًا على عاتق مصلحة الضرائب المصرية بصريح نص المادة (4) بند (2)، ولا ينتقل هذا العبء إلى الممول دون سند قانوني.';

export const BURDEN_OF_PROOF_EN =
  'Under Article 4(2), the Egyptian Tax Authority strictly bears the legal burden of proving unlawful conduct or activity splitting without economic justification; this burden may not be shifted onto the taxpayer without legal basis.';

export const ADVISORY_INDICATORS_NOTICE_AR =
  'تنبيه قانوني: مؤشرات الفحص أو القرائن الاسترشادية (مثل: استقلالية الإدارة والحسابات والفواتير والسجل التجاري أو التمايز التشغيلي) هي أدوات فحص استرشادية فقط وليست شروطًا قانونية مستقلة منصوصًا عليها في القانون 6 لسنة 2025.';

export const ADVISORY_INDICATORS_NOTICE_EN =
  'Legal Notice: Audit indicators and guidance indicia (e.g., independent management, separate bank accounts/invoices, commercial registration, or operational differentiation) are strictly advisory inspection criteria and are NOT standalone statutory conditions under Law 6 of 2025.';

export function createEmptyActivitySplittingFacts(): ActivitySplittingFacts {
  return {
    hasFamilyRelationship: null,
    hasSharedSuppliers: null,
    hasSharedTransport: null,
    hasSharedPremisesOrStaff: null,
    hasSeparateCommercialReg: null,
    hasSeparateTaxFile: null,
    hasSeparateAccountsOrInvoices: null,
    isPreExistingActivitySplit: null,
    economicJustificationClaimed: null,
    separateManagementOrDecision: null,
    combinedTurnoverExceeds20M: null,
    inventoryOwnershipTransferTiming: null,
    riskBearer: null,
    invoiceNature: null,
    hasBankTransfersBetweenEntities: null,
    hasIndependentPricing: null,
    returnsRiskBearer: null,
    hasIndependentCustomers: null,
    usesOtherCompanyWarehouse: null,
    usesOtherCompanyEmployees: null,
  };
}

export function mergeActivitySplittingFacts(
  prev?: ActivitySplittingFacts,
  incoming?: Partial<ActivitySplittingFacts>
): ActivitySplittingFacts {
  const base = prev ?? createEmptyActivitySplittingFacts();
  if (!incoming) return base;
  return {
    hasFamilyRelationship: incoming.hasFamilyRelationship ?? base.hasFamilyRelationship,
    hasSharedSuppliers: incoming.hasSharedSuppliers ?? base.hasSharedSuppliers,
    hasSharedTransport: incoming.hasSharedTransport ?? base.hasSharedTransport,
    hasSharedPremisesOrStaff: incoming.hasSharedPremisesOrStaff ?? base.hasSharedPremisesOrStaff,
    hasSeparateCommercialReg: incoming.hasSeparateCommercialReg ?? base.hasSeparateCommercialReg,
    hasSeparateTaxFile: incoming.hasSeparateTaxFile ?? base.hasSeparateTaxFile,
    hasSeparateAccountsOrInvoices:
      incoming.hasSeparateAccountsOrInvoices ?? base.hasSeparateAccountsOrInvoices,
    isPreExistingActivitySplit:
      incoming.isPreExistingActivitySplit ?? base.isPreExistingActivitySplit,
    economicJustificationClaimed:
      incoming.economicJustificationClaimed ?? base.economicJustificationClaimed,
    separateManagementOrDecision:
      incoming.separateManagementOrDecision ?? base.separateManagementOrDecision,
    combinedTurnoverExceeds20M:
      incoming.combinedTurnoverExceeds20M ?? base.combinedTurnoverExceeds20M,
    inventoryOwnershipTransferTiming:
      incoming.inventoryOwnershipTransferTiming ?? base.inventoryOwnershipTransferTiming ?? null,
    riskBearer: incoming.riskBearer ?? base.riskBearer ?? null,
    invoiceNature: incoming.invoiceNature ?? base.invoiceNature ?? null,
    hasBankTransfersBetweenEntities:
      incoming.hasBankTransfersBetweenEntities ?? base.hasBankTransfersBetweenEntities ?? null,
    hasIndependentPricing: incoming.hasIndependentPricing ?? base.hasIndependentPricing ?? null,
    returnsRiskBearer: incoming.returnsRiskBearer ?? base.returnsRiskBearer ?? null,
    hasIndependentCustomers:
      incoming.hasIndependentCustomers ?? base.hasIndependentCustomers ?? null,
    usesOtherCompanyWarehouse:
      incoming.usesOtherCompanyWarehouse ?? base.usesOtherCompanyWarehouse ?? null,
    usesOtherCompanyEmployees:
      incoming.usesOtherCompanyEmployees ?? base.usesOtherCompanyEmployees ?? null,
  };
}

export function detectHypotheticalScenario(text: string): boolean {
  const normalized = text.toLowerCase();
  return /(لو\s*فرضنا|على\s*سبيل\s*الافتراض|سيناريو\s*افتراضي|افترض\s*أن|تخيل\s*لو|مثلاً\s*لو|حالة\s*افتراضية|حالة\s*أخرى\s*افتراضية|بفرض\s*أن|hypothetically|what\s+if\b|suppose\s+that|hypothetical\s+scenario)/i.test(
    normalized
  );
}

export function extractActivitySplittingFacts(text: string): Partial<ActivitySplittingFacts> {
  const t = text.toLowerCase();
  const patch: Partial<ActivitySplittingFacts> = {};

  if (
    /(قرابة|علاقة\s*أسرية|أخي|اخي|أخويا|اخويا|والدي|ابني|زوجتي|زوجي|أختي|شقيق|عائلة|أبناء|قريب|family|brother|sister|father|spouse|relative)/i.test(
      t
    )
  ) {
    patch.hasFamilyRelationship = true;
  }

  if (/(نفس\s*الموردين|موردين\s*مشتركين|مورد\s*مشترك|نفس\s*المورد|shared\s*supplier|same\s*supplier)/i.test(t)) {
    patch.hasSharedSuppliers = true;
  }

  if (
    /(نفس\s*وسيلة\s*النقل|وسائل\s*نقل\s*مشتركة|نفس\s*السيارة|نفس\s*العربية|نقل\s*مشترك|shared\s*transport|same\s*vehicle)/i.test(
      t
    )
  ) {
    patch.hasSharedTransport = true;
  }

  if (/(نفس\s*المقر|مقر\s*مشترك|نفس\s*العمالة|موظفين\s*مشتركين|shared\s*premises|shared\s*staff)/i.test(t)) {
    patch.hasSharedPremisesOrStaff = true;
  }

  if (/(سجل\s*تجاري\s*مستقل|سجل\s*مستقل|سجلين\s*تجاريين|separate\s*commercial\s*reg)/i.test(t)) {
    patch.hasSeparateCommercialReg = true;
  } else if (/(نفس\s*السجل\s*التجاري|سجل\s*تجاري\s*واحد|same\s*commercial\s*reg)/i.test(t)) {
    patch.hasSeparateCommercialReg = false;
  }

  if (/(ملف\s*ضريبي\s*مستقل|بطاقة\s*ضريبية\s*مستقلة|ملفين\s*ضريبيين|separate\s*tax\s*file)/i.test(t)) {
    patch.hasSeparateTaxFile = true;
  }

  if (
    /(حسابات\s*منفصلة|فواتير\s*منفصلة|حساب\s*بنكي\s*مستقل|فواتير\s*مستقلة|separate\s*account|separate\s*invoice)/i.test(
      t
    )
  ) {
    patch.hasSeparateAccountsOrInvoices = true;
  } else if (
    /(نفس\s*الفواتير|كل\s*الفواتير.*من\s*نفس|حسابات\s*مختلطة|نفس\s*الحساب\s*البنكي|same\s*invoice|mixed\s*account)/i.test(
      t
    )
  ) {
    patch.hasSeparateAccountsOrInvoices = false;
  }

  if (/(إدارة\s*مستقلة|يدير\s*كل\s*منا|قرارات\s*منفصلة|independent\s*management)/i.test(t)) {
    patch.separateManagementOrDecision = true;
  }

  if (
    /(تقسيم\s*نشاط\s*قائم|قسمنا\s*النشاط\s*القائم|تجزئة\s*النشاط\s*القائم|عشان\s*ندخل.*20\s*مليون|بقصد\s*الدخول.*بغير\s*وجه\s*حق|split\s+an\s+existing)/i.test(
      t
    )
  ) {
    patch.isPreExistingActivitySplit = true;
  } else if (/(نشاط\s*جديد\s*بالكامل|تأسيس\s*جديد|لم\s*يكن\s*قائماً|مشروع\s*مستقل\s*جديد)/i.test(t)) {
    patch.isPreExistingActivitySplit = false;
  }

  const hasNegatedJustification =
    /(?:بدون|دون(?:\s*وجود)?|بغير|عدم\s*وجود|لا\s*يوجد)\s*(?:أي\s*)?(?:ال)?مبرر\s*(?:ال)?اقتصادي/i.test(
      t
    );
  const isAskingAboutJustification =
    /(?:ما\s*(?:هو|هي|ضوابط|معايير)|ضوابط\s*(?:ال)?مبرر|معايير\s*(?:ال)?مبرر|هل\s*يوجد\s*مبرر)/i.test(t);

  if (
    !hasNegatedJustification &&
    !isAskingAboutJustification &&
    /((?:لوجود|عندنا|يوجد|بسبب)\s*مبرر\s*اقتصادي|توسع\s*جغرافي|محافظة\s*أخرى|سوق\s*جديد|خط\s*إنتاج\s*جديد|تخصص\s*مختلف|شريك\s*ممول|geographic\s*expansion|new\s*market)/i.test(
      t
    )
  ) {
    const match = text.match(
      /(توسع\s*جغرافي[^،.\n]*|محافظة\s*أخرى[^،.\n]*|سوق\s*جديد[^،.\n]*|خط\s*إنتاج\s*جديد[^،.\n]*|تخصص\s*مختلف[^،.\n]*)/i
    );
    patch.economicJustificationClaimed = match ? match[1].trim() : 'مذكور بسياق الطلب';
  }

  if (/(مجموع.*تجاوز\s*20|أكثر\s*من\s*20\s*مليون|تخطي\s*الـ?\s*20\s*مليون|exceed.*20)/i.test(t)) {
    patch.combinedTurnoverExceeds20M = true;
  }

  return {
    ...patch,
    ...extractEconomicIndependenceFacts(text),
  };
}

export function detectRequestIntents(text: string): RequestIntentType[] {
  const t = text.toLowerCase();
  const intents: RequestIntentType[] = [];

  if (/(ما\s*نص|نص\s*المادة|تفسير|ما\s*المقصود|معنى\s*(?:تجزئة|المادة)|اشرح\s*المادة|شرح\s*نص|interpret|meaning\s+of\s+article)/i.test(t)) {
    intents.push('text_interpretation');
  }
  if (/(عبء\s*الإثبات|على\s*من\s*يقع|مين\s*عليه\s*يثبت|مين\s*يثبت|إثبات\s*ذلك|burden\s*of\s*proof|who\s*must\s*prove)/i.test(t)) {
    intents.push('burden_of_proof');
  }
  if (
    /(المعلومات\s*الناقصة|البيانات\s*الناقصة|إيه\s*المطلوب|ما\s*البيانات\s*المطلوبة|ما\s*الذي\s*ينقص|نحتاج\s*معرفة\s*إيه|missing\s*info|missing\s*data|what\s*information\s*is\s*missing)/i.test(
      t
    )
  ) {
    intents.push('missing_info_analysis');
  }
  if (
    /((?:ال)?مبرر\s*(?:ال)?اقتصادي|ضوابط\s*(?:ال)?مبرر|معايير\s*(?:ال)?مبرر|قرائن|مؤشرات\s*الفحص|economic\s*justification|business\s*rationale|indicators)/i.test(
      t
    )
  ) {
    intents.push('economic_justification');
  }
  if (hasEconomicIndependenceSignals(text)) {
    intents.push('economic_independence');
  }
  if (
    /(هل\s*يُعد|هل\s*يعتبر|هل\s*ده\s*تجزئة|هل\s*أستفيد|هل\s*ينطبق|حالتي|فتحت|عندي|نشاطين|أنا\s*و|أخي|شقيق|نفس\s*المورد|وسيلة\s*النقل|does\s*this\s*count|apply\s+to\s+my\s+case)/i.test(
      t
    )
  ) {
    intents.push('legal_application');
  }
  if (/(تناقض|تعارض|contradict|conflict)/i.test(t)) {
    intents.push('contradiction_detection');
  }

  // Count question marks or Arabic conjunction sub-questions
  const questionMarks = (text.match(/[؟?]/g) || []).length;
  if (intents.length > 1 || questionMarks >= 2) {
    if (!intents.includes('compound_inquiry')) {
      intents.push('compound_inquiry');
    }
  }

  if (intents.length === 0) {
    intents.push('legal_application');
  }

  return intents;
}

export function detectCaseContradictions(params: {
  userMessage: string;
  prevFacts: CaseFacts;
  incomingTurnover?: number;
  incomingReg?: CaseFacts['registrationStatus'];
  incomingSplit?: Partial<ActivitySplittingFacts>;
  isHypothetical: boolean;
}): ContradictionReport | null {
  const { userMessage, prevFacts, incomingTurnover, incomingReg, incomingSplit, isHypothetical } =
    params;

  // Rule 9: Hypothetical scenarios are isolated and do NOT contradict previous real case facts
  const conflictsAr: string[] = [];
  const conflictsEn: string[] = [];

  // 1. Multiple conflicting turnovers in the SAME message (for the same project, not bracket ranges)
  const turnoverMatches = Array.from(
    userMessage.matchAll(/(\d+(?:[.,]\d+)?)\s*(مليون|million)\b/gi)
  ).map((m) => Math.round(parseFloat(m[1].replace(',', '.')) * 1_000_000));
  const uniqueTurnovers = Array.from(new Set(turnoverMatches)).filter(
    (n) => !Number.isNaN(n) && n !== 20_000_000 && n !== 24_000_000
  );
  // Ignore if user talks about two separate projects ("نشاطي ... ونشاط أخي ...") or threshold comparisons
  const mentionsTwoBusinesses =
    /(نشاطين|نشاطي.*نشاط\s*أخي|مشروعين|شركتين|الأول.*الثاني|both\s*businesses|two\s*businesses)/i.test(
      userMessage
    );
  const mentionsGrowthTransition =
    /(زاد|ارتفع|بعد\s*ما\s*كان|السنة\s*اللي\s*فاتت|السنة\s*الجاية|تعديل|تصحيح|بدل\s*من|grew|increased)/i.test(
      userMessage
    );

  if (uniqueTurnovers.length >= 2 && !mentionsTwoBusinesses && !mentionsGrowthTransition) {
    conflictsAr.push(
      `ورود قيمتين مختلفتين لحجم الأعمال في نفس الرسالة (${uniqueTurnovers[0].toLocaleString('en-US')} جنيه مقابل ${uniqueTurnovers[1].toLocaleString('en-US')} جنيه).`
    );
    conflictsEn.push(
      `Two conflicting annual turnover figures in the same message (${uniqueTurnovers[0].toLocaleString('en-US')} vs ${uniqueTurnovers[1].toLocaleString('en-US')} EGP).`
    );
  } else if (
    !isHypothetical &&
    !mentionsTwoBusinesses &&
    !mentionsGrowthTransition &&
    prevFacts.annualTurnover !== null &&
    typeof incomingTurnover === 'number' &&
    incomingTurnover !== prevFacts.annualTurnover
  ) {
    conflictsAr.push(
      `تعارض في حجم الأعمال المسجل للحالة الفعلية: سبق ذكر (${prevFacts.annualTurnover.toLocaleString('en-US')} جنيه) والآن ورد (${incomingTurnover.toLocaleString('en-US')} جنيه) دون توضيح ما إذا كان تصحيحًا أم نشاطًا آخر.`
    );
    conflictsEn.push(
      `Conflicting actual case turnover: previously stated ${prevFacts.annualTurnover.toLocaleString('en-US')} EGP, now stated ${incomingTurnover.toLocaleString('en-US')} EGP without clarification.`
    );
  }

  // 2. Contradictory registration status in same message or across actual turns
  const mentionsBothReg =
    /(مسجل\s*ضريبيًا|عندي\s*ملف\s*ضريبي|عندي\s*بطاقة\s*ضريبية)/i.test(userMessage) &&
    /(غير\s*مسجل|مش\s*مسجل|لسه\s*مسجلتش)/i.test(userMessage);
  if (mentionsBothReg && !mentionsTwoBusinesses) {
    conflictsAr.push('ذكر كون المنشأة «مسجلة ضريبيًا» و«غير مسجلة» في الوقت ذاته دون التمييز بين كيانين.');
    conflictsEn.push('Simultaneous claim of being both tax-registered and unregistered without distinguishing two entities.');
  } else if (
    !isHypothetical &&
    !mentionsTwoBusinesses &&
    prevFacts.registrationStatus &&
    incomingReg &&
    prevFacts.registrationStatus !== incomingReg
  ) {
    conflictsAr.push(
      `تعارض في حالة التسجيل الضريبي للحالة الفعلية: (${prevFacts.registrationStatus === 'registered' ? 'مسجل' : 'غير مسجل'}) مقابل (${incomingReg === 'registered' ? 'مسجل' : 'غير مسجل'}).`
    );
    conflictsEn.push(
      `Conflicting registration status across turns (${prevFacts.registrationStatus} vs ${incomingReg}).`
    );
  }

  // 3. Activity splitting internal contradiction:
  // Only flag when commercial registration separation OR accounts/invoices separation is directly contradicted
  // (e.g. claiming full independence/separate commercial reg while also stating invoices issue from the SAME commercial reg,
  // or claiming separate accounts while stating mixed/same invoices — without treating separate commercial reg + deferred settlement as self-contradictory).
  const prevSplit = prevFacts.activitySplittingFacts;
  const claimsSeparateReg =
    prevSplit?.hasSeparateCommercialReg === true ||
    incomingSplit?.hasSeparateCommercialReg === true ||
    /(سجل\s*(?:تجاري\s*)?مستقل|مستقل\s*تمامًا|كيان\s*منفصل)/i.test(userMessage);
  const claimsSameReg =
    prevSplit?.hasSeparateCommercialReg === false ||
    incomingSplit?.hasSeparateCommercialReg === false ||
    /(من\s*نفس\s*السجل\s*التجاري|تحت\s*نفس\s*المنشأة\s*القائمة)/i.test(userMessage);

  const claimsSeparateAccounts =
    prevSplit?.hasSeparateAccountsOrInvoices === true ||
    incomingSplit?.hasSeparateAccountsOrInvoices === true ||
    /(مستقل\s*تمامًا|حسابات\s*منفصلة|فواتير\s*منفصلة)/i.test(userMessage);
  const claimsSameAccounts =
    prevSplit?.hasSeparateAccountsOrInvoices === false ||
    incomingSplit?.hasSeparateAccountsOrInvoices === false ||
    /(من\s*نفس\s*الفواتير|نفس\s*الحساب\s*البنكي|حسابات\s*مختلطة)/i.test(userMessage);

  if ((claimsSeparateReg && claimsSameReg) || (claimsSeparateAccounts && claimsSameAccounts)) {
    conflictsAr.push(
      'تعارض جوهري في توصيف الاستقلالية: التصريح بوجود «استقلال تام أو حسابات/سجل منفصل» مقابل التصريح بأن «الفواتير أو المبيعات تصدر من نفس السجل التجاري أو المنشأة القائمة».'
    );
    conflictsEn.push(
      'Material independence contradiction: claiming full separation/independent accounts while stating invoices or sales issue under the same pre-existing commercial registration.'
    );
  }

  // 4. Pre-existing activity split vs brand-new activity contradiction
  if (
    /(جديد\s*تمامًا|لم\s*يكن\s*قائمًا|نشاط\s*مستقل\s*جديد)/i.test(userMessage) &&
    /(تقسيم\s*نشاط\s*قائم|قسمنا\s*النشاط\s*القائم|مقتطع\s*من\s*النشاط\s*القائم)/i.test(userMessage)
  ) {
    conflictsAr.push(
      'تعارض بين وصف النشاط بأنه «مشروع جديد بالكامل لم يكن قائمًا» وبين وصفه بأنه «تقسيم أو امتداد مقتطع من نشاط قائم».'
    );
    conflictsEn.push(
      'Contradiction between describing the activity as completely new vs split from a pre-existing business.'
    );
  }

  if (conflictsAr.length === 0) {
    return null;
  }

  return {
    detected: true,
    conflictingStatementsAr: conflictsAr,
    conflictingStatementsEn: conflictsEn,
    clarifyingQuestionAr:
      'يرجى توضيح أي البيانين يعبر عن الواقع الفعلي لحالتك (أو تأكيد ما إذا كان الحديث عن مشروعين مختلفين أم تصحيح لرقم سابق) قبل استكمال التقييم.',
    clarifyingQuestionEn:
      'Please clarify which statement reflects the actual facts of your case (or whether you are referring to two distinct entities or correcting an earlier figure) before completing the evaluation.',
  };
}

function buildMissingFactsList(split: ActivitySplittingFacts, lang: LanguageCode): string[] {
  if (lang === 'en') {
    const missing: string[] = [];
    if (split.isPreExistingActivitySplit === null) {
      missing.push('Whether there was a pre-existing business activity that was split, or if each activity was established independently from inception.');
    }
    if (split.hasSeparateCommercialReg === null || split.hasSeparateTaxFile === null) {
      missing.push('Whether each entity holds an independent commercial registration, tax file, and licensing.');
    }
    if (split.hasSeparateAccountsOrInvoices === null) {
      missing.push('Whether financial accounts, bank accounts, and e-invoices/e-receipts are strictly separated between the two entities.');
    }
    if (split.separateManagementOrDecision === null) {
      missing.push('Whether management, operational control, and commercial decision-making are genuinely independent.');
    }
    if (!split.economicJustificationClaimed) {
      missing.push('The actual economic or commercial rationale behind the structure (e.g., new geographic branch, distinct product line, independent partner capital).');
    }
    if (split.combinedTurnoverExceeds20M === null) {
      missing.push('The annual turnover of each activity and whether their combined turnover relates to the EGP 20 million ceiling.');
    }
    return missing;
  }

  const missing: string[] = [];
  if (split.isPreExistingActivitySplit === null) {
    missing.push('هل كان هناك نشاط قائم ومملوك لطرف واحد وجرى تقسيمه، أم تأسس كل نشاط بشكل مستقل منذ بدايته؟');
  }
  if (split.hasSeparateCommercialReg === null || split.hasSeparateTaxFile === null) {
    missing.push('هل لكل مشروع كيان قانوني وسجل تجاري وملف ضريبي مستقل أم يرتبطان بنفس الكيان؟');
  }
  if (split.hasSeparateAccountsOrInvoices === null) {
    missing.push('هل توجد حسابات بنكية ودفاتر وإيصالات/فواتير إلكترونية منفصلة لكل مشروع دون تداخل؟');
  }
  if (split.separateManagementOrDecision === null) {
    missing.push('هل الإدارة الفعلية والسيطرة التشغيلية واتخاذ القرار التجاري مستقلة لكل مشروع؟');
  }
  if (!split.economicJustificationClaimed) {
    missing.push('ما هو الدافع أو المبرر الاقتصادي الفعلي لتعدد الكيانات (مثل التوسع الجغرافي، اختلاف خط النشاط، أو دخول شركاء مستقلين)؟');
  }
  if (split.combinedTurnoverExceeds20M === null) {
    missing.push('ما حجم الأعمال السنوي الفعلي لكل مشروع وهل يثير مجموعهما مسألة حد الـ 20 مليون جنيه؟');
  }
  return missing;
}

export function evaluateActivitySplittingCase(params: {
  userMessage: string;
  facts: CaseFacts;
  prevFacts?: CaseFacts;
  citation: LegalCitation;
  language: LanguageCode;
  contradiction?: ContradictionReport | null;
  hypotheticalIsolated?: boolean;
}): RuleEvaluationOutput {
  const { userMessage, facts, prevFacts, citation, language, contradiction, hypotheticalIsolated } = params;
  const split = mergeActivitySplittingFacts(
    facts.activitySplittingFacts,
    extractActivitySplittingFacts(userMessage)
  );
  const intents = detectRequestIntents(userMessage);
  const econSignals = hasEconomicIndependenceSignals(userMessage, split);
  const economicIndependenceAnalysis = econSignals
    ? buildEconomicIndependenceMatrix({
        prevSplit: prevFacts?.activitySplittingFacts,
        currentSplit: split,
      })
    : undefined;

  const hasTextIntent = intents.includes('text_interpretation');
  const hasBurdenIntent = intents.includes('burden_of_proof');
  const hasMissingIntent = intents.includes('missing_info_analysis');
  const hasEconIntent = intents.includes('economic_justification');
  const hasEconIndependenceIntent = Boolean(economicIndependenceAnalysis);
  const hasApplicationIntent = intents.includes('legal_application');

  const missingListAr = buildMissingFactsList(split, 'ar');
  const missingListEn = buildMissingFactsList(split, 'en');

  // Detect any non-conclusive shared/family markers present
  const nonConclusiveFactsAr: string[] = [];
  if (split.hasFamilyRelationship) nonConclusiveFactsAr.push('وجود علاقة أسرية أو قرابة');
  if (split.hasSharedSuppliers) nonConclusiveFactsAr.push('التعامل مع موردين مشتركين');
  if (split.hasSharedTransport) nonConclusiveFactsAr.push('استخدام وسائل نقل مشتركة');
  if (split.hasSharedPremisesOrStaff) nonConclusiveFactsAr.push('اشتراك في مقر أو عمالة');

  const hasAdmittedArtificialSplit =
    split.isPreExistingActivitySplit === true &&
    !split.economicJustificationClaimed &&
    /(بقصد\s*الدخول.*بغير\s*وجه\s*حق|بدون\s*مبرر\s*اقتصادي|عشان\s*نهرب\s*من|للبقاء\s*تحت\s*20)/i.test(
      userMessage
    );

  const userExplicitlyAsksReferral =
    /(إحالة\s*لموظف|فحص\s*رسمي|تحويل\s*للمأمورية|مراجعة\s*موظف\s*المصلحة)/i.test(userMessage);

  // Build dynamic sub-question answers (Request 1 Rule 2 + Request 2 Rules 1 & 2)
  const subQuestionAnswers: SubQuestionAnswer[] = [];

  if (hasTextIntent) {
    subQuestionAnswers.push({
      id: 'SQ-TEXT',
      subQuestionAr: 'ما النص القانوني الصريح وتفسير المادة (4) بند (2)؟',
      subQuestionEn: 'What is the explicit text and interpretation of Article 4(2)?',
      answerAr: `${ARTICLE_4_2_EXPLICIT_TEXT_AR} — التفسير: لا يُستبعد المشروع من القانون إلا إذا ثبت قيامه بفعل أو سلوك بقصد الدخول بغير وجه حق، ومن صوره تقسيم أو تجزئة نشاط قائم دون مبرر اقتصادي، ولا يكفي مجرد التشابه أو الارتباط الظاهري.`,
      answerEn: `${ARTICLE_4_2_EXPLICIT_TEXT_EN} — Interpretation: Exclusion applies only when conduct aims to unlawfully enter the regime (such as splitting an existing activity without economic justification), not merely due to similarity or commercial overlap.`,
      ruleId: 'EXCL-002',
      lawCitation: 'القانون 6 لسنة 2025 — المادة (4) بند (2)',
    });
  }

  if (hasBurdenIntent) {
    subQuestionAnswers.push({
      id: 'SQ-BURDEN',
      subQuestionAr: 'على من يقع عبء الإثبات في شبهة تجزئة النشاط؟',
      subQuestionEn: 'Who bears the burden of proof in activity splitting?',
      answerAr: BURDEN_OF_PROOF_AR,
      answerEn: BURDEN_OF_PROOF_EN,
      ruleId: 'EXCL-002',
      lawCitation: 'القانون 6 لسنة 2025 — المادة (4) بند (2)',
    });
  }

  if (hasEconIntent) {
    subQuestionAnswers.push({
      id: 'SQ-ECON',
      subQuestionAr: 'كيف يُفحص المبرر الاقتصادي وما وضع المؤشرات الاسترشادية؟',
      subQuestionEn: 'How is economic justification examined and what is the status of advisory indicators?',
      answerAr: split.economicJustificationClaimed
        ? `الوقائع المذكورة تتضمن إشارة إلى مبرر اقتصادي («${split.economicJustificationClaimed}»). وعند الفحص تُراجع وقائع مثل استقلالية الإدارة والتمويل والحسابات والفواتير والواقع التشغيلي، مع التأكيد أن هذه المؤشرات الاسترشادية ليست شروطًا قانونية مستقلة، وأن عبء نفي المبرر الاقتصادي وإثبات التحايل يقع على مصلحة الضرائب.`
        : `تتعلق وقائع فحص المبرر الاقتصادي بمدى وجود سبب تجاري أو تشغيلي حقيقي لتعدد الكيانات (كالتوسع الجغرافي، أو اختلاف النشاط، أو فصل المخاطر والتمويل)، وتُراجع قرائن مثل استقلالية الإدارة والحسابات والفواتير والسجل. ${ADVISORY_INDICATORS_NOTICE_AR}`,
      answerEn: split.economicJustificationClaimed
        ? `The stated facts reference an economic rationale ("${split.economicJustificationClaimed}"). Examination considers operational, managerial, and accounting separation, while noting advisory indicators are NOT standalone legal conditions and ETA bears the burden of proof.`
        : `Examining economic justification reviews genuine commercial or operational reasons (geographic expansion, distinct lines, independent capital/management). ${ADVISORY_INDICATORS_NOTICE_EN}`,
      ruleId: 'EXCL-002',
      lawCitation: 'القانون 6 لسنة 2025 — المادة (4) بند (2)',
    });
  }

  if (hasApplicationIntent) {
    const familyClauseAr =
      nonConclusiveFactsAr.length > 0
        ? `وجود (${nonConclusiveFactsAr.join('، ')}) لا يُعد بمفرده دليلًا حاسمًا ولا يُنشئ مخالفة تلقائية لتجزئة النشاط دون فحص باقي الوقائع الفعلية (مثل وحدة النشاط القائم سابقًا من عدمه واستقلال الإدارة والحسابات والمبرر الاقتصادي).`
        : split.isPreExistingActivitySplit === false
          ? 'وفق الوقائع المصرح بها عن نشأة مستقلة غير مقتطعة من نشاط قائم، لا تتحقق قرينة التجزئة من تلقاء ذاتها، ويظل الحسم مرهونًا بوقائع الاستقلال الفعلي.'
          : hasAdmittedArtificialSplit
            ? 'الوقائع المصرح بها تشير إلى تقسيم نشاط قائم دون مبرر اقتصادي وبقصد الدخول تحت المظلة، وهو ما يستوجب مراجعة بشرية مختصة مع بقاء عبء الإثبات على المصلحة.'
            : 'تطبيق المادة (4) بند (2) على الحالة يتوقف على التحقق من وجود نشاط قائم جرى تقسيمه فعليًا دون مبرر اقتصادي، وهو ما لا يزال غير محسوم بالوقائع الحالية.';

    const familyClauseEn =
      nonConclusiveFactsAr.length > 0
        ? 'Family relationship, shared suppliers, or shared transport are NOT conclusive proof of unlawful activity splitting on their own without examining actual operational, legal, and economic independence.'
        : 'Applying Article 4(2) depends on establishing whether a pre-existing activity was split without economic justification; current facts remain insufficient for a final determination.';

    subQuestionAnswers.push({
      id: 'SQ-APPLY',
      subQuestionAr: 'ما أثر الوقائع المتاحة عند تطبيق المادة (4) بند (2)؟',
      subQuestionEn: 'How does Article 4(2) apply to the available facts?',
      answerAr: familyClauseAr,
      answerEn: familyClauseEn,
      ruleId: 'EXCL-002',
      lawCitation: 'القانون 6 لسنة 2025 — المادة (4) بند (2)',
    });
  }

  if (hasMissingIntent) {
    subQuestionAnswers.push({
      id: 'SQ-MISSING',
      subQuestionAr: 'ما المعلومات الناقصة اللازمة لتقييم الحالة؟',
      subQuestionEn: 'What information is still missing to evaluate the case?',
      answerAr:
        missingListAr.length > 0
          ? `المعلومات الناقصة دون طلب أي بيانات شخصية: ${missingListAr.map((m, i) => `(${i + 1}) ${m}`).join(' ')}`
          : 'الوقائع الأساسية مذكورة، ويبقى التحقق المستندي لدى المأمورية إذا لزم فحص فعلي.',
      answerEn:
        missingListEn.length > 0
          ? `Missing operational/legal facts (no personal ID requested): ${missingListEn.map((m, i) => `(${i + 1}) ${m}`).join(' ')}`
          : 'Core operational facts were stated; documentary verification applies only during formal examination.',
      ruleId: 'EXCL-002',
      lawCitation: 'القانون 6 لسنة 2025 — المادة (4) بند (2)',
    });
  }

  if (hasEconIndependenceIntent && economicIndependenceAnalysis) {
    subQuestionAnswers.push({
      id: 'SQ-ECON-IND',
      subQuestionAr:
        'تحليل الاستقلال الاقتصادي (الملكية والمخاطر والتسويات مقابل المظهر القانوني والتشغيلي):',
      subQuestionEn:
        'Economic Independence Analysis (Ownership, Risks, Settlements vs Legal & Operational Axes):',
      answerAr: [
        `${economicIndependenceAnalysis.threeAxisDistinctionAr.apparentLegalAr} ${economicIndependenceAnalysis.threeAxisDistinctionAr.operationalAr} ${economicIndependenceAnalysis.threeAxisDistinctionAr.economicAr}`,
        economicIndependenceAnalysis.ownershipTransferTimingAr,
        economicIndependenceAnalysis.riskAnalysisAr,
        economicIndependenceAnalysis.invoiceAndSettlementNatureAr,
        economicIndependenceAnalysis.commercialChainRelationAr,
        `أثر الوقائع الجديدة: ${economicIndependenceAnalysis.impactOfNewFactsAr}`,
      ].join(' '),
      answerEn: [
        `${economicIndependenceAnalysis.threeAxisDistinctionEn.apparentLegalEn} ${economicIndependenceAnalysis.threeAxisDistinctionEn.operationalEn} ${economicIndependenceAnalysis.threeAxisDistinctionEn.economicEn}`,
        economicIndependenceAnalysis.ownershipTransferTimingEn,
        economicIndependenceAnalysis.riskAnalysisEn,
        economicIndependenceAnalysis.invoiceAndSettlementNatureEn,
        economicIndependenceAnalysis.commercialChainRelationEn,
        `Impact of new facts: ${economicIndependenceAnalysis.impactOfNewFactsEn}`,
      ].join(' '),
      ruleId: 'EXCL-002',
      lawCitation: 'القانون 6 لسنة 2025 — المادة (4) بند (2)',
    });
  }

  // Construct strict 4-Layer Legal Analysis (Request 1 Rule 3 & Request 2 Rule 3)
  const legalInterpretationAr = [
    'لا تنطبق المادة (4) بند (2) إلا بتوافر القصد في الدخول تحت مظلة القانون بغير وجه حق (مثل تقسيم أو تجزئة نشاط قائم فعليًا) مع انتفاء المبرر الاقتصادي الحقيقي.',
    BURDEN_OF_PROOF_AR,
    'مجرد القرابة الأسرية أو تشابه النشاط أو التعامل مع موردين مشتركين أو استخدام وسائل نقل مشتركة لا يُعد دليلًا حاسمًا على التجزئة دون فحص كامل للوقائع.',
    ...(hasEconIndependenceIntent
      ? [
          'يجب التمييز بين الاستقلال القانوني الظاهري والاستقلال التشغيلي والاستقلال الاقتصادي دون افتراض أن أحدها يثبت الآخر؛ ولا تُعد الفواتير والتحويلات البنكية دليلًا قاطعًا على الاستقلال الاقتصادي، كما لا يُعد استخدام مخازن أو موظفي شركة أخرى دليلًا قاطعًا على تجزئة النشاط.',
        ]
      : []),
    ADVISORY_INDICATORS_NOTICE_AR,
  ].join(' ');

  const legalInterpretationEn = [
    'Article 4(2) excludes only conduct aimed at unlawfully entering the simplified regime (such as splitting an existing activity) without economic justification.',
    BURDEN_OF_PROOF_EN,
    'Family ties, similar activity, shared suppliers, or shared transport are not conclusive proof of splitting without full factual assessment.',
    ...(hasEconIndependenceIntent
      ? [
          'Apparent legal, operational, and economic independence must be distinguished without assuming one proves another; neither invoices/bank transfers prove economic independence nor shared warehouses/employees prove activity splitting.',
        ]
      : []),
    ADVISORY_INDICATORS_NOTICE_EN,
  ].join(' ');

  let factApplicationAr = '';
  let factApplicationEn = '';

  if (contradiction?.detected) {
    factApplicationAr = `رُصد تعارض جوهري في بيانات الحالة يمنع التقييم النهائي قبل الاستيضاح: ${contradiction.conflictingStatementsAr.join(' | ')}`;
    factApplicationEn = `A material factual contradiction prevents final evaluation before clarification: ${contradiction.conflictingStatementsEn.join(' | ')}`;
  } else if (hasEconIndependenceIntent && economicIndependenceAnalysis) {
    factApplicationAr = [
      `الوقائع التي تدعم الاستقلال الظاهري/المبدئي: ${economicIndependenceAnalysis.supportingIndependenceAr.join(' ')}`,
      `الوقائع التي تستدعي الفحص: ${economicIndependenceAnalysis.requiringExaminationAr.join(' ')}`,
      economicIndependenceAnalysis.ownershipTransferTimingAr,
      economicIndependenceAnalysis.riskAnalysisAr,
      economicIndependenceAnalysis.invoiceAndSettlementNatureAr,
      economicIndependenceAnalysis.impactOfNewFactsAr,
    ].join(' ');
    factApplicationEn = [
      `Facts supporting independence: ${economicIndependenceAnalysis.supportingIndependenceEn.join(' ')}`,
      `Facts requiring examination: ${economicIndependenceAnalysis.requiringExaminationEn.join(' ')}`,
      economicIndependenceAnalysis.ownershipTransferTimingEn,
      economicIndependenceAnalysis.riskAnalysisEn,
      economicIndependenceAnalysis.invoiceAndSettlementNatureEn,
      economicIndependenceAnalysis.impactOfNewFactsEn,
    ].join(' ');
  } else if (
    intents.every((i) => i === 'text_interpretation' || i === 'burden_of_proof' || i === 'compound_inquiry')
  ) {
    factApplicationAr =
      'الاستفسار ينصب على تفسير النص وتحديد عبء الإثبات القانوني دون طرح وقائع منازعة قائمة تحتاج فصلًا.';
    factApplicationEn =
      'The inquiry concerns statutory interpretation and burden of proof without contested case facts requiring factual adjudication.';
  } else if (hasMissingIntent && !hasApplicationIntent && nonConclusiveFactsAr.length === 0) {
    factApplicationAr =
      'طلب المستخدم تحديد المعلومات الناقصة قبل الحكم؛ لذا لا يصدر حكم نهائي على انطباق التجزئة من عدمه وتُعرض النقاط المطلوب استيضاحها مباشرة.';
    factApplicationEn =
      'The user requested identifying missing information prior to a ruling; therefore no final determination is issued and the missing items are listed directly.';
  } else if (nonConclusiveFactsAr.length > 0) {
    factApplicationAr = `الوقائع المذكورة تتضمن: (${nonConclusiveFactsAr.join('، ')}). هذه الوقائع بمفردها لا تثبت تجزئة النشاط ولا تسقط الحق في القانون 6، كما لا توجد دلائل قاطعة على تقسيم نشاط قائم بقصد التحايل، ويقع عبء الإثبات على المصلحة.`;
    factApplicationEn = `Stated facts involve non-conclusive overlap (${nonConclusiveFactsAr.length} indicator(s)). Alone, these do not establish unlawful activity splitting; ETA bears the burden of proof.`;
  } else if (hasAdmittedArtificialSplit) {
    factApplicationAr =
      'تصريح الحالة يشير إلى تقسيم نشاط قائم دون مبرر اقتصادي للدخول تحت حد الـ 20 مليون جنيه، وهو ما يستوجب مراجعة بشرية مختصة مع التزام المصلحة بعبء الإثبات.';
    factApplicationEn =
      'Stated facts indicate splitting an existing activity without economic justification to enter below EGP 20M, warranting specialist officer review while ETA retains the burden of proof.';
  } else {
    factApplicationAr =
      'الوقائع الحالية المتاحة غير كافية للحسم النهائي بشأن وجود تقسيم لنشاط قائم أو توافر المبرر الاقتصادي؛ لذا يُجاب بالقاعدة المقررة وتُحدد النقاط غير المحسومة.';
    factApplicationEn =
      'Available facts are currently insufficient to reach a final factual conclusion on activity splitting or economic justification.';
  }

  const unresolvedOrMissingAr =
    hasEconIndependenceIntent && economicIndependenceAnalysis
      ? `${economicIndependenceAnalysis.notYetResolvedAr.join(' · ')} | المستندات والبيانات الناقصة: ${economicIndependenceAnalysis.missingInfoAndDocsAr.join(' · ')}`
      : missingListAr.length > 0
        ? missingListAr.join(' · ')
        : 'التحقق المستندي الفعلي لدى المأمورية إذا وُجد فحص قائم.';
  const unresolvedOrMissingEn =
    hasEconIndependenceIntent && economicIndependenceAnalysis
      ? `${economicIndependenceAnalysis.notYetResolvedEn.join(' · ')} | Missing Info & Docs: ${economicIndependenceAnalysis.missingInfoAndDocsEn.join(' · ')}`
      : missingListEn.length > 0
        ? missingListEn.join(' · ')
        : 'Documentary verification if a formal examination is underway.';

  const legalLayers: LegalLayersBreakdown = {
    explicitLegalTextAr: ARTICLE_4_2_EXPLICIT_TEXT_AR,
    explicitLegalTextEn: ARTICLE_4_2_EXPLICIT_TEXT_EN,
    legalInterpretationAr,
    legalInterpretationEn,
    factApplicationAr,
    factApplicationEn,
    unresolvedOrMissingAr,
    unresolvedOrMissingEn,
  };

  // Determine exact DecisionAction & needsReferral (NO boilerplate escalation!)
  // Pure text_interpretation / burden_of_proof (without missing facts application) -> ANSWERED, no referral
  const isPureLegalQuestion =
    !contradiction?.detected &&
    !hasApplicationIntent &&
    !hasMissingIntent &&
    !hasEconIndependenceIntent &&
    (hasTextIntent || hasBurdenIntent) &&
    nonConclusiveFactsAr.length === 0 &&
    !hasAdmittedArtificialSplit;

  const needsHumanEscalation =
    !contradiction?.detected &&
    !hasMissingIntent &&
    (hasAdmittedArtificialSplit || userExplicitlyAsksReferral);

  const decision: RuleEvaluationOutput['decision'] = isPureLegalQuestion
    ? 'ANSWERED'
    : needsHumanEscalation
      ? 'ESCALATE_REVIEW'
      : 'PARTIALLY_COVERED';

  const trustStatus = isPureLegalQuestion ? 'موثق' : 'جزئي';

  let resultSummaryAr = '';
  let resultSummaryEn = '';

  if (contradiction?.detected) {
    resultSummaryAr =
      'مغطى جزئيًا — توقّف مؤقت للاستيضاح: رُصد تعارض في وقائع الحالة المذكورة قبل البت في المادة (4) بند (2).';
    resultSummaryEn =
      'Partially Covered — Clarification Needed: A factual contradiction was detected prior to evaluating Article 4(2).';
  } else if (isPureLegalQuestion) {
    resultSummaryAr = hasBurdenIntent
      ? 'إجابة مسندة (المادة 4 بند 2): عبء إثبات تجزئة النشاط أو التحايل دون مبرر اقتصادي يقع قانونًا على مصلحة الضرائب المصرية، لا على الممول.'
      : 'إجابة مسندة (المادة 4 بند 2): يُستبعد من القانون فقط تقسيم النشاط القائم بقصد الدخول بغير وجه حق دون مبرر اقتصادي، وعبء الإثبات على المصلحة.';
    resultSummaryEn = hasBurdenIntent
      ? 'Source-Grounded Answer (Art. 4(2)): The Egyptian Tax Authority bears the legal burden of proving activity splitting without economic justification.'
      : 'Source-Grounded Answer (Art. 4(2)): Exclusion applies only to splitting an existing activity unlawfully without economic justification; ETA bears the burden of proof.';
  } else if (needsHumanEscalation) {
    resultSummaryAr =
      'مغطى قانونيًا مع إحالة للمراجعة البشرية: الوقائع المذكورة تتطلب فحصًا مستنديًا من الموظف المختص، مع التزام المصلحة بعبء الإثبات بموجب المادة (4) بند (2).';
    resultSummaryEn =
      'Legally Grounded with Specialist Referral: Stated facts require documentary officer review while ETA retains the burden of proof under Art. 4(2).';
  } else if (hasEconIndependenceIntent) {
    resultSummaryAr =
      'مغطى جزئيًا (المادة 4 بند 2 — تحليل الاستقلال الاقتصادي): تم التمييز بين الاستقلال القانوني والتشغيلي والاقتصادي وتحليل انتقال الملكية والمخاطر والتسويات، دون الجزم النهائي ومع بقاء عبء الإثبات على المصلحة.';
    resultSummaryEn =
      'Partially Covered (Art. 4(2) — Economic Independence Analysis): Apparent legal, operational, and economic independence distinguished alongside title transfer, inventory risks, and invoice/settlement analysis; ETA retains the burden of proof.';
  } else if (hasMissingIntent && !hasApplicationIntent) {
    resultSummaryAr =
      'مغطى جزئيًا — المعلومات الناقصة اللازمة لتقييم المادة (4) بند (2) (دون إصدار حكم نهائي أو إحالة تلقائية).';
    resultSummaryEn =
      'Partially Covered — Missing information required to evaluate Article 4(2) (no final ruling or automatic referral issued).';
  } else if (nonConclusiveFactsAr.length > 0) {
    resultSummaryAr = `مغطى جزئيًا (المادة 4 بند 2): ${nonConclusiveFactsAr.join(' و')} لا يكفي بمفرده لإثبات تجزئة النشاط، وعبء الإثبات يقع على مصلحة الضرائب المصرية.`;
    resultSummaryEn =
      'Partially Covered (Art. 4(2)): Family ties, shared suppliers, or shared transport are not conclusive proof of activity splitting; ETA bears the burden of proof.';
  } else if (hasEconIntent) {
    resultSummaryAr =
      'مغطى جزئيًا (المادة 4 بند 2): توضيح ضوابط المبرر الاقتصادي والوقائع محل الفحص مع عدم اعتبار المؤشرات الاسترشادية شروطًا قانونية مستقلة.';
    resultSummaryEn =
      'Partially Covered (Art. 4(2)): Economic justification facts outlined; advisory indicators are not standalone statutory conditions.';
  } else {
    resultSummaryAr =
      'مغطى جزئيًا (المادة 4 بند 2): النص القانوني متوافر وعبء الإثبات على المصلحة، وتلزم وقائع تشغيلية إضافية قبل التطبيق النهائي.';
    resultSummaryEn =
      'Partially Covered (Art. 4(2)): Statutory rule is available and ETA bears the burden of proof; additional operational facts are needed for final application.';
  }

  const combinedMissingAr = hasEconIndependenceIntent && economicIndependenceAnalysis
    ? Array.from(
        new Set([
          ...economicIndependenceAnalysis.missingInfoAndDocsAr.slice(0, -1),
          ...missingListAr,
        ])
      ).slice(0, 4)
    : missingListAr.slice(0, 3);

  const combinedMissingEn = hasEconIndependenceIntent && economicIndependenceAnalysis
    ? Array.from(
        new Set([
          ...economicIndependenceAnalysis.missingInfoAndDocsEn.slice(0, -1),
          ...missingListEn,
        ])
      ).slice(0, 4)
    : missingListEn.slice(0, 3);

  const clarifyingQuestionsAr = contradiction?.detected
    ? [contradiction.clarifyingQuestionAr]
    : isPureLegalQuestion
      ? []
      : combinedMissingAr;

  const clarifyingQuestionsEn = contradiction?.detected
    ? [contradiction.clarifyingQuestionEn]
    : isPureLegalQuestion
      ? []
      : combinedMissingEn;

  const requiredActionAr = contradiction?.detected
    ? contradiction.clarifyingQuestionAr
    : needsHumanEscalation
      ? 'تمت إحالة الحالة للموظف المختص للفحص المستندي وتقدير المبرر الاقتصادي مع مراعاة وقوع عبء الإثبات على المصلحة.'
      : clarifyingQuestionsAr.length > 0
        ? `للاستكمال وتطبيق القاعدة بدقة، أجب عن النقاط التالية دون إدخال أي بيانات شخصية: ${clarifyingQuestionsAr.join(' ')}`
        : 'يمكنك طرح وقائع حالتك الفعلية (مثل: هل النشاط جديد أم قائم، واستقلال الإدارة والحسابات) لتطبيق النص عليها.';

  const requiredActionEn = contradiction?.detected
    ? contradiction.clarifyingQuestionEn
    : needsHumanEscalation
      ? 'Case referred to a specialist tax officer for documentary assessment while ETA bears the burden of proof.'
      : clarifyingQuestionsEn.length > 0
        ? `To complete evaluation without sharing sensitive personal IDs, please clarify: ${clarifyingQuestionsEn.join(' ')}`
        : 'You may share your operational facts for tailored statutory analysis.';

  return {
    decision,
    matchedRuleIds: ['EXCL-002'],
    trustStatus,
    coverageStatusAr: isPureLegalQuestion ? 'مغطى بالكامل' : 'مغطى جزئيًا',
    missingFields: [],
    resultSummaryAr,
    resultSummaryEn,
    explanationAr: `${factApplicationAr} ${hasBurdenIntent ? '' : BURDEN_OF_PROOF_AR}`.trim(),
    explanationEn: `${factApplicationEn} ${BURDEN_OF_PROOF_EN}`.trim(),
    requiredActionAr,
    requiredActionEn,
    limitationsAr: `${ADVISORY_INDICATORS_NOTICE_AR} الإجابة استرشادية وليست فتوى أو رأيًا ملزمًا للمصلحة.`,
    limitationsEn: `${ADVISORY_INDICATORS_NOTICE_EN} Advisory guidance only — not a binding tax ruling.`,
    citations: [citation],
    detectedIntents: intents,
    legalLayers,
    subQuestionAnswers,
    burdenOfProofAr: BURDEN_OF_PROOF_AR,
    burdenOfProofEn: BURDEN_OF_PROOF_EN,
    contradiction: contradiction ?? undefined,
    advisoryIndicatorsNoticeAr: ADVISORY_INDICATORS_NOTICE_AR,
    advisoryIndicatorsNoticeEn: ADVISORY_INDICATORS_NOTICE_EN,
    clarifyingQuestionsAr,
    clarifyingQuestionsEn,
    economicIndependenceAnalysis,
    hypotheticalIsolated,
    needsReferral: needsHumanEscalation,
    abstentionReason: needsHumanEscalation
      ? 'حالة تتطلب فحصًا مستنديًا لمبررات اقتصادية أو شبهة تجزئة نشاط قائم وفق المادة (4) بند (2).'
      : undefined,
    legalReviewPoint: needsHumanEscalation
      ? 'فحص المبرر الاقتصادي واستقلال الكيانين مع التزام المصلحة بعبء الإثبات (EXCL-002).'
      : undefined,
  };
}
