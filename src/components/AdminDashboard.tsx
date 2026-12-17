import { Download, ThumbsDown, ThumbsUp } from 'lucide-react';
import { getDecisionLabelAr } from '../engine/rules.ts';
import type { CaseAnalyticsRecord, ReferralCard } from '../engine/types.ts';
import { downloadCasesCsv } from '../utils/csvExport.ts';

interface AdminDashboardProps {
  analytics: CaseAnalyticsRecord[];
  referrals: ReferralCard[];
}

export function AdminDashboard({ analytics, referrals }: AdminDashboardProps) {
  const total = analytics.length || 1;
  const coveredCount = analytics.filter((a) => a.trustStatus === 'موثق').length;
  const groundedCount = analytics.filter((a) => a.decision === 'ANSWERED').length;
  const abstentionCount = analytics.filter(
    (a) => a.decision === 'ABSTAIN_OUT_OF_SCOPE' || a.decision === 'ABSTAIN_CONFLICT'
  ).length;
  const escalatedCount = analytics.filter((a) => a.escalated).length;
  const retrievalMatchedCount = analytics.filter((a) => a.retrievalMatched).length;

  const avgResponseMs = Math.round(
    analytics.reduce((sum, item) => sum + item.responseTimeMs, 0) / total
  );

  const rated = analytics.filter((a) => a.feedback !== null);
  const upCount = rated.filter((a) => a.feedback === 'up').length;
  const downCount = rated.filter((a) => a.feedback === 'down').length;
  const satisfactionPct =
    rated.length > 0 ? Math.round((upCount / rated.length) * 100) : 100;

  const pct = (count: number) => Math.round((count / total) * 100);

  // Aggregate topic counts
  const topicMap = new Map<string, { count: number; escalated: number }>();
  for (const item of analytics) {
    const existing = topicMap.get(item.topic) ?? { count: 0, escalated: 0 };
    existing.count += 1;
    if (item.escalated) existing.escalated += 1;
    topicMap.set(item.topic, existing);
  }
  const topTopics = Array.from(topicMap.entries())
    .sort((a, b) => b[1].count - a[1].count)
    .slice(0, 6);

  const kpiCards = [
    { label: 'Source Coverage', sub: 'تغطية المصادر الموثقة', value: `${pct(coveredCount)}%` },
    { label: 'Grounded Answer Rate', sub: 'معدل الإجابات المسندة', value: `${pct(groundedCount)}%` },
    { label: 'Abstention Rate', sub: 'معدل الامتناع المنضبط', value: `${pct(abstentionCount)}%` },
    { label: 'Escalation Rate', sub: 'معدل الإحالة للمختصين', value: `${pct(escalatedCount)}%` },
    { label: 'Retrieval Accuracy', sub: 'دقة استرجاع القواعد', value: `${pct(retrievalMatchedCount)}%` },
    { label: 'متوسط Response Time', sub: 'زمن الاستجابة الكلي', value: `${avgResponseMs} ms` },
  ];

  return (
    <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6">
      {/* Header + CSV Export */}
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 pb-4 dark:border-slate-800">
        <div>
          <h1 className="text-xl font-bold text-slate-950 dark:text-white">
            لوحة مؤشرات الأداء وجودة الثقة القانونية (الإدارة)
          </h1>
          <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
            مؤشرات مجمّعة ومجهّلة بالكامل دون أي بيانات شخصية (قانون 151 لسنة 2020) — إجمالي الحالات المسجلة:{' '}
            <span className="font-mono font-semibold tabular-nums">{analytics.length}</span>
          </p>
        </div>

        <button
          type="button"
          onClick={() => downloadCasesCsv(analytics, referrals)}
          className="inline-flex items-center gap-2 rounded-lg bg-emerald-900 px-4 py-2.5 text-xs font-semibold text-white transition-colors hover:bg-emerald-800 whitespace-nowrap shrink-0 dark:bg-amber-600 dark:text-slate-950 dark:hover:bg-amber-500"
        >
          <Download className="h-4 w-4" aria-hidden="true" />
          <span>تصدير سجل الحالات CSV</span>
        </button>
      </div>

      {/* KPI Metric Strip */}
      <section aria-label="المؤشرات الرئيسية" className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-7">
        {kpiCards.map((kpi) => (
          <div
            key={kpi.label}
            className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900"
          >
            <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
              {kpi.label}
            </p>
            <p className="mt-2 font-mono text-2xl font-bold tabular-nums text-emerald-950 dark:text-amber-300">
              {kpi.value}
            </p>
            <p className="mt-1 text-[11px] text-slate-600 dark:text-slate-400">{kpi.sub}</p>
          </div>
        ))}

        {/* Satisfaction Card */}
        <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
          <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
            رضا المستخدم
          </p>
          <p className="mt-2 font-mono text-2xl font-bold tabular-nums text-emerald-950 dark:text-emerald-300">
            {satisfactionPct}%
          </p>
          <div className="mt-1 flex items-center gap-3 text-[11px] tabular-nums text-slate-600 dark:text-slate-400">
            <span className="inline-flex items-center gap-1">
              <ThumbsUp className="h-3 w-3 text-emerald-700 dark:text-emerald-400" />
              {upCount}
            </span>
            <span className="inline-flex items-center gap-1">
              <ThumbsDown className="h-3 w-3 text-rose-700 dark:text-rose-400" />
              {downCount}
            </span>
          </div>
        </div>
      </section>

      {/* Topics & Friction Points + Recent Audit Log */}
      <div className="mt-6 grid gap-6 lg:grid-cols-12">
        {/* Top Inquiry Topics & Friction */}
        <section className="rounded-xl border border-slate-200 bg-white p-5 lg:col-span-5 dark:border-slate-800 dark:bg-slate-900">
          <h2 className="border-b border-slate-100 pb-3 text-sm font-bold text-slate-900 dark:border-slate-800 dark:text-slate-100">
            أكثر الموضوعات استفسارًا ونقاط التعثر
          </h2>

          <div className="mt-4 space-y-4">
            {topTopics.map(([topic, info]) => {
              const widthPct = Math.max(12, Math.round((info.count / total) * 100));
              return (
                <div key={topic} className="space-y-1.5 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-medium text-slate-800 dark:text-slate-200">{topic}</span>
                    <span className="font-mono tabular-nums text-slate-500 dark:text-slate-400">
                      {info.count} حالات · {info.escalated} إحالة
                    </span>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-stone-100 dark:bg-slate-800">
                    <div
                      className={`h-full rounded-full ${
                        info.escalated > 0
                          ? 'bg-amber-600 dark:bg-amber-500'
                          : 'bg-emerald-800 dark:bg-emerald-500'
                      }`}
                      style={{ width: `${widthPct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* Anonymized Cases Table */}
        <section className="rounded-xl border border-slate-200 bg-white p-5 lg:col-span-7 dark:border-slate-800 dark:bg-slate-900">
          <h2 className="border-b border-slate-100 pb-3 text-sm font-bold text-slate-900 dark:border-slate-800 dark:text-slate-100">
            سجل الحالات المجمّع (بدون بيانات شخصية)
          </h2>

          <div className="mt-3 overflow-x-auto">
            <table className="w-full text-right text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500 dark:border-slate-800 dark:text-slate-400">
                  <th className="py-2.5 font-semibold">معرّف الحالة</th>
                  <th className="py-2.5 font-semibold">الموضوع</th>
                  <th className="py-2.5 font-semibold">القرار</th>
                  <th className="py-2.5 font-semibold">المصدر</th>
                  <th className="py-2.5 font-semibold text-left">زمن الرد</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {analytics.slice(0, 12).map((row) => (
                  <tr key={`${row.caseId}-${row.createdAt}`} className="hover:bg-stone-50 dark:hover:bg-slate-800/40">
                    <td className="py-2.5 font-mono font-medium tabular-nums text-emerald-900 dark:text-amber-300">
                      {row.caseId}
                    </td>
                    <td className="py-2.5 text-slate-800 dark:text-slate-200">{row.topic}</td>
                    <td className="py-2.5 text-slate-700 dark:text-slate-300">{getDecisionLabelAr(row.decision)}</td>
                    <td className="py-2.5 text-slate-700 dark:text-slate-300">{row.trustStatus}</td>
                    <td className="py-2.5 text-left font-mono tabular-nums text-slate-600 dark:text-slate-400">
                      {row.responseTimeMs} ms
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </div>
  );
}
