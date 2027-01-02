import { useCallback, useEffect, useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  RefreshCw,
  Save,
  ShieldCheck,
} from 'lucide-react';
import { AppReleaseConfig } from '../types/platform';
import {
  api,
  getApiBaseUrl,
  invalidateApiCache,
  setApiBaseUrl,
} from '../utils/api';

interface OwnerReleasePanelProps {
  onToast: (type: 'ok' | 'err', text: string) => void;
}

export function OwnerReleasePanel({ onToast }: OwnerReleasePanelProps) {
  const [expanded, setExpanded] = useState(false);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [broadcasting, setBroadcasting] = useState(false);
  const [apiBaseUrl, setApiBaseUrlState] = useState(() => getApiBaseUrl());

  const [release, setRelease] = useState<AppReleaseConfig>({
    versionCode: 3,
    versionName: '2.3.0',
    apkDownloadUrl: '/api/app/download-apk',
    releaseNotes: '',
    publishedAt: new Date().toISOString().slice(0, 10),
    minSupportedVersionCode: 1,
    mandatory: false,
    sha256: '',
  });
  const [hasServerApk, setHasServerApk] = useState(false);
  const [serverApkSizeBytes, setServerApkSizeBytes] = useState(0);
  const [serverApkSha256, setServerApkSha256] = useState('');
  const [fcmConfigured, setFcmConfigured] = useState(false);

  const loadRelease = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.adminGetRelease();
      setRelease(res.release);
      setHasServerApk(res.hasServerApk);
      setServerApkSizeBytes(res.serverApkSizeBytes);
      setServerApkSha256(res.serverApkSha256);
      setFcmConfigured(res.fcmConfigured);
    } catch {
      // Ignore transient error until panel opened
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadRelease();
  }, [loadRelease]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    const previousApiBaseUrl = getApiBaseUrl();
    try {
      setApiBaseUrl(apiBaseUrl);
      invalidateApiCache();
      const res = await api.adminUpdateRelease({
        ...release,
        versionCode: Math.max(1, Math.floor(Number(release.versionCode) || 1)),
        minSupportedVersionCode: Math.max(
          1,
          Math.floor(Number(release.minSupportedVersionCode) || 1)
        ),
      });
      setRelease(res.release);
      setHasServerApk(res.hasServerApk);
      setServerApkSizeBytes(res.serverApkSizeBytes);
      setServerApkSha256(res.serverApkSha256);
      setFcmConfigured(res.fcmConfigured);
      onToast('ok', `تم حفظ إعدادات الإصدار ${res.release.versionName} (${res.release.versionCode}) بنجاح.`);
    } catch (err) {
      setApiBaseUrl(previousApiBaseUrl);
      invalidateApiCache();
      onToast('err', err instanceof Error ? err.message : 'تعذر حفظ إعدادات الإصدار.');
    } finally {
      setSaving(false);
    }
  };

  const handleBroadcast = async () => {
    setBroadcasting(true);
    try {
      const res = await api.adminBroadcastUpdate(
        release.releaseNotes ||
          `يتوفر تحديث جديد للتطبيق (${release.versionName})! اضغط تحديث الآن.`
      );
      onToast(
        'ok',
        res.fcmConfigured
          ? `تم نشر إشعار التحديث للإصدار ${res.appVersion} وإرساله عبر FCM.`
          : `تم نشر إشعار التحديث داخل التطبيق للإصدار ${res.appVersion}. (FCM غير متصل بعد — يلزم إضافة إعدادات Firebase).`
      );
    } catch (err) {
      onToast('err', err instanceof Error ? err.message : 'تعذر إرسال إشعار التحديث.');
    } finally {
      setBroadcasting(false);
    }
  };

  const sizeMb = serverApkSizeBytes ? (serverApkSizeBytes / (1024 * 1024)).toFixed(1) : '0';

  return (
    <div className="mb-5 rounded-2xl border border-blue-200 bg-blue-50/70 p-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0 text-xs font-bold text-blue-950">
          <div className="flex flex-wrap items-center gap-2">
            <p className="text-sm font-extrabold">إدارة الإصدارات والتحديثات (Auto Update)</p>
            <span
              className="rounded-lg bg-blue-900 px-2 py-0.5 font-mono text-[11px] font-bold text-amber-300"
              dir="ltr"
            >
              v{release.versionName} ({release.versionCode})
            </span>
          </div>
          <p className="mt-0.5 text-[11px] font-semibold text-blue-900/80">
            تحكم في رقم الإصدار، رابط APK، ملاحظات التحديث، التحقق بـ SHA-256، وإرسال الإشعارات.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={broadcasting}
            onClick={() => void handleBroadcast()}
            className="inline-flex min-h-9 shrink-0 cursor-pointer items-center gap-1.5 rounded-xl bg-blue-900 px-3.5 text-xs font-extrabold text-white transition-colors hover:bg-blue-800 disabled:opacity-60"
          >
            <RefreshCw
              className={`h-3.5 w-3.5 ${broadcasting ? 'animate-spin' : ''}`}
              aria-hidden="true"
            />
            <span>{broadcasting ? 'جاري الإرسال...' : 'إرسال إشعار تحديث'}</span>
          </button>
          <button
            type="button"
            onClick={() => setExpanded((p) => !p)}
            className="inline-flex min-h-9 shrink-0 cursor-pointer items-center gap-1 rounded-xl border border-blue-300 bg-white px-3 text-xs font-bold text-blue-950 hover:bg-blue-100"
          >
            <span>{expanded ? 'إخفاء الإعدادات' : 'إدارة الإصدار'}</span>
            {expanded ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
          </button>
        </div>
      </div>

      {expanded && (
        <form onSubmit={handleSave} className="mt-4 space-y-3 border-t border-blue-200 pt-4">
          <div className="flex flex-wrap gap-2 text-[11px] font-bold">
            <span
              className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 ${
                hasServerApk ? 'bg-emerald-100 text-emerald-900' : 'bg-amber-100 text-amber-950'
              }`}
            >
              <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
              {hasServerApk
                ? `ملف APK جاهز على السيرفر (${sizeMb} MB)`
                : 'لا يوجد ملف APK في APK_DOWNLOAD حالياً'}
            </span>
            <span
              className={`rounded-lg px-2.5 py-1 ${
                fcmConfigured ? 'bg-emerald-100 text-emerald-900' : 'bg-slate-200 text-slate-700'
              }`}
            >
              {fcmConfigured
                ? 'Firebase Cloud Messaging: متصل'
                : 'FCM غير متصل بعد (أضف google-services.json و FIREBASE_SERVICE_ACCOUNT_JSON)'}
            </span>
          </div>

          <div>
            <label className="mb-1 block text-xs font-bold text-slate-700">
              رابط سيرفر AI Studio العام (HTTPS)
            </label>
            <input
              type="url"
              dir="ltr"
              value={apiBaseUrl}
              onChange={(e) => setApiBaseUrlState(e.target.value)}
              placeholder="https://your-app-domain.example"
              className="min-h-10 w-full rounded-xl border border-slate-300 bg-white px-3 font-mono text-xs"
            />
            <p className="mt-1 text-[10px] font-semibold text-slate-500">
              احفظه هنا ليعرف إصدار APK أين توجد واجهة /api/app-version وملف APK. يجب أن يبدأ بـ https:// ولا ينتهي بـ /.
            </p>
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            <div>
              <label className="mb-1 block text-xs font-bold text-slate-700">
                رقم الإصدار (versionName)
              </label>
              <input
                type="text"
                dir="ltr"
                value={release.versionName}
                onChange={(e) => setRelease((p) => ({ ...p, versionName: e.target.value }))}
                placeholder="2.3.0"
                className="min-h-10 w-full rounded-xl border border-slate-300 bg-white px-3 font-mono text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-bold text-slate-700">
                كود الإصدار (versionCode)
              </label>
              <input
                type="number"
                dir="ltr"
                min={1}
                value={release.versionCode}
                onChange={(e) =>
                  setRelease((p) => ({ ...p, versionCode: Number(e.target.value) || 1 }))
                }
                className="min-h-10 w-full rounded-xl border border-slate-300 bg-white px-3 font-mono text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-bold text-slate-700">
                الحد الأدنى للإصدار المدعوم
              </label>
              <input
                type="number"
                dir="ltr"
                min={1}
                value={release.minSupportedVersionCode}
                onChange={(e) =>
                  setRelease((p) => ({
                    ...p,
                    minSupportedVersionCode: Number(e.target.value) || 1,
                  }))
                }
                className="min-h-10 w-full rounded-xl border border-slate-300 bg-white px-3 font-mono text-sm"
              />
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs font-bold text-slate-700">
                رابط تحميل APK (HTTPS أو /api/app/download-apk)
              </label>
              <input
                type="text"
                dir="ltr"
                value={release.apkDownloadUrl}
                onChange={(e) => setRelease((p) => ({ ...p, apkDownloadUrl: e.target.value }))}
                placeholder="/api/app/download-apk"
                className="min-h-10 w-full rounded-xl border border-slate-300 bg-white px-3 font-mono text-xs"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-bold text-slate-700">تاريخ النشر</label>
              <input
                type="date"
                dir="ltr"
                value={release.publishedAt}
                onChange={(e) => setRelease((p) => ({ ...p, publishedAt: e.target.value }))}
                className="min-h-10 w-full rounded-xl border border-slate-300 bg-white px-3 font-mono text-xs"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-bold text-slate-700">
              ملاحظات التحديث (Release Notes)
            </label>
            <textarea
              rows={2}
              value={release.releaseNotes}
              onChange={(e) => setRelease((p) => ({ ...p, releaseNotes: e.target.value }))}
              placeholder="اكتب أهم التحسينات في هذا الإصدار..."
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold"
            />
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            <div className="sm:col-span-2">
              <div className="mb-1 flex items-center justify-between gap-2">
                <label className="text-xs font-bold text-slate-700">
                  بصمة SHA-256 لملف APK (تلقائي عند تركه فارغاً)
                </label>
                {serverApkSha256 && (
                  <button
                    type="button"
                    onClick={() => setRelease((p) => ({ ...p, sha256: serverApkSha256 }))}
                    className="cursor-pointer text-[10px] font-bold text-blue-800 underline"
                  >
                    استخدام بصمة الملف الحالي
                  </button>
                )}
              </div>
              <input
                type="text"
                dir="ltr"
                value={release.sha256}
                onChange={(e) => setRelease((p) => ({ ...p, sha256: e.target.value }))}
                placeholder={serverApkSha256 || '64 hex characters'}
                className="min-h-10 w-full rounded-xl border border-slate-300 bg-white px-3 font-mono text-[11px]"
              />
            </div>
            <label className="flex cursor-pointer items-center gap-2 self-end rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-xs font-bold text-slate-800">
              <input
                type="checkbox"
                checked={release.mandatory}
                onChange={(e) => setRelease((p) => ({ ...p, mandatory: e.target.checked }))}
                className="h-4 w-4 accent-blue-900"
              />
              <span>تحديث إجباري</span>
            </label>
          </div>

          <div className="flex items-center justify-end gap-2">
            {loading && <span className="text-xs font-semibold text-slate-500">جاري التحميل...</span>}
            <button
              type="submit"
              disabled={saving}
              className="inline-flex min-h-10 cursor-pointer items-center gap-1.5 rounded-xl bg-emerald-700 px-5 text-xs font-extrabold text-white hover:bg-emerald-600 disabled:opacity-60"
            >
              <Save className="h-4 w-4" aria-hidden="true" />
              <span>{saving ? 'جاري الحفظ...' : 'حفظ إعدادات الإصدار'}</span>
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
