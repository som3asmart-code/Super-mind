import { useEffect, useState } from 'react';
import { RotateCcw, Save, Upload, X } from 'lucide-react';
import { DEFAULT_TEACHER_PROFILE, TeacherProfile } from '../types/ucmas';
import { compressImageFile } from '../utils/storage';

interface TeacherModalProps {
  isOpen: boolean;
  profile: TeacherProfile;
  onClose: () => void;
  onSave: (next: TeacherProfile) => boolean;
  onReset: () => void;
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

  useEffect(() => {
    if (isOpen) {
      setForm(profile);
      setErrorMsg('');
    }
  }, [isOpen, profile]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const handleAvatarChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setErrorMsg('');
    setUploading(true);
    try {
      const dataUrl = await compressImageFile(file, 480, 0.82);
      setForm((prev) => ({ ...prev, avatar: dataUrl }));
    } catch {
      setErrorMsg('تعذر تحميل الصورة. يرجى اختيار صورة بصيغة JPG أو PNG.');
    } finally {
      setUploading(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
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
    const ok = onSave(cleaned);
    if (!ok) {
      setErrorMsg('مساحة التخزين ممتلئة في المتصفح. جرّب إزالة الصورة أو اختيار صورة أصغر.');
      return;
    }
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="teacher-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-2xl bg-white p-6 shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-200 pb-4">
          <h2 id="teacher-modal-title" className="text-xl font-extrabold text-slate-900">
            تخصيص بيانات المعلم
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="إغلاق"
            className="inline-flex h-10 w-10 cursor-pointer items-center justify-center rounded-xl border border-slate-200 text-slate-600 transition-colors hover:bg-slate-100"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          <div>
            <label htmlFor="edit-name" className="mb-1.5 block text-sm font-bold text-slate-700">
              اسم المعلم أو الأكاديمية
            </label>
            <input
              id="edit-name"
              type="text"
              value={form.name}
              onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))}
              placeholder="مثال: Miss / Fatma Samir"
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
              value={form.title}
              onChange={(e) => setForm((p) => ({ ...p, title: e.target.value }))}
              placeholder="مدربة معتمدة للحساب الذهني وبرنامج سوبر مايند (Super Mind)"
              className="w-full rounded-xl border border-slate-300 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-700 focus:bg-white"
            />
          </div>

          <div>
            <label htmlFor="edit-city" className="mb-1.5 block text-sm font-bold text-slate-700">
              نظام الحصص أو المكان
            </label>
            <input
              id="edit-city"
              type="text"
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
              value={form.whatsapp}
              onChange={(e) => setForm((p) => ({ ...p, whatsapp: e.target.value }))}
              placeholder="201000000000"
              dir="ltr"
              className="w-full rounded-xl border border-slate-300 bg-slate-50 px-3.5 py-2.5 font-mono text-sm text-slate-900 focus:border-blue-700 focus:bg-white"
            />
          </div>

          <div>
            <label htmlFor="edit-bio" className="mb-1.5 block text-sm font-bold text-slate-700">
              كلمة المعلم للطالب وولي الأمر
            </label>
            <textarea
              id="edit-bio"
              rows={3}
              value={form.bio}
              onChange={(e) => setForm((p) => ({ ...p, bio: e.target.value }))}
              className="w-full rounded-xl border border-slate-300 bg-slate-50 px-3.5 py-2.5 text-sm leading-relaxed text-slate-900 focus:border-blue-700 focus:bg-white"
            />
          </div>

          <div>
            <span className="mb-1.5 block text-sm font-bold text-slate-700">
              صورة المعلم (اختياري)
            </span>
            <div className="flex flex-wrap items-center gap-3">
              <label className="inline-flex min-h-10 cursor-pointer items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 transition-colors hover:bg-slate-50">
                <Upload className="h-4 w-4" aria-hidden="true" />
                {uploading ? 'جاري التجهيز...' : 'اختيار صورة من جهازك'}
                <input
                  type="file"
                  accept="image/*"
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
              disabled={uploading}
              className="inline-flex min-h-11 flex-1 cursor-pointer items-center justify-center gap-2 rounded-xl bg-blue-900 px-5 py-2.5 text-sm font-bold text-white transition-colors hover:bg-blue-800 disabled:opacity-60"
            >
              <Save className="h-4 w-4" aria-hidden="true" />
              حفظ التعديلات
            </button>
            <button
              type="button"
              onClick={() => {
                onReset();
                onClose();
              }}
              className="inline-flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 transition-colors hover:bg-slate-50"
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
