import { useState } from 'react';
import { Fingerprint, Lock, LogIn, Megaphone, User } from 'lucide-react';
import missFatmaLogo from '../assets/images/miss_fatma_logo_1798747486763.jpg';
import { AuthSessionUser } from '../types/exams';
import { HERO_THEME_META, SiteConfig } from '../types/platform';
import { api, setAuthToken } from '../utils/api';
import { formatPasskeyError, loginWithPasskey } from '../utils/passkey';

interface LoginWelcomeScreenProps {
  welcomeMessage: string;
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
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [logoFailed, setLogoFailed] = useState(false);

  const theme = HERO_THEME_META[siteConfig.heroTheme] || HERO_THEME_META.navy;
  const activeLogo = siteConfig.logoImage && !logoFailed ? siteConfig.logoImage : missFatmaLogo;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const res = await api.studentLogin(username, password);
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

  const isDefaultWelcome =
    welcomeMessage.includes('أهلاً بكم') &&
    welcomeMessage.includes('Super Mind') &&
    welcomeMessage.includes('Miss Fatma Eldeep');

  return (
    <div
      className={`flex min-h-screen flex-col items-center justify-center bg-gradient-to-b ${theme.loginBg} px-4 py-10`}
    >
      <div className="w-full max-w-md rounded-3xl border border-white/15 bg-white p-6 shadow-2xl sm:p-8">
        {/* Optional Owner Announcement */}
        {siteConfig.showAnnouncement && siteConfig.announcementText.trim() && (
          <div
            className={`mb-5 flex items-start gap-2 rounded-2xl border px-3.5 py-2.5 text-xs font-bold leading-relaxed ${
              ANNOUNCEMENT_TONES[siteConfig.announcementTone] || ANNOUNCEMENT_TONES.gold
            }`}
          >
            <Megaphone className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{siteConfig.announcementText}</span>
          </div>
        )}

        {/* Miss Fatma Logo Emblem — tapping 5 times opens Owner login */}
        <div className="text-center">
          <button
            type="button"
            onClick={onLogoTap}
            aria-label={`شعار ${siteConfig.teacherName} — ${siteConfig.brandName}`}
            className="mx-auto mb-4 block h-24 w-24 cursor-pointer overflow-hidden rounded-full border-4 border-amber-400 bg-blue-950 shadow-lg transition-transform active:scale-95 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-blue-900"
          >
            <img
              src={activeLogo}
              alt={`شعار ${siteConfig.teacherName} — ${siteConfig.brandName}`}
              onError={() => setLogoFailed(true)}
              className="h-full w-full select-none object-cover"
              draggable={false}
            />
          </button>

          <h1 className="text-2xl font-extrabold tracking-tight text-blue-950" dir="ltr">
            {siteConfig.brandName}
          </h1>
          <p className="mt-0.5 text-sm font-bold text-amber-700" dir="ltr">
            {siteConfig.teacherName}
          </p>

          {/* Styled Welcome Message Banner */}
          <div className="relative mt-5 overflow-hidden rounded-2xl border border-amber-300/80 bg-gradient-to-b from-amber-50/90 via-white to-blue-50/70 px-4 py-4 shadow-sm">
            <div className="pointer-events-none absolute inset-x-0 top-0 h-1 bg-gradient-to-l from-amber-400 via-blue-900 to-amber-400" />
            {isDefaultWelcome ? (
              <div className="space-y-1.5 text-center leading-relaxed">
                <p className="text-[15px] font-extrabold text-blue-950">
                  أهلاً بكم أولياء الأمور وطلابي الأبطال
                </p>
                <p className="text-sm font-semibold text-slate-700">
                  في برنامج{' '}
                  <span dir="ltr" className="font-extrabold text-blue-800">
                    Super Mind
                  </span>{' '}
                  بإشراف{' '}
                  <span dir="ltr" className="font-extrabold text-amber-700">
                    Miss Fatma Eldeep
                  </span>
                </p>
                <div className="mx-auto flex max-w-[220px] items-center justify-center gap-2 pt-1">
                  <span className="h-px flex-1 bg-amber-300" aria-hidden="true" />
                  <span className="h-1.5 w-1.5 rounded-full bg-amber-500" aria-hidden="true" />
                  <span className="h-px flex-1 bg-amber-300" aria-hidden="true" />
                </div>
                <p className="pt-0.5 text-sm font-extrabold tracking-wide text-amber-800">
                  {siteConfig.tagline || 'فكّر أسرع.. احسب أذكى.'}
                </p>
              </div>
            ) : (
              <p className="whitespace-pre-line text-center text-sm font-bold leading-relaxed text-blue-950">
                {welcomeMessage}
              </p>
            )}
          </div>
        </div>

        {/* Login Form */}
        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          <div>
            <label
              htmlFor="gate-username"
              className="mb-1.5 block text-xs font-bold text-slate-700"
            >
              اسم المستخدم
            </label>
            <div className="relative">
              <User
                className="pointer-events-none absolute right-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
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
                className="min-h-12 w-full rounded-xl border border-slate-300 bg-slate-50 pl-3.5 pr-10 font-mono text-sm text-slate-900 focus:border-blue-700 focus:bg-white"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="gate-password"
              className="mb-1.5 block text-xs font-bold text-slate-700"
            >
              كلمة المرور
            </label>
            <div className="relative">
              <Lock
                className="pointer-events-none absolute right-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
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
                className="min-h-12 w-full rounded-xl border border-slate-300 bg-slate-50 pl-3.5 pr-10 font-mono text-sm text-slate-900 focus:border-blue-700 focus:bg-white"
              />
            </div>
          </div>

          {error && (
            <p className="rounded-xl bg-rose-50 px-3.5 py-2.5 text-xs font-bold text-rose-700">
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={loading}
            className="inline-flex min-h-12 w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-blue-900 px-4 text-sm font-bold text-white transition-colors hover:bg-blue-800 disabled:opacity-60"
          >
            <LogIn className="h-4 w-4" aria-hidden="true" />
            {loading ? 'جاري الدخول...' : 'تسجيل الدخول'}
          </button>

          <button
            type="button"
            disabled={loading}
            onClick={() => void handleFingerprintLogin()}
            className="inline-flex min-h-12 w-full cursor-pointer items-center justify-center gap-2 rounded-xl border border-amber-300 bg-amber-50 px-4 text-sm font-bold text-amber-950 transition-colors hover:bg-amber-100 disabled:opacity-60"
          >
            <Fingerprint className="h-5 w-5 text-amber-700" aria-hidden="true" />
            الدخول بالبصمة
          </button>
        </form>
      </div>

      <p className="mt-6 text-center text-xs font-semibold text-slate-300">
        {siteConfig.tagline} · {siteConfig.brandName}
      </p>
    </div>
  );
}
