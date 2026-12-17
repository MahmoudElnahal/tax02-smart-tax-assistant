import { useEffect } from 'react';
import { BookOpen, ExternalLink, FileCheck2, FileWarning, X } from 'lucide-react';
import { OFFICIAL_SOURCES } from '../data/officialSources.ts';

interface OfficialSourcesModalProps {
  open: boolean;
  onClose: () => void;
}

export function OfficialSourcesModal({ open, onClose }: OfficialSourcesModalProps) {
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="official-sources-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-[1px]"
      onClick={onClose}
    >
      <div
        dir="rtl"
        onClick={(e) => e.stopPropagation()}
        className="flex max-h-[88vh] w-full max-w-4xl flex-col rounded-xl border border-slate-200 bg-white shadow-xl dark:border-slate-800 dark:bg-slate-900"
      >
        <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4 dark:border-slate-800">
          <div className="flex items-center gap-2.5">
            <BookOpen className="h-5 w-5 text-emerald-800 dark:text-amber-400" aria-hidden="true" />
            <div>
              <h2
                id="official-sources-title"
                className="text-base font-bold text-slate-950 dark:text-white"
              >
                مكتبة المصادر الرسمية المعتمدة ({OFFICIAL_SOURCES.length} مرجعًا)
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                نصوص الجريدة الرسمية، القرارات الوزارية، والأدلة والإعلانات المنشورة على بوابة مصلحة الضرائب المصرية
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="إغلاق مكتبة المصادر الرسمية"
            className="rounded-lg p-2 text-slate-500 hover:bg-stone-100 hover:text-slate-800 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="overflow-y-auto p-6">
          <div className="grid gap-3 md:grid-cols-2">
            {OFFICIAL_SOURCES.map((doc) => {
              const isInScope = doc.scopeStatus === 'core';
              const isRelated = doc.scopeStatus === 'related_law6';
              return (
                <article
                  key={doc.id}
                  className="flex flex-col justify-between rounded-lg border border-slate-200 bg-stone-50 p-4 dark:border-slate-800 dark:bg-slate-950/60"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2 text-[11px]">
                      <span
                        className={`inline-flex items-center gap-1 font-semibold ${
                          isInScope
                            ? 'text-emerald-800 dark:text-emerald-400'
                            : isRelated
                              ? 'text-amber-800 dark:text-amber-300'
                              : 'text-slate-600 dark:text-slate-400'
                        }`}
                      >
                        {isInScope || isRelated ? (
                          <FileCheck2 className="h-3.5 w-3.5" aria-hidden="true" />
                        ) : (
                          <FileWarning className="h-3.5 w-3.5" aria-hidden="true" />
                        )}
                        <span>{doc.scopeLabelAr}</span>
                      </span>
                      <span className="font-mono text-slate-400">{doc.id}</span>
                    </div>

                    <h3 className="mt-2 text-sm font-bold text-slate-950 dark:text-slate-100">
                      {doc.titleAr}
                    </h3>
                    <p className="mt-1 text-[11px] font-medium text-slate-500 dark:text-slate-400">
                      {doc.gazetteInfoAr}
                    </p>
                    <p className="mt-2 text-xs leading-relaxed text-slate-700 dark:text-slate-300">
                      {doc.summaryAr}
                    </p>
                  </div>

                  <div className="mt-3 flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 pt-2.5 text-xs dark:border-slate-800">
                    {doc.localPdfUrl && (
                      <a
                        href={doc.localPdfUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1.5 font-semibold text-emerald-800 hover:underline dark:text-amber-400"
                      >
                        <span>نسخة PDF مرفقة</span>
                        <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                      </a>
                    )}
                    <a
                      href={doc.officialPortalUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1.5 font-semibold text-slate-700 hover:text-slate-950 hover:underline dark:text-slate-300 dark:hover:text-white"
                    >
                      <span>الرابط الرسمي بالمصلحة</span>
                      <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                    </a>
                  </div>
                </article>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
