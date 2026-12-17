import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calculateOptOutDates,
  calculateTaxBracket,
  createEmptyCaseFacts,
  detectLanguageHeuristic,
  evaluateTaxCase,
  evaluateTurnoverExceedance,
  EXCLUSIVE_BOOKKEEPING_RECORDS,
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

