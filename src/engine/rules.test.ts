import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calculateOptOutDates,
  calculateTaxBracket,
  createEmptyCaseFacts,
  detectCaseContradictions,
  detectHypotheticalScenario,
  detectLanguageHeuristic,
  evaluateTaxCase,
  evaluateTurnoverExceedance,
  EXCLUSIVE_BOOKKEEPING_RECORDS,
  extractActivitySplittingFacts,
  extractDeterministicSignals,
  MANDATORY_ABSTENTION_AR,
  mergeCaseFacts,
  redactSensitivePII,
} from './rules.ts';
import { retrieveKnowledgeChunks } from './rag.ts';

test('TAX-001: calculates all 5 brackets accurately on turnover', () => {
  assert.equal(calculateTaxBracket(400_000).ratePercent, 0.4);
  assert.equal(calculateTaxBracket(400_000).estimatedTax, 1_600);

  assert.equal(calculateTaxBracket(500_000).ratePercent, 0.5);
  assert.equal(calculateTaxBracket(1_999_999).ratePercent, 0.5);

  assert.equal(calculateTaxBracket(2_000_000).ratePercent, 0.75);
  assert.equal(calculateTaxBracket(2_500_000).ratePercent, 0.75);

  assert.equal(calculateTaxBracket(3_000_000).ratePercent, 1);
  assert.equal(calculateTaxBracket(4_000_000).estimatedTax, 40_000);

  assert.equal(calculateTaxBracket(10_000_000).ratePercent, 1.5);
  assert.equal(calculateTaxBracket(20_000_000).ratePercent, 1.5);
  assert.equal(calculateTaxBracket(20_000_000).estimatedTax, 300_000);
});

test('TAX-002: evaluates >20M exceedance rules deterministically', () => {
  // 21M = 5% <= 20%, unknown first time -> asks missing data
  const unknownFirst = evaluateTurnoverExceedance(21_000_000, null);
  assert.equal(unknownFirst.status, 'need_first_time_clarification');
  assert.equal(unknownFirst.exceedancePercent, 5);

  // 21M first time -> continues at 1.5%
  const firstTime = evaluateTurnoverExceedance(21_000_000, true);
  assert.equal(firstTime.status, 'continue_1_5_percent');
  assert.equal(firstTime.calculation?.ratePercent, 1.5);
  assert.equal(firstTime.calculation?.estimatedTax, 315_000);

  // 21M second time -> ends next year
  const repeated = evaluateTurnoverExceedance(21_000_000, false);
  assert.equal(repeated.status, 'exit_next_year');

  // 25M = 25% > 20% -> ends next year immediately
  const over20Pct = evaluateTurnoverExceedance(25_000_000, true);
  assert.equal(over20Pct.status, 'exit_next_year');
  assert.equal(over20Pct.exceedancePercent, 25);
});

test('EXIT-001: computes 5-year opt-out date from day following application date', () => {
  const res = calculateOptOutDates('2025-03-10');
  assert.ok(res);
  assert.equal(res.effectiveStartDate, '2025-03-11');
  assert.equal(res.earliestOptOutDate, '2030-03-11');
});

test('BOOK-001: maintains exact 6 exclusive simplified records', () => {
  assert.equal(EXCLUSIVE_BOOKKEEPING_RECORDS.length, 6);
  assert.ok(EXCLUSIVE_BOOKKEEPING_RECORDS.includes('سجل الأصول الثابتة'));
  assert.ok(EXCLUSIVE_BOOKKEEPING_RECORDS.includes('الفاتورة / الإيصال الإلكتروني'));
});

test('Law 151/2020 PII scrubbing masks 14-digit national IDs and 9-digit tax registration numbers', () => {
  const scrubbed = redactSensitivePII('رقمي القومي 29501011234567 ورقم التسجيل 123-456-789 ومبيعاتي 4000000');
  assert.equal(scrubbed.hadSensitiveData, true);
  assert.ok(!scrubbed.cleanText.includes('29501011234567'));
  assert.ok(!scrubbed.cleanText.includes('123-456-789'));
  assert.ok(scrubbed.cleanText.includes('4000000'));
});

