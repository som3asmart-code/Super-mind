import { useCallback, useEffect, useState } from 'react';
import { Fingerprint, Plus, Trash2 } from 'lucide-react';
import { PasskeyCredentialMeta } from '../types/exams';
import { api } from '../utils/api';
import {
  formatPasskeyError,
  isFingerprintSupported,
  registerDevicePasskey,
} from '../utils/passkey';

interface PasskeyManagerPanelProps {
  title?: string;
  subtitle?: string;
  onChanged?: () => void;
}

export function PasskeyManagerPanel({
  title = 'الدخول بالبصمة (Passkey)',
  subtitle = 'فعّل بصمة الإصبع أو الوجه على جهازك لتسجيل الدخول بسرعة بدون كتابة كلمة المرور.',
  onChanged,
}: PasskeyManagerPanelProps) {
  const [credentials, setCredentials] = useState<PasskeyCredentialMeta[]>([]);
  const [label, setLabel] = useState('');
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const supported = isFingerprintSupported();

  const loadCredentials = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.webauthnStatus();
      setCredentials(res.credentials);
    } catch {
      // Keep current list on transient error
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadCredentials();
  }, [loadCredentials]);

  const handleRegister = async () => {
    setFeedback(null);
    setBusy(true);
    try {
      const created = await registerDevicePasskey(label || 'بصمة جهازي');
      setCredentials((prev) => [created, ...prev]);
      setLabel('');
      setFeedback({ type: 'ok', text: 'تم تفعيل البصمة بنجاح على هذا الجهاز.' });
      onChanged?.();
    } catch (err) {
      setFeedback({ type: 'err', text: formatPasskeyError(err) });
    } finally {
      setBusy(false);
    }
  };

  const handleDelete = async (id: string) => {
    setFeedback(null);
    try {
      await api.webauthnDeleteCredential(id);
      setCredentials((prev) => prev.filter((c) => c.id !== id));
      setFeedback({ type: 'ok', text: 'تم حذف البصمة.' });
      onChanged?.();
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'تعذر حذف البصمة.',
      });
    }
  };

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="mb-4 flex items-start gap-3">
        <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-blue-900">
          <Fingerprint className="h-6 w-6" aria-hidden="true" />
        </div>
        <div>
          <h3 className="text-base font-extrabold text-slate-900">{title}</h3>
          <p className="mt-0.5 text-xs leading-relaxed text-slate-600">{subtitle}</p>
        </div>
      </div>

      {!supported && (
        <p className="mb-4 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs font-bold text-amber-900">
          هذا المتصفح لا يدعم البصمة حالياً — افتح التطبيق مباشرة على هاتفك أو متصفح حديث يدعم
          Passkey.
        </p>
      )}

      <div className="flex flex-wrap items-center gap-2.5">
        <input
          type="text"
          value={label}
          onChange={(e) => setLabel(e.target.value)}
          placeholder="اسم الجهاز (مثال: هاتفي)"
          maxLength={40}
          className="min-h-10 flex-1 min-w-[160px] rounded-xl border border-slate-300 bg-slate-50 px-3 text-sm"
        />
        <button
          type="button"
          onClick={() => void handleRegister()}
          disabled={busy || !supported}
          className="inline-flex min-h-10 cursor-pointer items-center justify-center gap-1.5 rounded-xl bg-blue-900 px-4 text-xs font-bold text-white transition-colors hover:bg-blue-800 disabled:opacity-55 sm:text-sm"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          {busy ? 'جاري التفعيل...' : 'تفعيل البصمة الآن'}
        </button>
      </div>

      {feedback && (
        <p
          className={`mt-3 rounded-xl px-3.5 py-2 text-xs font-bold ${
            feedback.type === 'ok'
              ? 'bg-emerald-50 text-emerald-800'
              : 'bg-rose-50 text-rose-700'
          }`}
        >
          {feedback.text}
        </p>
      )}

      <div className="mt-4 space-y-2">
        {loading ? (
          <p className="text-xs font-semibold text-slate-500">جاري تحميل البصمات المسجلة...</p>
        ) : credentials.length === 0 ? (
          <p className="rounded-xl border border-dashed border-slate-200 bg-slate-50 px-3 py-3 text-center text-xs font-semibold text-slate-500">
            لا توجد بصمة مفعلة لهذا الحساب بعد.
          </p>
        ) : (
          credentials.map((cred) => (
            <div
              key={cred.id}
              className="flex items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5"
            >
              <div className="flex items-center gap-2 text-xs font-bold text-slate-800">
                <Fingerprint className="h-4 w-4 text-emerald-600" aria-hidden="true" />
                <span>{cred.label}</span>
              </div>
              <button
                type="button"
                onClick={() => void handleDelete(cred.id)}
                aria-label={`حذف ${cred.label}`}
                className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-rose-600 hover:bg-rose-50"
              >
                <Trash2 className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
