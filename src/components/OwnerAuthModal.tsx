import { useCallback, useEffect, useState } from 'react';
import { Eye, EyeOff, Fingerprint, KeyRound, ShieldCheck, X } from 'lucide-react';
import { DEFAULT_LOGO_SRC } from '../constants/brand';
import { AuthSessionUser, AuthStatusResponse } from '../types/exams';
import { api, setAuthToken } from '../utils/api';
import { formatPasskeyError, loginWithPasskey } from '../utils/passkey';
import { NumericKeypad } from './NumericKeypad';

interface OwnerAuthModalProps {
  isOpen: boolean;
  authStatus: AuthStatusResponse | null;
  onClose: () => void;
  onSuccess: (user: AuthSessionUser) => void;
  onStatusRefresh: () => void;
}

type ActiveField = 'password' | 'confirm';

const MAX_PIN_LENGTH = 12;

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
        setConfirmPassword((prev) => (prev.length >= MAX_PIN_LENGTH ? prev : prev + ch));
      } else {
        setPassword((prev) => (prev.length >= MAX_PIN_LENGTH ? prev : prev + ch));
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
      setError('كلمة المرور يجب أن تكون 6 أرقام على الأقل.');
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
      } else if (e.key === 'Delete') {
        e.preventDefault();
        handleClear();
      } else if (/^[0-9]$/.test(e.key)) {
        e.preventDefault();
        appendChar(e.key);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [appendChar, handleBackspace, handleClear, isOpen, onClose, submitCredentials]);

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void submitCredentials();
  };

  const handleFingerprint = async () => {
    setError('');
    if (!hasPasskey) return;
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

  const renderPinDisplay = (value: string, field: ActiveField, placeholder: string) => {
    const active = activeField === field;
    return (
      <div
        role="status"
        aria-live="polite"
        onClick={() => setActiveField(field)}
        dir="ltr"
        className={`flex min-h-12 w-full cursor-pointer select-none items-center justify-center rounded-2xl border-2 px-4 transition-colors ${
          active
            ? 'border-blue-800 bg-blue-50/50 ring-2 ring-blue-100'
            : 'border-slate-200 bg-slate-50'
        }`}
      >
        {value.length === 0 ? (
          <span className="font-sans text-xs font-semibold text-slate-400" dir="rtl">
            {placeholder}
          </span>
        ) : showPassword ? (
          <span className="font-mono text-2xl font-extrabold tracking-[0.28em] text-slate-900">
            {value}
          </span>
        ) : (
          <div className="flex flex-wrap items-center justify-center gap-2.5">
            {value.split('').map((_, idx) => (
              <span
                key={idx}
                className="h-3.5 w-3.5 rounded-full bg-blue-950 shadow-xs"
                aria-hidden="true"
              />
            ))}
          </div>
        )}
      </div>
    );
  };

  return (
    <div
      className="fixed inset-0 z-[70] flex items-center justify-center bg-slate-950/70 p-3 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="owner-auth-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="max-h-[96dvh] w-full max-w-[360px] overflow-y-auto rounded-3xl border border-slate-200 bg-white p-4 shadow-2xl sm:p-5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <img
              src={DEFAULT_LOGO_SRC}
              alt="شعار Miss Fatma"
              className="h-11 w-11 rounded-full border-2 border-amber-400 bg-blue-950 object-cover"
            />
            <div>
              <h2 id="owner-auth-title" className="text-base font-extrabold text-slate-900 sm:text-lg">
                {needsSetup ? 'إعداد كلمة مرور المالك' : 'دخول مدير النظام'}
              </h2>
              <p className="text-[11px] font-semibold text-slate-500">Super Mind · Miss Fatma</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="إغلاق"
            className="inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-xl text-slate-500 transition-colors hover:bg-slate-100"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-3.5 space-y-3">
          <div>
            <div className="mb-1.5 flex items-center justify-between">
              <span className="text-xs font-bold text-slate-700">
                الرقم السري {password.length > 0 ? `(${password.length})` : ''}
              </span>
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                className="inline-flex cursor-pointer items-center gap-1 rounded-lg px-2 py-0.5 text-[11px] font-bold text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900"
                aria-label={showPassword ? 'إخفاء الأرقام' : 'إظهار الأرقام'}
              >
                {showPassword ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                <span>{showPassword ? 'إخفاء' : 'إظهار'}</span>
              </button>
            </div>
            {renderPinDisplay(password, 'password', 'اضغط الأرقام بالأسفل')}
          </div>

          {needsSetup && (
            <div>
              <span className="mb-1.5 block text-xs font-bold text-slate-700">
                تأكيد الرقم السري
              </span>
              {renderPinDisplay(confirmPassword, 'confirm', 'أعد إدخال نفس الأرقام')}
            </div>
          )}

          <NumericKeypad
            disabled={busy}
            onDigit={appendChar}
            onBackspace={handleBackspace}
            onClear={handleClear}
          />

          {error && (
            <p className="rounded-xl bg-rose-50 px-3 py-2 text-center text-xs font-bold leading-relaxed text-rose-700">
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={busy}
            className="inline-flex min-h-12 w-full cursor-pointer items-center justify-center gap-2 rounded-2xl bg-blue-900 px-4 text-sm font-extrabold text-white shadow-sm transition-colors hover:bg-blue-800 active:scale-[0.99] disabled:opacity-60"
          >
            {needsSetup ? <ShieldCheck className="h-4 w-4" /> : <KeyRound className="h-4 w-4" />}
            {busy ? 'جاري التحقق...' : needsSetup ? 'حفظ ودخول المالك' : 'دخول المالك'}
          </button>

          {!needsSetup && hasPasskey && (
            <button
              type="button"
              disabled={busy}
              onClick={() => void handleFingerprint()}
              className="inline-flex min-h-11 w-full cursor-pointer items-center justify-center gap-2 rounded-2xl border border-amber-300 bg-amber-50 px-4 text-sm font-bold text-amber-950 transition-colors hover:bg-amber-100 disabled:opacity-60"
            >
              <Fingerprint className="h-5 w-5 text-amber-700" aria-hidden="true" />
              <span>الدخول ببصمة المالك</span>
            </button>
          )}
        </form>
      </div>
    </div>
  );
}
