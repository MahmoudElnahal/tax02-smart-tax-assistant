import { useState } from 'react';
import {
  AlertTriangle,
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  ExternalLink,
  Printer,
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

  const [openSections, setOpenSections] = useState<Record<string, boolean>>({
    result: true,
    explanation: true,
    citation: true,
    action: false,
    limitations: false,
  });
  const [copied, setCopied] = useState(false);

  if (!evalData || !answer) return null;

  const isAbstention =
    evalData.decision === 'ABSTAIN_OUT_OF_SCOPE' ||
    evalData.decision === 'ABSTAIN_CONFLICT';

  const toggleSection = (key: string) => {
    setOpenSections((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const handleCopy = async () => {
    const textToCopy = [
      `${isAr ? 'النتيجة:' : 'Result:'} ${answer.result}`,
      `${isAr ? 'التفسير:' : 'Explanation:'} ${answer.explanation}`,
      `${isAr ? 'الإجراء المطلوب:' : 'Required Action:'} ${answer.requiredAction}`,
      `${isAr ? 'القيود:' : 'Limitations:'} ${answer.limitations}`,
      isAr ? CONSTANT_DISCLAIMER_AR : CONSTANT_DISCLAIMER_EN,
    ].join('\n\n');

    try {
      await navigator.clipboard.writeText(textToCopy);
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
        </div>
        {message.referralId && (
          <span className="font-mono font-medium tabular-nums text-amber-800 dark:text-amber-300">
            {isAr ? `رقم الإحالة: ${message.referralId}` : `Referral: ${message.referralId}`}
          </span>
        )}
      </div>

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
            <p className="mt-2 text-sm leading-relaxed text-slate-700 dark:text-slate-300">
              {answer.explanation}
            </p>
          )}
        </div>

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
            <span>{isAr ? 'الإجراء المطلوب' : 'Required Action'}</span>
            {openSections.action ? (
              <ChevronUp className="h-4 w-4 text-slate-400" />
            ) : (
              <ChevronDown className="h-4 w-4 text-slate-400" />
            )}
          </button>
          {openSections.action && (
            <p className="mt-2 text-sm leading-relaxed text-slate-700 dark:text-slate-300">
              {answer.requiredAction}
            </p>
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
            <p className="mt-2 text-sm leading-relaxed text-slate-700 dark:text-slate-300">
              {answer.limitations}
            </p>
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
