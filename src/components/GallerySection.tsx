import { useState } from 'react';
import { ImagePlus, Trash2, X } from 'lucide-react';
import { GalleryPhoto } from '../types/ucmas';
import { compressImageFile } from '../utils/storage';

interface GallerySectionProps {
  photos: GalleryPhoto[];
  onAddPhoto: (photo: GalleryPhoto) => boolean;
  onRemovePhoto: (id: string) => void;
}

const DEFAULT_CARDS = [
  {
    id: 'builtin-soroban',
    title: 'معداد الطالب (13 – 17 عموداً)',
    caption: 'معداد خفيف وسلس الخرزات، مثالي لأيدي الأطفال والتدريب اليومي في الحصة والمنزل.',
    bg: 'bg-amber-50',
    visual: (
      <svg viewBox="0 0 240 148" className="h-36 w-56" aria-hidden="true">
        <rect
          x="14"
          y="16"
          width="212"
          height="116"
          rx="12"
          fill="#5c2a0c"
          stroke="#361805"
          strokeWidth="5"
        />
        <rect x="24" y="26" width="192" height="96" rx="4" fill="#f8f2e4" />
        <g stroke="#a8a29e" strokeWidth="3.5">
          <line x1="56" y1="26" x2="56" y2="122" />
          <line x1="98" y1="26" x2="98" y2="122" />
          <line x1="142" y1="26" x2="142" y2="122" />
          <line x1="184" y1="26" x2="184" y2="122" />
        </g>
        <line x1="24" y1="58" x2="216" y2="58" stroke="#27272a" strokeWidth="7" />
        <circle cx="142" cy="58" r="2.6" fill="#fef3c7" />
        <g stroke="#78350f" strokeWidth="1.5">
          <ellipse cx="56" cy="38" rx="14" ry="7.5" fill="#c2410c" />
          <ellipse cx="98" cy="48" rx="14" ry="7.5" fill="#f59e0b" />
          <ellipse cx="142" cy="38" rx="14" ry="7.5" fill="#c2410c" />
          <ellipse cx="184" cy="48" rx="14" ry="7.5" fill="#f59e0b" />
          <ellipse cx="56" cy="70" rx="14" ry="7.5" fill="#f59e0b" />
          <ellipse cx="56" cy="108" rx="14" ry="7.5" fill="#c2410c" />
          <ellipse cx="98" cy="92" rx="14" ry="7.5" fill="#c2410c" />
          <ellipse cx="98" cy="108" rx="14" ry="7.5" fill="#c2410c" />
          <ellipse cx="142" cy="70" rx="14" ry="7.5" fill="#f59e0b" />
          <ellipse cx="142" cy="86" rx="14" ry="7.5" fill="#f59e0b" />
          <ellipse cx="184" cy="108" rx="14" ry="7.5" fill="#c2410c" />
        </g>
      </svg>
    ),
  },
  {
    id: 'builtin-flash',
    title: 'تدريبات الفلاش البصري',
    caption: 'شاشات عرض متدرجة تساعد الطالب على التقاط الأرقام ذهنياً وتحويلها لمعداد تخيلي.',
    bg: 'bg-blue-50',
    visual: (
      <svg viewBox="0 0 240 148" className="h-36 w-56" aria-hidden="true">
        <rect x="26" y="18" width="188" height="112" rx="14" fill="#1e3a8a" />
        <rect x="38" y="30" width="164" height="88" rx="8" fill="#0f172a" />
        <text
          x="120"
          y="72"
          textAnchor="middle"
          fontSize="26"
          fontWeight="700"
          fontFamily="IBM Plex Mono, monospace"
          fill="#38bdf8"
        >
          +24  −11
        </text>
        <rect x="64" y="88" width="112" height="18" rx="9" fill="#d97706" />
        <text
          x="120"
          y="101"
          textAnchor="middle"
          fontSize="10"
          fontWeight="700"
          fontFamily="IBM Plex Mono, monospace"
          fill="#ffffff"
        >
          FLASH ANZAN
        </text>
      </svg>
    ),
  },
  {
    id: 'builtin-awards',
    title: 'تكريم الأبطال والشهادات',
    caption: 'حوافز وميداليات وشهادات تقدير عند اجتياز كل مستوى لتشجيع التفوق والمثابرة.',
    bg: 'bg-emerald-50',
    visual: (
      <svg viewBox="0 0 240 148" className="h-36 w-56" aria-hidden="true">
        <path d="M98 78 L84 128 L120 112 L156 128 L142 78 Z" fill="#047857" />
        <circle cx="120" cy="58" r="36" fill="#f59e0b" stroke="#b45309" strokeWidth="5" />
        <circle cx="120" cy="58" r="27" fill="none" stroke="#fef3c7" strokeWidth="2" />
        <polygon
          points="120,38 126,52 141,53 129,63 133,77 120,69 107,77 111,63 99,53 114,52"
          fill="#ffffff"
        />
      </svg>
    ),
  },
  {
    id: 'builtin-classes',
    title: 'حلقات تفاعلية ومسابقات',
    caption: 'مجموعات صغيرة تضمن متابعة كل طالب بشكل فردي وتنمي روح المنافسة الإيجابية.',
    bg: 'bg-slate-100',
    visual: (
      <svg viewBox="0 0 240 148" className="h-36 w-56" aria-hidden="true">
        <rect x="30" y="20" width="180" height="108" rx="14" fill="#1e293b" />
        <circle cx="76" cy="64" r="20" fill="#93c5fd" />
        <circle cx="120" cy="58" r="22" fill="#fcd34d" />
        <circle cx="164" cy="66" r="18" fill="#6ee7b7" />
        <rect x="52" y="94" width="136" height="16" rx="8" fill="#f8fafc" />
        <line x1="78" y1="102" x2="162" y2="102" stroke="#cbd5e1" strokeWidth="3" strokeLinecap="round" />
      </svg>
    ),
  },
];

