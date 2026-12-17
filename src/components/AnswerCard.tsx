import { useState } from 'react';
import {
  AlertTriangle,
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  ExternalLink,
  Printer,
  Scale,
  ShieldAlert,
  ShieldCheck,
  ThumbsDown,
  ThumbsUp,
  UserCheck,
} from 'lucide-react';
import {
  CONSTANT_DISCLAIMER_AR,
  CONSTANT_DISCLAIMER_EN,
} from '../engine/rules.ts';
import type { ChatMessage, SourceTrustStatus } from '../engine/types.ts';
import { PipelineStrip } from './PipelineStrip.tsx';

interface AnswerCardProps {
  message: ChatMessage;
  onFollowUpClick: (question: string) => void;
  onFeedback: (messageId: string, feedback: 'up' | 'down') => void;
  onRequestHumanReview: (messageId: string) => void;
}

function TrustBadge({ status, isAr }: { status: SourceTrustStatus; isAr: boolean }) {
  const icon =
    status === 'موثق' ? (
      <ShieldCheck className="h-3.5 w-3.5 text-emerald-700 dark:text-emerald-400" aria-hidden="true" />
    ) : status === 'جزئي' ? (
      <AlertTriangle className="h-3.5 w-3.5 text-amber-700 dark:text-amber-400" aria-hidden="true" />
    ) : (
      <ShieldAlert className="h-3.5 w-3.5 text-rose-700 dark:text-rose-400" aria-hidden="true" />
    );

  const label = isAr
    ? `حالة المصدر: ${status} (مسودة استرشادية حتى اعتماد المختص)`
    : `Source Status: ${status === 'موثق' ? 'Verified' : status === 'جزئي' ? 'Partial' : 'Suspended'} (Advisory draft until officer approval)`;

  return (
    <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-700 dark:text-slate-300">
      {icon}
      <span>{label}</span>
    </span>
  );
}

