import { useEffect, useState } from 'react';
import {
  ImagePlus,
  LayoutGrid,
  Megaphone,
  Palette,
  Pencil,
  Plus,
  RotateCcw,
  Save,
  Trash2,
  Type,
  UserCheck,
  X,
} from 'lucide-react';
import missFatmaLogo from '../assets/images/miss_fatma_logo_1798747486763.jpg';
import {
  ABACUS_THEME_META,
  AbacusTheme,
  AnnouncementTone,
  CustomBlockAccent,
  CustomHomeBlock,
  DEFAULT_SITE_CONFIG,
  HERO_THEME_META,
  HeroTheme,
  SiteConfig,
} from '../types/platform';
import { api } from '../utils/api';

interface OwnerInterfaceTabProps {
  siteConfig: SiteConfig;
  welcomeMessage: string;
  onUpdated: (nextConfig: SiteConfig, nextWelcome: string) => void;
  onFeedback: (type: 'ok' | 'err', text: string) => void;
}

const ACCENT_OPTIONS: { id: CustomBlockAccent; label: string; dot: string }[] = [
  { id: 'blue', label: 'أزرق', dot: 'bg-blue-700' },
  { id: 'amber', label: 'ذهبي', dot: 'bg-amber-500' },
  { id: 'emerald', label: 'أخضر', dot: 'bg-emerald-600' },
  { id: 'indigo', label: 'نيلي', dot: 'bg-indigo-600' },
  { id: 'rose', label: 'وردي', dot: 'bg-rose-600' },
];

const TONE_OPTIONS: { id: AnnouncementTone; label: string }[] = [
  { id: 'gold', label: 'ذهبي' },
  { id: 'blue', label: 'أزرق' },
  { id: 'emerald', label: 'زمردي' },
];

function compressImageFile(file: File, maxSize = 360): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('تعذر قراءة الصورة.'));
    reader.onload = () => {
      const src = typeof reader.result === 'string' ? reader.result : '';
      const img = new Image();
      img.onerror = () => reject(new Error('صيغة الصورة غير مدعومة.'));
      img.onload = () => {
        const scale = Math.min(1, maxSize / Math.max(img.width, img.height));
        const w = Math.max(1, Math.round(img.width * scale));
        const h = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('تعذر معالجة الصورة.'));
          return;
        }
        ctx.drawImage(img, 0, 0, w, h);
        resolve(canvas.toDataURL('image/jpeg', 0.84));
      };
      img.src = src;
    };
    reader.readAsDataURL(file);
  });
}

