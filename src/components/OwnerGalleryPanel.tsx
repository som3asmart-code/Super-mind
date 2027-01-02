import { useEffect, useState } from 'react';
import { ImagePlus, Link2, Trash2, Upload, Video } from 'lucide-react';
import { GalleryItem } from '../types/platform';
import { api, resolveApiUrl } from '../utils/api';

interface OwnerGalleryPanelProps {
  onToast: (type: 'ok' | 'err', text: string) => void;
  onChanged?: () => void;
}

function compressImage(file: File): Promise<File> {
  if (!file.type.startsWith('image/') || file.size < 250_000) return Promise.resolve(file);
  return new Promise((resolve) => {
    const img = new Image();
    const objectUrl = URL.createObjectURL(file);
    img.onload = () => {
      URL.revokeObjectURL(objectUrl);
      const maxDim = 1280;
      let { width, height } = img;
      if (width > maxDim || height > maxDim) {
        const scale = maxDim / Math.max(width, height);
        width = Math.round(width * scale);
        height = Math.round(height * scale);
      }
      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        resolve(file);
        return;
      }
      ctx.drawImage(img, 0, 0, width, height);
      canvas.toBlob(
        (blob) => {
          if (!blob) {
            resolve(file);
            return;
          }
          resolve(new File([blob], file.name.replace(/\.[^.]+$/, '.jpg'), { type: 'image/jpeg' }));
        },
        'image/jpeg',
        0.82
      );
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      resolve(file);
    };
    img.src = objectUrl;
  });
}