export function GallerySection({ photos, onAddPhoto, onRemovePhoto }: GallerySectionProps) {
  const [uploadError, setUploadError] = useState('');
  const [uploading, setUploading] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [customTitle, setCustomTitle] = useState('');
  const [customCaption, setCustomCaption] = useState('');
  const [showUploadBox, setShowUploadBox] = useState(false);

  const handleFileSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setUploadError('');
    setUploading(true);
    try {
      const src = await compressImageFile(file, 900, 0.78);
      const newPhoto: GalleryPhoto = {
        id: `photo-${Date.now()}`,
        src,
        title: customTitle.trim() || 'صورة من أنشطة الأكاديمية',
        caption:
          customCaption.trim() ||
          'صورة مضافة بواسطة المعلم لمشاركتها مع الطلاب وأولياء الأمور.',
        createdAt: Date.now(),
      };
      const saved = onAddPhoto(newPhoto);
      if (!saved) {
        setUploadError('مساحة التخزين في المتصفح ممتلئة. احذف بعض الصور القديمة أولاً.');
      } else {
        setCustomTitle('');
        setCustomCaption('');
        setShowUploadBox(false);
      }
    } catch {
      setUploadError('تعذر قراءة الصورة. يرجى اختيار ملف صورة صالح.');
    } finally {
      setUploading(false);
    }
  };

  return (
    <section id="gallery" className="mx-auto max-w-6xl px-4 py-14 sm:px-6 lg:py-16">
      <div className="mx-auto mb-8 max-w-2xl text-center">
        <p className="mb-2 text-sm font-bold text-amber-700">معرض الصور والمعدادات</p>
        <h2 className="text-2xl font-extrabold tracking-tight text-slate-900 [text-wrap:balance] sm:text-3xl">
          أنواع المعدادات وصور من التدريب
        </h2>
        <p className="mt-3 text-base leading-relaxed text-slate-600">
          تعرّف على الأدوات المستخدمة في البرنامج، ويمكن للمعلم إضافة صور حقيقية من الحصص وتكريم
          الطلاب مباشرة.
        </p>
      </div>

      {/* Upload toggle */}
      <div className="mb-8 flex flex-col items-center">
        <button
          type="button"
          onClick={() => {
            setUploadError('');
            setShowUploadBox((prev) => !prev);
          }}
          className="inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-xl border border-slate-300 bg-white px-5 py-2.5 text-sm font-bold text-blue-950 transition-colors hover:border-blue-400 hover:bg-blue-50"
        >
          {showUploadBox ? (
            <>
              <X className="h-4 w-4" aria-hidden="true" />
              إغلاق نافذة الإضافة
            </>
          ) : (
            <>
              <ImagePlus className="h-4 w-4" aria-hidden="true" />
              إضافة صورة للمعرض
            </>
          )}
        </button>

        {showUploadBox && (
          <div className="mt-4 w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="grid gap-3">
              <input
                type="text"
                value={customTitle}
                onChange={(e) => setCustomTitle(e.target.value)}
                placeholder="عنوان الصورة (اختياري) — مثال: تكريم أبطال المستوى الأول"
                className="min-h-10 w-full rounded-xl border border-slate-300 bg-slate-50 px-3 text-sm text-slate-900 focus:border-blue-700 focus:bg-white"
              />
              <input
                type="text"
                value={customCaption}
                onChange={(e) => setCustomCaption(e.target.value)}
                placeholder="وصف قصير (اختياري)"
                className="min-h-10 w-full rounded-xl border border-slate-300 bg-slate-50 px-3 text-sm text-slate-900 focus:border-blue-700 focus:bg-white"
              />
              <label className="inline-flex min-h-11 w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-blue-900 px-4 py-2.5 text-sm font-bold text-white transition-colors hover:bg-blue-800">
                <ImagePlus className="h-4 w-4" aria-hidden="true" />
                {uploading ? 'جاري إضافة الصورة...' : 'اختيار صورة من جهازك'}
                <input
                  type="file"
                  accept="image/*"
                  disabled={uploading}
                  className="hidden"
                  onChange={handleFileSelect}
                />
              </label>
              {uploadError && (
                <p className="rounded-xl bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-800">
                  {uploadError}
                </p>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Gallery grid */}
      <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
        {photos.map((photo) => (
          <article
            key={photo.id}
            className="flex flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm transition-transform duration-200 hover:-translate-y-0.5"
          >
            <div className="relative flex h-44 items-center justify-center overflow-hidden bg-slate-100">
              <img
                src={photo.src}
                alt={photo.title}
                referrerPolicy="no-referrer"
                className="h-full w-full object-cover"
              />
            </div>
            <div className="flex flex-1 flex-col p-4">
              <h3 className="text-base font-extrabold text-slate-900">{photo.title}</h3>
              <p className="mt-1.5 flex-1 text-xs leading-relaxed text-slate-600">
                {photo.caption}
              </p>
              <div className="mt-3 flex items-center justify-end border-t border-slate-100 pt-2.5">
                {confirmDeleteId === photo.id ? (
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        onRemovePhoto(photo.id);
                        setConfirmDeleteId(null);
                      }}
                      className="cursor-pointer rounded-lg bg-rose-600 px-2.5 py-1 text-xs font-bold text-white hover:bg-rose-700"
                    >
                      تأكيد الحذف
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteId(null)}
                      className="cursor-pointer rounded-lg px-2 py-1 text-xs font-semibold text-slate-600 hover:bg-slate-100"
                    >
                      إلغاء
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setConfirmDeleteId(photo.id)}
                    aria-label={`حذف ${photo.title}`}
                    className="inline-flex cursor-pointer items-center gap-1 rounded-lg px-2 py-1 text-xs font-semibold text-slate-500 transition-colors hover:bg-rose-50 hover:text-rose-700"
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    حذف
                  </button>
                )}
              </div>
            </div>
          </article>
        ))}

        {DEFAULT_CARDS.map((card) => (
          <article
            key={card.id}
            className="flex flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm transition-transform duration-200 hover:-translate-y-0.5"
          >
            <div className={`flex h-44 items-center justify-center p-4 ${card.bg}`}>
              {card.visual}
            </div>
            <div className="p-4">
              <h3 className="text-base font-extrabold text-slate-900">{card.title}</h3>
              <p className="mt-1.5 text-xs leading-relaxed text-slate-600">{card.caption}</p>
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}
