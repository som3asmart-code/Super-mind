import { useCallback, useEffect, useRef, useState } from 'react';
import { RefreshCw, Sparkles } from 'lucide-react';

const VERSION_STORAGE_KEY = 'supermind_app_version_v1';
const UPDATE_DURATION_MS = 5000;
const TICK_MS = 100;

declare global {
  interface Window {
    __supermindUpdateSW?: (reloadPage?: boolean) => Promise<void>;
  }
}

interface VersionPayload {
  version?: string;
  appVersion?: string;
  updateMessage?: string;
}

export function AppUpdateBanner() {
  const [updateAvailable, setUpdateAvailable] = useState(false);
  const [targetVersion, setTargetVersion] = useState<string | null>(null);
  const [updateMessage, setUpdateMessage] = useState<string>('');
  const [upToDateToast, setUpToDateToast] = useState(false);
  const [progress, setProgress] = useState(0);
  const [secondsLeft, setSecondsLeft] = useState(Math.ceil(UPDATE_DURATION_MS / 1000));
  const [applying, setApplying] = useState(false);
  const applyingRef = useRef(false);

  const applyUpdateNow = useCallback(async (nextVer: string | null) => {
    if (applyingRef.current) return;
    applyingRef.current = true;
    setApplying(true);
    setProgress(100);
    setSecondsLeft(0);

    try {
      if (nextVer) {
        window.localStorage.setItem(VERSION_STORAGE_KEY, nextVer);
      }
    } catch {
      // Ignore storage failures in restricted contexts
    }

    try {
      if (typeof window !== 'undefined' && 'caches' in window) {
        const keys = await window.caches.keys();
        await Promise.all(keys.map((k) => window.caches.delete(k)));
      }
    } catch {
      // Ignore cache deletion errors
    }

    try {
      if (window.__supermindUpdateSW) {
        await window.__supermindUpdateSW(true);
        window.setTimeout(() => window.location.reload(), 500);
        return;
      }
    } catch {
      // Fall through to normal reload
    }

    window.location.reload();
  }, []);

  const checkForServerUpdate = useCallback(async (manual = false) => {
    try {
      const res = await fetch('/api/app-version', {
        cache: 'no-store',
        headers: { 'Cache-Control': 'no-cache' },
      });
      if (!res.ok) return;
      const data = (await res.json()) as VersionPayload;
      if (!data.version) return;

      let savedVersion: string | null = null;
      try {
        savedVersion = window.localStorage.getItem(VERSION_STORAGE_KEY);
      } catch {
        return;
      }

      if (!savedVersion) {
        try {
          window.localStorage.setItem(VERSION_STORAGE_KEY, data.version);
        } catch {
          // Ignore storage failures
        }
        if (manual) {
          setUpToDateToast(true);
          window.setTimeout(() => setUpToDateToast(false), 3000);
        }
        return;
      }

      if (savedVersion !== data.version) {
        setTargetVersion(data.version);
        setUpdateMessage(data.updateMessage || '');
        setProgress(0);
        setSecondsLeft(Math.ceil(UPDATE_DURATION_MS / 1000));
        setUpdateAvailable(true);
      } else if (manual) {
        setUpToDateToast(true);
        window.setTimeout(() => setUpToDateToast(false), 3000);
      }
    } catch {
      // Offline or transient network error — skip silently
    }
  }, []);

  // Check on startup, when tab regains visibility, on manual Footer button, and every 2 minutes
  useEffect(() => {
    void checkForServerUpdate(false);

    const handleSwUpdate = () => {
      setProgress(0);
      setSecondsLeft(Math.ceil(UPDATE_DURATION_MS / 1000));
      setUpdateAvailable(true);
    };

    const handleManualCheck = () => {
      void checkForServerUpdate(true);
    };

    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        void checkForServerUpdate(false);
      }
    };

    window.addEventListener('supermind:sw-update', handleSwUpdate);
    window.addEventListener('supermind:check-update', handleManualCheck);
    document.addEventListener('visibilitychange', handleVisibility);
    const intervalId = window.setInterval(() => {
      void checkForServerUpdate(false);
    }, 120_000);

    return () => {
      window.removeEventListener('supermind:sw-update', handleSwUpdate);
      window.removeEventListener('supermind:check-update', handleManualCheck);
      document.removeEventListener('visibilitychange', handleVisibility);
      window.clearInterval(intervalId);
    };
  }, [checkForServerUpdate]);

  // Animated countdown progress bar -> automatic reload at 100%
  useEffect(() => {
    if (!updateAvailable || applying) return;
    const startedAt = Date.now();
    const timer = window.setInterval(() => {
      const elapsed = Date.now() - startedAt;
      const pct = Math.min(100, (elapsed / UPDATE_DURATION_MS) * 100);
      const remaining = Math.max(0, Math.ceil((UPDATE_DURATION_MS - elapsed) / 1000));
      setProgress(pct);
      setSecondsLeft(remaining);
      if (elapsed >= UPDATE_DURATION_MS) {
        window.clearInterval(timer);
        void applyUpdateNow(targetVersion);
      }
    }, TICK_MS);

    return () => window.clearInterval(timer);
  }, [applyUpdateNow, applying, targetVersion, updateAvailable]);

  if (!updateAvailable) {
    if (!upToDateToast) return null;
    return (
      <div
        className="fixed inset-x-0 bottom-3 z-[90] mx-auto w-[calc(100%-2rem)] max-w-sm rounded-2xl border border-emerald-400/50 bg-emerald-950 px-4 py-3 text-center text-xs font-extrabold text-emerald-100 shadow-xl sm:bottom-5"
        role="status"
        aria-live="polite"
      >
        أنت تستخدم أحدث إصدار من Super Mind بالفعل ✓
      </div>
    );
  }

  return (
    <div
      className="fixed inset-x-0 bottom-3 z-[90] mx-auto w-[calc(100%-1.5rem)] max-w-md rounded-2xl border-2 border-amber-400 bg-blue-950 p-4 text-white shadow-2xl sm:bottom-5"
      role="status"
      aria-live="polite"
    >
      <div className="flex items-start gap-3">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-400 text-blue-950">
          {applying ? (
            <RefreshCw className="h-5 w-5 animate-spin" aria-hidden="true" />
          ) : (
            <Sparkles className="h-5 w-5" aria-hidden="true" />
          )}
        </div>
        <div className="min-w-0 flex-1">
          <p className="text-sm font-extrabold text-amber-300">
            يوجد تحديث جديد للبرنامج
          </p>
          <p className="mt-0.5 text-xs font-semibold text-blue-100">
            {applying
              ? 'جاري تطبيق التحديث وإعادة التشغيل...'
              : updateMessage
                ? `${updateMessage} — التحديث خلال ${secondsLeft} ${secondsLeft === 1 ? 'ثانية' : 'ثوانٍ'}`
                : `سيتم التحديث تلقائياً خلال ${secondsLeft} ${secondsLeft === 1 ? 'ثانية' : 'ثوانٍ'}`}
          </p>
        </div>
        <button
          type="button"
          disabled={applying}
          onClick={() => void applyUpdateNow(targetVersion)}
          className="inline-flex min-h-9 shrink-0 cursor-pointer items-center gap-1.5 rounded-xl bg-amber-400 px-3 text-xs font-extrabold text-blue-950 transition-colors hover:bg-amber-300 disabled:opacity-60"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${applying ? 'animate-spin' : ''}`} />
          <span>تحديث الآن</span>
        </button>
      </div>

      {/* Countdown progress bar */}
      <div className="mt-3 space-y-1">
        <div className="h-2.5 w-full overflow-hidden rounded-full bg-blue-900">
          <div
            className="h-full rounded-full bg-gradient-to-l from-amber-300 via-amber-400 to-emerald-400 transition-[width] duration-100 ease-linear"
            style={{ width: `${Math.round(progress)}%` }}
          />
        </div>
        <div className="flex items-center justify-between text-[11px] font-bold text-blue-200">
          <span>جاري تجهيز أحدث نسخة...</span>
          <span className="font-mono tabular-nums" dir="ltr">
            {Math.round(progress)}%
          </span>
        </div>
      </div>
    </div>
  );
}