export function OwnerInterfaceTab({
  siteConfig,
  welcomeMessage,
  onUpdated,
  onFeedback,
}: OwnerInterfaceTabProps) {
  const [draft, setDraft] = useState<SiteConfig>(siteConfig);
  const [welcomeDraft, setWelcomeDraft] = useState(welcomeMessage);
  const [saving, setSaving] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);

  // Custom block form
  const [editingBlockId, setEditingBlockId] = useState<string | null>(null);
  const [blockTitle, setBlockTitle] = useState('');
  const [blockBadge, setBlockBadge] = useState('');
  const [blockBody, setBlockBody] = useState('');
  const [blockAccent, setBlockAccent] = useState<CustomBlockAccent>('blue');
  const [blockActive, setBlockActive] = useState(true);
  const [confirmDeleteBlockId, setConfirmDeleteBlockId] = useState<string | null>(null);

  useEffect(() => {
    setDraft(siteConfig);
  }, [siteConfig]);

  useEffect(() => {
    setWelcomeDraft(welcomeMessage);
  }, [welcomeMessage]);

  const setField = <K extends keyof SiteConfig>(key: K, value: SiteConfig[K]) => {
    setDraft((prev) => ({ ...prev, [key]: value }));
  };

  const handleImagePick = async (
    file: File | null,
    target: 'logoImage' | 'teacherAvatar'
  ) => {
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      onFeedback('err', 'يرجى اختيار ملف صورة صالح (JPG / PNG / WebP).');
      return;
    }
    try {
      const dataUrl = await compressImageFile(file, 360);
      setField(target, dataUrl);
      onFeedback('ok', 'تم تجهيز الصورة — اضغط «حفظ تغييرات الواجهة» لتطبيقها.');
    } catch (err) {
      onFeedback('err', err instanceof Error ? err.message : 'تعذر تحميل الصورة.');
    }
  };

  const handleSaveConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await api.adminUpdateSiteConfig({
        ...draft,
        welcomeMessage: welcomeDraft,
      });
      onUpdated(res.siteConfig, res.welcomeMessage);
      onFeedback('ok', 'تم حفظ إعدادات الواجهة وتطبيقها فوراً على البرنامج بالكامل.');
    } catch (err) {
      onFeedback('err', err instanceof Error ? err.message : 'تعذر حفظ الإعدادات.');
    } finally {
      setSaving(false);
    }
  };

  const handleResetDefaults = async () => {
    setSaving(true);
    try {
      const res = await api.adminResetSiteConfig();
      onUpdated(res.siteConfig, res.welcomeMessage);
      setConfirmReset(false);
      onFeedback('ok', 'تمت استعادة النصوص والمظهر الافتراضي مع الإبقاء على البطاقات المخصصة.');
    } catch (err) {
      onFeedback('err', err instanceof Error ? err.message : 'تعذر الاستعادة.');
    } finally {
      setSaving(false);
    }
  };

  const resetBlockForm = () => {
    setEditingBlockId(null);
    setBlockTitle('');
    setBlockBadge('');
    setBlockBody('');
    setBlockAccent('blue');
    setBlockActive(true);
  };

  const handleEditBlock = (blk: CustomHomeBlock) => {
    setEditingBlockId(blk.id);
    setBlockTitle(blk.title);
    setBlockBadge(blk.badge);
    setBlockBody(blk.body);
    setBlockAccent(blk.accent);
    setBlockActive(blk.active);
  };

  const handleSaveBlock = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!blockTitle.trim()) {
      onFeedback('err', 'أدخل عنواناً للبطاقة.');
      return;
    }
    try {
      const payload = {
        title: blockTitle.trim(),
        badge: blockBadge.trim(),
        body: blockBody.trim(),
        accent: blockAccent,
        active: blockActive,
      };
      const res = editingBlockId
        ? await api.adminUpdateCustomBlock(editingBlockId, payload)
        : await api.adminCreateCustomBlock(payload);
      onUpdated(res.siteConfig, welcomeDraft);
      resetBlockForm();
      onFeedback('ok', editingBlockId ? 'تم تعديل البطاقة.' : 'تمت إضافة البطاقة للواجهة الرئيسية.');
    } catch (err) {
      onFeedback('err', err instanceof Error ? err.message : 'تعذر حفظ البطاقة.');
    }
  };

  const handleToggleBlockActive = async (blk: CustomHomeBlock) => {
    try {
      const res = await api.adminUpdateCustomBlock(blk.id, { active: !blk.active });
      onUpdated(res.siteConfig, welcomeDraft);
    } catch (err) {
      onFeedback('err', err instanceof Error ? err.message : 'تعذر تحديث البطاقة.');
    }
  };

  const handleDeleteBlock = async (id: string) => {
    try {
      const res = await api.adminDeleteCustomBlock(id);
      onUpdated(res.siteConfig, welcomeDraft);
      setConfirmDeleteBlockId(null);
      if (editingBlockId === id) resetBlockForm();
      onFeedback('ok', 'تم حذف البطاقة.');
    } catch (err) {
      onFeedback('err', err instanceof Error ? err.message : 'تعذر حذف البطاقة.');
    }
  };

  return (
    <div className="space-y-6">
      <form onSubmit={handleSaveConfig} className="space-y-6">
        {/* Top Save Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-blue-200 bg-blue-50/70 p-4">
          <div>
            <h2 className="text-base font-extrabold text-blue-950">
              محرر الواجهة والمحتوى الشامل
            </h2>
            <p className="mt-0.5 text-xs font-medium text-blue-900/80">
              عدّل أي عنوان، نص، شعار، لون، صورة، أو زر في البرنامج — وتُحفظ التغييرات لجميع الطلاب فوراً.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {confirmReset ? (
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => void handleResetDefaults()}
                  className="min-h-10 cursor-pointer rounded-xl bg-rose-600 px-3.5 text-xs font-bold text-white hover:bg-rose-500"
                >
                  تأكيد الاستعادة
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmReset(false)}
                  className="min-h-10 cursor-pointer rounded-xl border border-slate-300 bg-white px-3 text-xs font-bold text-slate-700"
                >
                  إلغاء
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmReset(true)}
                className="inline-flex min-h-10 cursor-pointer items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 text-xs font-bold text-slate-700 hover:bg-slate-50"
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                استعادة الافتراضي
              </button>
            )}
            <button
              type="submit"
              disabled={saving}
              className="inline-flex min-h-10 cursor-pointer items-center gap-1.5 rounded-xl bg-blue-900 px-5 text-xs font-bold text-white shadow-sm hover:bg-blue-800 disabled:opacity-60 sm:text-sm"
            >
              <Save className="h-4 w-4" aria-hidden="true" />
              {saving ? 'جاري الحفظ...' : 'حفظ تغييرات الواجهة'}
            </button>
          </div>
        </div>

        {/* 1. Identity, Theme & Logo */}
        <div className="grid gap-6 lg:grid-cols-2">
          <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="flex items-center gap-2 text-blue-950">
              <Palette className="h-5 w-5 text-amber-600" aria-hidden="true" />
              <h3 className="text-base font-extrabold">الهوية والألوان والشعار</h3>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-bold text-slate-700">اسم البرنامج</label>
                <input
                  type="text"
                  maxLength={50}
                  value={draft.brandName}
                  onChange={(e) => setField('brandName', e.target.value)}
                  dir="ltr"
                  className="min-h-11 w-full rounded-xl border border-slate-300 bg-slate-50 px-3 text-sm font-bold text-slate-900"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold text-slate-700">الشعار اللفظي</label>
                <input
                  type="text"
                  maxLength={90}
                  value={draft.tagline}
                  onChange={(e) => setField('tagline', e.target.value)}
                  className="min-h-11 w-full rounded-xl border border-slate-300 bg-slate-50 px-3 text-sm text-slate-900"
                />
              </div>
            </div>

            <div>
              <span className="mb-2 block text-xs font-bold text-slate-700">
                لون الواجهة الرئيسية وشاشة الدخول
              </span>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                {(Object.keys(HERO_THEME_META) as HeroTheme[]).map((themeId) => {
                  const meta = HERO_THEME_META[themeId];
                  const active = draft.heroTheme === themeId;
                  return (
                    <button
                      key={themeId}
                      type="button"
                      onClick={() => setField('heroTheme', themeId)}
                      className={`flex cursor-pointer items-center gap-2 rounded-xl border px-3 py-2 text-xs font-bold transition-colors ${
                        active
                          ? 'border-blue-900 bg-blue-50 text-blue-950'
                          : 'border-slate-200 bg-slate-50 text-slate-700 hover:border-slate-300'
                      }`}
                    >
                      <span className={`h-4 w-4 shrink-0 rounded-full ${meta.swatch}`} />
                      <span>{meta.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <span className="mb-2 block text-xs font-bold text-slate-700">
                لون المعداد الافتراضي (السوروبان)
              </span>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
                {(Object.keys(ABACUS_THEME_META) as AbacusTheme[]).map((themeId) => {
                  const meta = ABACUS_THEME_META[themeId];
                  const active = (draft.abacusTheme || 'classic') === themeId;
                  return (
                    <button
                      key={themeId}
                      type="button"
                      onClick={() => setField('abacusTheme', themeId)}
                      className={`flex cursor-pointer items-center justify-center gap-1.5 rounded-xl border px-2 py-2 text-xs font-bold transition-colors ${
                        active
                          ? 'border-blue-900 bg-blue-50 text-blue-950'
                          : 'border-slate-200 bg-slate-50 text-slate-700 hover:border-slate-300'
                      }`}
                    >
                      <span className={`h-3.5 w-3.5 shrink-0 rounded-full ${meta.swatch}`} />
                      <span className="truncate">{meta.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Logo uploader */}
            <div className="flex flex-wrap items-center gap-4 rounded-2xl border border-slate-200 bg-slate-50/70 p-3.5">
              <img
                src={draft.logoImage || missFatmaLogo}
                alt="معاينة الشعار"
                className="h-14 w-14 shrink-0 rounded-full border-2 border-amber-400 bg-blue-950 object-cover"
              />
              <div className="min-w-0 flex-1 space-y-1.5">
                <p className="text-xs font-extrabold text-slate-800">
                  شعار الأكاديمية (يظهر بالدخول والهيدر)
                </p>
                <div className="flex flex-wrap gap-2">
                  <label className="inline-flex min-h-9 cursor-pointer items-center gap-1.5 rounded-xl bg-blue-900 px-3 text-xs font-bold text-white hover:bg-blue-800">
                    <ImagePlus className="h-3.5 w-3.5" aria-hidden="true" />
                    رفع شعار جديد
                    <input
                      type="file"
                      accept="image/png,image/jpeg,image/webp"
                      className="hidden"
                      onChange={(e) => {
                        void handleImagePick(e.target.files?.[0] || null, 'logoImage');
                        e.target.value = '';
                      }}
                    />
                  </label>
                  {draft.logoImage && (
                    <button
                      type="button"
                      onClick={() => setField('logoImage', '')}
                      className="inline-flex min-h-9 cursor-pointer items-center gap-1 rounded-xl border border-slate-300 bg-white px-3 text-xs font-bold text-slate-700 hover:bg-slate-100"
                    >
                      استعادة الشعار الأصلي
                    </button>
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* 2. Welcome message & Announcement */}
          <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="flex items-center gap-2 text-blue-950">
              <Megaphone className="h-5 w-5 text-amber-600" aria-hidden="true" />
              <h3 className="text-base font-extrabold">رسالة الترحيب وشريط الإعلانات</h3>
            </div>

            <div>
              <label className="mb-1 block text-xs font-bold text-slate-700">
                رسالة الترحيب في شاشة تسجيل الدخول
              </label>
              <textarea
                rows={3}
                maxLength={260}
                value={welcomeDraft}
                onChange={(e) => setWelcomeDraft(e.target.value)}
                className="w-full rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-sm leading-relaxed text-slate-900"
              />
              <p className="mt-1 text-[11px] font-medium text-slate-500">
                اترك العبارة الافتراضية للاحتفاظ بالتنسيق الملوّن المزدوج، أو اكتب رسالتك الخاصة.
              </p>
            </div>

            <div className="space-y-3 rounded-2xl border border-slate-200 bg-slate-50/70 p-3.5">
              <label className="flex cursor-pointer items-center justify-between gap-3">
                <span className="text-xs font-extrabold text-slate-800">
                  إظهار شريط إعلان أعلى البرنامج والدخول
                </span>
                <input
                  type="checkbox"
                  checked={draft.showAnnouncement}
                  onChange={(e) => setField('showAnnouncement', e.target.checked)}
                  className="h-4 w-4 accent-blue-900"
                />
              </label>

              <input
                type="text"
                maxLength={200}
                value={draft.announcementText}
                onChange={(e) => setField('announcementText', e.target.value)}
                placeholder="مثال: موعد مسابقة الحساب الذهني يوم الجمعة الساعة 6 مساءً..."
                className="min-h-10 w-full rounded-xl border border-slate-300 bg-white px-3 text-xs font-semibold text-slate-900"
              />

              <div className="flex flex-wrap items-center gap-2">
                <span className="text-[11px] font-bold text-slate-600">لون الشريط:</span>
                {TONE_OPTIONS.map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setField('announcementTone', t.id)}
                    className={`cursor-pointer rounded-lg border px-2.5 py-1 text-[11px] font-bold ${
                      draft.announcementTone === t.id
                        ? 'border-blue-900 bg-blue-900 text-white'
                        : 'border-slate-200 bg-white text-slate-700'
                    }`}
                  >
                    {t.label}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* 3. Hero, Buttons & Headings Texts */}
        <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center gap-2 text-blue-950">
            <Type className="h-5 w-5 text-amber-600" aria-hidden="true" />
            <h3 className="text-base font-extrabold">نصوص الواجهة الرئيسية والأزرار والأقسام</h3>
          </div>

          <div className="grid gap-3 md:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-bold text-slate-700">
                العنوان الرئيسي في الواجهة (Hero Title)
              </label>
              <input
                type="text"
                maxLength={90}
                value={draft.heroTitle}
                onChange={(e) => setField('heroTitle', e.target.value)}
                className="min-h-11 w-full rounded-xl border border-slate-300 bg-slate-50 px-3 text-sm font-bold text-slate-900"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-bold text-slate-700">
                عنوان قسم الاختبارات المحددة بوقت
              </label>
              <input
                type="text"
                maxLength={90}
                value={draft.timedExamsHeading}
                onChange={(e) => setField('timedExamsHeading', e.target.value)}
                className="min-h-11 w-full rounded-xl border border-slate-300 bg-slate-50 px-3 text-sm text-slate-900"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-bold text-slate-700">
              النص الترحيبي أسفل العنوان الرئيسي
            </label>
            <textarea
              rows={2}
              maxLength={320}
              value={draft.heroSubtitle}
              onChange={(e) => setField('heroSubtitle', e.target.value)}
              className="w-full rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-sm text-slate-900"
            />
          </div>

          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <div>
              <label className="mb-1 block text-xs font-bold text-slate-700">زر الاختبارات</label>
              <input
                type="text"
                maxLength={32}
                value={draft.ctaTestsLabel}
                onChange={(e) => setField('ctaTestsLabel', e.target.value)}
                className="min-h-10 w-full rounded-xl border border-slate-300 bg-slate-50 px-3 text-xs font-bold"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-bold text-slate-700">زر الشرح</label>
              <input
                type="text"
                maxLength={32}
                value={draft.ctaExplainLabel}
                onChange={(e) => setField('ctaExplainLabel', e.target.value)}
                className="min-h-10 w-full rounded-xl border border-slate-300 bg-slate-50 px-3 text-xs font-bold"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-bold text-slate-700">زر التقييم</label>
              <input
                type="text"
                maxLength={32}
                value={draft.ctaEvaluateLabel}
                onChange={(e) => setField('ctaEvaluateLabel', e.target.value)}
                className="min-h-10 w-full rounded-xl border border-slate-300 bg-slate-50 px-3 text-xs font-bold"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-bold text-slate-700">زر واتساب</label>
              <input
                type="text"
                maxLength={32}
                value={draft.ctaWhatsappLabel}
                onChange={(e) => setField('ctaWhatsappLabel', e.target.value)}
                className="min-h-10 w-full rounded-xl border border-slate-300 bg-slate-50 px-3 text-xs font-bold"
              />
            </div>
          </div>

          <div className="grid gap-3 md:grid-cols-3">
            <div>
              <label className="mb-1 block text-xs font-bold text-slate-700">
                وصف صغير أعلى الأقسام
              </label>
              <input
                type="text"
                maxLength={90}
                value={draft.sectionsSubheading}
                onChange={(e) => setField('sectionsSubheading', e.target.value)}
                className="min-h-10 w-full rounded-xl border border-slate-300 bg-slate-50 px-3 text-xs"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-bold text-slate-700">
                عنوان شبكة الأقسام
              </label>
              <input
                type="text"
                maxLength={90}
                value={draft.sectionsHeading}
                onChange={(e) => setField('sectionsHeading', e.target.value)}
                className="min-h-10 w-full rounded-xl border border-slate-300 bg-slate-50 px-3 text-xs"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-bold text-slate-700">
                نص التذييل (Footer)
              </label>
              <input
                type="text"
                maxLength={160}
                value={draft.footerText}
                onChange={(e) => setField('footerText', e.target.value)}
                className="min-h-10 w-full rounded-xl border border-slate-300 bg-slate-50 px-3 text-xs"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-bold text-slate-700">
              وصف مختصر أسفل «الاختبارات المحددة بوقت»
            </label>
            <input
              type="text"
              maxLength={180}
              value={draft.timedExamsSubtitle}
              onChange={(e) => setField('timedExamsSubtitle', e.target.value)}
              placeholder={DEFAULT_SITE_CONFIG.timedExamsSubtitle}
              className="min-h-10 w-full rounded-xl border border-slate-300 bg-slate-50 px-3 text-xs"
            />
          </div>
        </div>

        {/* 4. Teacher Card & Contact */}
        <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center gap-2 text-blue-950">
            <UserCheck className="h-5 w-5 text-amber-600" aria-hidden="true" />
            <h3 className="text-base font-extrabold">بطاقة المعلمة وبيانات التواصل</h3>
          </div>

          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            <div>
              <label className="mb-1 block text-xs font-bold text-slate-700">اسم المعلمة</label>
              <input
                type="text"
                maxLength={70}
                value={draft.teacherName}
                onChange={(e) => setField('teacherName', e.target.value)}
                dir="ltr"
                className="min-h-10 w-full rounded-xl border border-slate-300 bg-slate-50 px-3 text-sm font-bold"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-bold text-slate-700">المسمى / السطر الفرعي</label>
              <input
                type="text"
                maxLength={90}
                value={draft.teacherTitle}
                onChange={(e) => setField('teacherTitle', e.target.value)}
                className="min-h-10 w-full rounded-xl border border-slate-300 bg-slate-50 px-3 text-xs"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-bold text-slate-700">المدينة / شعار قصير</label>
              <input
                type="text"
                maxLength={90}
                value={draft.teacherCity}
                onChange={(e) => setField('teacherCity', e.target.value)}
                className="min-h-10 w-full rounded-xl border border-slate-300 bg-slate-50 px-3 text-xs"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-bold text-slate-700">سنوات الخبرة</label>
              <input
                type="text"
                maxLength={16}
                value={draft.teacherExp}
                onChange={(e) => setField('teacherExp', e.target.value)}
                dir="ltr"
                className="min-h-10 w-full rounded-xl border border-slate-300 bg-slate-50 px-3 font-mono text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-bold text-slate-700">عدد الطلاب</label>
              <input
                type="text"
                maxLength={16}
                value={draft.teacherStudents}
                onChange={(e) => setField('teacherStudents', e.target.value)}
                dir="ltr"
                className="min-h-10 w-full rounded-xl border border-slate-300 bg-slate-50 px-3 font-mono text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-bold text-slate-700">رقم الواتساب (بالكود الدولي)</label>
              <input
                type="text"
                maxLength={24}
                value={draft.teacherWhatsapp}
                onChange={(e) => setField('teacherWhatsapp', e.target.value)}
                dir="ltr"
                placeholder="201000000000"
                className="min-h-10 w-full rounded-xl border border-slate-300 bg-slate-50 px-3 font-mono text-sm"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-4 rounded-2xl border border-slate-200 bg-slate-50/70 p-3.5">
            <img
              src={draft.teacherAvatar || draft.logoImage || missFatmaLogo}
              alt="صورة المعلمة"
              className="h-14 w-14 shrink-0 rounded-full border-2 border-amber-400 bg-blue-950 object-cover"
            />
            <div className="flex flex-wrap items-center gap-2">
              <label className="inline-flex min-h-9 cursor-pointer items-center gap-1.5 rounded-xl bg-slate-900 px-3 text-xs font-bold text-white hover:bg-slate-800">
                <ImagePlus className="h-3.5 w-3.5" aria-hidden="true" />
                تغيير صورة المعلمة
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  className="hidden"
                  onChange={(e) => {
                    void handleImagePick(e.target.files?.[0] || null, 'teacherAvatar');
                    e.target.value = '';
                  }}
                />
              </label>
              {draft.teacherAvatar && (
                <button
                  type="button"
                  onClick={() => setField('teacherAvatar', '')}
                  className="inline-flex min-h-9 cursor-pointer items-center rounded-xl border border-slate-300 bg-white px-3 text-xs font-bold text-slate-700 hover:bg-slate-100"
                >
                  حذف الصورة المخصصة
                </button>
              )}
            </div>
          </div>
        </div>
      </form>

      {/* 5. Custom Home Blocks CRUD */}
      <div className="grid gap-6 lg:grid-cols-12">
        <form
          onSubmit={handleSaveBlock}
          className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm lg:col-span-5"
        >
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-blue-950">
              <LayoutGrid className="h-5 w-5 text-amber-600" aria-hidden="true" />
              <h3 className="text-base font-extrabold">
                {editingBlockId ? 'تعديل بطاقة مخصصة' : 'إضافة بطاقة مخصصة للرئيسية'}
              </h3>
            </div>
            {editingBlockId && (
              <button
                type="button"
                onClick={resetBlockForm}
                className="inline-flex cursor-pointer items-center gap-1 text-xs font-bold text-slate-500 hover:text-slate-800"
              >
                <X className="h-4 w-4" aria-hidden="true" />
                إلغاء
              </button>
            )}
          </div>

          <p className="text-xs text-slate-600">
            أضف مواعيد حصص، تنبيهات لأولياء الأمور، مسابقات، أو نصائح تدريبية تظهر مباشرة في الصفحة الرئيسية.
          </p>

          <div>
            <label className="mb-1 block text-xs font-bold text-slate-700">عنوان البطاقة</label>
            <input
              type="text"
              maxLength={90}
              required
              value={blockTitle}
              onChange={(e) => setBlockTitle(e.target.value)}
              placeholder="مثال: مواعيد الحصص المباشرة"
              className="min-h-10 w-full rounded-xl border border-slate-300 bg-slate-50 px-3 text-sm"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-bold text-slate-700">وسم صغير (اختياري)</label>
            <input
              type="text"
              maxLength={40}
              value={blockBadge}
              onChange={(e) => setBlockBadge(e.target.value)}
              placeholder="مثال: جديد / هام / نصيحة"
              className="min-h-10 w-full rounded-xl border border-slate-300 bg-slate-50 px-3 text-xs"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-bold text-slate-700">محتوى البطاقة</label>
            <textarea
              rows={3}
              maxLength={500}
              value={blockBody}
              onChange={(e) => setBlockBody(e.target.value)}
              placeholder="اكتب التفاصيل التي تريد عرضها للطالب وولي الأمر..."
              className="w-full rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-sm leading-relaxed"
            />
          </div>

          <div>
            <span className="mb-1.5 block text-xs font-bold text-slate-700">اللون المميز</span>
            <div className="flex flex-wrap gap-2">
              {ACCENT_OPTIONS.map((acc) => (
                <button
                  key={acc.id}
                  type="button"
                  onClick={() => setBlockAccent(acc.id)}
                  className={`inline-flex cursor-pointer items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-bold ${
                    blockAccent === acc.id
                      ? 'border-blue-900 bg-blue-50 text-blue-950'
                      : 'border-slate-200 bg-slate-50 text-slate-700'
                  }`}
                >
                  <span className={`h-3 w-3 rounded-full ${acc.dot}`} />
                  {acc.label}
                </button>
              ))}
            </div>
          </div>

          <label className="flex cursor-pointer items-center gap-2 text-xs font-bold text-slate-700">
            <input
              type="checkbox"
              checked={blockActive}
              onChange={(e) => setBlockActive(e.target.checked)}
              className="h-4 w-4 accent-blue-900"
            />
            ظاهرة للطلاب في الصفحة الرئيسية
          </label>

          <button
            type="submit"
            className="inline-flex min-h-11 w-full cursor-pointer items-center justify-center gap-1.5 rounded-xl bg-amber-500 px-4 text-sm font-bold text-slate-950 hover:bg-amber-400"
          >
            {editingBlockId ? (
              <>
                <Save className="h-4 w-4" aria-hidden="true" />
                حفظ التعديل
              </>
            ) : (
              <>
                <Plus className="h-4 w-4" aria-hidden="true" />
                إضافة البطاقة للرئيسية
              </>
            )}
          </button>
        </form>

        <div className="space-y-3 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm lg:col-span-7">
          <div className="flex items-center justify-between">
            <h3 className="text-base font-extrabold text-slate-900">
              البطاقات المضافة على الرئيسية ({siteConfig.customBlocks.length})
            </h3>
          </div>

          {siteConfig.customBlocks.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-200 bg-slate-50/70 px-4 py-10 text-center text-sm font-semibold text-slate-500">
              لا توجد بطاقات مخصصة بعد. استخدم النموذج لإضافة أي إعلان أو قسم جديد.
            </div>
          ) : (
            <div className="space-y-3">
              {siteConfig.customBlocks.map((blk) => (
                <div
                  key={blk.id}
                  className={`flex flex-wrap items-start justify-between gap-3 rounded-2xl border p-4 ${
                    blk.active ? 'border-slate-200 bg-slate-50/60' : 'border-slate-200 bg-slate-100/70 opacity-70'
                  }`}
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      {blk.badge && (
                        <span className="rounded-lg bg-blue-100 px-2 py-0.5 text-[11px] font-bold text-blue-900">
                          {blk.badge}
                        </span>
                      )}
                      <h4 className="text-sm font-extrabold text-slate-900">{blk.title}</h4>
                      {!blk.active && (
                        <span className="text-[11px] font-bold text-rose-600">(مخفية)</span>
                      )}
                    </div>
                    {blk.body && (
                      <p className="mt-1 whitespace-pre-line text-xs leading-relaxed text-slate-600">
                        {blk.body}
                      </p>
                    )}
                  </div>

                  <div className="flex shrink-0 items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => void handleToggleBlockActive(blk)}
                      className="min-h-8 cursor-pointer rounded-lg border border-slate-200 bg-white px-2.5 text-[11px] font-bold text-slate-700 hover:bg-slate-100"
                    >
                      {blk.active ? 'إخفاء' : 'إظهار'}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleEditBlock(blk)}
                      aria-label="تعديل البطاقة"
                      className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg border border-slate-200 bg-white text-blue-900 hover:bg-blue-50"
                    >
                      <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                    {confirmDeleteBlockId === blk.id ? (
                      <button
                        type="button"
                        onClick={() => void handleDeleteBlock(blk.id)}
                        className="min-h-8 cursor-pointer rounded-lg bg-rose-600 px-2.5 text-[11px] font-bold text-white"
                      >
                        تأكيد
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteBlockId(blk.id)}
                        aria-label="حذف البطاقة"
                        className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg border border-rose-200 bg-white text-rose-600 hover:bg-rose-50"
                      >
                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