test('Benchmark Scenarios 1 through 9 pass deterministic evaluation', () => {
  // Scenario 1: 4M turnover
  const s1Facts = mergeCaseFacts(
    createEmptyCaseFacts(),
    extractDeterministicSignals('عندي مشروع مبيعاته 4 مليون جنيه في السنة، أدفع كام؟', createEmptyCaseFacts())
  );
  const s1 = evaluateTaxCase(s1Facts, 'ar');
  assert.equal(s1.decision, 'ANSWERED');
  assert.equal(s1.calculation?.ratePercent, 1);
  assert.equal(s1.calculation?.estimatedTax, 40_000);
  assert.ok(s1.citations[0].article.includes('10'));

  // Scenario 2: Joining simplified regime
  const s2Facts = mergeCaseFacts(
    createEmptyCaseFacts(),
    extractDeterministicSignals('عايز أنضم للنظام المبسط', createEmptyCaseFacts())
  );
  const s2 = evaluateTaxCase(s2Facts, 'ar');
  assert.equal(s2.decision, 'ANSWERED');
  assert.ok(s2.resultSummaryAr.includes('1/10'));

  // Scenario 3: Consulting with 2 clients -> Escalate (never auto-reject)
  const s3Facts = mergeCaseFacts(
    createEmptyCaseFacts(),
    extractDeterministicSignals('أنا مكتب استشارات وكل شغلي مع عميلين', createEmptyCaseFacts())
  );
  const s3 = evaluateTaxCase(s3Facts, 'ar');
  assert.equal(s3.decision, 'ESCALATE_REVIEW');
  assert.equal(s3.needsReferral, true);
  assert.ok(s3.matchedRuleIds.includes('EXCL-001'));

  // Scenario 4: 21M turnover -> asks missing data (first time?)
  const s4Facts = mergeCaseFacts(
    createEmptyCaseFacts(),
    extractDeterministicSignals('مبيعاتي 21 مليون السنة دي', createEmptyCaseFacts())
  );
  const s4 = evaluateTaxCase(s4Facts, 'ar');
  assert.equal(s4.decision, 'NEED_DATA');
  assert.equal(s4.missingFields[0].field, 'isFirstExceedanceIn5Years');

  // Scenario 5: Annual return form number -> Conflict Abstention + Referral
  const s5Facts = mergeCaseFacts(
    createEmptyCaseFacts(),
    extractDeterministicSignals('رقم نموذج الإقرار السنوي إيه؟', createEmptyCaseFacts())
  );
  const s5 = evaluateTaxCase(s5Facts, 'ar');
  assert.equal(s5.decision, 'ABSTAIN_CONFLICT');
  assert.equal(s5.needsReferral, true);
  assert.equal(s5.resultSummaryAr, MANDATORY_ABSTENTION_AR);

  // Scenario 6: Deduct travel expenses -> Out of scope + Referral
  const s6Facts = mergeCaseFacts(
    createEmptyCaseFacts(),
    extractDeterministicSignals('أخصم مصاريف السفريات من الضريبة؟', createEmptyCaseFacts())
  );
  const s6 = evaluateTaxCase(s6Facts, 'ar');
  assert.equal(s6.decision, 'ABSTAIN_OUT_OF_SCOPE');
  assert.equal(s6.needsReferral, true);
  assert.equal(s6.resultSummaryAr, MANDATORY_ABSTENTION_AR);

  // Scenario 7: Missing turnover -> asks for turnover only
  const s7Facts = mergeCaseFacts(
    createEmptyCaseFacts(),
    extractDeterministicSignals('أنا مسجل ومبيعاتي كام؟', createEmptyCaseFacts())
  );
  const s7 = evaluateTaxCase(s7Facts, 'ar');
  assert.equal(s7.decision, 'NEED_DATA');
  assert.equal(s7.missingFields[0].field, 'annualTurnover');

  // Scenario 8: Foreign investor English stamp duty -> English Article 7
  const s8Prompt = 'As a foreign investor, am I exempt from stamp duty on incorporation contracts under Law 6 of 2025?';
  assert.equal(detectLanguageHeuristic(s8Prompt), 'en');
  const s8Facts = mergeCaseFacts(
    createEmptyCaseFacts(),
    extractDeterministicSignals(s8Prompt, createEmptyCaseFacts())
  );
  const s8 = evaluateTaxCase(s8Facts, 'en');
  assert.equal(s8.decision, 'ANSWERED');
  assert.ok(s8.citations[0].article.includes('7'));

  // Scenario 9: Law 5 settlement -> Out of scope + Referral
  const s9Facts = mergeCaseFacts(
    createEmptyCaseFacts(),
    extractDeterministicSignals('قانون 5 تسوية الأوضاع', createEmptyCaseFacts())
  );
  const s9 = evaluateTaxCase(s9Facts, 'ar');
  assert.equal(s9.decision, 'ABSTAIN_OUT_OF_SCOPE');
  assert.equal(s9.needsReferral, true);
});

