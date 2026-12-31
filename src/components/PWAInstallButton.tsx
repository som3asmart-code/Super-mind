import { useState } from 'react';
import { Check, Copy, Download, Share2, Smartphone, X } from 'lucide-react';
import { useOnlineStatus, usePWAInstall } from '../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  variant?: 'header' | 'login';
}

export function PWAInstallButton({ variant = 'header' }: PWAInstallButtonProps) {
  const { isInstallable, isInstalled, isIOS, isInIframe, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);
  const [copied, setCopied] = useState(false);

  if (isInstalled) {
    return null;
  }

  const handleClick = async () => {
    if (isInstallable) {
      const ok = await install();
      if (!ok) return;
      return;
    }
    setShowGuide(true);
  };

  const handleCopyUrl = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2200);
    } catch {
      // Fallback ignored if clipboard blocked
    }
  };

  return (
    <>
      {variant === 'login' ? (
        <button
          type="button"
          onClick={() => void handleClick()}
          className="inline-flex min-h-10 w-full cursor-pointer items-center justify-center gap-2 rounded-xl border border-emerald-400/40 bg-emerald-500/15 px-4 text-xs font-bold text-emerald-100 transition-colors hover:bg-emerald-500/25"
        >
          <Download className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>تثبيت Super Mind على شاشة الهاتف</span>
        </button>
      ) : (
        <button
          type="button"
          onClick={() => void handleClick()}
          aria-label="تثبيت التطبيق على الهاتف"
          title="تثبيت التطبيق على الهاتف"
          className="inline-flex min-h-10 shrink-0 cursor-pointer items-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50 px-2.5 text-xs font-bold text-emerald-900 transition-colors hover:bg-emerald-100 sm:px-3"
        >
          <Download className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span className="hidden lg:inline">تثبيت</span>
        </button>
      )}

      {showGuide && (
        <div
          className="fixed inset-0 z-[90] flex items-center justify-center bg-slate-950/70 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          onClick={(e) => {
            if (e.target === e.currentTarget) setShowGuide(false);
          }}
        >
          <div className="w-full max-w-sm space-y-4 rounded-3xl border border-slate-200 bg-white p-5 text-right text-slate-900 shadow-2xl">
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-100 text-emerald-800">
                  <Smartphone className="h-5 w-5" aria-hidden="true" />
                </div>
                <div>
                  <h3 className="text-base font-extrabold text-slate-900">
                    تثبيت Super Mind كاختصار
                  </h3>
                  <p className="text-xs font-semibold text-slate-500">
                    يظهر كأيقونة تطبيق على شاشة الموبايل
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                aria-label="إغلاق"
                className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            {isInIframe && (
              <div className="rounded-2xl border border-amber-300 bg-amber-50 p-3 text-xs font-bold leading-relaxed text-amber-950">
                أنت الآن داخل نافذة المعاينة. لتثبيت التطبيق كأيقونة مستقلة، انسخ الرابط وافتحه مباشرة في Chrome أو Safari.
              </div>
            )}

            {isIOS ? (
              <ol className="space-y-2.5 rounded-2xl border border-slate-200 bg-slate-50 p-3.5 text-xs font-bold leading-relaxed text-slate-800">
                <li className="flex items-start gap-2">
                  <span className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-blue-900 font-mono text-[10px] text-white">
                    1
                  </span>
                  <span>
                    اضغط زر <strong>المشاركة</strong> <Share2 className="inline h-3.5 w-3.5 text-blue-700" aria-hidden="true" /> أسفل متصفح Safari.
                  </span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-blue-900 font-mono text-[10px] text-white">
                    2
                  </span>
                  <span>اختر <strong>«إضافة إلى الشاشة الرئيسية»</strong> (Add to Home Screen).</span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-blue-900 font-mono text-[10px] text-white">
                    3
                  </span>
                  <span>اضغط <strong>«إضافة»</strong> ليظهر اختصار Super Mind بجانب تطبيقاتك.</span>
                </li>
              </ol>
            ) : (
              <ol className="space-y-2.5 rounded-2xl border border-slate-200 bg-slate-50 p-3.5 text-xs font-bold leading-relaxed text-slate-800">
                <li className="flex items-start gap-2">
                  <span className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-blue-900 font-mono text-[10px] text-white">
                    1
                  </span>
                  <span>اضغط قائمة المتصفح (النقاط الثلاث ⋮ أعلى Chrome).</span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-blue-900 font-mono text-[10px] text-white">
                    2
                  </span>
                  <span>اختر <strong>«تثبيت التطبيق»</strong> أو <strong>«الإضافة إلى الشاشة الرئيسية»</strong>.</span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-blue-900 font-mono text-[10px] text-white">
                    3
                  </span>
                  <span>اضغط <strong>«تثبيت»</strong> ليفتح البرنامج بملء الشاشة كاختصار مستقل.</span>
                </li>
              </ol>
            )}

            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => void handleCopyUrl()}
                className="inline-flex min-h-10 flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-xl bg-blue-900 px-3 text-xs font-bold text-white hover:bg-blue-800"
              >
                {copied ? (
                  <>
                    <Check className="h-4 w-4" aria-hidden="true" />
                    تم نسخ الرابط
                  </>
                ) : (
                  <>
                    <Copy className="h-4 w-4" aria-hidden="true" />
                    نسخ رابط التطبيق
                  </>
                )}
              </button>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                className="min-h-10 cursor-pointer rounded-xl border border-slate-300 bg-white px-4 text-xs font-bold text-slate-700 hover:bg-slate-50"
              >
                إغلاق
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

export function OfflineIndicator() {
  const isOnline = useOnlineStatus();
  if (isOnline) return null;

  return (
    <div className="fixed bottom-4 left-4 z-[80] flex items-center gap-2 rounded-xl bg-amber-600 px-3.5 py-2 text-xs font-bold text-white shadow-lg print:hidden">
      <span className="h-2 w-2 animate-pulse rounded-full bg-white" aria-hidden="true" />
      <span>وضع بدون إنترنت — يتم عرض البيانات المحفوظة</span>
    </div>
  );
}
