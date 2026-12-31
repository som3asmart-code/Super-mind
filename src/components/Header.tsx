import { BookOpen, ClipboardCheck, Gift, Home, ShieldCheck, Zap } from 'lucide-react';
import { AppView } from '../types/evaluation';
import { VisibilityPermissions } from '../types/platform';

interface HeaderProps {
  brandName: string;
  activeView: AppView;
  permissions: VisibilityPermissions;
  onNavigate: (view: AppView) => void;
}

const ALL_NAV_ITEMS: {
  id: AppView;
  label: string;
  icon: typeof Home;
  permKey?: keyof VisibilityPermissions;
}[] = [
  { id: 'home', label: 'الرئيسية', icon: Home },
  { id: 'explain', label: 'الشرح', icon: BookOpen, permKey: 'showExplain' },
  { id: 'tests', label: 'الاختبارات', icon: Zap, permKey: 'showTests' },
  { id: 'evaluate', label: 'التقييم', icon: ClipboardCheck, permKey: 'showEvaluate' },
  { id: 'rewards', label: 'الهدايا', icon: Gift, permKey: 'showRewards' },
];

export function Header({ brandName, activeView, permissions, onNavigate }: HeaderProps) {
  const navItems = ALL_NAV_ITEMS.filter((item) => {
    if (item.id === 'tests') {
      return permissions.showTests || permissions.showFlashAnzan || permissions.showSoroban;
    }
    return item.permKey ? permissions[item.permKey] : true;
  });

  const mobileGridClass =
    navItems.length >= 5
      ? 'grid-cols-5'
      : navItems.length === 4
        ? 'grid-cols-4'
        : navItems.length === 3
          ? 'grid-cols-3'
          : navItems.length === 2
            ? 'grid-cols-2'
            : 'grid-cols-1';

  return (
    <>
      <header className="sticky top-0 z-50 border-b border-slate-200/90 bg-white/95 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4 sm:gap-8 sm:px-6">
          {/* Zone 1: Single-line brand wordmark */}
          <button
            type="button"
            onClick={() => onNavigate('home')}
            dir="ltr"
            className="max-w-[210px] shrink-0 cursor-pointer truncate whitespace-nowrap text-left text-base font-extrabold tracking-tight text-blue-950 transition-colors hover:text-blue-800 sm:max-w-[260px] sm:text-lg"
          >
            {brandName}
          </button>

          {/* Zone 2: Clean single-line view switchers (Desktop) */}
          <nav
            aria-label="أقسام البرنامج"
            className="hidden items-center gap-1.5 text-sm font-semibold md:flex"
          >
            {navItems.map((item) => {
              const isActive = activeView === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onNavigate(item.id)}
                  aria-current={isActive ? 'page' : undefined}
                  className={`shrink-0 cursor-pointer whitespace-nowrap rounded-lg px-3 py-2 transition-colors ${
                    isActive
                      ? 'bg-blue-50 font-extrabold text-blue-950'
                      : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: Owner dashboard entry */}
          <div className="flex shrink-0 items-center">
            <button
              type="button"
              onClick={() => onNavigate('owner')}
              aria-current={activeView === 'owner' ? 'page' : undefined}
              className={`inline-flex min-h-10 shrink-0 cursor-pointer items-center gap-2 whitespace-nowrap rounded-xl px-3.5 py-2 text-xs font-bold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-900 sm:px-4 sm:text-sm ${
                activeView === 'owner'
                  ? 'bg-amber-500 text-slate-950 hover:bg-amber-400'
                  : 'bg-blue-900 text-white hover:bg-blue-800'
              }`}
            >
              <ShieldCheck className="h-4 w-4" aria-hidden="true" />
              <span className="hidden sm:inline">لوحة المالك</span>
              <span className="sm:hidden">المالك</span>
            </button>
          </div>
        </div>
      </header>

      {/* Non-sticky 1-tap section bar for mobile users */}
      <nav
        aria-label="أقسام البرنامج للهاتف"
        className="border-b border-slate-200 bg-white px-2 py-2 md:hidden"
      >
        <div className={`grid ${mobileGridClass} gap-1`}>
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = activeView === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onNavigate(item.id)}
                aria-current={isActive ? 'page' : undefined}
                className={`flex min-h-11 cursor-pointer flex-col items-center justify-center gap-0.5 rounded-xl px-1 py-1.5 text-[11px] font-bold transition-colors ${
                  isActive
                    ? 'bg-blue-900 text-white'
                    : 'bg-slate-50 text-slate-700 hover:bg-slate-100'
                }`}
              >
                <Icon className="h-4 w-4" aria-hidden="true" />
                <span className="whitespace-nowrap">{item.label}</span>
              </button>
            );
          })}
        </div>
      </nav>
    </>
  );
}