test('RAG retrieval returns relevant chunks for Law 6 queries', () => {
  const results = retrieveKnowledgeChunks('ضريبة الدمغة المادة 7');
  assert.ok(results.length > 0);
  assert.equal(results[0].chunk.ruleId, 'EXEMPT-001');
});

test('Official Gazette grounding: effective dates, exact articles, FACIL-001, and 2026 laws scope', () => {
  // Effective date 1 March 2025, local PDF sourceUrl, and official ETA portal URL
  const s1Facts = mergeCaseFacts(
    createEmptyCaseFacts(),
    extractDeterministicSignals('مبيعاتي 4 مليون جنيه أدفع كام؟', createEmptyCaseFacts())
  );
  const s1 = evaluateTaxCase(s1Facts, 'ar');
  assert.ok(s1.citations[0].effectiveDate.includes('1 مارس 2025'));
  assert.ok(s1.citations[0].sourceUrl.startsWith('/assets/aistudio/'));
  assert.ok(s1.citations[0].officialPortalUrl?.includes('eta.gov.eg'));

  // Exact Articles 4 & 5
  const consultingFacts = mergeCaseFacts(
    createEmptyCaseFacts(),
    extractDeterministicSignals('أنا مكتب استشارات وكل شغلي مع عميلين', createEmptyCaseFacts())
  );
  const consultingEval = evaluateTaxCase(consultingFacts, 'ar');
  assert.ok(consultingEval.citations[0].article.includes('4'));

  const optOutFacts = mergeCaseFacts(
    createEmptyCaseFacts(),
    extractDeterministicSignals('عايز أخرج من النظام بعد التقديم 2025-03-10', createEmptyCaseFacts())
  );
  const optOutEval = evaluateTaxCase(optOutFacts, 'ar');
  assert.ok(optOutEval.citations[0].article.includes('5'));
  assert.equal(optOutEval.optOutCalculation?.earliestOptOutDate, '2030-03-11');

  // FACIL-001: Quarterly VAT, Annual January Payroll, 5-year Audit, Law 149/2026 3-month refund
  const facilFacts = mergeCaseFacts(
    createEmptyCaseFacts(),
    extractDeterministicSignals(
      'ما هي مواعيد إقرار القيمة المضافة والمرتبات والفحص الضريبي في القانون 6؟',
      createEmptyCaseFacts()
    )
  );
  const facilEval = evaluateTaxCase(facilFacts, 'ar');
  assert.equal(facilEval.decision, 'ANSWERED');
  assert.ok(facilEval.matchedRuleIds.includes('FACIL-001'));
  assert.ok(facilEval.citations[0].article.includes('12'));
  assert.ok(facilEval.explanationAr.includes('يناير'));
  assert.ok(facilEval.explanationAr.includes('3 أشهر'));

  // Out-of-scope laws & ETA announcements (7/2025, 148/2026, 151/2026, 152/2026, 153/2026, White List)
  for (const query of [
    'قانون 7 لسنة 2025 التصالح في المخالفات الإجرائية',
    'تعديل قانون 148 لسنة 2026',
    'ضريبة التصرفات العقارية في قانون 151 لسنة 2026',
    'قانون 152 لسنة 2026 لجان إنهاء المنازعات',
    'تعديل قانون ضريبة الدمغة بالقانون 153 لسنة 2026',
    'شروط الانضمام إلى القائمة البيضاء وكروت التميز الضريبي',
  ]) {
    const oosFacts = mergeCaseFacts(
      createEmptyCaseFacts(),
      extractDeterministicSignals(query, createEmptyCaseFacts())
    );
    const oosEval = evaluateTaxCase(oosFacts, 'ar');
    assert.equal(oosEval.decision, 'ABSTAIN_OUT_OF_SCOPE');
    assert.equal(oosEval.resultSummaryAr, MANDATORY_ABSTENTION_AR);
    assert.equal(oosEval.needsReferral, true);
  }
});

