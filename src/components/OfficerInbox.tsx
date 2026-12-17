import { useEffect, useState } from 'react';
import { BookOpen, CheckCircle2, FileText, RotateCcw, Save, Search } from 'lucide-react';
import { OFFICERS_LIST } from '../engine/seedData.ts';
import type { ReferralCard, ReferralStatus } from '../engine/types.ts';

interface OfficerInboxProps {
  referrals: ReferralCard[];
  onUpdateReferral: (
    referralId: string,
    patch: Partial<ReferralCard>
  ) => void;
}

export function OfficerInbox({ referrals, onUpdateReferral }: OfficerInboxProps) {
  const [statusFilter, setStatusFilter] = useState<'all' | ReferralStatus>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedId, setSelectedId] = useState<string>(referrals[0]?.id ?? '');
  const [draftResponse, setDraftResponse] = useState('');
  const [actionToast, setActionToast] = useState<string | null>(null);

  const filtered = referrals.filter((ref) => {
    const matchesStatus = statusFilter === 'all' || ref.status === statusFilter;
    const q = searchQuery.trim().toLowerCase();
    const matchesQuery =
      !q ||
      ref.id.toLowerCase().includes(q) ||
      ref.caseId.toLowerCase().includes(q) ||
      ref.questionText.toLowerCase().includes(q) ||
      ref.topicCategory.toLowerCase().includes(q);
    return matchesStatus && matchesQuery;
  });

  const selected =
    referrals.find((r) => r.id === selectedId) ?? filtered[0] ?? null;

  useEffect(() => {
    if (selected) {
      setDraftResponse(selected.officerDraftResponse ?? '');
    }
  }, [selected?.id]);

  const handleDecision = (
    decision: 'approved' | 'edited' | 'returned',
    nextStatus: ReferralStatus
  ) => {
    if (!selected) return;
    onUpdateReferral(selected.id, {
      officerDecision: decision,
      officerDraftResponse: draftResponse,
      status: nextStatus,
      officerDecisionAt: new Date().toISOString(),
    });
    const labels = {
      approved: 'تم اعتماد الرد وإغلاق الإحالة.',
      edited: 'تم حفظ التعديلات وتحديث حالة المراجعة.',
      returned: 'تم إرجاع الحالة لاستكمال البيانات أو إعادة الصياغة.',
    };
    setActionToast(labels[decision]);
    setTimeout(() => setActionToast(null), 2600);
  };

  const statusCounts = {
    all: referrals.length,
    جديدة: referrals.filter((r) => r.status === 'جديدة').length,
    'قيد المراجعة': referrals.filter((r) => r.status === 'قيد المراجعة').length,
    مغلقة: referrals.filter((r) => r.status === 'مغلقة').length,
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6">
      <div className="mb-5 flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 pb-4 dark:border-slate-800">
        <div>
          <h1 className="text-xl font-bold text-slate-950 dark:text-white">
            صندوق الإحالات والمراجعة المختصة
          </h1>
          <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
            مراجعة الحالات الممتنع عنها أو المستثناة مهنيًا مع عرض النص القانوني الكامل للقاعدة المرتبطة.
          </p>
        </div>

        {/* Status Segmented Filter */}
        <div className="flex flex-wrap items-center gap-1 rounded-lg bg-stone-100 p-1 dark:bg-slate-900">
          {(['all', 'جديدة', 'قيد المراجعة', 'مغلقة'] as const).map((tab) => {
            const active = statusFilter === tab;
            return (
              <button
                key={tab}
                type="button"
                onClick={() => setStatusFilter(tab)}
                className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  active
                    ? 'bg-white text-emerald-950 shadow-xs dark:bg-slate-800 dark:text-amber-300'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
                }`}
              >
                {tab === 'all' ? 'الكل' : tab} ({statusCounts[tab]})
              </button>
            );
          })}
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Left: Referrals List */}
        <section aria-label="قائمة بطاقات الإحالة" className="lg:col-span-4">
          <div className="mb-3 relative">
            <Search
              className="pointer-events-none absolute right-3 top-2.5 h-4 w-4 text-slate-400"
              aria-hidden="true"
            />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="بحث برقم الحالة أو الموضوع..."
              className="w-full rounded-lg border border-slate-200 bg-white py-2 pr-9 pl-3 text-xs text-slate-900 placeholder:text-slate-400 focus:border-emerald-700 focus:outline-none dark:border-slate-800 dark:bg-slate-900 dark:text-slate-100"
            />
          </div>

          <div className="space-y-2.5">
            {filtered.length === 0 ? (
              <div className="rounded-xl border border-slate-200 bg-white p-6 text-center text-xs text-slate-500 dark:border-slate-800 dark:bg-slate-900">
                لا توجد إحالات مطابقة للتصفية الحالية.
              </div>
            ) : (
              filtered.map((ref) => {
                const isSelected = selected?.id === ref.id;
                return (
                  <button
                    key={ref.id}
                    type="button"
                    onClick={() => setSelectedId(ref.id)}
                    className={`w-full rounded-xl border p-4 text-right transition-colors ${
                      isSelected
                        ? 'border-emerald-800 bg-emerald-50/40 dark:border-amber-500 dark:bg-slate-800/80'
                        : 'border-slate-200 bg-white hover:bg-stone-50 dark:border-slate-800 dark:bg-slate-900 dark:hover:bg-slate-800/50'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 text-[11px] text-slate-500 dark:text-slate-400">
                      <span className="font-mono font-semibold tabular-nums text-emerald-900 dark:text-amber-300">
                        {ref.id}
                      </span>
                      <span className="font-semibold text-slate-800 dark:text-slate-200">
                        {ref.status}
                      </span>
                    </div>
                    <p className="mt-1.5 line-clamp-2 text-xs font-semibold text-slate-900 dark:text-slate-100">
                      {ref.questionText}
                    </p>
                    <div className="mt-2 flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400">
                      <span>{ref.topicCategory}</span>
                      <span className="font-mono tabular-nums">{ref.caseId}</span>
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </section>

        {/* Right: Selected Referral Card + Internal Legal Assistant */}
        <section className="lg:col-span-8">
          {!selected ? (
            <div className="rounded-xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500 dark:border-slate-800 dark:bg-slate-900">
              اختر بطاقة إحالة من القائمة لعرض التفاصيل والمستند القانوني الكامل.
            </div>
          ) : (
            <div className="space-y-5">
              {/* Referral Details Card */}
              <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3 dark:border-slate-800">
                  <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                    <span className="font-mono font-bold tabular-nums text-emerald-900 dark:text-amber-300">
                      {selected.id}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono tabular-nums">{selected.caseId}</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono tabular-nums">
                      {new Date(selected.createdAt).toLocaleString('ar-EG')}
                    </span>
                  </div>
                  <span className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                    التصنيف: {selected.topicCategory}
                  </span>
                </div>

                {/* Question & Attachments */}
                <div className="mt-4">
                  <h2 className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                    نص سؤال الممول والمرفقات
                  </h2>
                  <p className="mt-1.5 rounded-lg border border-slate-200 bg-stone-50 p-3 text-sm leading-relaxed text-slate-900 dark:border-slate-800 dark:bg-slate-950/60 dark:text-slate-100">
                    {selected.questionText}
                  </p>
                  {selected.attachments.length > 0 && (
                    <div className="mt-2 flex flex-wrap gap-2 text-xs text-slate-600 dark:text-slate-300">
                      {selected.attachments.map((att) => (
                        <span key={att} className="inline-flex items-center gap-1">
                          <FileText className="h-3.5 w-3.5" />
                          <span>{att}</span>
                        </span>
                      ))}
                    </div>
                  )}
                </div>

                {/* Referral Metadata Grid */}
                <dl className="mt-4 grid gap-4 border-t border-slate-100 pt-4 text-xs sm:grid-cols-2 dark:border-slate-800">
                  <div>
                    <dt className="font-semibold text-slate-500 dark:text-slate-400">
                      سبب الامتناع / الإحالة
                    </dt>
                    <dd className="mt-1 leading-relaxed text-slate-900 dark:text-slate-100">
                      {selected.abstentionReason}
                    </dd>
                  </div>
                  <div>
                    <dt className="font-semibold text-slate-500 dark:text-slate-400">
                      النقطة القانونية المطلوب مراجعتها
                    </dt>
                    <dd className="mt-1 leading-relaxed text-slate-900 dark:text-slate-100">
                      {selected.legalReviewPoint}
                    </dd>
                  </div>
                  <div>
                    <dt className="font-semibold text-slate-500 dark:text-slate-400">
                      البيانات المجمّعة
                    </dt>
                    <dd className="mt-1 text-slate-700 dark:text-slate-300">
                      حجم الأعمال:{' '}
                      <span className="font-mono tabular-nums">
                        {selected.collectedFacts.annualTurnover !== null
                          ? `${selected.collectedFacts.annualTurnover.toLocaleString('en-US')} جنيه`
                          : 'غير محدد'}
                      </span>{' '}
                      · النشاط: {selected.collectedFacts.activityNature || 'غير محدد'} · التسجيل:{' '}
                      {selected.collectedFacts.registrationStatus || 'غير محدد'}
                    </dd>
                  </div>
                  <div>
                    <dt className="font-semibold text-slate-500 dark:text-slate-400">
                      المصادر التي جرى البحث فيها
                    </dt>
                    <dd className="mt-1 text-slate-700 dark:text-slate-300">
                      {selected.searchedSources.join(' · ') || 'القانون 6 لسنة 2025 وقرار 420 لسنة 2025'}
                    </dd>
                  </div>
                </dl>

                {/* Officer Status & Assignment Controls */}
                <div className="mt-5 grid gap-3 border-t border-slate-100 pt-4 sm:grid-cols-2 dark:border-slate-800">
                  <div>
                    <label
                      htmlFor="officer-status-select"
                      className="block text-xs font-semibold text-slate-600 dark:text-slate-400"
                    >
                      حالة الإحالة
                    </label>
                    <select
                      id="officer-status-select"
                      value={selected.status}
                      onChange={(e) =>
                        onUpdateReferral(selected.id, {
                          status: e.target.value as ReferralStatus,
                        })
                      }
                      className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                    >
                      <option value="جديدة">جديدة</option>
                      <option value="قيد المراجعة">قيد المراجعة</option>
                      <option value="مغلقة">مغلقة</option>
                    </select>
                  </div>

                  <div>
                    <label
                      htmlFor="officer-assign-select"
                      className="block text-xs font-semibold text-slate-600 dark:text-slate-400"
                    >
                      تعيين الموظف المسؤول
                    </label>
                    <select
                      id="officer-assign-select"
                      value={selected.assignedOfficer}
                      onChange={(e) =>
                        onUpdateReferral(selected.id, {
                          assignedOfficer: e.target.value,
                        })
                      }
                      className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                    >
                      {OFFICERS_LIST.map((off) => (
                        <option key={off} value={off}>
                          {off}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              </div>

              {/* Internal Legal Assistant */}
              <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
                <div className="flex items-center justify-between border-b border-slate-100 pb-3 dark:border-slate-800">
                  <div className="flex items-center gap-2">
                    <BookOpen className="h-4 w-4 text-emerald-800 dark:text-amber-400" />
                    <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                      المساعد القانوني الداخلي — النص الكامل للقاعدة المرتبطة
                    </h3>
                  </div>
                  <span className="font-mono text-xs text-slate-500">
                    {selected.linkedRuleId || 'بدون قاعدة مباشرة'}
                  </span>
                </div>

                <p className="mt-3 rounded-lg border border-slate-200 bg-stone-50 p-3.5 text-xs leading-relaxed text-slate-800 dark:border-slate-800 dark:bg-slate-950/60 dark:text-slate-200">
                  {selected.linkedRuleFullText}
                </p>

                <div className="mt-4">
                  <label
                    htmlFor="officer-draft-textarea"
                    className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
                  >
                    مسودة الرد الرسمي للممول (تُعتمد من المختص قبل الإرسال)
                  </label>
                  <textarea
                    id="officer-draft-textarea"
                    rows={3}
                    value={draftResponse}
                    onChange={(e) => setDraftResponse(e.target.value)}
                    placeholder="اكتب التوجيه الفني أو الصياغة المعتمدة للرد على هذه الإحالة..."
                    className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white p-3 text-xs text-slate-900 placeholder:text-slate-400 focus:border-emerald-700 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                  />
                </div>

                {actionToast && (
                  <p className="mt-2 text-xs font-semibold text-emerald-800 dark:text-emerald-400">
                    {actionToast}
                  </p>
                )}

                <div className="mt-4 flex flex-wrap items-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => handleDecision('approved', 'مغلقة')}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-900 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-emerald-800 dark:bg-amber-600 dark:text-slate-950 dark:hover:bg-amber-500"
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    <span>اعتماد الرد</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleDecision('edited', 'قيد المراجعة')}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-medium text-slate-800 transition-colors hover:bg-stone-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700"
                  >
                    <Save className="h-3.5 w-3.5" />
                    <span>تعديل</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleDecision('returned', 'جديدة')}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-rose-300 bg-rose-50 px-4 py-2 text-xs font-medium text-rose-900 transition-colors hover:bg-rose-100 dark:border-rose-800 dark:bg-rose-950/40 dark:text-rose-200"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    <span>إرجاع</span>
                  </button>
                </div>
              </div>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
