import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Bell, Download, RefreshCw, ShieldCheck, Sparkles, X } from 'lucide-react';
import { AppVersionResponse } from '../types/platform';
import { getInstalledNativeInfo } from '../types/native';
import { api, getApiBaseUrl, resolveApiUrl } from '../utils/api';

const VERSION_STORAGE_KEY = 'supermind_app_version_v1';
const DISMISSED_CODE_KEY = 'supermind_dismissed_update_code_v1';

interface ApkProgressDetail {
  status: 'downloading' | 'verifying' | 'installing' | 'error';
  progress?: number;
  message?: string;
}

export function AppUpdateBanner() {
  const nativeInfo = useMemo(
    () => (typeof window !== 'undefined' ? getInstalledNativeInfo() : null),
    []
  );

  const [release, setRelease] = useState<AppVersionResponse | null>(null);
  const [updateAvailable, setUpdateAvailable] = useState(false);
  const [isMandatory, setIsMandatory] = useState(false);
  const [prevVersionLabel, setPrevVersionLabel] = useState('2.4.0');
  const [toast, setToast] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const [downloading, setDownloading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [statusText, setStatusText] = useState('');
  const [errorText, setErrorText] = useState('');
  const [notifEnabled, setNotifEnabled] = useState<boolean>(() => {
    try {
      return window.SuperMindNative?.isNotificationsEnabled?.() ?? true;
    } catch {
      return true;
    }
  });

  const showToast = useCallback((type: 'ok' | 'err', text: string) => {
    setToast({ type, text });
    window.setTimeout(() => setToast(null), 4000);
  }, []);

  const lastAutoCheckRef = useRef<number>(0);
  const autoUpdateTimerRef = useRef<number | null>(null);
  const initialCheckDoneRef = useRef(false);

  const stopAutoProgress = useCallback(() => {
    if (autoUpdateTimerRef.current !== null) {
      window.clearInterval(autoUpdateTimerRef.current);
      autoUpdateTimerRef.current = null;
    }
  }, []);

  useEffect(() => {
    return () => stopAutoProgress();
  }, [stopAutoProgress]);

  const checkForUpdate = useCallback(
    async (manual = false) => {
      const bypass = manual || !initialCheckDoneRef.current;
      if (!manual && initialCheckDoneRef.current) {
        const now = Date.now();
        if (now - lastAutoCheckRef.current < 60_000) return;
        lastAutoCheckRef.current = now;
      }
      initialCheckDoneRef.current = true;
      lastAutoCheckRef.current = Date.now();
      try {
        if (nativeInfo && !getApiBaseUrl()) {
          if (manual) {
            showToast(
              'err',
              'لم يتم ضبط رابط سيرفر AI Studio العام. افتح إدارة الإصدار وأدخل رابط HTTPS.'
            );
          }
          return;
        }
        const data = await api.getAppVersion(bypass);
        if (!data || !data.version) return;
        setRelease(data);

        // 1) Inside real Android APK: compare Gradle BuildConfig versionCode/versionName vs server
        if (nativeInfo) {
          const newerByCode = data.versionCode > nativeInfo.versionCode;
          const changedName =
            data.versionCode >= nativeInfo.versionCode &&
            Boolean(data.versionName) &&
            data.versionName !== nativeInfo.versionName;
          const forced =
            data.mandatory || nativeInfo.versionCode < (data.minSupportedVersionCode || 1);

          if (newerByCode || changedName) {
            let dismissedCode = 0;
            try {
              dismissedCode = Number(window.localStorage.getItem(DISMISSED_CODE_KEY) || 0);
            } catch {
              dismissedCode = 0;
            }
            if (manual || forced || changedName || dismissedCode < data.versionCode) {
              setIsMandatory(forced);
              setUpdateAvailable(true);
              setErrorText('');
              // Native Android notification (deduped per versionCode inside Android SharedPreferences)
              if (notifEnabled) {
                window.SuperMindNative?.showUpdateNotification?.(
                  'يتوفر تحديث جديد للتطبيق',
                  `الإصدار ${data.versionName} متاح الآن للتنزيل والتثبيت.`,
                  data.versionCode
                );
              }
            }
          } else {
            setUpdateAvailable(false);
            if (manual) {
              showToast('ok', 'أنت تستخدم أحدث إصدار من التطبيق');
              if (notifEnabled) {
                window.SuperMindNative?.showStatusNotification?.(
                  'فحص التحديثات',
                  'أنت تستخدم أحدث إصدار من التطبيق'
                );
              }
            }
          }
          return;
        }

        // 2) Web / PWA mode: compare stored version token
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
            // ignore storage failures
          }
          if (manual) showToast('ok', 'أنت تستخدم أحدث إصدار من التطبيق');
          return;
        }

        if (savedVersion !== data.version) {
          const prevMatch = savedVersion.match(/^([0-9]+(?:\.[0-9]+)*)/);
          setPrevVersionLabel(prevMatch ? prevMatch[1] : 'الإصدار السابق');
          setIsMandatory(Boolean(data.mandatory));
          setUpdateAvailable(true);
          setErrorText('');
        } else if (manual) {
          showToast('ok', 'أنت تستخدم أحدث إصدار من التطبيق');
        }
      } catch {
        if (manual) {
          showToast('err', 'لا يوجد اتصال بالإنترنت حالياً. سيتم الفحص لاحقاً.');
        }
      }
    },
    [nativeInfo, notifEnabled, showToast]
  );

  // Listen for startup check, manual Footer button, SW updates, and native download progress
  useEffect(() => {
    void checkForUpdate(false);

    const handleManualCheck = () => void checkForUpdate(true);
    const handleSwUpdate = () => {
      setUpdateAvailable(true);
      setIsMandatory(false);
    };
    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        void checkForUpdate(false);
      }
    };
    const handleApkProgress = (ev: Event) => {
      const detail = (ev as CustomEvent<ApkProgressDetail>).detail;
      if (!detail) return;
      if (detail.status === 'downloading') {
        setDownloading(true);
        setErrorText('');
        setProgress(Math.max(0, Math.min(100, detail.progress ?? 0)));
        setStatusText(detail.message || 'جاري تنزيل ملف التحديث...');
      } else if (detail.status === 'verifying') {
        setDownloading(true);
        setProgress(100);
        setStatusText('جاري التحقق من سلامة الملف (SHA-256)...');
      } else if (detail.status === 'installing') {
        setDownloading(false);
        setProgress(100);
        setStatusText('تم التحقق من السلامة — جاري فتح مثبّت Android...');
      } else if (detail.status === 'error') {
        setDownloading(false);
        setErrorText(detail.message || 'فشل تنزيل التحديث أو الملف غير مكتمل.');
        setStatusText('');
      }
    };

    window.addEventListener('supermind:check-update', handleManualCheck);
    window.addEventListener('supermind:sw-update', handleSwUpdate);
    window.addEventListener('supermind:apk-progress', handleApkProgress);
    document.addEventListener('visibilitychange', handleVisibility);
    const timer = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        void checkForUpdate(false);
      }
    }, 300_000);

    return () => {
      window.removeEventListener('supermind:check-update', handleManualCheck);
      window.removeEventListener('supermind:sw-update', handleSwUpdate);
      window.removeEventListener('supermind:apk-progress', handleApkProgress);
      document.removeEventListener('visibilitychange', handleVisibility);
      window.clearInterval(timer);
    };
  }, [checkForUpdate]);

  const startWebUpdateProgress = useCallback(
    async (targetVersion: string) => {
      stopAutoProgress();
      setDownloading(true);
      setErrorText('');
      setProgress(5);
      setStatusText('تم العثور على تحديث — جاري تجهيز الإصدار الجديد...');
      try {
        window.localStorage.setItem(VERSION_STORAGE_KEY, targetVersion);
      } catch {
        // ignore
      }
      await new Promise<void>((resolve) => {
        let current = 5;
        autoUpdateTimerRef.current = window.setInterval(() => {
          current = Math.min(100, current + 5);
          setProgress(current);
          if (current >= 40 && current < 80) {
            setStatusText('جاري تطبيق الملفات الجديدة...');
          } else if (current >= 80 && current < 100) {
            setStatusText('اكتمل التحديث — جاري إعادة التشغيل...');
          }
          if (current >= 100) {
            stopAutoProgress();
            resolve();
          }
        }, 120);
      });
      try {
        if ('caches' in window) {
          const keys = await window.caches.keys();
          await Promise.all(keys.map((k) => window.caches.delete(k)));
        }
      } catch {
        // ignore
      }
      try {
        if (window.__supermindUpdateSW) {
          await window.__supermindUpdateSW(true);
          window.setTimeout(() => window.location.reload(), 300);
          return;
        }
      } catch {
        // ignore
      }
      window.location.reload();
    },
    [stopAutoProgress]
  );

  // Auto-run progress bar when a web/PWA update modal opens (non-APK mode)
  useEffect(() => {
    if (!updateAvailable || nativeInfo || !release || downloading || errorText) return;
    void startWebUpdateProgress(release.version);
  }, [downloading, errorText, nativeInfo, release, startWebUpdateProgress, updateAvailable]);

  const handleUpdateNow = async () => {
    if (!release) return;
    setErrorText('');

    // Real Android native APK download + SHA-256 check + Package Installer (when remote HTTPS server is active)
    if (nativeInfo && window.SuperMindNative?.downloadAndInstallApk && getApiBaseUrl()) {
      const rawUrl = release.apkDownloadUrl?.trim() || '';
      const resolvedUrl =
        rawUrl === '/api/app/download-apk'
          ? resolveApiUrl('/api/app/download-apk')
          : rawUrl;
      if (!resolvedUrl || !/^https:\/\//i.test(resolvedUrl)) {
        setErrorText('لا يوجد رابط HTTPS صالح لتنزيل ملف APK حالياً.');
        return;
      }
      setDownloading(true);
      setProgress(0);
      setStatusText('بدء تنزيل التحديث...');
      window.SuperMindNative.downloadAndInstallApk(
        resolvedUrl,
        release.sha256 || '',
        release.versionName
      );
      return;
    }

    await startWebUpdateProgress(release.version);
  };

  const handleDismiss = () => {
    if (isMandatory) return;
    stopAutoProgress();
    setDownloading(false);
    setProgress(0);
    setStatusText('');
    if (release?.versionCode) {
      try {
        window.localStorage.setItem(DISMISSED_CODE_KEY, String(release.versionCode));
      } catch {
        // ignore
      }
    }
    setUpdateAvailable(false);
    setErrorText('');
  };

  const handleToggleNotifications = () => {
    const next = !notifEnabled;
    setNotifEnabled(next);
    try {
      window.SuperMindNative?.setNotificationsEnabled?.(next);
      if (next && !window.SuperMindNative?.hasNotificationPermission?.()) {
        window.SuperMindNative?.requestNotificationPermission?.();
      }
    } catch {
      // ignore
    }
  };

  if (!updateAvailable) {
    if (!toast) return null;
    return (
      <div
        className={`fixed inset-x-0 bottom-3 z-[90] mx-auto w-[calc(100%-2rem)] max-w-sm rounded-2xl border px-4 py-3 text-center text-xs font-extrabold shadow-xl sm:bottom-5 ${
          toast.type === 'ok'
            ? 'border-emerald-400/50 bg-emerald-950 text-emerald-100'
            : 'border-rose-400/50 bg-rose-950 text-rose-100'
        }`}
        role="status"
        aria-live="polite"
      >
        {toast.text}
      </div>
    );
  }

  return (
    <div
      className="fixed inset-0 z-[95] flex items-center justify-center bg-slate-950/70 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="app-update-title"
    >
      <div className="w-full max-w-md space-y-4 rounded-3xl border-2 border-amber-400 bg-white p-5 text-right text-slate-900 shadow-2xl">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-blue-950 text-amber-300">
              {downloading ? (
                <RefreshCw className="h-5 w-5 animate-spin" aria-hidden="true" />
              ) : (
                <Sparkles className="h-5 w-5" aria-hidden="true" />
              )}
            </div>
            <div>
              <h2 id="app-update-title" className="text-base font-extrabold text-blue-950">
                يتوفر تحديث جديد للتطبيق
              </h2>
              <p className="text-xs font-bold text-slate-500">
                {isMandatory ? 'تحديث إجباري للاستمرار' : 'تحديث اختياري موصى به'}
              </p>
            </div>
          </div>
          {!isMandatory && !downloading && (
            <button
              type="button"
              onClick={handleDismiss}
              aria-label="إغلاق"
              className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-700"
            >
              <X className="h-5 w-5" aria-hidden="true" />
            </button>
          )}
        </div>

        {/* Version Comparison */}
        <div className="grid grid-cols-2 gap-2.5 rounded-2xl border border-slate-200 bg-slate-50 p-3 text-center">
          <div>
            <p className="text-[11px] font-bold text-slate-500">الإصدار الحالي</p>
            <p className="mt-0.5 font-mono text-sm font-extrabold text-slate-800" dir="ltr">
              {nativeInfo
                ? `${nativeInfo.versionName} (${nativeInfo.versionCode})`
                : prevVersionLabel}
            </p>
          </div>
          <div className="border-r border-slate-200">
            <p className="text-[11px] font-bold text-emerald-700">الإصدار الجديد</p>
            <p className="mt-0.5 font-mono text-sm font-extrabold text-blue-900" dir="ltr">
              {release?.versionName || '—'}
              {release?.versionCode ? ` (${release.versionCode})` : ''}
            </p>
          </div>
        </div>

        {/* Release Notes */}
        {(release?.releaseNotes || release?.updateMessage) && (
          <div className="rounded-2xl border border-amber-200 bg-amber-50/70 p-3 text-xs leading-relaxed text-slate-800">
            <p className="mb-1 font-extrabold text-amber-950">ملاحظات التحديث:</p>
            <p className="whitespace-pre-wrap font-semibold">
              {release.releaseNotes || release.updateMessage}
            </p>
            {release.publishedAt && (
              <p className="mt-1.5 font-mono text-[10px] font-bold text-amber-900/70" dir="ltr">
                {release.publishedAt}
              </p>
            )}
          </div>
        )}

        {/* SHA-256 verification badge when available */}
        {release?.sha256 && (
          <div className="flex items-center gap-2 rounded-xl bg-emerald-50 px-3 py-2 text-[11px] font-bold text-emerald-900">
            <ShieldCheck className="h-4 w-4 shrink-0 text-emerald-700" aria-hidden="true" />
            <span>محمي بتحقق سلامة الملف (SHA-256) قبل التثبيت</span>
          </div>
        )}

        {/* Progress Bar */}
        {(downloading || statusText) && (
          <div className="space-y-1.5 rounded-2xl border border-blue-200 bg-blue-50 p-3">
            <div className="h-2.5 w-full overflow-hidden rounded-full bg-blue-200/80">
              <div
                className="h-full rounded-full bg-gradient-to-l from-blue-900 via-blue-700 to-emerald-500 transition-[width] duration-150"
                style={{ width: `${Math.round(progress)}%` }}
              />
            </div>
            <div className="flex items-center justify-between text-[11px] font-bold text-blue-950">
              <span>{statusText || 'جاري التحميل...'}</span>
              <span className="font-mono tabular-nums" dir="ltr">
                {Math.round(progress)}%
              </span>
            </div>
          </div>
        )}

        {errorText && (
          <p className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-bold text-rose-700">
            {errorText}
          </p>
        )}

        {/* Actions */}
        <div className="flex gap-2">
          <button
            type="button"
            disabled={downloading}
            onClick={() => void handleUpdateNow()}
            className="inline-flex min-h-11 flex-1 cursor-pointer items-center justify-center gap-2 rounded-xl bg-blue-900 px-4 text-sm font-extrabold text-white transition-colors hover:bg-blue-800 disabled:opacity-60"
          >
            <Download className="h-4 w-4" aria-hidden="true" />
            <span>{downloading ? 'جاري التحديث...' : 'تحديث الآن'}</span>
          </button>
          {!isMandatory && (!downloading || !nativeInfo) && (
            <button
              type="button"
              onClick={handleDismiss}
              className="min-h-11 cursor-pointer rounded-xl border border-slate-300 bg-white px-4 text-sm font-bold text-slate-700 hover:bg-slate-100"
            >
              لاحقًا
            </button>
          )}
        </div>

        {/* Native notification toggle when running inside Android APK */}
        {nativeInfo && (
          <button
            type="button"
            onClick={handleToggleNotifications}
            className="flex w-full cursor-pointer items-center justify-between rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-[11px] font-bold text-slate-700 hover:bg-slate-100"
          >
            <span className="inline-flex items-center gap-1.5">
              <Bell className="h-3.5 w-3.5 text-amber-600" aria-hidden="true" />
              إشعارات التحديث على الهاتف
            </span>
            <span className={notifEnabled ? 'text-emerald-700' : 'text-slate-400'}>
              {notifEnabled ? 'مفعّلة' : 'متوقفة'}
            </span>
          </button>
        )}
      </div>
    </div>
  );
}