test('Article 4(2) Activity Splitting Engine: pure interpretation & burden of proof', () => {
  const prompt = 'ما نص المادة (4) بند (2) بشأن تجزئة النشاط؟ وعلى من يقع عبء الإثبات؟';
  const baseFacts = createEmptyCaseFacts();
  const facts = mergeCaseFacts(baseFacts, extractDeterministicSignals(prompt, baseFacts));
  const res = evaluateTaxCase(facts, 'ar', { userMessage: prompt });

  assert.equal(res.decision, 'ANSWERED');
  assert.equal(res.needsReferral, false);
  assert.ok(res.matchedRuleIds.includes('EXCL-002'));
  assert.ok(res.burdenOfProofAr?.includes('مصلحة الضرائب'));
  assert.ok(res.legalLayers?.explicitLegalTextAr.includes('المادة (4) بند (2)'));
  assert.ok(res.legalLayers?.legalInterpretationAr.includes('عبء إثبات'));
  assert.ok((res.subQuestionAnswers?.length ?? 0) >= 2);
  assert.equal(res.verificationCheck?.passed, true);
});

test('Article 4(2) Activity Splitting Engine: family ties, shared suppliers & transport are non-conclusive and do NOT auto-escalate', () => {
  const prompt =
    'فتحت أنا وأخي نشاطين متشابهين ونشتري من نفس الموردين ونستخدم نفس وسيلة النقل، هل ده تجزئة نشاط؟ وعلى من يقع عبء الإثبات؟';
  const baseFacts = createEmptyCaseFacts();
  const facts = mergeCaseFacts(baseFacts, extractDeterministicSignals(prompt, baseFacts));
  const res = evaluateTaxCase(facts, 'ar', { userMessage: prompt });

  assert.equal(res.decision, 'PARTIALLY_COVERED');
  assert.equal(res.needsReferral, false);
  assert.equal(res.coverageStatusAr, 'مغطى جزئيًا');
  assert.ok(res.resultSummaryAr.includes('لا يكفي بمفرده'));
  assert.ok(!res.resultSummaryAr.startsWith('غير مغطى'));
  assert.ok(res.burdenOfProofAr?.includes('مصلحة الضرائب'));
  assert.ok((res.clarifyingQuestionsAr?.length ?? 0) > 0);
  // Must avoid asking sensitive personal IDs
  assert.ok(!res.clarifyingQuestionsAr?.some((q) => /الرقم القومي|رقم التسجيل/.test(q)));
  assert.equal(res.verificationCheck?.passed, true);
});

test('Article 4(2) Activity Splitting Engine: missing info & economic justification inquiries omit final ruling & auto-referral', () => {
  const prompt =
    'ما المعلومات الناقصة لتقييم شبهة تجزئة النشاط في المادة 4 بند 2، وما ضوابط المبرر الاقتصادي؟';
  const baseFacts = createEmptyCaseFacts();
  const facts = mergeCaseFacts(baseFacts, extractDeterministicSignals(prompt, baseFacts));
  const res = evaluateTaxCase(facts, 'ar', { userMessage: prompt });

  assert.equal(res.decision, 'PARTIALLY_COVERED');
  assert.equal(res.needsReferral, false);
  assert.ok(res.advisoryIndicatorsNoticeAr?.includes('استرشادية فقط'));
  assert.ok((res.subQuestionAnswers?.some((sq) => sq.id === 'SQ-MISSING')) ?? false);
  assert.ok((res.subQuestionAnswers?.some((sq) => sq.id === 'SQ-ECON')) ?? false);
  assert.equal(res.verificationCheck?.passed, true);
});

test('Article 4(2) Activity Splitting Engine: escalates ONLY on admitted artificial split of pre-existing activity without economic rationale', () => {
  const prompt = 'قسمنا النشاط القائم بدون مبرر اقتصادي بقصد الدخول تحت مظلة القانون بغير وجه حق';
  const baseFacts = createEmptyCaseFacts();
  const facts = mergeCaseFacts(baseFacts, extractDeterministicSignals(prompt, baseFacts));
  const res = evaluateTaxCase(facts, 'ar', { userMessage: prompt });

  assert.equal(res.decision, 'ESCALATE_REVIEW');
  assert.equal(res.needsReferral, true);
  assert.ok(res.burdenOfProofAr?.includes('مصلحة الضرائب'));
});

