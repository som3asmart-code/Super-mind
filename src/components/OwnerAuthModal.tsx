import { useCallback, useEffect, useState } from 'react';
import {
  Delete,
  Eye,
  EyeOff,
  Fingerprint,
  KeyRound,
  RotateCcw,
  ShieldCheck,
  X,
} from 'lucide-react';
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

type ActiveField = 'password' | 'confirm';

const NUMPAD_ROWS = [
  ['1', '2', '3'],
  ['4', '5', '6'],
  ['7', '8', '9'],
];

export function OwnerAuthModal({
  isOpen,
  authStatus,
  onClose,
  onSuccess,
  onStatusRefresh,
}: OwnerAuthModalProps) {
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [activeField, setActiveField] = useState<ActiveField>('password');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const needsSetup = Boolean(authStatus && !authStatus.ownerConfigured);
  const hasPasskey = Boolean(authStatus?.ownerHasPasskey);

  const appendChar = useCallback(
    (ch: string) => {
      if (busy) return;
      setError('');
      if (activeField === 'confirm' && needsSetup) {
        setConfirmPassword((prev) => prev + ch);
      } else {
        setPassword((prev) => prev + ch);
      }
    },
    [activeField, busy, needsSetup],
  );

  const handleBackspace = useCallback(() => {
    if (busy) return;
    setError('');
    if (activeField === 'confirm' && needsSetup) {
      setConfirmPassword((prev) => prev.slice(0, -1));
    } else {
      setPassword((prev) => prev.slice(0, -1));
    }
  }, [activeField, busy, needsSetup]);

  const handleClear = useCallback(() => {
    if (busy) return;
    setError('');
    if (activeField === 'confirm' && needsSetup) {
      setConfirmPassword('');
    } else {
      setPassword('');
    }
  }, [activeField, busy, needsSetup]);

  const submitCredentials = useCallback(async () => {
    if (busy) return;
    setError('');
    if (!password) {
      setError('أدخل كلمة مرور المالك.');
      return;
    }
    if (needsSetup && password.length < 6) {
      setError('كلمة المرور يجب أن تكون 6 أحرف أو أرقام على الأقل.');
      return;
    }
    if (needsSetup && password !== confirmPassword) {
      setError('كلمتا المرور غير متطابقتين.');
      return;
    }
    setBusy(true);
    try {
      const res = needsSetup
        ? await api.ownerSetup(password)
        : await api.ownerLogin(password);
      if (!res?.token || !res?.user) {
        throw new Error('تعذر استلام بيانات المالك من السيرفر.');
      }
      setAuthToken(res.token);
      setPassword('');
      setConfirmPassword('');
      setActiveField('password');
      onStatusRefresh();
      onSuccess(res.user);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذر تسجيل دخول المالك.');
    } finally {
      setBusy(false);
    }
  }, [busy, confirmPassword, needsSetup, onClose, onStatusRefresh, onSuccess, password]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
        return;
      }
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.key === 'Enter') {
        e.preventDefault();
        void submitCredentials();
      } else if (e.key === 'Backspace') {
        e.preventDefault();
        handleBackspace();
      } else if (/^[0-9]$/.test(e.key)) {
        e.preventDefault();
        appendChar(e.key);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [appendChar, handleBackspace, isOpen, onClose, submitCredentials]);

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void submitCredentials();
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

  const numKeyClass =
    'flex min-h-12 flex-1 cursor-pointer select-none touch-manipulation items-center justify-center rounded-xl border border-slate-200 bg-white font-mono text-xl font-extrabold text-slate-900 shadow-xs transition-colors hover:bg-blue-50 active:scale-95 active:bg-blue-100 disabled:opacity-50';

  return (
    <div
      className="fixed inset-0 z-[70] flex items-center justify-center bg-slate-950/70 p-2.5 sm:p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="owner-auth-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="max-h-[95dvh] w-full max-w-sm overflow-y-auto rounded-3xl border border-slate-200 bg-white p-4 sm:p-5 shadow-2xl">
        <div className="flex items-start justify-between">
          <div className="flex items-center gap-2.5">
            <img
              src={missFatmaLogo}
              alt="شعار Miss Fatma"
              className="h-11 w-11 rounded-full border-2 border-amber-400 object-cover"
            />
            <div>
              <h2 id="owner-auth-title" className="text-base sm:text-lg font-extrabold text-slate-900">
                {needsSetup ? 'إعداد كلمة مرور المالك' : 'دخول المالك'}
              </h2>
              <p className="text-[11px] font-semibold text-slate-500">Super Mind · Miss Fatma</p>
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

        <form onSubmit={handleSubmit} className="mt-3.5 space-y-2.5">
          <div>
            <div className="mb-1 flex items-center justify-between">
              <label htmlFor="owner-modal-pass" className="text-xs font-bold text-slate-700">
                كلمة مرور المالك
              </label>
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                className="inline-flex cursor-pointer items-center gap-1 rounded-md px-1.5 py-0.5 text-[11px] font-bold text-slate-500 hover:bg-slate-100 hover:text-slate-800"
                aria-label={showPassword ? 'إخفاء كلمة المرور' : 'إظهار كلمة المرور'}
              >
                {showPassword ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                <span>{showPassword ? 'إخفاء' : 'إظهار'}</span>
              </button>
            </div>
            <input
              id="owner-modal-pass"
              type={showPassword ? 'text' : 'password'}
              autoComplete="off"
              inputMode="none"
              readOnly
              value={password}
              onClick={() => setActiveField('password')}
              onFocus={(e) => {
                setActiveField('password');
                e.currentTarget.blur();
              }}
              dir="ltr"
              placeholder="استخدم لوحة المفاتيح بالأسفل"
              className={`min-h-10 w-full cursor-pointer rounded-xl border px-3 font-mono text-sm tracking-wider text-slate-900 placeholder:font-sans placeholder:text-xs placeholder:tracking-normal ${
                activeField === 'password'
                  ? 'border-blue-700 bg-blue-50/40 ring-2 ring-blue-100'
                  : 'border-slate-300 bg-slate-50'
              }`}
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
                type={showPassword ? 'text' : 'password'}
                autoComplete="off"
                inputMode="none"
                readOnly
                value={confirmPassword}
                onClick={() => setActiveField('confirm')}
                onFocus={(e) => {
                  setActiveField('confirm');
                  e.currentTarget.blur();
                }}
                dir="ltr"
                placeholder="أعد كتابة كلمة المرور"
                className={`min-h-10 w-full cursor-pointer rounded-xl border px-3 font-mono text-sm tracking-wider text-slate-900 placeholder:font-sans placeholder:text-xs placeholder:tracking-normal ${
                  activeField === 'confirm'
                    ? 'border-blue-700 bg-blue-50/40 ring-2 ring-blue-100'
                    : 'border-slate-300 bg-slate-50'
                }`}
              />
            </div>
          )}

          {/* Simple numeric keypad (prevents native mobile keyboard from opening) */}
          <div
            className="space-y-1.5 rounded-2xl border border-slate-200 bg-slate-100 p-2.5"
            dir="ltr"
            aria-label="لوحة أرقام البرنامج"
          >
            {NUMPAD_ROWS.map((row) => (
              <div key={row.join('')} className="flex gap-1.5">
                {row.map((digit) => (
                  <button
                    key={digit}
                    type="button"
                    disabled={busy}
                    onClick={() => appendChar(digit)}
                    className={numKeyClass}
                  >
                    {digit}
                  </button>
                ))}
              </div>
            ))}
            <div className="flex gap-1.5">
              <button
                type="button"
                disabled={busy}
                onClick={handleClear}
                aria-label="مسح الكل"
                className="flex min-h-12 flex-1 cursor-pointer select-none touch-manipulation items-center justify-center gap-1 rounded-xl border border-slate-200 bg-slate-200 text-xs font-extrabold text-slate-700 transition-colors hover:bg-slate-300 active:scale-95 disabled:opacity-50"
              >
                <RotateCcw className="h-4 w-4" />
                <span>مسح</span>
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => appendChar('0')}
                className={numKeyClass}
              >
                0
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={handleBackspace}
                aria-label="حذف آخر رقم"
                className="flex min-h-12 flex-1 cursor-pointer select-none touch-manipulation items-center justify-center rounded-xl border border-rose-200 bg-rose-50 text-rose-700 transition-colors hover:bg-rose-100 active:scale-95 disabled:opacity-50"
              >
                <Delete className="h-5 w-5" />
              </button>
            </div>
          </div>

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
              <span>{hasPasskey ? 'الدخول ببصمة المالك' : 'البصمة غير مفعّلة بعد'}</span>
            </button>
          )}
        </form>
      </div>
    </div>
  );
}
