import { BookOpen, ClipboardCheck, Home, ShieldCheck, Zap } from 'lucide-react';
import { AppView } from '../types/evaluation';

interface HeaderProps {
  brandName: string;
  activeView: AppView;
  onNavigate: (view: AppView) => void;
}

const NAV_ITEMS: { id: AppView; label: string; icon: typeof Home }[] = [
  { id: 'home', label: 'الرئيسية', icon: Home },
  { id: 'explain', label: 'الشرح', icon: BookOpen },
  { id: 'tests', label: 'الاختبارات', icon: Zap },
  { id: 'evaluate', label: 'التقييم', icon: ClipboardCheck },
];

export function Header({ brandName, activeView, onNavigate }: HeaderProps) {
  return (
    <>
      <header className="sticky top-0 z-50 border-b border-slate-200/90 bg-white/95 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4 sm:gap-8 sm:px-6">
          {/* Zone 1: Single-line brand wordmark */}
          <button
            type="button"
            onClick={() => onNavigate('home')}
            className="max-w-[230px] shrink-0 cursor-pointer truncate whitespace-nowrap text-right text-base font-extrabold tracking-tight text-blue-950 transition-colors hover:text-blue-800 sm:max-w-[300px] sm:text-lg"
          >
            {brandName}
          </button>

          {/* Zone 2: 4 clean single-line view switchers (Desktop) */}
          <nav
            aria-label="أقسام البرنامج"
            className="hidden items-center gap-2 text-sm font-semibold md:flex"
          >
            {NAV_ITEMS.map((item) => {
              const isActive = activeView === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onNavigate(item.id)}
                  aria-current={isActive ? 'page' : undefined}
                  className={`shrink-0 cursor-pointer whitespace-nowrap rounded-lg px-3.5 py-2 transition-colors ${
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
        <div className="grid grid-cols-4 gap-1.5">
          {NAV_ITEMS.map((item) => {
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