export function OwnerGalleryPanel({ onToast, onChanged }: OwnerGalleryPanelProps) {
  const [items, setItems] = useState<GalleryItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [mode, setMode] = useState<'file' | 'url'>('file');
  const [file, setFile] = useState<File | null>(null);
  const [mediaUrl, setMediaUrl] = useState('');
  const [mediaType, setMediaType] = useState<'image' | 'video'>('image');
  const [title, setTitle] = useState('');
  const [caption, setCaption] = useState('');
  const [dateLabel, setDateLabel] = useState(() => new Date().toISOString().slice(0, 10));

  const loadItems = async () => {
    setLoading(true);
    try {
      const res = await api.getGallery();
      setItems(res.items || []);
    } catch {
      onToast('err', 'تعذر تحميل عناصر المجلة.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadItems();
  }, []);

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      onToast('err', 'أدخل عنواناً للقطة أو الفيديو.');
      return;
    }

    setSaving(true);
    try {
      let finalUrl = mediaUrl.trim();
      let finalType: 'image' | 'video' = mediaType;
      let finalMime = mediaType === 'video' ? 'video/mp4' : 'image/jpeg';

      if (mode === 'file') {
        if (!file) {
          onToast('err', 'اختر صورة أو فيديو لرفعه.');
          setSaving(false);
          return;
        }
        const prepared = file.type.startsWith('image/') ? await compressImage(file) : file;
        const uploaded = await api.adminUploadGalleryFile(prepared);
        finalUrl = uploaded.mediaUrl;
        finalType = uploaded.mediaType;
        finalMime = uploaded.mimeType;
      } else if (!/^https:\/\/[^\s]+$/i.test(finalUrl)) {
        onToast('err', 'أدخل رابط وسائط صحيح يبدأ بـ https://');
        setSaving(false);
        return;
      }

      const created = await api.adminCreateGalleryItem({
        title: title.trim(),
        caption: caption.trim(),
        mediaType: finalType,
        mediaUrl: finalUrl,
        mimeType: finalMime,
        dateLabel,
      });

      setItems((prev) => [created.item, ...prev]);
      setTitle('');
      setCaption('');
      setFile(null);
      setMediaUrl('');
      onToast('ok', 'تمت إضافة اللقطة إلى مجلة الطلاب بنجاح.');
      onChanged?.();
    } catch (err) {
      onToast('err', err instanceof Error ? err.message : 'تعذر إضافة العنصر إلى المجلة.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    try {
      await api.adminDeleteGalleryItem(id);
      setItems((prev) => prev.filter((item) => item.id !== id));
      onToast('ok', 'تم حذف العنصر من المجلة.');
      onChanged?.();
    } catch (err) {
      onToast('err', err instanceof Error ? err.message : 'تعذر حذف العنصر.');
    }
  };

  return (
    <div className="space-y-6">
      <form
        onSubmit={(e) => void handleAdd(e)}
        className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-base font-extrabold text-blue-950">
              رفع صور وفيديوهات الطلاب (مجلة الحضور)
            </h3>
            <p className="text-xs font-semibold text-slate-500">
              تُعرض الصور والفيديوهات داخل قسم «المجلة» على شكل شريط عرض تفاعلي.
            </p>
          </div>
          <div className="flex rounded-xl border border-slate-200 bg-slate-100 p-1 text-xs font-bold">
            <button
              type="button"
              onClick={() => setMode('file')}
              className={`inline-flex cursor-pointer items-center gap-1 rounded-lg px-3 py-1.5 ${
                mode === 'file' ? 'bg-blue-900 text-white' : 'text-slate-600'
              }`}
            >
              <Upload className="h-3.5 w-3.5" aria-hidden="true" />
              رفع ملف
            </button>
            <button
              type="button"
              onClick={() => setMode('url')}
              className={`inline-flex cursor-pointer items-center gap-1 rounded-lg px-3 py-1.5 ${
                mode === 'url' ? 'bg-blue-900 text-white' : 'text-slate-600'
              }`}
            >
              <Link2 className="h-3.5 w-3.5" aria-hidden="true" />
              رابط مباشر
            </button>
          </div>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-xs font-bold text-slate-700">عنوان اللقطة *</label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="مثال: أبطال حصة يوم السبت"
              className="h-10 w-full rounded-xl border border-slate-300 bg-slate-50 px-3 text-sm text-slate-900"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-bold text-slate-700">التاريخ</label>
            <input
              type="date"
              dir="ltr"
              value={dateLabel}
              onChange={(e) => setDateLabel(e.target.value)}
              className="h-10 w-full rounded-xl border border-slate-300 bg-slate-50 px-3 font-mono text-sm text-slate-900"
            />
          </div>
        </div>

        <div>
          <label className="mb-1 block text-xs font-bold text-slate-700">وصف مختصر (اختياري)</label>
          <input
            type="text"
            value={caption}
            onChange={(e) => setCaption(e.target.value)}
            placeholder="تفاصيل سريعة عن الحصة أو الإنجاز..."
            className="h-10 w-full rounded-xl border border-slate-300 bg-slate-50 px-3 text-sm text-slate-900"
          />
        </div>

        {mode === 'file' ? (
          <label className="flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed border-blue-200 bg-blue-50/50 px-4 py-6 text-center hover:border-blue-400">
            <ImagePlus className="mb-2 h-7 w-7 text-blue-900" aria-hidden="true" />
            <span className="text-xs font-extrabold text-blue-950">
              {file ? `${file.name} (${Math.round(file.size / 1024)} KB)` : 'اضغط لاختيار صورة أو فيديو من جهازك'}
            </span>
            <span className="mt-1 text-[11px] font-semibold text-slate-500">
              JPG, PNG, WebP, MP4, WebM, MOV (حتى 25 ميجابايت)
            </span>
            <input
              type="file"
              accept="image/*,video/mp4,video/webm,video/quicktime"
              className="hidden"
              onChange={(e) => {
                const picked = e.target.files?.[0] || null;
                setFile(picked);
                if (picked) {
                  setMediaType(picked.type.startsWith('video/') ? 'video' : 'image');
                }
              }}
            />
          </label>
        ) : (
          <div className="grid gap-3 sm:grid-cols-3">
            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs font-bold text-slate-700">رابط HTTPS للوسائط</label>
              <input
                type="url"
                dir="ltr"
                value={mediaUrl}
                onChange={(e) => setMediaUrl(e.target.value)}
                placeholder="https://example.com/photo.jpg"
                className="h-10 w-full rounded-xl border border-slate-300 bg-slate-50 px-3 font-mono text-xs text-slate-900"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-bold text-slate-700">النوع</label>
              <select
                value={mediaType}
                onChange={(e) => setMediaType(e.target.value === 'video' ? 'video' : 'image')}
                className="h-10 w-full rounded-xl border border-slate-300 bg-slate-50 px-3 text-sm font-bold text-slate-800"
              >
                <option value="image">صورة</option>
                <option value="video">فيديو</option>
              </select>
            </div>
          </div>
        )}

        <button
          type="submit"
          disabled={saving}
          className="inline-flex min-h-11 w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-blue-900 px-4 text-sm font-extrabold text-white hover:bg-blue-800 disabled:opacity-60 sm:w-auto"
        >
          <Upload className="h-4 w-4" aria-hidden="true" />
          {saving ? 'جاري الرفع والحفظ...' : 'إضافة إلى مجلة الطلاب'}
        </button>
      </form>

      {/* Existing items list */}
      <div className="space-y-3">
        <h4 className="text-sm font-extrabold text-slate-900">
          المحتوى الحالي في المجلة ({items.length})
        </h4>
        {loading ? (
          <p className="text-xs font-semibold text-slate-500">جاري التحميل...</p>
        ) : items.length === 0 ? (
          <p className="rounded-2xl border border-slate-200 bg-white p-5 text-center text-xs font-bold text-slate-500">
            لا توجد صور أو فيديوهات بعد.
          </p>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {items.map((item) => {
              const src = item.mediaUrl.startsWith('/api/uploads/')
                ? resolveApiUrl(item.mediaUrl)
                : item.mediaUrl;
              return (
                <div
                  key={item.id}
                  className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs"
                >
                  <div className="relative aspect-[16/10] bg-slate-900">
                    {item.mediaType === 'video' ? (
                      <>
                        <video src={src} muted preload="metadata" className="h-full w-full object-cover" />
                        <span className="absolute right-2 top-2 inline-flex items-center gap-1 rounded-lg bg-slate-950/80 px-2 py-0.5 text-[10px] font-bold text-amber-300">
                          <Video className="h-3 w-3" aria-hidden="true" />
                          فيديو
                        </span>
                      </>
                    ) : (
                      <img src={src} alt={item.title} loading="lazy" decoding="async" className="h-full w-full object-cover" />
                    )}
                  </div>
                  <div className="flex items-start justify-between gap-2 p-3">
                    <div className="min-w-0">
                      <p className="truncate text-xs font-extrabold text-slate-900">{item.title}</p>
                      <p className="font-mono text-[10px] text-slate-500" dir="ltr">{item.dateLabel}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => void handleDelete(item.id)}
                      aria-label="حذف"
                      className="inline-flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-lg bg-rose-50 text-rose-700 hover:bg-rose-100"
                    >
                      <Trash2 className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
