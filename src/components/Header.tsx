import {
  BookOpen,
  ClipboardCheck,
  Fingerprint,
  Gift,
  Home,
  LogIn,
  Megaphone,
  MessageCircle,
  ShieldCheck,
  Zap,
} from 'lucide-react';
import { useState } from 'react';
import missFatmaLogo from '../assets/images/miss_fatma_logo_1798747486763.jpg';
import { AppView } from '../types/evaluation';
import { AuthSessionUser } from '../types/exams';
import {
  AnnouncementTone,
  HERO_THEME_META,
  HeroTheme,
  VisibilityPermissions,
} from '../types/platform';
import { PWAInstallButton } from './PWAInstallButton';

interface HeaderProps {
  brandName: string;
  logoImage?: string;
  showAnnouncement?: boolean;
  announcementText?: string;
  announcementTone?: AnnouncementTone;
  heroTheme?: HeroTheme;
  unreadMessages?: number;
  activeView: AppView;
  permissions: VisibilityPermissions;
  sessionUser: AuthSessionUser | null;
  onLogoTap: () => void;
  onOpenLogin: () => void;
  onOpenStudentAccount: () => void;
  onNavigate: (view: AppView) => void;
}

const ANNOUNCEMENT_BAR_TONES: Record<AnnouncementTone, string> = {
  gold: 'bg-amber-100 text-amber-950 border-amber-200',
  blue: 'bg-blue-900 text-white border-blue-800',
  emerald: 'bg-emerald-900 text-white border-emerald-800',
};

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
  { id: 'messages', label: 'الرسائل', icon: MessageCircle },
];

