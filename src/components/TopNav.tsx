import { Moon, Sun } from 'lucide-react';
import type { ThemeMode, UserRole } from '../engine/types.ts';

interface TopNavProps {
  activeRole: UserRole;
  onSelectRole: (role: UserRole) => void;
  theme: ThemeMode;
  onToggleTheme: () => void;
  pendingReferralsCount: number;
  onShowIntro: () => void;
}

export function TopNav({
  activeRole,
  onSelectRole,
  theme,
  onToggleTheme,
  pendingReferralsCount,
  onShowIntro,
}: TopNavProps) {
  const navItems: Array<{ role: UserRole; label: string; count?: number }> = [
    { role: 'investor', label: 'المستثمر / الممول' },
    {
      role: 'officer',
      label: 'موظف المصلحة',
      count: pendingReferralsCount > 0 ? pendingReferralsCount : undefined,
    },
    { role: 'admin', label: 'الإدارة والمؤشرات' },
  ];

  return (
    <header className="sticky top-0 z-30 border-b border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-950">
      <div className="mx-auto flex max-w-7xl flex-col gap-2 px-4 py-2.5 sm:px-6 md:flex-row md:items-center md:justify-between md:gap-8 md:py-3">
        <div className="flex items-center justify-between gap-3 md:contents">
          {/* Zone 1: Brand Title */}
          <button
            type="button"
            onClick={onShowIntro}
            className="max-w-[230px] truncate text-right text-sm font-bold tracking-tight text-emerald-950 hover:text-emerald-800 focus-visible:outline-2 focus-visible:outline-emerald-700 sm:max-w-none sm:text-base md:shrink-0 dark:text-emerald-100 dark:hover:text-emerald-300"
          >
            منصة التيسير والاستخبارات الضريبية الذكية
          </button>

          {/* Zone 3 (mobile placement on first row, desktop placement at end) */}
          <div className="flex items-center shrink-0 md:order-3">
            <button
              type="button"
              onClick={onToggleTheme}
              aria-label={
                theme === 'light' ? 'التبديل إلى الوضع الداكن' : 'التبديل إلى الوضع الفاتح'
              }
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-stone-50 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 focus-visible:outline-2 focus-visible:outline-emerald-700 whitespace-nowrap shrink-0 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              {theme === 'light' ? (
                <>
                  <Moon className="h-3.5 w-3.5 text-slate-600" aria-hidden="true" />
                  <span>الوضع الداكن</span>
                </>
              ) : (
                <>
                  <Sun className="h-3.5 w-3.5 text-amber-400" aria-hidden="true" />
                  <span>الوضع الفاتح</span>
                </>
              )}
            </button>
          </div>
        </div>

        {/* Zone 2: Clean role navigation links (row 2 on mobile, centered on desktop) */}
        <nav
          aria-label="أدوار المنصة"
          className="flex items-center justify-between gap-4 border-t border-slate-100 pt-1.5 text-xs font-medium sm:text-sm md:order-2 md:justify-center md:gap-6 md:border-t-0 md:pt-0 dark:border-slate-800"
        >
          {navItems.map((item) => {
            const isActive = activeRole === item.role;
            return (
              <button
                key={item.role}
                type="button"
                onClick={() => onSelectRole(item.role)}
                aria-current={isActive ? 'page' : undefined}
                className={`relative flex items-center gap-1.5 py-1.5 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-emerald-700 ${
                  isActive
                    ? 'font-semibold text-emerald-900 dark:text-amber-300'
                    : 'text-slate-600 hover:text-slate-950 dark:text-slate-400 dark:hover:text-slate-100'
                }`}
              >
                <span>{item.label}</span>
                {item.count !== undefined && (
                  <span className="font-mono text-xs tabular-nums text-amber-700 dark:text-amber-400">
                    ({item.count})
                  </span>
                )}
                {isActive && (
                  <span
                    aria-hidden="true"
                    className="absolute inset-x-0 -bottom-1.5 h-0.5 bg-emerald-800 md:-bottom-3 dark:bg-amber-400"
                  />
                )}
              </button>
            );
          })}
        </nav>
      </div>
    </header>
  );
}
