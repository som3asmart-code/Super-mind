import { useEffect, useMemo, useState } from 'react';
import { Fingerprint, Lock, LogIn, Megaphone, RefreshCw, User } from 'lucide-react';
import { DEFAULT_LOGO_SRC } from '../constants/brand';
import { AuthSessionUser } from '../types/exams';
import { getInstalledNativeInfo } from '../types/native';
import { HERO_THEME_META, SiteConfig } from '../types/platform';
import { api, setAuthToken } from '../utils/api';
import { formatPasskeyError, loginWithPasskey } from '../utils/passkey';

const FALLBACK_VERSION = '2.4.0';

interface LoginWelcomeScreenProps {
  welcomeMessage?: string;
  siteConfig: SiteConfig;
  onLogoTap: () => void;
  onLoginSuccess: (user: AuthSessionUser) => void;
}

const ANNOUNCEMENT_TONES = {
  gold: 'border-amber-300 bg-amber-50 text-amber-950',
  blue: 'border-blue-200 bg-blue-50 text-blue-950',
  emerald: 'border-emerald-200 bg-emerald-50 text-emerald-950',
} as const;

export function LoginWelcomeScreen({
  welcomeMessage,
  siteConfig,
  onLogoTap,
  onLoginSuccess,
}: LoginWelcomeScreenProps) {
  const nativeInfo = useMemo(
    () => (typeof window !== 'undefined' ? getInstalledNativeInfo() : null),
    []
  );

  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [logoFailed, setLogoFailed] = useState(false);
  const [appVersion, setAppVersion] = useState(nativeInfo?.versionName || FALLBACK_VERSION);
  const [versionCode, setVersionCode] = useState<number | null>(nativeInfo?.versionCode ?? null);
  const [checkingUpdate, setCheckingUpdate] = useState(false);

  useEffect(() => {
    if (nativeInfo) {
      setAppVersion(nativeInfo.versionName);
      setVersionCode(nativeInfo.versionCode);
      return;
    }
    let active = true;
    api
      .getAppVersion()
      .then((data) => {
        if (!active || !data) return;
        if (data.versionName || data.appVersion) setAppVersion(data.versionName || data.appVersion);
        if (typeof data.versionCode === 'number') setVersionCode(data.versionCode);
      })
      .catch(() => {
        // Keep fallback version when offline
      });
    return () => {
      active = false;
    };
  }, [nativeInfo]);

  const theme = HERO_THEME_META[siteConfig.heroTheme] || HERO_THEME_META.navy;
  const activeLogo = siteConfig.logoImage && !logoFailed ? siteConfig.logoImage : DEFAULT_LOGO_SRC;
  const displayWelcome =
    (welcomeMessage && welcomeMessage.trim()) ||
    'أهلاً بكم أولياء الأمور وطلابي الأبطال في برنامج Super Mind بإشراف Miss Fatma Eldeep — فكّر أسرع.. احسب أذكى.';

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const res = await api.studentLogin(username, password);
      if (!res?.token || !res?.user) {
        throw new Error('تعذر استلام بيانات الحساب.');
      }
      setAuthToken(res.token);
      onLoginSuccess(res.user);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذر تسجيل الدخول.');
    } finally {
      setLoading(false);
    }
  };

  const handleFingerprintLogin = async () => {
    setError('');
    setLoading(true);
    try {
      const user = await loginWithPasskey('student', username.trim() || undefined);
      onLoginSuccess(user);
    } catch (err) {
      setError(formatPasskeyError(err));
    } finally {
      setLoading(false);
    }
  };

  const handleCheckUpdate = () => {
    setCheckingUpdate(true);
    window.dispatchEvent(new CustomEvent('supermind:check-update'));
    window.setTimeout(() => setCheckingUpdate(false), 1200);
  };

  return (
    <div
      className={`flex min-h-dvh flex-col items-center justify-center bg-gradient-to-b ${theme.loginBg} px-4 py-6`}
    >
      <div className="w-full max-w-[440px] rounded-3xl border border-white/15 bg-white p-6 shadow-2xl sm:p-8">
        {/* Optional Owner Announcement */}
        {siteConfig.showAnnouncement && siteConfig.announcementText.trim() && (
          <div
            className={`mb-4 flex items-center gap-2.5 rounded-xl border px-3.5 py-2.5 text-sm font-bold leading-snug ${
              ANNOUNCEMENT_TONES[siteConfig.announcementTone] || ANNOUNCEMENT_TONES.gold
            }`}
          >
            <Megaphone className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span className="line-clamp-2">{siteConfig.announcementText}</span>
          </div>
        )}

        {/* Logo Emblem — tapping 5 times opens Owner login */}
        <div className="text-center">
          <button
            type="button"
            onClick={onLogoTap}
            aria-label={`شعار ${siteConfig.teacherName} — ${siteConfig.brandName}`}
            className="mx-auto mb-3.5 block h-24 w-24 cursor-pointer overflow-hidden rounded-full border-4 border-amber-400 bg-blue-950 shadow-lg transition-transform active:scale-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-900 sm:h-28 sm:w-28"
          >
            <img
              src={activeLogo}
              alt={`شعار ${siteConfig.teacherName} — ${siteConfig.brandName}`}
              onError={() => setLogoFailed(true)}
              className="h-full w-full select-none object-cover"
              draggable={false}
            />
          </button>

          <h1 className="text-2xl font-extrabold leading-tight tracking-tight text-blue-950 sm:text-3xl" dir="ltr">
            {siteConfig.brandName}
          </h1>
          <p className="mt-1 text-sm font-bold text-amber-700 sm:text-base" dir="ltr">
            {siteConfig.teacherName}
          </p>
          <p className="mt-1 text-sm font-extrabold text-blue-900">
            {siteConfig.tagline || 'فكّر أسرع.. احسب أذكى.'}
          </p>

          <div className="mt-3.5 rounded-2xl border border-amber-200 bg-amber-50/75 px-4 py-3 text-center">
            <p className="text-sm font-semibold leading-relaxed text-slate-700">
              {displayWelcome}
            </p>
          </div>
        </div>

        {/* Login Form */}
        <form onSubmit={handleSubmit} className="mt-5 space-y-3.5">
          <div>
            <label
              htmlFor="gate-username"
              className="mb-1.5 block text-sm font-bold text-slate-700"
            >
              اسم المستخدم
            </label>
            <div className="relative">
              <User
                className="pointer-events-none absolute right-3.5 top-1/2 h-5 w-5 -translate-y-1/2 text-slate-400"
                aria-hidden="true"
              />
              <input
                id="gate-username"
                type="text"
                autoComplete="username"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="username"
                dir="ltr"
                required
                className="h-12 w-full rounded-2xl border border-slate-300 bg-slate-50 pl-4 pr-11 font-mono text-base text-slate-900 focus:border-blue-700 focus:bg-white"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="gate-password"
              className="mb-1.5 block text-sm font-bold text-slate-700"
            >
              كلمة المرور
            </label>
            <div className="relative">
              <Lock
                className="pointer-events-none absolute right-3.5 top-1/2 h-5 w-5 -translate-y-1/2 text-slate-400"
                aria-hidden="true"
              />
              <input
                id="gate-password"
                type="password"
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••"
                dir="ltr"
                required
                className="h-12 w-full rounded-2xl border border-slate-300 bg-slate-50 pl-4 pr-11 font-mono text-base text-slate-900 focus:border-blue-700 focus:bg-white"
              />
            </div>
          </div>

          {error && (
            <p className="rounded-xl bg-rose-50 px-3.5 py-2.5 text-sm font-bold leading-relaxed text-rose-700">
              {error}
            </p>
          )}

          <div className="grid grid-cols-1 gap-2.5 pt-1">
            <button
              type="submit"
              disabled={loading}
              className={`inline-flex h-12 w-full cursor-pointer items-center justify-center gap-2.5 rounded-2xl ${theme.primaryBg} ${theme.primaryHover} px-4 text-base font-extrabold text-white shadow-sm transition-colors disabled:opacity-60`}
            >
              <LogIn className="h-5 w-5 shrink-0" aria-hidden="true" />
              <span>{loading ? 'جاري الدخول...' : 'تسجيل الدخول'}</span>
            </button>

            <button
              type="button"
              disabled={loading}
              onClick={() => void handleFingerprintLogin()}
              className="inline-flex h-12 w-full cursor-pointer items-center justify-center gap-2.5 rounded-2xl border-2 border-amber-300 bg-amber-50 px-4 text-sm font-extrabold text-amber-950 transition-colors hover:bg-amber-100 disabled:opacity-60"
            >
              <Fingerprint className="h-5 w-5 shrink-0 text-amber-700" aria-hidden="true" />
              <span>الدخول بالبصمة</span>
            </button>
          </div>
        </form>
      </div>

      {/* App Version & Update Check at Bottom */}
      <div className="mt-5 flex flex-wrap items-center justify-center gap-3 text-xs font-bold text-slate-200">
        <span
          className="rounded-xl border border-white/15 bg-slate-950/60 px-3 py-1.5 font-mono text-amber-300"
          dir="ltr"
        >
          Version {appVersion}
          {versionCode ? ` (${versionCode})` : ''}
        </span>
        <button
          type="button"
          onClick={handleCheckUpdate}
          className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-white/15 bg-slate-950/60 px-3 py-1.5 text-slate-100 transition-colors hover:border-amber-400/60 hover:text-amber-200"
        >
          <RefreshCw className={`h-3.5 w-3.5 shrink-0 ${checkingUpdate ? 'animate-spin' : ''}`} aria-hidden="true" />
          <span>{checkingUpdate ? 'جاري الفحص...' : 'التحقق من وجود تحديث'}</span>
        </button>
      </div>
    </div>
  );
}
