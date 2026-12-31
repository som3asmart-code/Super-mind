import { useEffect, useState } from 'react';
import { RotateCcw, Save, Upload, X } from 'lucide-react';
import { DEFAULT_TEACHER_PROFILE, TeacherProfile } from '../types/ucmas';
import { compressImageFile } from '../utils/storage';

interface TeacherModalProps {
  isOpen: boolean;
  profile: TeacherProfile;
  onClose: () => void;
  onSave: (next: TeacherProfile) => Promise<void>;
  onReset: () => Promise<void>;
}

export function TeacherModal({
  isOpen,
  profile,
  onClose,
  onSave,
  onReset,
}: TeacherModalProps) {
  const [form, setForm] = useState<TeacherProfile>(profile);
  const [errorMsg, setErrorMsg] = useState('');
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setForm(profile);
      setErrorMsg('');
    }
  }, [isOpen, profile]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !saving) onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [isOpen, saving, onClose]);

  if (!isOpen) return null;

  const handleAvatarChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setErrorMsg('');
    setUploading(true);
    try {
      const dataUrl = await compressImageFile(file, 360, 0.82);
      setForm((prev) => ({ ...prev, avatar: dataUrl }));
    } catch {
      setErrorMsg('تعذر تحميل الصورة. يرجى اختيار صورة بصيغة JPG أو PNG أو WebP.');
    } finally {
      setUploading(false);
      e.target.value = '';
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setSaving(true);
    const cleaned: TeacherProfile = {
      name: form.name.trim() || DEFAULT_TEACHER_PROFILE.name,
      title: form.title.trim() || DEFAULT_TEACHER_PROFILE.title,
      city: form.city.trim() || DEFAULT_TEACHER_PROFILE.city,
      exp: form.exp.trim() || DEFAULT_TEACHER_PROFILE.exp,
      students: form.students.trim() || DEFAULT_TEACHER_PROFILE.students,
      whatsapp: form.whatsapp.replace(/\D/g, '') || DEFAULT_TEACHER_PROFILE.whatsapp,
      bio: form.bio.trim() || DEFAULT_TEACHER_PROFILE.bio,
      avatar: form.avatar,
    };
    try {
      await onSave(cleaned);
      onClose();
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'تعذر حفظ بيانات المعلمة على الخادم. تأكد من تسجيل الدخول كمالك وحاول مجدداً.'
      );
    } finally {
      setSaving(false);
    }
  };

  const handleReset = async () => {
    setErrorMsg('');
    setSaving(true);
    try {
      await onReset();
      onClose();
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'تعذر استعادة البيانات الافتراضية على الخادم.'
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="teacher-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget && !saving) onClose();
      }}
    >
      <div className="max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-2xl bg-white p-6 shadow-2xl">
        <div className="flex items-start justify-between gap-3 border-b border-slate-200 pb-4">
          <div>
            <h2 id="teacher-modal-title" className="text-xl font-extrabold text-slate-900">
              تعديل بيانات المعلمة
            </h2>
            <p className="mt-0.5 text-xs font-medium text-slate-500">
              تُحفظ التعديلات نهائياً على الخادم وتظهر في جميع الصفحات وعند الدخول مجدداً.
            </p>
          </div>
          <button
            type="button"
            disabled={saving}
            onClick={onClose}
            aria-label="إغلاق"
            className="inline-flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-xl border border-slate-200 text-slate-600 transition-colors hover:bg-slate-100 disabled:opacity-50"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={(e) => void handleSubmit(e)} className="mt-5 space-y-4">
          <div>
            <label htmlFor="edit-name" className="mb-1.5 block text-sm font-bold text-slate-700">
              اسم المعلمة
            </label>
            <input
              id="edit-name"
              type="text"
              maxLength={70}
              value={form.name}
              onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))}
              placeholder="مثال: Miss Fatma Eldeep"
              className="w-full rounded-xl border border-slate-300 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-700 focus:bg-white"
            />
          </div>

          <div>
            <label htmlFor="edit-title" className="mb-1.5 block text-sm font-bold text-slate-700">
              التخصص أو اللقب
            </label>
            <input
              id="edit-title"
              type="text"
              maxLength={90}
              value={form.title}
              onChange={(e) => setForm((p) => ({ ...p, title: e.target.value }))}
              placeholder="Super Mind by Fatma Eldeep"
              className="w-full rounded-xl border border-slate-300 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-700 focus:bg-white"
            />
          </div>

          <div>
            <label htmlFor="edit-city" className="mb-1.5 block text-sm font-bold text-slate-700">
              نظام الحصص أو المكان / الشعار القصير
            </label>
            <input
              id="edit-city"
              type="text"
              maxLength={90}
              value={form.city}
              onChange={(e) => setForm((p) => ({ ...p, city: e.target.value }))}
              placeholder="حضوري وأونلاين لجميع المراحل"
              className="w-full rounded-xl border border-slate-300 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-700 focus:bg-white"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="edit-exp" className="mb-1.5 block text-sm font-bold text-slate-700">
                سنوات الخبرة
              </label>
              <input
                id="edit-exp"
                type="text"
                maxLength={16}
                value={form.exp}
                onChange={(e) => setForm((p) => ({ ...p, exp: e.target.value }))}
                placeholder="+7"
                dir="ltr"
                className="w-full rounded-xl border border-slate-300 bg-slate-50 px-3.5 py-2.5 text-center font-mono text-sm text-slate-900 focus:border-blue-700 focus:bg-white"
              />
            </div>
            <div>
              <label htmlFor="edit-students" className="mb-1.5 block text-sm font-bold text-slate-700">
                عدد الطلاب
              </label>
              <input
                id="edit-students"
                type="text"
                maxLength={16}
                value={form.students}
                onChange={(e) => setForm((p) => ({ ...p, students: e.target.value }))}
                placeholder="+350"
                dir="ltr"
                className="w-full rounded-xl border border-slate-300 bg-slate-50 px-3.5 py-2.5 text-center font-mono text-sm text-slate-900 focus:border-blue-700 focus:bg-white"
              />
            </div>
          </div>

          <div>
            <label htmlFor="edit-whatsapp" className="mb-1.5 block text-sm font-bold text-slate-700">
              رقم الواتساب (بالكود الدولي بدون +)
            </label>
            <input
              id="edit-whatsapp"
              type="text"
              maxLength={24}
              value={form.whatsapp}
              onChange={(e) => setForm((p) => ({ ...p, whatsapp: e.target.value }))}
              placeholder="201000000000"
              dir="ltr"
              className="w-full rounded-xl border border-slate-300 bg-slate-50 px-3.5 py-2.5 font-mono text-sm text-slate-900 focus:border-blue-700 focus:bg-white"
            />
          </div>

          <div>
            <label htmlFor="edit-bio" className="mb-1.5 block text-sm font-bold text-slate-700">
              كلمة المعلمة للطالب وولي الأمر
            </label>
            <textarea
              id="edit-bio"
              rows={3}
              maxLength={320}
              value={form.bio}
              onChange={(e) => setForm((p) => ({ ...p, bio: e.target.value }))}
              className="w-full rounded-xl border border-slate-300 bg-slate-50 px-3.5 py-2.5 text-sm leading-relaxed text-slate-900 focus:border-blue-700 focus:bg-white"
            />
          </div>

          <div>
            <span className="mb-1.5 block text-sm font-bold text-slate-700">
              صورة المعلمة (اختياري)
            </span>
            <div className="flex flex-wrap items-center gap-3">
              {form.avatar && (
                <img
                  src={form.avatar}
                  alt="معاينة صورة المعلمة"
                  className="h-12 w-12 rounded-full border-2 border-amber-400 object-cover"
                />
              )}
              <label className="inline-flex min-h-10 cursor-pointer items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 transition-colors hover:bg-slate-50">
                <Upload className="h-4 w-4" aria-hidden="true" />
                {uploading ? 'جاري التجهيز...' : 'اختيار صورة من جهازك'}
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  className="hidden"
                  onChange={handleAvatarChange}
                />
              </label>
              {form.avatar && (
                <button
                  type="button"
                  onClick={() => setForm((p) => ({ ...p, avatar: '' }))}
                  className="min-h-10 cursor-pointer rounded-xl px-3 text-sm font-semibold text-rose-700 hover:bg-rose-50"
                >
                  حذف الصورة
                </button>
              )}
            </div>
          </div>

          {errorMsg && (
            <p className="rounded-xl bg-rose-50 px-3.5 py-2.5 text-sm font-semibold text-rose-800">
              {errorMsg}
            </p>
          )}

          <div className="flex flex-wrap items-center gap-3 border-t border-slate-200 pt-4">
            <button
              type="submit"
              disabled={uploading || saving}
              className="inline-flex min-h-11 flex-1 cursor-pointer items-center justify-center gap-2 rounded-xl bg-blue-900 px-5 py-2.5 text-sm font-bold text-white transition-colors hover:bg-blue-800 disabled:opacity-60"
            >
              <Save className="h-4 w-4" aria-hidden="true" />
              {saving ? 'جاري الحفظ النهائي...' : 'حفظ التعديلات نهائياً'}
            </button>
            <button
              type="button"
              disabled={saving}
              onClick={() => void handleReset()}
              className="inline-flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 transition-colors hover:bg-slate-50 disabled:opacity-60"
            >
              <RotateCcw className="h-4 w-4" aria-hidden="true" />
              الافتراضي
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
