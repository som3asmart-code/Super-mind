import { useEffect, useState } from 'react';
import { RefreshCw } from 'lucide-react';
import { getInstalledNativeInfo } from '../types/native';
import { resolveApiUrl } from '../utils/api';

interface FooterProps {
  academyName: string;
  footerText?: string;
}

const FALLBACK_VERSION = '2.3.1';

export function Footer({ academyName, footerText }: FooterProps) {
  const nativeInfo = typeof window !== 'undefined' ? getInstalledNativeInfo() : null;
  const [appVersion, setAppVersion] = useState(nativeInfo?.versionName || FALLBACK_VERSION);
  const [versionCode, setVersionCode] = useState<number | null>(nativeInfo?.versionCode ?? null);
  const [checking, setChecking] = useState(false);

  useEffect(() => {
    if (nativeInfo) {
      setAppVersion(nativeInfo.versionName);
      setVersionCode(nativeInfo.versionCode);
      return;
    }
    let active = true;
    fetch(resolveApiUrl('/api/app-version'), { cache: 'no-store' })
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { appVersion?: string; versionCode?: number } | null) => {
        if (!active || !data) return;
        if (data.appVersion) setAppVersion(data.appVersion);
        if (typeof data.versionCode === 'number') setVersionCode(data.versionCode);
      })
      .catch(() => {
        // Keep fallback version when offline
      });
    return () => {
      active = false;
    };
  }, [nativeInfo?.versionCode, nativeInfo?.versionName]);

  const handleCheckUpdate = () => {
    setChecking(true);
    window.dispatchEvent(new CustomEvent('supermind:check-update'));
    window.setTimeout(() => setChecking(false), 1200);
  };

  return (
    <footer className="mt-10 border-t border-slate-200 bg-slate-950 px-4 py-8 text-center text-slate-300">
      <div className="mx-auto max-w-6xl space-y-2">
        <p className="text-sm font-semibold text-white">{academyName}</p>
        <p className="text-xs text-slate-400">
          {footerText || '© 2026 Super Mind by Fatma Eldeep · فكّر أسرع.. احسب أذكى.'}
        </p>
        <div className="flex flex-wrap items-center justify-center gap-3 pt-1 text-[11px] font-bold text-slate-400">
          <span
            className="rounded-lg border border-slate-800 bg-slate-900 px-2.5 py-1 font-mono text-amber-300"
            dir="ltr"
          >
            Version {appVersion}
            {versionCode ? ` (${versionCode})` : ''}
          </span>
          <button
            type="button"
            onClick={handleCheckUpdate}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-800 bg-slate-900 px-2.5 py-1 text-slate-300 transition-colors hover:border-amber-500/50 hover:text-amber-200"
          >
            <RefreshCw className={`h-3 w-3 ${checking ? 'animate-spin' : ''}`} aria-hidden="true" />
            <span>{checking ? 'جاري الفحص...' : 'التحقق من وجود تحديث'}</span>
          </button>
        </div>
      </div>
    </footer>
  );
}