export function Header({
  brandName,
  logoImage,
  showAnnouncement,
  announcementText,
  announcementTone = 'gold',
  heroTheme = 'navy',
  unreadMessages = 0,
  activeView,
  permissions,
  sessionUser,
  onLogoTap,
  onOpenLogin,
  onOpenStudentAccount,
  onNavigate,
}: HeaderProps) {
  const [logoFailed, setLogoFailed] = useState(false);
  const activeLogo = logoImage && !logoFailed ? logoImage : missFatmaLogo;
  const theme = HERO_THEME_META[heroTheme] || HERO_THEME_META.navy;

  const navItems = ALL_NAV_ITEMS.filter((item) => {
    if (item.id === 'tests') {
      return permissions.showTests || permissions.showFlashAnzan || permissions.showSoroban;
    }
    if (item.id === 'messages') {
      return Boolean(sessionUser);
    }
    return item.permKey ? permissions[item.permKey] : true;
  });

  const mobileGridClass =
    navItems.length >= 6
      ? 'grid-cols-6'
      : navItems.length === 5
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
      {showAnnouncement && announcementText?.trim() && (
        <div
          className={`border-b px-3 py-2 text-center text-xs font-bold ${ANNOUNCEMENT_BAR_TONES[announcementTone]}`}
        >
          <div className="mx-auto flex max-w-6xl items-center justify-center gap-2">
            <Megaphone className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>{announcementText}</span>
          </div>
        </div>
      )}

      <header className="sticky top-0 z-50 border-b border-slate-200/90 bg-white/95 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-3 px-3 sm:gap-6 sm:px-6">
          {/* Zone 1: Logo (5 taps -> Owner Login) + Brand Wordmark */}
          <div className="flex min-w-0 shrink-0 items-center gap-2.5">
            <button
              type="button"
              onClick={onLogoTap}
              aria-label={`شعار ${brandName}`}
              className="h-10 w-10 shrink-0 cursor-pointer overflow-hidden rounded-full border-2 border-amber-400 bg-blue-950 shadow-sm transition-transform active:scale-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-900"
            >
              <img
                src={activeLogo}
                alt={`شعار ${brandName}`}
                onError={() => setLogoFailed(true)}
                className="h-full w-full select-none object-cover"
                draggable={false}
              />
            </button>
            <button
              type="button"
              onClick={() => onNavigate('home')}
              dir="ltr"
              className="max-w-[160px] shrink-0 cursor-pointer truncate whitespace-nowrap text-left text-base font-extrabold tracking-tight text-blue-950 transition-colors hover:text-blue-800 sm:max-w-[220px] sm:text-lg"
            >
              {brandName}
            </button>
          </div>

          {/* Zone 2: Clean single-line view switchers (Desktop) */}
          <nav
            aria-label="أقسام البرنامج"
            className="hidden items-center gap-1.5 text-sm font-semibold md:flex"
          >
            {navItems.map((item) => {
              const isActive = activeView === item.id;
              const showBadge = item.id === 'messages' && unreadMessages > 0;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onNavigate(item.id)}
                  aria-current={isActive ? 'page' : undefined}
                  className={`relative inline-flex shrink-0 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-lg px-3 py-2 transition-colors ${
                    isActive
                      ? `${theme.softBg} font-extrabold ${theme.softText}`
                      : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                  }`}
                >
                  <span>{item.label}</span>
                  {showBadge && (
                    <span className="inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-rose-600 px-1 font-mono text-[10px] font-bold text-white">
                      {unreadMessages > 99 ? '99+' : unreadMessages}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: Install + Session action */}
          <div className="flex shrink-0 items-center gap-2">
            <PWAInstallButton variant="header" />
            {sessionUser?.role === 'owner' ? (
              <button
                type="button"
                onClick={() => onNavigate('owner')}
                aria-current={activeView === 'owner' ? 'page' : undefined}
                className={`inline-flex min-h-10 shrink-0 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-xl px-3.5 py-2 text-xs font-bold transition-colors sm:px-4 sm:text-sm ${
                  activeView === 'owner'
                    ? 'bg-amber-500 text-slate-950 hover:bg-amber-400'
                    : 'bg-blue-900 text-white hover:bg-blue-800'
                }`}
              >
                <ShieldCheck className="h-4 w-4" aria-hidden="true" />
                <span className="hidden sm:inline">لوحة المالك</span>
                <span className="sm:hidden">المالك</span>
              </button>
            ) : sessionUser?.role === 'student' ? (
              <button
                type="button"
                onClick={onOpenStudentAccount}
                className="inline-flex min-h-10 max-w-[150px] shrink-0 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-xl border border-blue-200 bg-blue-50 px-3 py-2 text-xs font-bold text-blue-950 transition-colors hover:bg-blue-100 sm:max-w-[190px] sm:text-sm"
              >
                <Fingerprint className="h-4 w-4 shrink-0 text-amber-700" aria-hidden="true" />
                <span className="truncate">{sessionUser.displayName}</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={onOpenLogin}
                className="inline-flex min-h-10 shrink-0 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-xl bg-blue-900 px-3.5 py-2 text-xs font-bold text-white transition-colors hover:bg-blue-800 sm:px-4 sm:text-sm"
              >
                <LogIn className="h-4 w-4" aria-hidden="true" />
                <span>دخول</span>
              </button>
            )}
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
            const showBadge = item.id === 'messages' && unreadMessages > 0;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onNavigate(item.id)}
                aria-current={isActive ? 'page' : undefined}
                className={`relative flex min-h-11 cursor-pointer flex-col items-center justify-center gap-0.5 rounded-xl px-0.5 py-1.5 text-[10px] font-bold transition-colors ${
                  isActive
                    ? `${theme.primaryBg} text-white`
                    : 'bg-slate-50 text-slate-700 hover:bg-slate-100'
                }`}
              >
                <Icon className="h-4 w-4" aria-hidden="true" />
                <span className="whitespace-nowrap">{item.label}</span>
                {showBadge && (
                  <span className="absolute left-1 top-0.5 inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-rose-600 px-1 font-mono text-[9px] font-bold text-white">
                    {unreadMessages > 9 ? '9+' : unreadMessages}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </nav>
    </>
  );
}