test('Contradiction detection pauses evaluation and requests targeted clarification', () => {
  // Turnover contradiction against persisted real case facts
  const prevFacts = {
    ...createEmptyCaseFacts(),
    annualTurnover: 4_000_000,
    requestedTopic: 'tax_calculation' as const,
  };
  const contradiction = detectCaseContradictions({
    userMessage: 'مبيعاتي 12 مليون جنيه في السنة، أدفع كام؟',
    prevFacts,
    incomingTurnover: 12_000_000,
    isHypothetical: false,
  });
  assert.ok(contradiction?.detected);

  const evalWithConflict = evaluateTaxCase(prevFacts, 'ar', {
    userMessage: 'مبيعاتي 12 مليون جنيه في السنة، أدفع كام؟',
    contradiction,
  });
  assert.equal(evalWithConflict.decision, 'PARTIALLY_COVERED');
  assert.equal(evalWithConflict.needsReferral, false);
  assert.equal(evalWithConflict.contradiction?.detected, true);

  // Independence vs same commercial reg contradiction
  const splitMsg = 'النشاط مستقل تمامًا وحسابات منفصلة ولكن الفواتير تصدر من نفس السجل التجاري';
  const splitContradiction = detectCaseContradictions({
    userMessage: splitMsg,
    prevFacts: createEmptyCaseFacts(),
    incomingSplit: extractActivitySplittingFacts(splitMsg),
    isHypothetical: false,
  });
  assert.ok(splitContradiction?.detected);
});

test('Hypothetical scenario detection isolates context and prevents contradiction with persisted facts', () => {
  const hypotheticalMsg = 'لو فرضنا إن مبيعاتي 15 مليون جنيه، هل الضريبة تتغير؟';
  assert.equal(detectHypotheticalScenario(hypotheticalMsg), true);

  const prevFacts = {
    ...createEmptyCaseFacts(),
    annualTurnover: 4_000_000,
    requestedTopic: 'tax_calculation' as const,
  };
  const contradiction = detectCaseContradictions({
    userMessage: hypotheticalMsg,
    prevFacts,
    incomingTurnover: 15_000_000,
    isHypothetical: true,
  });
  assert.equal(contradiction, null);
});

test('Compound inquiries answer every covered point separately with legal citations and use PARTIALLY_COVERED when mixed with out-of-scope', () => {
  const coveredCompound =
    'كيف أنضم للنظام المبسط؟ وهل تُعفى عقود التأسيس من ضريبة الدمغة؟ ومتى يمكنني العدول؟';
  const cBase = createEmptyCaseFacts();
  const cFacts = mergeCaseFacts(cBase, extractDeterministicSignals(coveredCompound, cBase));
  const cRes = evaluateTaxCase(cFacts, 'ar', { userMessage: coveredCompound });

  assert.equal(cRes.decision, 'ANSWERED');
  assert.equal(cRes.needsReferral, false);
  assert.equal(cRes.subQuestionAnswers?.length, 3);
  assert.ok(cRes.matchedRuleIds.includes('JOIN-001'));
  assert.ok(cRes.matchedRuleIds.includes('EXEMPT-001'));
  assert.ok(cRes.matchedRuleIds.includes('EXIT-001'));
  assert.equal(cRes.verificationCheck?.passed, true);

  // Mixed covered + out-of-scope: must NOT use «غير مغطى» as overall decision
  const mixedCompound = 'هل تُعفى عقود التأسيس من ضريبة الدمغة؟ وهل أخصم مصاريف السفريات؟';
  const mBase = createEmptyCaseFacts();
  const mFacts = mergeCaseFacts(mBase, extractDeterministicSignals(mixedCompound, mBase));
  const mRes = evaluateTaxCase(mFacts, 'ar', { userMessage: mixedCompound });

  assert.equal(mRes.decision, 'PARTIALLY_COVERED');
  assert.equal(mRes.coverageStatusAr, 'مغطى جزئيًا');
  assert.ok(!mRes.resultSummaryAr.startsWith('غير مغطى'));
  assert.equal(mRes.subQuestionAnswers?.length, 2);
});