export function AnswerCard({
  message,
  onFollowUpClick,
  onFeedback,
  onRequestHumanReview,
}: AnswerCardProps) {
  const isAr = message.language !== 'en';
  const evalData = message.evaluation;
  const answer = message.groundedAnswer;

  const hasRichBreakdown = Boolean(
    evalData &&
      (evalData.decision === 'PARTIALLY_COVERED' ||
        (evalData.subQuestionAnswers && evalData.subQuestionAnswers.length > 0) ||
        evalData.economicIndependenceAnalysis?.triggered ||
        evalData.contradiction?.detected ||
        evalData.burdenOfProofAr)
  );

  const [openSections, setOpenSections] = useState<Record<string, boolean>>({
    result: true,
    explanation: true,
    economicIndependence: Boolean(evalData?.economicIndependenceAnalysis?.triggered),
    legalLayers: hasRichBreakdown,
    citation: true,
    action: Boolean(evalData?.clarifyingQuestionsAr?.length || evalData?.contradiction?.detected),
    limitations: false,
  });
  const [copied, setCopied] = useState(false);

  if (!evalData || !answer) return null;

  const isAbstention =
    evalData.decision === 'ABSTAIN_OUT_OF_SCOPE' ||
    evalData.decision === 'ABSTAIN_CONFLICT';

  const isPartiallyCovered = evalData.decision === 'PARTIALLY_COVERED';

  const toggleSection = (key: string) => {
    setOpenSections((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const handleCopy = async () => {
    const parts: string[] = [
      `${isAr ? 'النتيجة:' : 'Result:'} ${answer.result}`,
      `${isAr ? 'التفسير:' : 'Explanation:'} ${answer.explanation}`,
    ];
    if (evalData.subQuestionAnswers && evalData.subQuestionAnswers.length > 0) {
      parts.push(
        evalData.subQuestionAnswers
          .map(
            (sq, idx) =>
              `${idx + 1}) ${isAr ? sq.subQuestionAr : sq.subQuestionEn}\n${isAr ? sq.answerAr : sq.answerEn} (${sq.lawCitation})`
          )
          .join('\n')
      );
    }
    if (evalData.legalLayers) {
      parts.push(
        [
          `${isAr ? 'النص القانوني الصريح:' : 'Explicit Legal Text:'} ${isAr ? evalData.legalLayers.explicitLegalTextAr : evalData.legalLayers.explicitLegalTextEn}`,
          `${isAr ? 'التفسير القانوني:' : 'Legal Interpretation:'} ${isAr ? evalData.legalLayers.legalInterpretationAr : evalData.legalLayers.legalInterpretationEn}`,
          `${isAr ? 'التطبيق على الوقائع:' : 'Fact Application:'} ${isAr ? evalData.legalLayers.factApplicationAr : evalData.legalLayers.factApplicationEn}`,
          `${isAr ? 'المعلومات الناقصة:' : 'Missing/Unresolved:'} ${isAr ? evalData.legalLayers.unresolvedOrMissingAr : evalData.legalLayers.unresolvedOrMissingEn}`,
        ].join('\n')
      );
    }
    if (evalData.economicIndependenceAnalysis?.triggered) {
      const econ = evalData.economicIndependenceAnalysis;
      parts.push(
        [
          isAr ? 'تحليل الاستقلال الاقتصادي ومصفوفة المقارنة (EXCL-002):' : 'Economic Independence Matrix (EXCL-002):',
          `${isAr ? 'تدعم الاستقلال:' : 'Supporting Independence:'} ${(isAr ? econ.supportingIndependenceAr : econ.supportingIndependenceEn).join(' | ')}`,
          `${isAr ? 'تستدعي الفحص:' : 'Requiring Examination:'} ${(isAr ? econ.requiringExaminationAr : econ.requiringExaminationEn).join(' | ')}`,
          `${isAr ? 'أثر الوقائع الجديدة:' : 'Impact of New Facts:'} ${isAr ? econ.impactOfNewFactsAr : econ.impactOfNewFactsEn}`,
          `${isAr ? 'الناقص:' : 'Missing Docs/Info:'} ${(isAr ? econ.missingInfoAndDocsAr : econ.missingInfoAndDocsEn).join(' | ')}`,
          `${isAr ? 'المؤكد قانونًا:' : 'Legally Certain:'} ${(isAr ? econ.legallyCertainAr : econ.legallyCertainEn).join(' | ')}`,
          `${isAr ? 'غير المحسوم:' : 'Not Yet Resolved:'} ${(isAr ? econ.notYetResolvedAr : econ.notYetResolvedEn).join(' | ')}`,
        ].join('\n')
      );
    }
    parts.push(
      `${isAr ? 'الإجراء المطلوب:' : 'Required Action:'} ${answer.requiredAction}`,
      `${isAr ? 'القيود:' : 'Limitations:'} ${answer.limitations}`,
      isAr ? CONSTANT_DISCLAIMER_AR : CONSTANT_DISCLAIMER_EN
    );

    try {
      await navigator.clipboard.writeText(parts.join('\n\n'));
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard fallback ignored if blocked
    }
  };

  return (
    <article
      dir={isAr ? 'rtl' : 'ltr'}
      className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900"
    >
      {/* 1. Visible 8-step pipeline strip */}
      {message.pipelineSteps && (
        <PipelineStrip
          steps={message.pipelineSteps}
          language={message.language}
          responseTimeMs={message.responseTimeMs}
        />
      )}

      {/* 2. Metadata Header Line (Zero-pill clean typography) */}
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3 text-xs text-slate-500 dark:border-slate-800 dark:text-slate-400">
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-mono font-semibold tabular-nums text-emerald-900 dark:text-amber-300">
            {message.caseId}
          </span>
          <span aria-hidden="true">·</span>
          <TrustBadge status={evalData.trustStatus} isAr={isAr} />
          {evalData.coverageStatusAr && (
            <>
              <span aria-hidden="true">·</span>
              <span
                className={`font-semibold ${
                  isPartiallyCovered
                    ? 'text-amber-800 dark:text-amber-300'
                    : isAbstention
                      ? 'text-rose-800 dark:text-rose-300'
                      : 'text-emerald-800 dark:text-emerald-300'
                }`}
              >
                {isAr
                  ? `التغطية: ${evalData.coverageStatusAr}`
                  : isPartiallyCovered
                    ? 'Coverage: Partially Covered'
                    : isAbstention
                      ? 'Coverage: Out of Scope / Conflict'
                      : 'Coverage: Covered'}
              </span>
            </>
          )}
        </div>
        {message.referralId ? (
          <span className="font-mono font-medium tabular-nums text-amber-800 dark:text-amber-300">
            {isAr ? `رقم الإحالة: ${message.referralId}` : `Referral: ${message.referralId}`}
          </span>
        ) : (
          isPartiallyCovered && (
            <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
              {isAr ? 'دون إحالة تلقائية للموظف' : 'No automatic referral triggered'}
            </span>
          )
        )}
      </div>

      {/* Hypothetical Isolation Notice */}
      {evalData.hypotheticalIsolated && (
        <div
          role="status"
          className="mb-4 rounded-lg border border-sky-200 bg-sky-50/70 px-4 py-2.5 text-xs font-medium text-sky-950 dark:border-sky-800/60 dark:bg-sky-950/30 dark:text-sky-200"
        >
          {isAr
            ? 'سيناريو افتراضي معزول: تم تحليل هذا الافتراض بشكل منفصل تمامًا دون تعديل أو خلط مع بيانات حالتك الفعلية المسجلة.'
            : 'Isolated Hypothetical Scenario: Evaluated independently without modifying or merging into your persisted real case facts.'}
        </div>
      )}

      {/* Contradiction Alert Callout */}
      {evalData.contradiction?.detected && (
        <div
          role="alert"
          className="mb-4 rounded-lg border border-amber-300 bg-amber-50/80 p-4 text-slate-900 dark:border-amber-700/70 dark:bg-amber-950/40 dark:text-amber-50"
        >
          <div className="flex items-start gap-2.5">
            <AlertTriangle
              className="mt-0.5 h-5 w-5 shrink-0 text-amber-800 dark:text-amber-400"
              aria-hidden="true"
            />
            <div className="space-y-2 text-xs leading-relaxed">
              <p className="text-sm font-bold">
                {isAr
                  ? 'رُصد تعارض جوهري في بيانات الحالة يستوجب التوضيح قبل إصدار نتيجة نهائية:'
                  : 'Material factual contradiction detected — clarification needed before final ruling:'}
              </p>
              <ul className="list-disc space-y-1 ps-4">
                {(isAr
                  ? evalData.contradiction.conflictingStatementsAr
                  : evalData.contradiction.conflictingStatementsEn
                ).map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
              <p className="font-semibold text-amber-950 dark:text-amber-200">
                {isAr
                  ? evalData.contradiction.clarifyingQuestionAr
                  : evalData.contradiction.clarifyingQuestionEn}
              </p>
            </div>
          </div>
        </div>
      )}

      {/* 3. Mandatory Abstention Callout (when triggered) */}
      {isAbstention && (
        <div
          role="status"
          className="mb-4 rounded-lg border border-amber-300 bg-amber-50/70 p-4 text-slate-900 dark:border-amber-700/70 dark:bg-amber-950/30 dark:text-amber-50"
        >
          <div className="flex items-start gap-2.5">
            <ShieldAlert
              className="mt-0.5 h-5 w-5 shrink-0 text-amber-800 dark:text-amber-400"
              aria-hidden="true"
            />
            <div className="space-y-1.5 text-sm leading-relaxed whitespace-pre-line">
              <p className="font-semibold">{answer.result}</p>
              {message.referralId && (
                <p className="text-xs text-amber-900 dark:text-amber-200">
                  {isAr
                    ? `تم إنشاء بطاقة إحالة برقم (${message.referralId}) ويمكن متابعتها من قائمة "طلباتي" أو لدى موظف المصلحة.`
                    : `Referral card (${message.referralId}) has been created for specialist review.`}
                </p>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Burden of Proof Callout (when explicitly relevant, e.g. Article 4(2)) */}
      {(evalData.burdenOfProofAr || evalData.burdenOfProofEn) && (
        <div className="mb-4 rounded-lg border border-emerald-200 bg-emerald-50/60 p-3.5 text-xs leading-relaxed text-emerald-950 dark:border-emerald-800/60 dark:bg-emerald-950/30 dark:text-emerald-100">
          <div className="flex items-start gap-2">
            <Scale className="mt-0.5 h-4 w-4 shrink-0 text-emerald-800 dark:text-emerald-400" aria-hidden="true" />
            <div>
              <p className="font-bold">{isAr ? 'عبء الإثبات القانوني:' : 'Statutory Burden of Proof:'}</p>
              <p className="mt-0.5">
                {isAr ? evalData.burdenOfProofAr : evalData.burdenOfProofEn}
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Expiry / Deadline Alert when present */}
      {evalData.expiryAlert && (
        <div className="mb-4 rounded-lg border border-emerald-200 bg-emerald-50/60 px-4 py-2.5 text-xs font-medium text-emerald-950 dark:border-emerald-800/60 dark:bg-emerald-950/30 dark:text-emerald-200">
          {evalData.expiryAlert}
        </div>
      )}

      {/* 4. Collapsible Structured Sections */}
      <div className="divide-y divide-slate-100 dark:divide-slate-800">
        {/* Section: النتيجة */}
        {!isAbstention && (
          <div className="py-3 first:pt-0">
            <button
              type="button"
              onClick={() => toggleSection('result')}
              aria-expanded={openSections.result}
              className="flex w-full items-center justify-between text-sm font-bold text-slate-900 dark:text-slate-100"
            >
              <span>{isAr ? 'النتيجة' : 'Result'}</span>
              {openSections.result ? (
                <ChevronUp className="h-4 w-4 text-slate-400" />
              ) : (
                <ChevronDown className="h-4 w-4 text-slate-400" />
              )}
            </button>
            {openSections.result && (
              <div className="mt-2 space-y-3 text-sm leading-relaxed text-slate-800 dark:text-slate-200">
                <p className="font-medium">{answer.result}</p>

                {/* Separate Sub-Question Answers for Compound Inquiries & Multi-Intent Art 4(2) */}
                {evalData.subQuestionAnswers && evalData.subQuestionAnswers.length > 0 && (
                  <div className="space-y-2.5 rounded-lg border border-slate-200 bg-stone-50 p-3.5 dark:border-slate-800 dark:bg-slate-950/60">
                    <p className="text-xs font-bold text-slate-900 dark:text-slate-100">
                      {isAr
                        ? `تفصيل الإجابة عن كل نقطة في الاستفسار (${evalData.subQuestionAnswers.length}):`
                        : `Point-by-Point Sub-Question Breakdown (${evalData.subQuestionAnswers.length}):`}
                    </p>
                    <ol className="space-y-2.5">
                      {evalData.subQuestionAnswers.map((sq, idx) => (
                        <li
                          key={sq.id}
                          className="rounded-md border border-slate-200 bg-white p-3 text-xs dark:border-slate-800 dark:bg-slate-900"
                        >
                          <div className="flex flex-wrap items-baseline justify-between gap-2">
                            <p className="font-bold text-emerald-950 dark:text-amber-300">
                              <span className="font-mono me-1.5">0{idx + 1}.</span>
                              {isAr ? sq.subQuestionAr : sq.subQuestionEn}
                            </p>
                            <span className="font-mono text-[11px] text-slate-500 dark:text-slate-400">
                              {sq.lawCitation}
                            </span>
                          </div>
                          <p className="mt-1.5 leading-relaxed text-slate-700 dark:text-slate-300">
                            {isAr ? sq.answerAr : sq.answerEn}
                          </p>
                        </li>
                      ))}
                    </ol>
                  </div>
                )}

                {/* Deterministic Calculation Highlight */}
                {evalData.calculation && (
                  <div className="grid gap-3 rounded-lg border border-slate-200 bg-stone-50 p-3.5 sm:grid-cols-3 dark:border-slate-800 dark:bg-slate-950/60">
                    <div>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        {isAr ? 'حجم الأعمال السنوي' : 'Annual Turnover'}
                      </p>
                      <p className="mt-0.5 font-mono text-sm font-semibold tabular-nums text-slate-900 dark:text-slate-100">
                        {evalData.calculation.turnover.toLocaleString('en-US')} {isAr ? 'جنيه' : 'EGP'}
                      </p>
                    </div>
                    <div>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        {isAr ? 'نسبة الشريحة المطبقة' : 'Applicable Rate'}
                      </p>
                      <p className="mt-0.5 font-mono text-sm font-semibold tabular-nums text-emerald-800 dark:text-amber-300">
                        {evalData.calculation.ratePercent}%
                      </p>
                    </div>
                    <div>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        {isAr ? 'الضريبة المقدرة (استرشادي)' : 'Estimated Tax (Advisory)'}
                      </p>
                      <p className="mt-0.5 font-mono text-sm font-bold tabular-nums text-emerald-900 dark:text-emerald-300">
                        {evalData.calculation.estimatedTax.toLocaleString('en-US')}{' '}
                        {isAr ? 'جنيه' : 'EGP'}
                      </p>
                    </div>
                  </div>
                )}

                {/* Exclusive Bookkeeping 6-Item List */}
                {evalData.exclusiveBookkeepingList && (
                  <ul className="grid gap-1.5 rounded-lg border border-slate-200 bg-stone-50 p-3.5 text-xs sm:grid-cols-2 dark:border-slate-800 dark:bg-slate-950/60">
                    {evalData.exclusiveBookkeepingList.map((item, idx) => (
                      <li key={item} className="flex items-center gap-2 text-slate-800 dark:text-slate-200">
                        <span className="font-mono text-[11px] tabular-nums text-emerald-800 dark:text-amber-400">
                          0{idx + 1}.
                        </span>
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                )}

                {/* Opt-out deterministic dates */}
                {evalData.optOutCalculation && (
                  <div className="grid gap-3 rounded-lg border border-slate-200 bg-stone-50 p-3.5 sm:grid-cols-3 dark:border-slate-800 dark:bg-slate-950/60">
                    <div>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        {isAr ? 'تاريخ تقديم الطلب' : 'Application Date'}
                      </p>
                      <p className="mt-0.5 font-mono text-xs font-semibold tabular-nums">
                        {evalData.optOutCalculation.applicationDate}
                      </p>
                    </div>
                    <div>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        {isAr ? 'بداية احتساب الـ 5 سنوات' : 'Lock-In Start (Next Day)'}
                      </p>
                      <p className="mt-0.5 font-mono text-xs font-semibold tabular-nums">
                        {evalData.optOutCalculation.effectiveStartDate}
                      </p>
                    </div>
                    <div>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        {isAr ? 'أقرب تاريخ للعدول' : 'Earliest Opt-Out Date'}
                      </p>
                      <p className="mt-0.5 font-mono text-xs font-bold tabular-nums text-emerald-900 dark:text-amber-300">
                        {evalData.optOutCalculation.earliestOptOutDate}
                      </p>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {/* Section: التفسير */}
        <div className="py-3">
          <button
            type="button"
            onClick={() => toggleSection('explanation')}
            aria-expanded={openSections.explanation}
            className="flex w-full items-center justify-between text-sm font-bold text-slate-900 dark:text-slate-100"
          >
            <span>{isAr ? 'التفسير' : 'Explanation'}</span>
            {openSections.explanation ? (
              <ChevronUp className="h-4 w-4 text-slate-400" />
            ) : (
              <ChevronDown className="h-4 w-4 text-slate-400" />
            )}
          </button>
          {openSections.explanation && (
            <p className="mt-2 whitespace-pre-line text-sm leading-relaxed text-slate-700 dark:text-slate-300">
              {answer.explanation}
            </p>
          )}
        </div>

        {/* Section: التمييز القانوني الرباعي (النص / التفسير / التطبيق / المعلومات الناقصة) */}
        {evalData.legalLayers && (
          <div className="py-3">
            <button
              type="button"
              onClick={() => toggleSection('legalLayers')}
              aria-expanded={openSections.legalLayers}
              className="flex w-full items-center justify-between text-sm font-bold text-slate-900 dark:text-slate-100"
            >
              <span>
                {isAr
                  ? 'التحليل القانوني (النص الصريح · التفسير · التطبيق · المعلومات الناقصة)'
                  : '4-Layer Legal Analysis (Text · Interpretation · Application · Unresolved)'}
              </span>
              {openSections.legalLayers ? (
                <ChevronUp className="h-4 w-4 text-slate-400" />
              ) : (
                <ChevronDown className="h-4 w-4 text-slate-400" />
              )}
            </button>
            {openSections.legalLayers && (
              <div className="mt-2.5 grid gap-2.5 sm:grid-cols-2">
                <div className="rounded-lg border border-slate-200 bg-stone-50 p-3 text-xs leading-relaxed dark:border-slate-800 dark:bg-slate-950/60">
                  <p className="font-bold text-emerald-950 dark:text-amber-300">
                    {isAr ? '١. النص القانوني الصريح' : '1. Explicit Legal Text'}
                  </p>
                  <p className="mt-1 text-slate-700 dark:text-slate-300">
                    {isAr
                      ? evalData.legalLayers.explicitLegalTextAr
                      : evalData.legalLayers.explicitLegalTextEn}
                  </p>
                </div>
                <div className="rounded-lg border border-slate-200 bg-stone-50 p-3 text-xs leading-relaxed dark:border-slate-800 dark:bg-slate-950/60">
                  <p className="font-bold text-emerald-950 dark:text-amber-300">
                    {isAr ? '٢. التفسير القانوني للنص' : '2. Legal Interpretation'}
                  </p>
                  <p className="mt-1 text-slate-700 dark:text-slate-300">
                    {isAr
                      ? evalData.legalLayers.legalInterpretationAr
                      : evalData.legalLayers.legalInterpretationEn}
                  </p>
                </div>
                <div className="rounded-lg border border-slate-200 bg-stone-50 p-3 text-xs leading-relaxed dark:border-slate-800 dark:bg-slate-950/60">
                  <p className="font-bold text-emerald-950 dark:text-amber-300">
                    {isAr ? '٣. تطبيق النص على وقائع الحالة' : '3. Application to Case Facts'}
                  </p>
                  <p className="mt-1 text-slate-700 dark:text-slate-300">
                    {isAr
                      ? evalData.legalLayers.factApplicationAr
                      : evalData.legalLayers.factApplicationEn}
                  </p>
                </div>
                <div className="rounded-lg border border-amber-200 bg-amber-50/50 p-3 text-xs leading-relaxed dark:border-amber-900/50 dark:bg-amber-950/20">
                  <p className="font-bold text-amber-950 dark:text-amber-300">
                    {isAr
                      ? '٤. المعلومات التي لا تزال ناقصة / غير محسومة'
                      : '4. Missing / Unresolved Information'}
                  </p>
                  <p className="mt-1 text-slate-700 dark:text-slate-300">
                    {isAr
                      ? evalData.legalLayers.unresolvedOrMissingAr
                      : evalData.legalLayers.unresolvedOrMissingEn}
                  </p>
                </div>
              </div>
            )}
          </div>
        )}

        {/* Section: تحليل الاستقلال الاقتصادي ومصفوفة المقارنة (EXCL-002) */}
        {evalData.economicIndependenceAnalysis?.triggered && (
          <div className="py-3">
            <button
              type="button"
              onClick={() => toggleSection('economicIndependence')}
              aria-expanded={openSections.economicIndependence}
              className="flex w-full items-center justify-between text-sm font-bold text-slate-900 dark:text-slate-100"
            >
              <span>
                {isAr
                  ? 'تحليل الاستقلال الاقتصادي ومصفوفة المقارنة (EXCL-002)'
                  : 'Economic Independence & Comparative Matrix (EXCL-002)'}
              </span>
              {openSections.economicIndependence ? (
                <ChevronUp className="h-4 w-4 text-slate-400" />
              ) : (
                <ChevronDown className="h-4 w-4 text-slate-400" />
              )}
            </button>
            {openSections.economicIndependence && (
              <div className="mt-3 space-y-3 text-xs leading-relaxed">
                {/* 3-Axis Distinction */}
                <div className="grid gap-2.5 sm:grid-cols-3">
                  <div className="rounded-lg border border-slate-200 bg-stone-50 p-3 dark:border-slate-800 dark:bg-slate-950/60">
                    <p className="font-bold text-slate-900 dark:text-slate-100">
                      {isAr ? '١. الاستقلال القانوني الظاهري' : '1. Apparent Legal Independence'}
                    </p>
                    <p className="mt-1 text-slate-700 dark:text-slate-300">
                      {isAr
                        ? evalData.economicIndependenceAnalysis.threeAxisDistinctionAr.apparentLegalAr
                        : evalData.economicIndependenceAnalysis.threeAxisDistinctionEn.apparentLegalEn}
                    </p>
                  </div>
                  <div className="rounded-lg border border-slate-200 bg-stone-50 p-3 dark:border-slate-800 dark:bg-slate-950/60">
                    <p className="font-bold text-slate-900 dark:text-slate-100">
                      {isAr ? '٢. الاستقلال التشغيلي' : '2. Operational Independence'}
                    </p>
                    <p className="mt-1 text-slate-700 dark:text-slate-300">
                      {isAr
                        ? evalData.economicIndependenceAnalysis.threeAxisDistinctionAr.operationalAr
                        : evalData.economicIndependenceAnalysis.threeAxisDistinctionEn.operationalEn}
                    </p>
                  </div>
                  <div className="rounded-lg border border-emerald-200 bg-emerald-50/50 p-3 dark:border-emerald-900/50 dark:bg-emerald-950/20">
                    <p className="font-bold text-emerald-950 dark:text-emerald-300">
                      {isAr ? '٣. الاستقلال الاقتصادي الفعلي' : '3. Substantive Economic Independence'}
                    </p>
                    <p className="mt-1 text-slate-700 dark:text-slate-300">
                      {isAr
                        ? evalData.economicIndependenceAnalysis.threeAxisDistinctionAr.economicAr
                        : evalData.economicIndependenceAnalysis.threeAxisDistinctionEn.economicEn}
                    </p>
                  </div>
                </div>

                {/* 4 Domain Pillars */}
                <div className="grid gap-2.5 sm:grid-cols-2">
                  <div className="rounded-lg border border-slate-200 bg-white p-3 dark:border-slate-800 dark:bg-slate-900">
                    <p className="font-bold text-emerald-950 dark:text-amber-300">
                      {isAr ? 'توقيت انتقال ملكية البضائع' : 'Inventory Ownership Transfer Timing'}
                    </p>
                    <p className="mt-1 text-slate-700 dark:text-slate-300">
                      {isAr
                        ? evalData.economicIndependenceAnalysis.ownershipTransferTimingAr
                        : evalData.economicIndependenceAnalysis.ownershipTransferTimingEn}
                    </p>
                  </div>
                  <div className="rounded-lg border border-slate-200 bg-white p-3 dark:border-slate-800 dark:bg-slate-900">
                    <p className="font-bold text-emerald-950 dark:text-amber-300">
                      {isAr ? 'مخاطر التلف والسرقة وعدم البيع والتقادم' : 'Damage, Theft, Non-Sale & Obsolescence Risks'}
                    </p>
                    <p className="mt-1 text-slate-700 dark:text-slate-300">
                      {isAr
                        ? evalData.economicIndependenceAnalysis.riskAnalysisAr
                        : evalData.economicIndependenceAnalysis.riskAnalysisEn}
                    </p>
                  </div>
                  <div className="rounded-lg border border-slate-200 bg-white p-3 dark:border-slate-800 dark:bg-slate-900">
                    <p className="font-bold text-emerald-950 dark:text-amber-300">
                      {isAr ? 'طبيعة الفواتير والتسويات والتحويلات البنكية' : 'Invoices, Settlements & Bank Transfers'}
                    </p>
                    <p className="mt-1 text-slate-700 dark:text-slate-300">
                      {isAr
                        ? evalData.economicIndependenceAnalysis.invoiceAndSettlementNatureAr
                        : evalData.economicIndependenceAnalysis.invoiceAndSettlementNatureEn}
                    </p>
                  </div>
                  <div className="rounded-lg border border-slate-200 bg-white p-3 dark:border-slate-800 dark:bg-slate-900">
                    <p className="font-bold text-emerald-950 dark:text-amber-300">
                      {isAr ? 'الترابط: الملكية ← التسعير ← المرتجعات ← العملاء' : 'Linkage: Ownership ↔ Pricing ↔ Returns ↔ Customers'}
                    </p>
                    <p className="mt-1 text-slate-700 dark:text-slate-300">
                      {isAr
                        ? evalData.economicIndependenceAnalysis.commercialChainRelationAr
                        : evalData.economicIndependenceAnalysis.commercialChainRelationEn}
                    </p>
                  </div>
                </div>

                {/* 5-Part Explicit Comparison */}
                <div className="grid gap-2.5 sm:grid-cols-2">
                  <div className="rounded-lg border border-emerald-200 bg-emerald-50/40 p-3 dark:border-emerald-900/50 dark:bg-emerald-950/20">
                    <p className="font-bold text-emerald-950 dark:text-emerald-300">
                      {isAr ? 'الوقائع التي تدعم الاستقلال' : 'Facts Supporting Independence'}
                    </p>
                    <ul className="mt-1.5 list-disc space-y-1 ps-4 text-slate-700 dark:text-slate-300">
                      {(isAr
                        ? evalData.economicIndependenceAnalysis.supportingIndependenceAr
                        : evalData.economicIndependenceAnalysis.supportingIndependenceEn
                      ).map((item) => (
                        <li key={item}>{item}</li>
                      ))}
                    </ul>
                  </div>

                  <div className="rounded-lg border border-amber-200 bg-amber-50/50 p-3 dark:border-amber-900/50 dark:bg-amber-950/20">
                    <p className="font-bold text-amber-950 dark:text-amber-300">
                      {isAr ? 'الوقائع التي تستدعي الفحص' : 'Facts Requiring Examination'}
                    </p>
                    <ul className="mt-1.5 list-disc space-y-1 ps-4 text-slate-700 dark:text-slate-300">
                      {(isAr
                        ? evalData.economicIndependenceAnalysis.requiringExaminationAr
                        : evalData.economicIndependenceAnalysis.requiringExaminationEn
                      ).map((item) => (
                        <li key={item}>{item}</li>
                      ))}
                    </ul>
                  </div>
                </div>

                <div className="rounded-lg border border-sky-200 bg-sky-50/50 p-3 dark:border-sky-900/50 dark:bg-sky-950/20">
                  <p className="font-bold text-sky-950 dark:text-sky-300">
                    {isAr ? 'أثر الوقائع الجديدة على التقييم السابق' : 'Impact of New Facts on Prior Assessment'}
                  </p>
                  <p className="mt-1 text-slate-700 dark:text-slate-300">
                    {isAr
                      ? evalData.economicIndependenceAnalysis.impactOfNewFactsAr
                      : evalData.economicIndependenceAnalysis.impactOfNewFactsEn}
                  </p>
                </div>

                <div className="rounded-lg border border-slate-200 bg-stone-50 p-3 dark:border-slate-800 dark:bg-slate-950/60">
                  <p className="font-bold text-slate-900 dark:text-slate-100">
                    {isAr ? 'المعلومات والمستندات الناقصة (غير منشئة لشروط قانونية جديدة)' : 'Missing Info & Documents (Non-Statutory)'}
                  </p>
                  <ul className="mt-1.5 list-disc space-y-1 ps-4 text-slate-700 dark:text-slate-300">
                    {(isAr
                      ? evalData.economicIndependenceAnalysis.missingInfoAndDocsAr
                      : evalData.economicIndependenceAnalysis.missingInfoAndDocsEn
                    ).map((item) => (
                      <li key={item}>{item}</li>
                    ))}
                  </ul>
                </div>

                <div className="grid gap-2.5 sm:grid-cols-2">
                  <div className="rounded-lg border border-emerald-200 bg-white p-3 dark:border-emerald-900/40 dark:bg-slate-900">
                    <p className="font-bold text-emerald-950 dark:text-emerald-300">
                      {isAr ? 'ما يمكن الجزم به قانونًا' : 'Legally Certain Principles'}
                    </p>
                    <ul className="mt-1.5 list-disc space-y-1 ps-4 text-slate-700 dark:text-slate-300">
                      {(isAr
                        ? evalData.economicIndependenceAnalysis.legallyCertainAr
                        : evalData.economicIndependenceAnalysis.legallyCertainEn
                      ).map((item) => (
                        <li key={item}>{item}</li>
                      ))}
                    </ul>
                  </div>

                  <div className="rounded-lg border border-amber-200 bg-white p-3 dark:border-amber-900/40 dark:bg-slate-900">
                    <p className="font-bold text-amber-950 dark:text-amber-300">
                      {isAr ? 'ما لا يمكن حسمه بعد' : 'Not Yet Resolved'}
                    </p>
                    <ul className="mt-1.5 list-disc space-y-1 ps-4 text-slate-700 dark:text-slate-300">
                      {(isAr
                        ? evalData.economicIndependenceAnalysis.notYetResolvedAr
                        : evalData.economicIndependenceAnalysis.notYetResolvedEn
                      ).map((item) => (
                        <li key={item}>{item}</li>
                      ))}
                    </ul>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

        {/* Section: السند القانوني */}
        <div className="py-3">
          <button
            type="button"
            onClick={() => toggleSection('citation')}
            aria-expanded={openSections.citation}
            className="flex w-full items-center justify-between text-sm font-bold text-slate-900 dark:text-slate-100"
          >
            <span>{isAr ? 'السند القانوني' : 'Legal Grounding & Source'}</span>
            {openSections.citation ? (
              <ChevronUp className="h-4 w-4 text-slate-400" />
            ) : (
              <ChevronDown className="h-4 w-4 text-slate-400" />
            )}
          </button>
          {openSections.citation && (
            <div className="mt-2 space-y-2 text-xs text-slate-600 dark:text-slate-400">
              {evalData.citations.length === 0 ? (
                <p>
                  {isAr
                    ? 'لا يوجد سند مباشر يغطي هذه الحالة ضمن قواعد القانون 6 لسنة 2025 وقرار 420 لسنة 2025.'
                    : 'No direct legal citation covers this inquiry within Law 6/2025 and Decree 420/2025.'}
                </p>
              ) : (
                evalData.citations.map((cit) => (
                  <div
                    key={cit.ruleId}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 bg-stone-50 px-3 py-2 dark:border-slate-800 dark:bg-slate-950/60"
                  >
                    <div className="space-y-0.5">
                      <p className="font-semibold text-slate-900 dark:text-slate-100">
                        {cit.lawName} · {cit.article}
                      </p>
                      <p>
                        {isAr ? 'السريان:' : 'Effective:'} {cit.effectiveDate} ·{' '}
                        <span className="font-mono">{cit.ruleId}</span>
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-3">
                      <a
                        href={cit.sourceUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 font-medium text-emerald-800 hover:underline dark:text-amber-400"
                      >
                        <span>{isAr ? 'وثيقة المصدر' : 'Source PDF'}</span>
                        <ExternalLink className="h-3 w-3" aria-hidden="true" />
                      </a>
                      {cit.officialPortalUrl && (
                        <a
                          href={cit.officialPortalUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 font-medium text-slate-600 hover:text-slate-950 hover:underline dark:text-slate-300 dark:hover:text-white"
                        >
                          <span>{isAr ? 'الرابط الرسمي (ETA)' : 'Official ETA Link'}</span>
                          <ExternalLink className="h-3 w-3" aria-hidden="true" />
                        </a>
                      )}
                    </div>
                  </div>
                ))
              )}
            </div>
          )}
        </div>

        {/* Section: الإجراء المطلوب */}
        <div className="py-3">
          <button
            type="button"
            onClick={() => toggleSection('action')}
            aria-expanded={openSections.action}
            className="flex w-full items-center justify-between text-sm font-bold text-slate-900 dark:text-slate-100"
          >
            <span>{isAr ? 'الإجراء المطلوب والأسئلة الاستيضاحية' : 'Required Action & Clarifications'}</span>
            {openSections.action ? (
              <ChevronUp className="h-4 w-4 text-slate-400" />
            ) : (
              <ChevronDown className="h-4 w-4 text-slate-400" />
            )}
          </button>
          {openSections.action && (
            <div className="mt-2 space-y-2.5 text-sm leading-relaxed text-slate-700 dark:text-slate-300">
              <p>{answer.requiredAction}</p>
              {evalData.clarifyingQuestionsAr && evalData.clarifyingQuestionsAr.length > 0 && (
                <div className="rounded-lg border border-slate-200 bg-stone-50 p-3 text-xs dark:border-slate-800 dark:bg-slate-950/60">
                  <p className="font-bold text-slate-900 dark:text-slate-100">
                    {isAr
                      ? 'نقاط استيضاحية محددة (دون أي بيانات شخصية حساسة):'
                      : 'Targeted clarifying questions (no personal IDs required):'}
                  </p>
                  <ul className="mt-1.5 list-disc space-y-1 ps-4">
                    {(isAr ? evalData.clarifyingQuestionsAr : evalData.clarifyingQuestionsEn ?? evalData.clarifyingQuestionsAr).map(
                      (q) => (
                        <li key={q}>{q}</li>
                      )
                    )}
                  </ul>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Section: القيود والنقاط غير المحسومة */}
        <div className="py-3 pb-1">
          <button
            type="button"
            onClick={() => toggleSection('limitations')}
            aria-expanded={openSections.limitations}
            className="flex w-full items-center justify-between text-sm font-bold text-slate-900 dark:text-slate-100"
          >
            <span>{isAr ? 'القيود والنقاط غير المحسومة' : 'Limitations & Unresolved Points'}</span>
            {openSections.limitations ? (
              <ChevronUp className="h-4 w-4 text-slate-400" />
            ) : (
              <ChevronDown className="h-4 w-4 text-slate-400" />
            )}
          </button>
          {openSections.limitations && (
            <div className="mt-2 space-y-2 text-sm leading-relaxed text-slate-700 dark:text-slate-300">
              <p>{answer.limitations}</p>
              {(evalData.advisoryIndicatorsNoticeAr || evalData.advisoryIndicatorsNoticeEn) && (
                <p className="rounded-md border border-slate-200 bg-stone-50 px-3 py-2 text-xs text-slate-600 dark:border-slate-800 dark:bg-slate-950/60 dark:text-slate-400">
                  {isAr
                    ? evalData.advisoryIndicatorsNoticeAr
                    : evalData.advisoryIndicatorsNoticeEn}
                </p>
              )}
            </div>
          )}
        </div>
      </div>

      {/* 5. Contextual Follow-up Questions (ONLY when covered, never on abstention/escalation) */}
      {answer.followUps.length > 0 && (
        <div className="mt-4 border-t border-slate-100 pt-3.5 dark:border-slate-800">
          <p className="mb-2 text-xs font-semibold text-slate-600 dark:text-slate-400">
            {isAr ? 'أسئلة متابعة مرتبطة بحالتك:' : 'Related follow-up questions:'}
          </p>
          <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap">
            {answer.followUps.map((q) => (
              <button
                key={q}
                type="button"
                onClick={() => onFollowUpClick(q)}
                className="rounded-lg border border-emerald-200 bg-emerald-50/40 px-3 py-2 text-right text-xs font-medium text-emerald-950 transition-colors hover:bg-emerald-100/70 focus-visible:outline-2 focus-visible:outline-emerald-700 dark:border-slate-700 dark:bg-slate-800/70 dark:text-slate-200 dark:hover:bg-slate-800"
              >
                {q}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* 6. Constant Advisory Disclaimer + Utilities + Feedback */}
      <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 pt-3 text-xs dark:border-slate-800">
        <p className="font-medium text-slate-600 dark:text-slate-400">
          {isAr ? CONSTANT_DISCLAIMER_AR : CONSTANT_DISCLAIMER_EN}
        </p>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleCopy}
            className="inline-flex items-center gap-1 rounded-md border border-slate-200 px-2.5 py-1 text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
          >
            {copied ? <Check className="h-3.5 w-3.5 text-emerald-700" /> : <Copy className="h-3.5 w-3.5" />}
            <span>{copied ? (isAr ? 'تم النسخ' : 'Copied') : (isAr ? 'نسخ' : 'Copy')}</span>
          </button>

          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1 rounded-md border border-slate-200 px-2.5 py-1 text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
          >
            <Printer className="h-3.5 w-3.5" />
            <span>{isAr ? 'طباعة' : 'Print'}</span>
          </button>

          {!message.referralId && (
            <button
              type="button"
              onClick={() => onRequestHumanReview(message.id)}
              className="inline-flex items-center gap-1 rounded-md border border-slate-200 px-2.5 py-1 text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              <UserCheck className="h-3.5 w-3.5" />
              <span>{isAr ? 'طلب مراجعة موظف' : 'Request Review'}</span>
            </button>
          )}

          <div className="flex items-center gap-1 border-s border-slate-200 ps-2 dark:border-slate-700">
            <button
              type="button"
              aria-label={isAr ? 'إجابة مفيدة' : 'Helpful'}
              onClick={() => onFeedback(message.id, 'up')}
              className={`rounded-md p-1.5 transition-colors ${
                message.feedback === 'up'
                  ? 'bg-emerald-100 text-emerald-900 dark:bg-emerald-900/50 dark:text-emerald-300'
                  : 'text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800'
              }`}
            >
              <ThumbsUp className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              aria-label={isAr ? 'إجابة غير مفيدة' : 'Not helpful'}
              onClick={() => onFeedback(message.id, 'down')}
              className={`rounded-md p-1.5 transition-colors ${
                message.feedback === 'down'
                  ? 'bg-rose-100 text-rose-900 dark:bg-rose-900/50 dark:text-rose-300'
                  : 'text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800'
              }`}
            >
              <ThumbsDown className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </div>
    </article>
  );
}
