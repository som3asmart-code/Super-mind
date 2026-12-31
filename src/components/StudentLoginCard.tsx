import { useState } from 'react';
import { Fingerprint, Lock, LogIn, User } from 'lucide-react';
import { AuthSessionUser } from '../types/exams';
import { api, setAuthToken } from '../utils/api';
import { formatPasskeyError, loginWithPasskey } from '../utils/passkey';

interface StudentLoginCardProps {
  onSuccess: (user: AuthSessionUser) => void;
  title?: string;
}

export function StudentLoginCard({
  onSuccess,
  title = 'تسجيل دخول الطالب',
}: StudentLoginCardProps) {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const res = await api.studentLogin(username, password);
      setAuthToken(res.token);
      onSuccess(res.user);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذر تسجيل الدخول.');
    } finally {
      setLoading(false);
    }
  };

  const handleFingerprint = async () => {
    setError('');
    setLoading(true);
    try {
      const user = await loginWithPasskey('student', username.trim() || undefined);
      onSuccess(user);
    } catch (err) {
      setError(formatPasskeyError(err));
    } finally {
      setLoading(false);
    }
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="mx-auto w-full max-w-sm rounded-2xl border border-slate-200 bg-white p-6 shadow-sm"
    >
      <div className="mb-5 text-center">
        <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-xl bg-blue-50 text-blue-900">
          <Lock className="h-6 w-6" aria-hidden="true" />
        </div>
        <h3 className="text-lg font-extrabold text-slate-900">{title}</h3>
      </div>

      <div className="space-y-3.5">
        <div>
          <label
            htmlFor="student-username"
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
              id="student-username"
              type="text"
              autoComplete="username"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="username"
              dir="ltr"
              required
              className="min-h-11 w-full rounded-xl border border-slate-300 bg-slate-50 pl-3 pr-9 font-mono text-sm text-slate-900 focus:border-blue-700 focus:bg-white"
            />
          </div>
        </div>

        <div>
          <label
            htmlFor="student-password"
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
              id="student-password"
              type="password"
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••"
              dir="ltr"
              required
              className="min-h-11 w-full rounded-xl border border-slate-300 bg-slate-50 pl-3 pr-9 font-mono text-sm text-slate-900 focus:border-blue-700 focus:bg-white"
            />
          </div>
        </div>

        {error && (
          <p className="rounded-xl bg-rose-50 px-3 py-2 text-xs font-bold text-rose-700">
            {error}
          </p>
        )}

        <button
          type="submit"
          disabled={loading}
          className="inline-flex min-h-11 w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-blue-900 px-4 text-sm font-bold text-white transition-colors hover:bg-blue-800 disabled:opacity-60"
        >
          <LogIn className="h-4 w-4" aria-hidden="true" />
          {loading ? 'جاري الدخول...' : 'دخول'}
        </button>

        <button
          type="button"
          disabled={loading}
          onClick={() => void handleFingerprint()}
          className="inline-flex min-h-11 w-full cursor-pointer items-center justify-center gap-2 rounded-xl border border-amber-300 bg-amber-50 px-4 text-sm font-bold text-amber-950 transition-colors hover:bg-amber-100 disabled:opacity-60"
        >
          <Fingerprint className="h-4 w-4 text-amber-700" aria-hidden="true" />
          الدخول بالبصمة
        </button>
      </div>
    </form>
  );
}
