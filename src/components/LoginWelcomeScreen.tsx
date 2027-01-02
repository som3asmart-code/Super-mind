import { useMemo, useState } from 'react';
import { Fingerprint, Lock, LogIn, Megaphone, Server, User } from 'lucide-react';
import missFatmaLogo from '../assets/images/miss_fatma_logo_1798747486763.jpg';
import { AuthSessionUser } from '../types/exams';
import { getInstalledNativeInfo } from '../types/native';
import { HERO_THEME_META, SiteConfig } from '../types/platform';
import { api, getApiBaseUrl, setApiBaseUrl, setAuthToken } from '../utils/api';
import { formatPasskeyError, loginWithPasskey } from '../utils/passkey';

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

  const [serverOpen, setServerOpen] = useState(false);
  const [serverUrlInput, setServerUrlInput] = useState(() => getApiBaseUrl());
  const [serverMsg, setServerMsg] = useState('');

  const theme = HERO_THEME_META[siteConfig.heroTheme] || HERO_THEME_META.navy;
  const activeLogo = siteConfig.logoImage && !logoFailed ? siteConfig.logoImage : missFatmaLogo;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const res = await api.studentLogin(username, password);
      if (!res?.token || !res?.user) {
        throw new Error('تعذر استلام بيانات الحساب من السيرفر.');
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

  const handleSaveServerUrl = () => {
    setServerMsg('');
    try {
      const saved = setApiBaseUrl(serverUrlInput);
      setServerUrlInput(saved);
      setServerMsg(saved ? 'تم حفظ رابط السيرفر بنجاح.' : 'تم إعادة ضبط رابط السيرفر.');
      window.dispatchEvent(new CustomEvent('supermind:check-update'));
    } catch (err) {
      setServerMsg(err instanceof Error ? err.message : 'رابط غير صالح.');
    }
  };

  return (
    <div
      className={`flex min-h-dvh flex-col items-center justify-center bg-gradient-to-b ${theme.loginBg} px-4 py-4`}
    >
      <div className="w-full max-w-[390px] rounded-3xl border border-white/15 bg-white p-5 shadow-2xl sm:p-6">
        {/* Optional Owner Announcement */}
        {siteConfig.showAnnouncement && siteConfig.announcementText.trim() && (
          <div
            className={`mb-3 flex items-center gap-2 rounded-xl border px-3 py-2 text-xs font-bold leading-snug ${
              ANNOUNCEMENT_TONES[siteConfig.announcementTone] || ANNOUNCEMENT_TONES.gold
            }`}
          >
            <Megaphone className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span className="line-clamp-2">{siteConfig.announcementText}</span>
          </div>
        )}

        {/* Logo Emblem — tapping 5 times opens Owner login */}
        <div className="text-center">
          <button
            type="button"
            onClick={onLogoTap}
            aria-label={`شعار ${siteConfig.teacherName} — ${siteConfig.brandName}`}
            className="mx-auto mb-2.5 block h-20 w-20 cursor-pointer overflow-hidden rounded-full border-[3px] border-amber-400 bg-blue-950 shadow-md transition-transform active:scale-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-900"
          >
            <img
              src={activeLogo}
              alt={`شعار ${siteConfig.teacherName} — ${siteConfig.brandName}`}
              onError={() => setLogoFailed(true)}
              className="h-full w-full select-none object-cover"
              draggable={false}
            />
          </button>

          <h1 className="text-xl font-extrabold leading-tight tracking-tight text-blue-950 sm:text-2xl" dir="ltr">
            {siteConfig.brandName}
          </h1>
          <p className="mt-0.5 text-xs font-bold text-amber-700 sm:text-sm" dir="ltr">
            {siteConfig.teacherName}
          </p>
        </div>

        {/* Login Form */}
        <form onSubmit={handleSubmit} className="mt-4 space-y-3">
          <div>
            <label
              htmlFor="gate-username"
              className="mb-1 block text-xs font-bold text-slate-700"
            >
              اسم المستخدم
            </label>
            <div className="relative">
              <User
                className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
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
                className="h-11 w-full rounded-xl border border-slate-300 bg-slate-50 pl-3.5 pr-9 font-mono text-sm text-slate-900 focus:border-blue-700 focus:bg-white"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="gate-password"
              className="mb-1 block text-xs font-bold text-slate-700"
            >
              كلمة المرور
            </label>
            <div className="relative">
              <Lock
                className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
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
                className="h-11 w-full rounded-xl border border-slate-300 bg-slate-50 pl-3.5 pr-9 font-mono text-sm text-slate-900 focus:border-blue-700 focus:bg-white"
              />
            </div>
          </div>

          {error && (
            <p className="rounded-xl bg-rose-50 px-3 py-2 text-xs font-bold leading-relaxed text-rose-700">
              {error}
            </p>
          )}

          <div className="grid grid-cols-1 gap-2 pt-0.5">
            <button
              type="submit"
              disabled={loading}
              className={`inline-flex h-11 w-full cursor-pointer items-center justify-center gap-2 rounded-xl ${theme.primaryBg} ${theme.primaryHover} px-4 text-sm font-bold text-white transition-colors disabled:opacity-60`}
            >
              <LogIn className="h-4 w-4" aria-hidden="true" />
              {loading ? 'جاري الدخول...' : 'تسجيل الدخول'}
            </button>

            <button
              type="button"
              disabled={loading}
              onClick={() => void handleFingerprintLogin()}
              className="inline-flex h-11 w-full cursor-pointer items-center justify-center gap-2 rounded-xl border border-amber-300 bg-amber-50 px-4 text-sm font-bold text-amber-950 transition-colors hover:bg-amber-100 disabled:opacity-60"
            >
              <Fingerprint className="h-4.5 w-4.5 text-amber-700" aria-hidden="true" />
              الدخول بالبصمة
            </button>
          </div>
        </form>

        {/* APK-only Server Sync Settings */}
        {nativeInfo && (
          <div className="mt-3 border-t border-slate-100 pt-3">
            <button
              type="button"
              onClick={() => setServerOpen((v) => !v)}
              className="flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-lg py-1 text-[11px] font-bold text-slate-500 hover:bg-slate-50 hover:text-blue-900"
            >
              <Server className="h-3.5 w-3.5" aria-hidden="true" />
              <span>إعدادات السيرفر للمزامنة</span>
            </button>
            {serverOpen && (
              <div className="mt-2 space-y-2 rounded-xl border border-slate-200 bg-slate-50 p-3 text-right">
                <label htmlFor="apk-server-url" className="block text-[11px] font-bold text-slate-700">
                  رابط السيرفر (HTTPS)
                </label>
                <input
                  id="apk-server-url"
                  type="url"
                  dir="ltr"
                  value={serverUrlInput}
                  onChange={(e) => setServerUrlInput(e.target.value)}
                  placeholder="https://your-server.example.com"
                  className="h-9 w-full rounded-lg border border-slate-300 bg-white px-2.5 font-mono text-xs text-slate-900"
                />
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handleSaveServerUrl}
                    className="min-h-8 flex-1 cursor-pointer rounded-lg bg-blue-900 px-3 text-xs font-bold text-white hover:bg-blue-800"
                  >
                    حفظ الربط
                  </button>
                </div>
                {serverMsg && (
                  <p className="text-[11px] font-bold text-emerald-700">{serverMsg}</p>
                )}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
