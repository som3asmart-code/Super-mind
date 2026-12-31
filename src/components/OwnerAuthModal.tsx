import { useState } from 'react';
import { Check, Copy, Fingerprint, KeyRound, ShieldCheck, X } from 'lucide-react';
import missFatmaLogo from '../assets/images/miss_fatma_logo_1798747486763.jpg';
import { AuthSessionUser, AuthStatusResponse } from '../types/exams';
import { api, setAuthToken } from '../utils/api';
import { formatPasskeyError, loginWithPasskey } from '../utils/passkey';

interface OwnerAuthModalProps {
  isOpen: boolean;
  authStatus: AuthStatusResponse | null;
  onClose: () => void;
  onSuccess: (user: AuthSessionUser) => void;
  onStatusRefresh: () => void;
}

export function OwnerAuthModal({
  isOpen,
  authStatus,
  onClose,
  onSuccess,
  onStatusRefresh,
}: OwnerAuthModalProps) {
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [copiedUrl, setCopiedUrl] = useState(false);

  if (!isOpen) return null;

  const needsSetup = Boolean(authStatus && !authStatus.ownerConfigured);
  const hasPasskey = Boolean(authStatus?.ownerHasPasskey);
  const isInIframe = typeof window !== 'undefined' && window.self !== window.top;

  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopiedUrl(true);
      window.setTimeout(() => setCopiedUrl(false), 2000);
    } catch {
      // Ignore clipboard failures in restricted frames
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (needsSetup && password !== confirmPassword) {
      setError('كلمتا المرور غير متطابقتين.');
      return;
    }
    setBusy(true);
    try {
      const res = needsSetup
        ? await api.ownerSetup(password)
        : await api.ownerLogin(password);
      setAuthToken(res.token);
      setPassword('');
      setConfirmPassword('');
      onStatusRefresh();
      onSuccess(res.user);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذر تسجيل دخول المالك.');
    } finally {
      setBusy(false);
    }
  };

  const handleFingerprint = async () => {
    setError('');
    if (!hasPasskey) {
      setError('لم يتم تفعيل بصمة المالك بعد. ادخل بكلمة المرور أولاً ثم فعّلها من لوحة المالك.');
      return;
    }
    setBusy(true);
    try {
      const user = await loginWithPasskey('owner');
      onSuccess(user);
      onClose();
    } catch (err) {
      setError(formatPasskeyError(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[70] flex items-center justify-center bg-slate-950/70 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="owner-auth-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-sm rounded-3xl border border-slate-200 bg-white p-6 shadow-2xl">
        <div className="flex items-start justify-between">
          <div className="flex items-center gap-3">
            <img
              src={missFatmaLogo}
              alt="شعار Miss Fatma"
              className="h-12 w-12 rounded-full border-2 border-amber-400 object-cover"
            />
            <div>
              <h2 id="owner-auth-title" className="text-lg font-extrabold text-slate-900">
                {needsSetup ? 'إعداد كلمة مرور المالك' : 'دخول المالك'}
              </h2>
              <p className="text-xs font-semibold text-slate-500">Super Mind · Miss Fatma</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="إغلاق"
            className="inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-5 space-y-3.5">
          <div>
            <label htmlFor="owner-modal-pass" className="mb-1 block text-xs font-bold text-slate-700">
              كلمة مرور المالك
            </label>
            <input
              id="owner-modal-pass"
              type="password"
              autoComplete={needsSetup ? 'new-password' : 'current-password'}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              dir="ltr"
              minLength={needsSetup ? 6 : 1}
              required
              autoFocus
              placeholder="••••••"
              className="min-h-11 w-full rounded-xl border border-slate-300 bg-slate-50 px-3.5 font-mono text-sm text-slate-900 focus:border-blue-700 focus:bg-white"
            />
          </div>

          {needsSetup && (
            <div>
              <label
                htmlFor="owner-modal-pass-confirm"
                className="mb-1 block text-xs font-bold text-slate-700"
              >
                تأكيد كلمة المرور
              </label>
              <input
                id="owner-modal-pass-confirm"
                type="password"
                autoComplete="new-password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                dir="ltr"
                minLength={6}
                required
                placeholder="••••••"
                className="min-h-11 w-full rounded-xl border border-slate-300 bg-slate-50 px-3.5 font-mono text-sm text-slate-900 focus:border-blue-700 focus:bg-white"
              />
            </div>
          )}

          {error && (
            <p className="rounded-xl bg-rose-50 px-3 py-2 text-xs font-bold leading-relaxed text-rose-700">
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={busy}
            className="inline-flex min-h-11 w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-blue-900 px-4 text-sm font-bold text-white transition-colors hover:bg-blue-800 disabled:opacity-60"
          >
            {needsSetup ? <ShieldCheck className="h-4 w-4" /> : <KeyRound className="h-4 w-4" />}
            {busy ? 'جاري التحقق...' : needsSetup ? 'حفظ ودخول المالك' : 'دخول المالك'}
          </button>

          {!needsSetup && (
            <div className="space-y-2">
              <button
                type="button"
                disabled={busy}
                onClick={() => void handleFingerprint()}
                className={`inline-flex min-h-11 w-full cursor-pointer items-center justify-center gap-2 rounded-xl border px-4 text-sm font-bold transition-colors disabled:opacity-60 ${
                  hasPasskey
                    ? 'border-amber-300 bg-amber-50 text-amber-950 hover:bg-amber-100'
                    : 'border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100'
                }`}
              >
                <Fingerprint
                  className={`h-5 w-5 ${hasPasskey ? 'text-amber-700' : 'text-slate-400'}`}
                  aria-hidden="true"
                />
                <span>
                  {hasPasskey ? 'الدخول ببصمة المالك' : 'البصمة غير مفعّلة بعد'}
                </span>
              </button>

              {isInIframe && (
                <div className="flex items-center justify-between gap-2 rounded-xl bg-slate-50 px-3 py-2 text-[11px] font-semibold text-slate-600">
                  <span>لعمل البصمة بسلاسة، افتح الرابط مباشرة في المتصفح.</span>
                  <button
                    type="button"
                    onClick={() => void handleCopyLink()}
                    className="inline-flex shrink-0 cursor-pointer items-center gap-1 rounded-lg bg-white px-2 py-1 font-bold text-blue-900 border border-slate-200"
                  >
                    {copiedUrl ? <Check className="h-3 w-3 text-emerald-600" /> : <Copy className="h-3 w-3" />}
                    {copiedUrl ? 'تم النسخ' : 'نسخ'}
                  </button>
                </div>
              )}
            </div>
          )}
        </form>
      </div>
    </div>
  );
}
