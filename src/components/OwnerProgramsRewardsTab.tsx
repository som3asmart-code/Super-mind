import { useState } from 'react';
import {
  Award,
  BookOpen,
  Gift,
  Pencil,
  Plus,
  Save,
  Trash2,
  X,
} from 'lucide-react';
import { StudentUserPublic } from '../types/exams';
import {
  CertificateRecord,
  ProgramTrack,
  RewardIconType,
  RewardItem,
} from '../types/platform';
import { api } from '../utils/api';

interface OwnerProgramsRewardsTabProps {
  programs: ProgramTrack[];
  rewards: RewardItem[];
  certificates: CertificateRecord[];
  users: StudentUserPublic[];
  onReload: () => Promise<void>;
  onPublicDataChanged: () => void;
  showToast: (type: 'ok' | 'err', text: string) => void;
}

const ICON_LABELS: Record<RewardIconType, string> = {
  star: 'نجمة',
  medal: 'ميدالية',
  trophy: 'كأس',
  gift: 'هدية',
};

export function OwnerProgramsRewardsTab({
  programs,
  rewards,
  certificates,
  users,
  onReload,
  onPublicDataChanged,
  showToast,
}: OwnerProgramsRewardsTabProps) {
  // Program form
  const [editingProgId, setEditingProgId] = useState<string | null>(null);
  const [pTitle, setPTitle] = useState('');
  const [pAgeRange, setPAgeRange] = useState('4 – 16 سنة');
  const [pLevelCount, setPLevelCount] = useState('6 مراحل');
  const [pSummary, setPSummary] = useState('');
  const [pActive, setPActive] = useState(true);

  // Reward form
  const [editingRewId, setEditingRewId] = useState<string | null>(null);
  const [rTitle, setRTitle] = useState('');
  const [rPoints, setRPoints] = useState(100);
  const [rIcon, setRIcon] = useState<RewardIconType>('gift');
  const [rNote, setRNote] = useState('');
  const [rActive, setRActive] = useState(true);

  // Certificate form
  const [cUsername, setCUsername] = useState('');
  const [cName, setCName] = useState('');
  const [cProgram, setCProgram] = useState('برنامج Super Mind للحساب الذهني');
  const [cAchievement, setCAchievement] = useState('التفوق والتميز في الحساب الذهني');
  const [cScore, setCScore] = useState('امتياز');
  const [cDate, setCDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [cIssuedBy, setCIssuedBy] = useState('Fatma Eldeep');

  // Inline confirm delete IDs (no window.confirm)
  const [confirmDelProgId, setConfirmDelProgId] = useState<string | null>(null);
  const [confirmDelRewId, setConfirmDelRewId] = useState<string | null>(null);
  const [confirmDelCertId, setConfirmDelCertId] = useState<string | null>(null);

  const resetProgramForm = () => {
    setEditingProgId(null);
    setPTitle('');
    setPAgeRange('4 – 16 سنة');
    setPLevelCount('6 مراحل');
    setPSummary('');
    setPActive(true);
  };

  const startEditProgram = (p: ProgramTrack) => {
    setEditingProgId(p.id);
    setPTitle(p.title);
    setPAgeRange(p.ageRange);
    setPLevelCount(p.levelCount);
    setPSummary(p.summary);
    setPActive(p.active);
  };

  const handleSaveProgram = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pTitle.trim()) {
      showToast('err', 'أدخل اسم البرنامج.');
      return;
    }
    const payload = {
      title: pTitle.trim(),
      ageRange: pAgeRange.trim(),
      levelCount: pLevelCount.trim(),
      summary: pSummary.trim(),
      active: pActive,
    };
    try {
      if (editingProgId) {
        await api.adminUpdateProgram(editingProgId, payload);
        showToast('ok', 'تم تحديث البرنامج.');
      } else {
        await api.adminCreateProgram(payload);
        showToast('ok', 'تم إضافة البرنامج.');
      }
      resetProgramForm();
      await onReload();
      onPublicDataChanged();
    } catch (err) {
      showToast('err', err instanceof Error ? err.message : 'تعذر حفظ البرنامج.');
    }
  };

  const handleDeleteProgram = async (id: string) => {
    try {
      await api.adminDeleteProgram(id);
      setConfirmDelProgId(null);
      if (editingProgId === id) resetProgramForm();
      await onReload();
      onPublicDataChanged();
      showToast('ok', 'تم حذف البرنامج.');
    } catch (err) {
      showToast('err', err instanceof Error ? err.message : 'تعذر الحذف.');
    }
  };

  const resetRewardForm = () => {
    setEditingRewId(null);
    setRTitle('');
    setRPoints(100);
    setRIcon('gift');
    setRNote('');
    setRActive(true);
  };

  const startEditReward = (r: RewardItem) => {
    setEditingRewId(r.id);
    setRTitle(r.title);
    setRPoints(r.requiredPoints);
    setRIcon(r.iconType);
    setRNote(r.note);
    setRActive(r.active);
  };

  const handleSaveReward = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!rTitle.trim()) {
      showToast('err', 'أدخل اسم الهدية.');
      return;
    }
    const payload = {
      title: rTitle.trim(),
      requiredPoints: Math.max(0, Math.min(100000, Number(rPoints) || 0)),
      iconType: rIcon,
      note: rNote.trim(),
      active: rActive,
    };
    try {
      if (editingRewId) {
        await api.adminUpdateReward(editingRewId, payload);
        showToast('ok', 'تم تحديث الهدية.');
      } else {
        await api.adminCreateReward(payload);
        showToast('ok', 'تم إضافة الهدية.');
      }
      resetRewardForm();
      await onReload();
      onPublicDataChanged();
    } catch (err) {
      showToast('err', err instanceof Error ? err.message : 'تعذر حفظ الهدية.');
    }
  };

  const handleDeleteReward = async (id: string) => {
    try {
      await api.adminDeleteReward(id);
      setConfirmDelRewId(null);
      if (editingRewId === id) resetRewardForm();
      await onReload();
      onPublicDataChanged();
      showToast('ok', 'تم حذف الهدية.');
    } catch (err) {
      showToast('err', err instanceof Error ? err.message : 'تعذر الحذف.');
    }
  };

  const handleIssueCertificate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!cName.trim()) {
      showToast('err', 'أدخل اسم الطالب لإصدار الشهادة.');
      return;
    }
    try {
      await api.adminCreateCertificate({
        studentUsername: cUsername.trim(),
        studentName: cName.trim(),
        programTitle: cProgram.trim(),
        achievement: cAchievement.trim(),
        scoreText: cScore.trim(),
        issuedDate: cDate.trim(),
        issuedBy: cIssuedBy.trim(),
      });
      setCUsername('');
      setCName('');
      await onReload();
      onPublicDataChanged();
      showToast('ok', 'تم إصدار شهادة التقدير بنجاح.');
    } catch (err) {
      showToast('err', err instanceof Error ? err.message : 'تعذر إصدار الشهادة.');
    }
  };

  const handleDeleteCertificate = async (id: string) => {
    try {
      await api.adminDeleteCertificate(id);
      setConfirmDelCertId(null);
      await onReload();
      onPublicDataChanged();
      showToast('ok', 'تم حذف الشهادة.');
    } catch (err) {
      showToast('err', err instanceof Error ? err.message : 'تعذر الحذف.');
    }
  };

  return (
    <div className="space-y-8">
      {/* 1. Custom Programs */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="mb-4 flex items-center gap-2.5">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-50 text-blue-900">
            <BookOpen className="h-5 w-5" aria-hidden="true" />
          </div>
          <div>
            <h2 className="text-lg font-extrabold text-slate-900">البرامج التدريبية المخصصة</h2>
            <p className="text-xs text-slate-500">أضف أو عدّل البرامج التي تظهر للطلاب وأولياء الأمور.</p>
          </div>
        </div>

        <div className="grid gap-6 lg:grid-cols-12">
          <form onSubmit={handleSaveProgram} className="space-y-3 lg:col-span-5">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-extrabold text-slate-800">
                {editingProgId ? 'تعديل برنامج' : 'إضافة برنامج جديد'}
              </h3>
              {editingProgId && (
                <button
                  type="button"
                  onClick={resetProgramForm}
                  className="inline-flex cursor-pointer items-center gap-1 text-xs font-bold text-slate-500 hover:text-slate-800"
                >
                  <X className="h-3.5 w-3.5" />
                  إلغاء
                </button>
              )}
            </div>

            <input
              type="text"
              value={pTitle}
              onChange={(e) => setPTitle(e.target.value)}
              required
              placeholder="اسم البرنامج (مثال: برنامج العباقرة الصغار)"
              className="min-h-10 w-full rounded-xl border border-slate-300 bg-slate-50 px-3 text-sm"
            />
            <div className="grid grid-cols-2 gap-2.5">
              <input
                type="text"
                value={pAgeRange}
                onChange={(e) => setPAgeRange(e.target.value)}
                placeholder="الفئة العمرية"
                className="min-h-10 w-full rounded-xl border border-slate-300 bg-slate-50 px-3 text-sm"
              />
              <input
                type="text"
                value={pLevelCount}
                onChange={(e) => setPLevelCount(e.target.value)}
                placeholder="عدد المراحل"
                className="min-h-10 w-full rounded-xl border border-slate-300 bg-slate-50 px-3 text-sm"
              />
            </div>
            <textarea
              rows={2}
              value={pSummary}
              onChange={(e) => setPSummary(e.target.value)}
              placeholder="وصف مختصر للبرنامج..."
              className="w-full rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-sm"
            />
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-bold text-slate-700">
                <input
                  type="checkbox"
                  checked={pActive}
                  onChange={(e) => setPActive(e.target.checked)}
                  className="h-4 w-4 accent-blue-900"
                />
                مفعل للظهور
              </label>
              <button
                type="submit"
                className="inline-flex min-h-10 cursor-pointer items-center gap-1.5 rounded-xl bg-blue-900 px-5 text-xs font-bold text-white hover:bg-blue-800"
              >
                {editingProgId ? <Save className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
                {editingProgId ? 'حفظ التعديل' : 'إضافة البرنامج'}
              </button>
            </div>
          </form>

          <div className="space-y-2.5 lg:col-span-7">
            {programs.length === 0 ? (
              <p className="rounded-xl border border-dashed border-slate-300 p-6 text-center text-xs font-bold text-slate-500">
                لا توجد برامج مضافة.
              </p>
            ) : (
              programs.map((p) => (
                <div
                  key={p.id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50/70 p-3.5"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <span className="font-extrabold text-slate-900">{p.title}</span>
                      {!p.active && <span className="text-xs font-bold text-rose-600">مخفي</span>}
                    </div>
                    <p className="mt-0.5 text-xs font-semibold text-slate-500">
                      {p.ageRange} · {p.levelCount}
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => startEditProgram(p)}
                      className="inline-flex min-h-9 cursor-pointer items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-bold text-slate-700 hover:bg-slate-100"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                      تعديل
                    </button>
                    {confirmDelProgId === p.id ? (
                      <>
                        <button
                          type="button"
                          onClick={() => void handleDeleteProgram(p.id)}
                          className="min-h-9 cursor-pointer rounded-lg bg-rose-600 px-2.5 text-xs font-bold text-white"
                        >
                          تأكيد
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDelProgId(null)}
                          className="min-h-9 cursor-pointer px-2 text-xs font-bold text-slate-500"
                        >
                          إلغاء
                        </button>
                      </>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmDelProgId(p.id)}
                        aria-label={`حذف ${p.title}`}
                        className="inline-flex min-h-9 cursor-pointer items-center rounded-lg border border-slate-200 bg-white px-2 text-rose-600 hover:bg-rose-50"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </section>

      {/* 2. Gifts & Rewards */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="mb-4 flex items-center gap-2.5">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-50 text-amber-700">
            <Gift className="h-5 w-5" aria-hidden="true" />
          </div>
          <div>
            <h2 className="text-lg font-extrabold text-slate-900">الهدايا والمكافآت</h2>
            <p className="text-xs text-slate-500">حدد النقاط المطلوبة لفتح كل هدية للطلاب.</p>
          </div>
        </div>

        <div className="grid gap-6 lg:grid-cols-12">
          <form onSubmit={handleSaveReward} className="space-y-3 lg:col-span-5">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-extrabold text-slate-800">
                {editingRewId ? 'تعديل هدية' : 'إضافة هدية جديدة'}
              </h3>
              {editingRewId && (
                <button
                  type="button"
                  onClick={resetRewardForm}
                  className="inline-flex cursor-pointer items-center gap-1 text-xs font-bold text-slate-500 hover:text-slate-800"
                >
                  <X className="h-3.5 w-3.5" />
                  إلغاء
                </button>
              )}
            </div>

            <input
              type="text"
              value={rTitle}
              onChange={(e) => setRTitle(e.target.value)}
              required
              placeholder="اسم الهدية (مثال: وسام السرعة)"
              className="min-h-10 w-full rounded-xl border border-slate-300 bg-slate-50 px-3 text-sm"
            />
            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="mb-1 block text-xs font-bold text-slate-600">
                  النقاط المطلوبة
                </label>
                <input
                  type="number"
                  min={0}
                  max={100000}
                  value={rPoints}
                  onChange={(e) => setRPoints(Math.max(0, Number(e.target.value) || 0))}
                  dir="ltr"
                  className="min-h-10 w-full rounded-xl border border-slate-300 bg-slate-50 px-3 text-center font-mono text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold text-slate-600">الرمز</label>
                <select
                  value={rIcon}
                  onChange={(e) => setRIcon(e.target.value as RewardIconType)}
                  className="min-h-10 w-full rounded-xl border border-slate-300 bg-slate-50 px-3 text-sm font-semibold"
                >
                  {(Object.keys(ICON_LABELS) as RewardIconType[]).map((k) => (
                    <option key={k} value={k}>
                      {ICON_LABELS[k]}
                    </option>
                  ))}
                </select>
              </div>
            </div>
            <input
              type="text"
              value={rNote}
              onChange={(e) => setRNote(e.target.value)}
              placeholder="ملاحظة قصيرة أو وصف الهدية"
              className="min-h-10 w-full rounded-xl border border-slate-300 bg-slate-50 px-3 text-sm"
            />
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-bold text-slate-700">
                <input
                  type="checkbox"
                  checked={rActive}
                  onChange={(e) => setRActive(e.target.checked)}
                  className="h-4 w-4 accent-blue-900"
                />
                مفعلة للظهور
              </label>
              <button
                type="submit"
                className="inline-flex min-h-10 cursor-pointer items-center gap-1.5 rounded-xl bg-amber-500 px-5 text-xs font-bold text-slate-950 hover:bg-amber-400"
              >
                {editingRewId ? <Save className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
                {editingRewId ? 'حفظ التعديل' : 'إضافة الهدية'}
              </button>
            </div>
          </form>

          <div className="space-y-2.5 lg:col-span-7">
            {rewards.length === 0 ? (
              <p className="rounded-xl border border-dashed border-slate-300 p-6 text-center text-xs font-bold text-slate-500">
                لا توجد هدايا مضافة.
              </p>
            ) : (
              rewards.map((r) => (
                <div
                  key={r.id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50/70 p-3.5"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <span className="font-extrabold text-slate-900">{r.title}</span>
                      {!r.active && <span className="text-xs font-bold text-rose-600">مخفية</span>}
                    </div>
                    <p className="mt-0.5 text-xs font-semibold text-slate-500">
                      <span className="font-mono text-amber-700 tabular-nums">
                        {r.requiredPoints}
                      </span>{' '}
                      نقطة · {ICON_LABELS[r.iconType]}
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => startEditReward(r)}
                      className="inline-flex min-h-9 cursor-pointer items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-bold text-slate-700 hover:bg-slate-100"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                      تعديل
                    </button>
                    {confirmDelRewId === r.id ? (
                      <>
                        <button
                          type="button"
                          onClick={() => void handleDeleteReward(r.id)}
                          className="min-h-9 cursor-pointer rounded-lg bg-rose-600 px-2.5 text-xs font-bold text-white"
                        >
                          تأكيد
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDelRewId(null)}
                          className="min-h-9 cursor-pointer px-2 text-xs font-bold text-slate-500"
                        >
                          إلغاء
                        </button>
                      </>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmDelRewId(r.id)}
                        aria-label={`حذف ${r.title}`}
                        className="inline-flex min-h-9 cursor-pointer items-center rounded-lg border border-slate-200 bg-white px-2 text-rose-600 hover:bg-rose-50"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </section>

      {/* 3. Issue Certificates */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="mb-4 flex items-center gap-2.5">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700">
            <Award className="h-5 w-5" aria-hidden="true" />
          </div>
          <div>
            <h2 className="text-lg font-extrabold text-slate-900">إصدار شهادات التقدير</h2>
            <p className="text-xs text-slate-500">
              أصدر شهادة لطالب معين أو شهادة عامة تظهر في صفحة الهدايا والشهادات للطباعة.
            </p>
          </div>
        </div>

        <div className="grid gap-6 lg:grid-cols-12">
          <form onSubmit={handleIssueCertificate} className="space-y-3 lg:col-span-5">
            {users.length > 0 && (
              <div>
                <label className="mb-1 block text-xs font-bold text-slate-600">
                  ربط بحساب طالب (اختياري)
                </label>
                <select
                  value={cUsername}
                  onChange={(e) => {
                    const val = e.target.value;
                    setCUsername(val);
                    const match = users.find((u) => u.username === val);
                    if (match) setCName(match.displayName);
                  }}
                  className="min-h-10 w-full rounded-xl border border-slate-300 bg-slate-50 px-3 text-sm font-semibold"
                >
                  <option value="">شهادة عامة (تظهر للجميع)</option>
                  {users.map((u) => (
                    <option key={u.id} value={u.username}>
                      {u.displayName} ({u.username})
                    </option>
                  ))}
                </select>
              </div>
            )}

            <input
              type="text"
              value={cName}
              onChange={(e) => setCName(e.target.value)}
              required
              placeholder="اسم الطالب على الشهادة"
              className="min-h-10 w-full rounded-xl border border-slate-300 bg-slate-50 px-3 text-sm"
            />
            <input
              type="text"
              value={cProgram}
              onChange={(e) => setCProgram(e.target.value)}
              placeholder="البرنامج / المرحلة"
              className="min-h-10 w-full rounded-xl border border-slate-300 bg-slate-50 px-3 text-sm"
            />
            <input
              type="text"
              value={cAchievement}
              onChange={(e) => setCAchievement(e.target.value)}
              placeholder="سبب التكريم"
              className="min-h-10 w-full rounded-xl border border-slate-300 bg-slate-50 px-3 text-sm"
            />
            <div className="grid grid-cols-2 gap-2.5">
              <input
                type="text"
                value={cScore}
                onChange={(e) => setCScore(e.target.value)}
                placeholder="التقدير / الدرجة"
                className="min-h-10 w-full rounded-xl border border-slate-300 bg-slate-50 px-3 text-sm"
              />
              <input
                type="date"
                value={cDate}
                onChange={(e) => setCDate(e.target.value)}
                dir="ltr"
                className="min-h-10 w-full rounded-xl border border-slate-300 bg-slate-50 px-3 text-sm"
              />
            </div>
            <input
              type="text"
              value={cIssuedBy}
              onChange={(e) => setCIssuedBy(e.target.value)}
              placeholder="اسم المدربة / المُصدر"
              className="min-h-10 w-full rounded-xl border border-slate-300 bg-slate-50 px-3 text-sm"
            />

            <button
              type="submit"
              className="inline-flex min-h-10 w-full cursor-pointer items-center justify-center gap-1.5 rounded-xl bg-emerald-600 px-5 text-xs font-bold text-white hover:bg-emerald-700"
            >
              <Award className="h-4 w-4" />
              إصدار الشهادة
            </button>
          </form>

          <div className="space-y-2.5 lg:col-span-7">
            {certificates.length === 0 ? (
              <p className="rounded-xl border border-dashed border-slate-300 p-6 text-center text-xs font-bold text-slate-500">
                لم يتم إصدار شهادات بعد.
              </p>
            ) : (
              certificates.map((c) => (
                <div
                  key={c.id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50/70 p-3.5"
                >
                  <div className="min-w-0 flex-1">
                    <div className="font-extrabold text-slate-900">{c.studentName}</div>
                    <p className="mt-0.5 text-xs font-semibold text-slate-500">
                      {c.programTitle} · {c.scoreText} ·{' '}
                      <span dir="ltr" className="font-mono">
                        {c.issuedDate}
                      </span>
                      {c.studentUsername ? ` · حساب: ${c.studentUsername}` : ' · عامة'}
                    </p>
                  </div>
                  {confirmDelCertId === c.id ? (
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => void handleDeleteCertificate(c.id)}
                        className="min-h-9 cursor-pointer rounded-lg bg-rose-600 px-2.5 text-xs font-bold text-white"
                      >
                        تأكيد
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDelCertId(null)}
                        className="min-h-9 cursor-pointer px-2 text-xs font-bold text-slate-500"
                      >
                        إلغاء
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmDelCertId(c.id)}
                      aria-label={`حذف شهادة ${c.studentName}`}
                      className="inline-flex min-h-9 cursor-pointer items-center rounded-lg border border-slate-200 bg-white px-2 text-rose-600 hover:bg-rose-50"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  )}
                </div>
              ))
            )}
          </div>
        </div>
      </section>
    </div>
  );
}
