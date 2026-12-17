import { useState } from 'react';
import { ArrowLeft, BookOpen, BookOpenCheck, Clock, ShieldCheck } from 'lucide-react';
import type { UserRole } from '../engine/types.ts';
import { OfficialSourcesModal } from './OfficialSourcesModal.tsx';

interface SplashScreenProps {
  onStart: (role?: UserRole) => void;
}

export function SplashScreen({ onStart }: SplashScreenProps) {
  const [showSources, setShowSources] = useState(false);
  return (
    <main className="mx-auto flex min-h-[calc(100vh-64px)] max-w-6xl flex-col justify-center px-4 py-12 sm:px-6">
      <div className="grid items-stretch gap-10 lg:grid-cols-12">
        {/* Main Editorial Intro */}
        <div className="flex flex-col justify-center lg:col-span-7">
          <div className="mb-4 flex items-center gap-2 text-xs font-medium text-emerald-800 dark:text-amber-400">
            <span>مصلحة الضرائب المصرية</span>
            <span aria-hidden="true">·</span>
            <span>مسار TAX-02</span>
            <span aria-hidden="true">·</span>
            <span>القانون 6 لسنة 2025 وقرار 420 لسنة 2025</span>
          </div>

          <h1 className="text-3xl font-bold leading-tight text-slate-950 sm:text-4xl dark:text-white [text-wrap:balance]">
            منصة التيسير والاستخبارات الضريبية الذكية للمشروعات حتى 20 مليون جنيه
          </h1>

          {/* 3-line concise explanation */}
          <p className="mt-5 max-w-2xl text-base leading-relaxed text-slate-700 dark:text-slate-300">
            مساعد رقمي ثنائي اللغة يربط الفهم اللغوي بمحرك قواعد قانوني حتمي لنظام الضرائب المبسط.
            يجمع بيانات الحالة بدقة دون طلب أي بيانات شخصية حساسة، ويحيل الحالات غير المحسومة تلقائيًا إلى الموظف المختص.
            جميع المخرجات استرشادية وموثقة السند، ولا تمثل فتوى أو رأيًا ضريبيًا ملزمًا.
          </p>

          <div className="mt-8 flex flex-wrap items-center gap-4">
            <button
              type="button"
              onClick={() => onStart('investor')}
              className="inline-flex items-center gap-2.5 rounded-lg bg-emerald-900 px-6 py-3 text-sm font-semibold text-white transition-colors hover:bg-emerald-800 focus-visible:outline-2 focus-visible:outline-emerald-700 whitespace-nowrap shrink-0 dark:bg-amber-600 dark:text-slate-950 dark:hover:bg-amber-500"
            >
              <span>ابدأ الاستشارة الضريبية</span>
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            </button>

            <button
              type="button"
              onClick={() => onStart('officer')}
              className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-5 py-3 text-sm font-medium text-slate-800 transition-colors hover:bg-stone-100 focus-visible:outline-2 focus-visible:outline-emerald-700 whitespace-nowrap shrink-0 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              <span>دخول موظف المصلحة</span>
            </button>

            <button
              type="button"
              onClick={() => onStart('admin')}
              className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-5 py-3 text-sm font-medium text-slate-800 transition-colors hover:bg-stone-100 focus-visible:outline-2 focus-visible:outline-emerald-700 whitespace-nowrap shrink-0 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              <span>لوحة مؤشرات الإدارة</span>
            </button>
          </div>
        </div>

        {/* Legal Trust Layer Architectural Card */}
        <section
          aria-label="طبقة الثقة القانونية"
          className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-7 dark:border-slate-800 dark:bg-slate-900 lg:col-span-5"
        >
          <div>
            <div className="flex items-center justify-between border-b border-slate-100 pb-4 dark:border-slate-800">
              <h2 className="text-lg font-bold text-emerald-950 dark:text-amber-300">
                طبقة الثقة القانونية (Legal Trust Layer)
              </h2>
              <ShieldCheck className="h-5 w-5 text-emerald-800 dark:text-amber-400" aria-hidden="true" />
            </div>

            <div className="mt-6 space-y-6">
              <div className="flex items-start gap-3.5">
                <BookOpenCheck
                  className="mt-0.5 h-5 w-5 shrink-0 text-emerald-800 dark:text-emerald-400"
                  aria-hidden="true"
                />
                <div>
                  <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                    لا إجابة بلا سند تشريعي وتاريخ سريان
                  </h3>
                  <p className="mt-1 text-sm leading-relaxed text-slate-600 dark:text-slate-400">
                    كل إجابة تصدر من محرك قواعد حتمي مرتبط برقم القانون والمادة وتاريخ السريان ورابط المصدر، مع وسم الموثوقية.
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-3.5">
                <Clock
                  className="mt-0.5 h-5 w-5 shrink-0 text-amber-700 dark:text-amber-400"
                  aria-hidden="true"
                />
                <div>
                  <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                    مراقبة المهل والتجاوزات وتعارض المصادر
                  </h3>
                  <p className="mt-1 text-sm leading-relaxed text-slate-600 dark:text-slate-400">
                    تنبيهات حتمية عند تجاوز حد الـ 20 مليون جنيه أو قيد العدول (5 سنوات)، وامتناع صريح عند وجود تعارض بين المصادر.
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-3.5">
                <ShieldCheck
                  className="mt-0.5 h-5 w-5 shrink-0 text-emerald-800 dark:text-emerald-400"
                  aria-hidden="true"
                />
                <div>
                  <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                    امتناع آمن وحماية البيانات (قانون 151/2020)
                  </h3>
                  <p className="mt-1 text-sm leading-relaxed text-slate-600 dark:text-slate-400">
                    عند غياب السند يصدر الامتناع الإلزامي «غير مغطى»، وعند توفر القاعدة مع نقص الوقائع يصدر تقييم «مغطى جزئيًا» بوضوح ودون جمع أي رقم قومي أو رقم تسجيل ضريبي.
                  </p>
                </div>
              </div>
            </div>
          </div>

          <div className="mt-8 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-4 text-xs text-slate-500 dark:border-slate-800 dark:text-slate-400">
            <span>بيئة عرض تجريبية آمنة · لا تتصل بقواعد بيانات المصلحة الحية</span>
            <button
              type="button"
              onClick={() => setShowSources(true)}
              className="inline-flex items-center gap-1 font-semibold text-emerald-800 hover:underline dark:text-amber-400"
            >
              <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />
              <span>استعراض المصادر الرسمية (16)</span>
            </button>
          </div>
        </section>
      </div>

      <OfficialSourcesModal open={showSources} onClose={() => setShowSources(false)} />
    </main>
  );
}
