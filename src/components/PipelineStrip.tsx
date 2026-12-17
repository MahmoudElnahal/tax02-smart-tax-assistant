import { useState } from 'react';
import { CheckCircle2, ChevronDown, ChevronUp, AlertCircle, MinusCircle } from 'lucide-react';
import type { LanguageCode, PipelineStepStatus } from '../engine/types.ts';

interface PipelineStripProps {
  steps: PipelineStepStatus[];
  language: LanguageCode;
  responseTimeMs?: number;
}

export function PipelineStrip({ steps, language, responseTimeMs }: PipelineStripProps) {
  const [expanded, setExpanded] = useState(false);

  return (
    <div className="mb-3 rounded-lg border border-slate-200 bg-stone-50 px-3 py-2 dark:border-slate-800 dark:bg-slate-950/60">
      <div className="flex items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2 text-xs text-slate-600 dark:text-slate-300">
          <span className="font-semibold text-emerald-900 dark:text-amber-300">
            {language === 'ar' ? 'مسار المعالجة الموثق:' : 'Verified Processing Steps:'}
          </span>
          <div className="flex items-center gap-1" aria-label="خطوات التحقق الثمانية">
            {steps.map((step) => {
              const Icon =
                step.status === 'escalated'
                  ? AlertCircle
                  : step.status === 'skipped'
                    ? MinusCircle
                    : CheckCircle2;
              const colorClass =
                step.status === 'escalated'
                  ? 'text-amber-700 dark:text-amber-400'
                  : step.status === 'skipped'
                    ? 'text-slate-400 dark:text-slate-500'
                    : 'text-emerald-700 dark:text-emerald-400';

              return (
                <span
                  key={step.key}
                  title={`${step.stepNumber}. ${language === 'ar' ? step.labelAr : step.labelEn}`}
                  className={`inline-flex items-center ${colorClass}`}
                >
                  <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                </span>
              );
            })}
          </div>
          <span className="text-slate-500 dark:text-slate-400">
            · {steps.length} {language === 'ar' ? 'مراحل' : 'stages'}
            {responseTimeMs ? (
              <span className="tabular-nums"> · {responseTimeMs} ms</span>
            ) : null}
          </span>
        </div>

        <button
          type="button"
          onClick={() => setExpanded((prev) => !prev)}
          aria-expanded={expanded}
          className="inline-flex items-center gap-1 text-xs font-medium text-emerald-800 hover:text-emerald-950 focus-visible:outline-2 focus-visible:outline-emerald-700 whitespace-nowrap shrink-0 dark:text-amber-400 dark:hover:text-amber-300"
        >
          <span>{expanded ? (language === 'ar' ? 'إخفاء التفاصيل' : 'Hide details') : (language === 'ar' ? 'تفاصيل الخطوات' : 'Step details')}</span>
          {expanded ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
        </button>
      </div>

      {expanded && (
        <ol className="mt-2.5 grid gap-1.5 border-t border-slate-200 pt-2.5 sm:grid-cols-2 lg:grid-cols-4 dark:border-slate-800">
          {steps.map((step) => (
            <li
              key={step.key}
              className="flex items-start gap-2 text-xs text-slate-700 dark:text-slate-300"
            >
              <span className="font-mono text-[11px] font-semibold tabular-nums text-slate-400">
                0{step.stepNumber}.
              </span>
              <div className="min-w-0">
                <p className="font-medium text-slate-900 dark:text-slate-100">
                  {language === 'ar' ? step.labelAr : step.labelEn}
                </p>
                <p className="truncate text-[11px] text-slate-500 dark:text-slate-400">
                  {step.detail}
                </p>
              </div>
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}