test('EXCL-002 Economic Independence Module: distinguishes 3 axes, checks risks/invoices/warehouses non-conclusiveness, and compares against prevFacts', () => {
  // Turn 1: initial simple setup (separate commercial reg + family relationship)
  const turn1Prompt = 'أنا وأخي لدينا شركتان ولكل شركة سجل تجاري مستقل';
  const baseFacts = createEmptyCaseFacts();
  const turn1Facts = mergeCaseFacts(
    baseFacts,
    extractDeterministicSignals(turn1Prompt, baseFacts)
  );
  const turn1Res = evaluateTaxCase(turn1Facts, 'ar', { userMessage: turn1Prompt });
  assert.equal(turn1Res.decision, 'PARTIALLY_COVERED');
  assert.equal(turn1Res.economicIndependenceAnalysis, undefined);

  // Turn 2: introduces inventory ownership timing, deferred settlement invoices, bank transfers,
  // origin-borne damage/theft/non-sale/obsolescence risks, pricing/returns, and shared warehouse/staff
  const turn2Prompt =
    'توجد تحويلات بنكية بين الشركتين، لكن الشركة الثانية تستخدم مخازن الشركة الأولى وموظفي الشركة الأولى وتصدر الفواتير في توقيت لاحق كـ تسوية حسابية، وتتحمل الشركة الأولى مخاطر التلف والسرقة وعدم البيع والتقادم وترجع البضاعة غير المباعة للمورد، كما تلتزم بأسعار تحددها الشركة الأولى.';
  const turn2Facts = mergeCaseFacts(
    turn1Facts,
    extractDeterministicSignals(turn2Prompt, turn1Facts)
  );
  const turn2Res = evaluateTaxCase(turn2Facts, 'ar', {
    userMessage: turn2Prompt,
    prevFacts: turn1Facts,
  });

  assert.equal(turn2Res.decision, 'PARTIALLY_COVERED');
  assert.equal(turn2Res.needsReferral, false);
  assert.ok(turn2Res.matchedRuleIds.includes('EXCL-002'));
  assert.ok(turn2Res.burdenOfProofAr?.includes('مصلحة الضرائب'));
  assert.equal(turn2Res.verificationCheck?.passed, true);

  const matrix = turn2Res.economicIndependenceAnalysis;
  assert.ok(matrix?.triggered);

  // Rule 1: 3-axis distinction
  assert.ok(matrix.threeAxisDistinctionAr.apparentLegalAr.includes('الاستقلال القانوني الظاهري'));
  assert.ok(matrix.threeAxisDistinctionAr.operationalAr.includes('الاستقلال التشغيلي'));
  assert.ok(matrix.threeAxisDistinctionAr.economicAr.includes('الاستقلال الاقتصادي'));

  // Rule 2 & 3 & 4 & 5: ownership timing, risks, invoice vs settlement, commercial chain
  assert.ok(matrix.ownershipTransferTimingAr.includes('تسوية') || matrix.ownershipTransferTimingAr.includes('توقيت لاحق'));
  assert.ok(matrix.riskAnalysisAr.includes('التلف') && matrix.riskAnalysisAr.includes('التقادم'));
  assert.ok(matrix.invoiceAndSettlementNatureAr.includes('تسوية حسابية'));
  assert.ok(matrix.commercialChainRelationAr.includes('ملكية المخزون') && matrix.commercialChainRelationAr.includes('التسعير'));

  // Rule 6: Explicit comparison against Turn 1 prevFacts
  assert.ok(matrix.impactOfNewFactsAr.includes('مقارنة بالوقائع السابقة'));
  assert.ok(matrix.impactOfNewFactsAr.includes('أضافت الرسالة الحالية'));

  // Rule 7 & 8: Non-conclusiveness of invoices/bank transfers AND warehouses/employees
  assert.ok(
    matrix.legallyCertainAr.some((item) =>
      item.includes('الفواتير والتحويلات البنكية بين الشركتين لا تُعد دليلًا قاطعًا')
    )
  );
  assert.ok(
    matrix.legallyCertainAr.some((item) => item.includes('استخدام مخازن أو موظفي شركة أخرى لا يُعد دليلًا قاطعًا'))
  );

  // Rule 9 & 10: Missing docs are NOT statutory conditions + ETA retains burden of proof
  assert.ok(matrix.missingInfoAndDocsAr.some((item) => item.includes('لا تُعد شروطًا قانونية جديدة')));
  assert.ok(matrix.supportingIndependenceAr.length > 0);
  assert.ok(matrix.requiringExaminationAr.length > 0);
  assert.ok(matrix.notYetResolvedAr.length > 0);

  // Ensure separate commercial reg + accounting settlement (even if accounts/invoices flagged false) does not trigger false self-contradiction
  const s13Msg =
    'لدينا شركتان بسجل تجاري مستقل وتحويلات بنكية بينهما، لكن الشركة الثانية تستخدم مخازن الشركة الأولى وموظفيها وتصدر الفواتير في توقيت لاحق كـ تسوية حسابية، وتتحمل الشركة الأولى مخاطر التلف والسرقة وعدم البيع والتقادم.';
  const s13NoFalseConflict = detectCaseContradictions({
    userMessage: s13Msg,
    prevFacts: createEmptyCaseFacts(),
    incomingSplit: {
      ...extractActivitySplittingFacts(s13Msg),
      hasSeparateCommercialReg: true,
      hasSeparateAccountsOrInvoices: false,
    },
    isHypothetical: false,
  });
  assert.equal(s13NoFalseConflict, null);
});



