import { useMemo, useState } from 'react';
import {
  Award,
  BookOpen,
  CheckCircle2,
  Gift,
  Lock,
  Medal,
  Printer,
  Star,
  Trophy,
} from 'lucide-react';
import { AuthSessionUser } from '../types/exams';
import {
  CertificateRecord,
  ProgramTrack,
  RewardIconType,
  RewardItem,
} from '../types/platform';

interface RewardsViewProps {
  programs: ProgramTrack[];
  rewards: RewardItem[];
  certificates: CertificateRecord[];
  studentPoints: number;
  sessionUser: AuthSessionUser | null;
  teacherName: string;
}

function RewardIcon({ type, className }: { type: RewardIconType; className?: string }) {
  switch (type) {
    case 'trophy':
      return <Trophy className={className} aria-hidden="true" />;
    case 'medal':
      return <Medal className={className} aria-hidden="true" />;
    case 'star':
      return <Star className={className} aria-hidden="true" />;
    default:
      return <Gift className={className} aria-hidden="true" />;
  }
}

export function RewardsView({
  programs,
  rewards,
  certificates,
  studentPoints,
  sessionUser,
  teacherName,
}: RewardsViewProps) {
  const [selectedCertId, setSelectedCertId] = useState<string>('custom');
  const [customName, setCustomName] = useState<string>(
    sessionUser?.role === 'student' ? sessionUser.displayName : ''
  );
  const [customProgram, setCustomProgram] = useState<string>('برنامج Super Mind للحساب الذهني');
  const [customAchievement, setCustomAchievement] = useState<string>(
    'التفوق والتميز في تدريبات واختبارات الحساب الذهني'
  );
  const [customScore, setCustomScore] = useState<string>(
    studentPoints >= 150 ? 'امتياز' : 'ممتاز'
  );

  const todayIso = useMemo(() => new Date().toISOString().slice(0, 10), []);

  const activeCertificate: CertificateRecord = useMemo(() => {
    if (selectedCertId !== 'custom') {
      const found = certificates.find((c) => c.id === selectedCertId);
      if (found) return found;
    }
    return {
      id: 'preview-custom',
      studentUsername: '',
      studentName: customName.trim() || 'اسم الطالب / الطالبة',
      programTitle: customProgram.trim() || 'برنامج Super Mind للحساب الذهني',
      achievement: customAchievement.trim() || 'التفوق والتميز في الحساب الذهني',
      scoreText: customScore.trim() || 'ممتاز',
      issuedDate: todayIso,
      issuedBy: teacherName || 'Fatma Eldeep',
      createdAt: Date.now(),
    };
  }, [
    selectedCertId,
    certificates,
    customName,
    customProgram,
    customAchievement,
    customScore,
    todayIso,
    teacherName,
  ]);

  const unlockedCount = rewards.filter((r) => studentPoints >= r.requiredPoints).length;

  return (
    <section className="mx-auto max-w-6xl px-3 py-8 sm:px-6 sm:py-12">
      {/* Header Banner */}
      <div className="mb-8 rounded-3xl bg-gradient-to-l from-blue-950 via-blue-900 to-slate-900 p-6 text-white shadow-sm sm:p-8">
        <div className="flex flex-col gap-6 md:flex-row md:items-center md:justify-between">
          <div>
            <p className="mb-2 text-xs font-bold text-amber-300">Super Mind · Miss Fatma Eldeep</p>
            <h1 className="text-2xl font-extrabold tracking-tight sm:text-3xl">
              البرامج والهدايا وشهادة التقدير
            </h1>
            <p className="mt-2 max-w-xl text-sm leading-relaxed text-blue-100">
              اجمع النقاط من التدريبات والاختبارات لفتح الهدايا التحفيزية والحصول على شهادة تقدير
              رسمية جاهزة للطباعة أو الحفظ بصيغة PDF.
            </p>
          </div>

          <div className="grid grid-cols-2 gap-3 shrink-0">
            <div className="rounded-2xl border border-white/15 bg-white/10 px-5 py-3.5 text-center backdrop-blur-sm">
              <div className="text-xs font-semibold text-blue-100">نقاطك الحالية</div>
              <div className="mt-1 font-mono text-3xl font-bold text-amber-300 tabular-nums">
                {studentPoints}
              </div>
            </div>
            <div className="rounded-2xl border border-white/15 bg-white/10 px-5 py-3.5 text-center backdrop-blur-sm">
              <div className="text-xs font-semibold text-blue-100">هدايا مفتوحة</div>
              <div
                dir="ltr"
                className="mt-1 font-mono text-3xl font-bold text-emerald-300 tabular-nums"
              >
                {unlockedCount}/{rewards.length}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Custom Programs */}
      {programs.length > 0 && (
        <div className="mb-10">
          <div className="mb-5 flex items-center gap-2.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-50 text-blue-900">
              <BookOpen className="h-5 w-5" aria-hidden="true" />
            </div>
            <div>
              <h2 className="text-xl font-extrabold text-slate-900">البرامج التدريبية المتاحة</h2>
              <p className="text-xs text-slate-600">مسارات منظمة تناسب عمر ومستوى كل طالب.</p>
            </div>
          </div>

          <div className="grid gap-4 md:grid-cols-3">
            {programs.map((prog) => (
              <article
                key={prog.id}
                className="flex h-full flex-col rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition-shadow hover:shadow-md"
              >
                <div className="mb-3 flex items-center justify-between gap-2 text-xs font-bold">
                  <span className="text-blue-800">{prog.ageRange}</span>
                  <span className="text-amber-700">{prog.levelCount}</span>
                </div>
                <h3 className="text-lg font-extrabold text-slate-900">{prog.title}</h3>
                <p className="mt-2 flex-1 text-sm leading-relaxed text-slate-600">
                  {prog.summary}
                </p>
              </article>
            ))}
          </div>
        </div>
      )}

      {/* Gifts & Rewards */}
      {rewards.length > 0 && (
        <div className="mb-10">
          <div className="mb-5 flex items-center gap-2.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-50 text-amber-700">
              <Gift className="h-5 w-5" aria-hidden="true" />
            </div>
            <div>
              <h2 className="text-xl font-extrabold text-slate-900">الهدايا والمكافآت</h2>
              <p className="text-xs text-slate-600">
                كل إجابة صحيحة في الاختبارات تمنحك نقاطاً تقربك من الهدية التالية.
              </p>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {rewards.map((rew) => {
              const unlocked = studentPoints >= rew.requiredPoints;
              const remaining = Math.max(0, rew.requiredPoints - studentPoints);
              const pct =
                rew.requiredPoints > 0
                  ? Math.min(100, Math.round((studentPoints / rew.requiredPoints) * 100))
                  : 100;

              return (
                <article
                  key={rew.id}
                  className={`flex h-full flex-col rounded-2xl border p-5 transition-all ${
                    unlocked
                      ? 'border-emerald-300 bg-emerald-50/40 shadow-sm'
                      : 'border-slate-200 bg-white'
                  }`}
                >
                  <div className="mb-4 flex items-start justify-between gap-3">
                    <div
                      className={`flex h-12 w-12 items-center justify-center rounded-xl ${
                        unlocked
                          ? 'bg-emerald-600 text-white'
                          : 'bg-amber-50 text-amber-700'
                      }`}
                    >
                      <RewardIcon type={rew.iconType} className="h-6 w-6" />
                    </div>
                    <span
                      className={`inline-flex items-center gap-1 text-xs font-extrabold ${
                        unlocked ? 'text-emerald-700' : 'text-slate-500'
                      }`}
                    >
                      {unlocked ? (
                        <>
                          <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                          تم الفتح
                        </>
                      ) : (
                        <>
                          <Lock className="h-3.5 w-3.5" aria-hidden="true" />
                          <span className="font-mono tabular-nums">{rew.requiredPoints}</span> نقطة
                        </>
                      )}
                    </span>
                  </div>

                  <h3 className="text-lg font-extrabold text-slate-900">{rew.title}</h3>
                  {rew.note && (
                    <p className="mt-1.5 flex-1 text-sm leading-relaxed text-slate-600">
                      {rew.note}
                    </p>
                  )}

                  <div className="mt-4">
                    <div className="mb-1.5 flex items-center justify-between text-xs font-bold">
                      <span className={unlocked ? 'text-emerald-700' : 'text-slate-600'}>
                        {unlocked ? 'مبروك! استحقت الهدية' : `متبقي ${remaining} نقطة`}
                      </span>
                      <span className="font-mono text-slate-700 tabular-nums">{pct}%</span>
                    </div>
                    <div className="h-2 w-full overflow-hidden rounded-full bg-slate-200/80">
                      <div
                        className={`h-full transition-[width] duration-300 ${
                          unlocked ? 'bg-emerald-600' : 'bg-amber-500'
                        }`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        </div>
      )}

      {/* Printable Certificate of Appreciation */}
      <div className="rounded-3xl border border-slate-200 bg-white p-4 shadow-sm sm:p-8">
        <div className="mb-6 flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 pb-5 print:hidden">
          <div className="flex items-center gap-2.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-50 text-blue-900">
              <Award className="h-5 w-5" aria-hidden="true" />
            </div>
            <div>
              <h2 className="text-xl font-extrabold text-slate-900">شهادة التقدير الرسمية</h2>
              <p className="text-xs text-slate-600">
                اختر شهادة صادرة من المالك أو اكتب اسم الطالب للطباعة أو الحفظ PDF.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-xl bg-blue-900 px-5 py-2.5 text-sm font-bold text-white transition-colors hover:bg-blue-800"
          >
            <Printer className="h-4 w-4" aria-hidden="true" />
            طباعة / حفظ PDF
          </button>
        </div>

        {/* Certificate selector & quick customization controls (hidden in print) */}
        <div className="mb-6 grid gap-4 rounded-2xl border border-slate-200 bg-slate-50 p-4 print:hidden md:grid-cols-2 lg:grid-cols-4">
          {certificates.length > 0 && (
            <div className="md:col-span-2 lg:col-span-4">
              <label
                htmlFor="cert-select"
                className="mb-1.5 block text-xs font-bold text-slate-700"
              >
                اختيار الشهادة
              </label>
              <select
                id="cert-select"
                value={selectedCertId}
                onChange={(e) => setSelectedCertId(e.target.value)}
                className="min-h-10 w-full rounded-xl border border-slate-300 bg-white px-3 text-sm font-semibold text-slate-900"
              >
                <option value="custom">معاينة وتخصيص شهادة جديدة</option>
                {certificates.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.studentName} — {c.programTitle} ({c.issuedDate})
                  </option>
                ))}
              </select>
            </div>
          )}

          {selectedCertId === 'custom' && (
            <>
              <div>
                <label
                  htmlFor="cert-name"
                  className="mb-1 block text-xs font-bold text-slate-700"
                >
                  اسم الطالب
                </label>
                <input
                  id="cert-name"
                  type="text"
                  value={customName}
                  onChange={(e) => setCustomName(e.target.value)}
                  placeholder="اكتب اسم الطالب"
                  className="min-h-10 w-full rounded-xl border border-slate-300 bg-white px-3 text-sm"
                />
              </div>
              <div>
                <label
                  htmlFor="cert-prog"
                  className="mb-1 block text-xs font-bold text-slate-700"
                >
                  البرنامج / المرحلة
                </label>
                <input
                  id="cert-prog"
                  type="text"
                  value={customProgram}
                  onChange={(e) => setCustomProgram(e.target.value)}
                  className="min-h-10 w-full rounded-xl border border-slate-300 bg-white px-3 text-sm"
                />
              </div>
              <div>
                <label
                  htmlFor="cert-ach"
                  className="mb-1 block text-xs font-bold text-slate-700"
                >
                  سبب التكريم
                </label>
                <input
                  id="cert-ach"
                  type="text"
                  value={customAchievement}
                  onChange={(e) => setCustomAchievement(e.target.value)}
                  className="min-h-10 w-full rounded-xl border border-slate-300 bg-white px-3 text-sm"
                />
              </div>
              <div>
                <label
                  htmlFor="cert-score"
                  className="mb-1 block text-xs font-bold text-slate-700"
                >
                  التقدير
                </label>
                <input
                  id="cert-score"
                  type="text"
                  value={customScore}
                  onChange={(e) => setCustomScore(e.target.value)}
                  className="min-h-10 w-full rounded-xl border border-slate-300 bg-white px-3 text-sm"
                />
              </div>
            </>
          )}
        </div>

        {/* Printable Diploma Frame */}
        <div
          id="printable-certificate"
          className="relative mx-auto max-w-3xl rounded-2xl border-[6px] border-blue-950 bg-gradient-to-b from-amber-50/60 via-white to-amber-50/50 p-3 shadow-md sm:p-5"
        >
          <div className="relative rounded-xl border-2 border-amber-500 px-6 py-8 text-center sm:px-12 sm:py-12">
            {/* Subtle corner marks */}
            <div className="pointer-events-none absolute right-3 top-3 h-5 w-5 border-r-2 border-t-2 border-blue-900" />
            <div className="pointer-events-none absolute left-3 top-3 h-5 w-5 border-l-2 border-t-2 border-blue-900" />
            <div className="pointer-events-none absolute bottom-3 right-3 h-5 w-5 border-b-2 border-r-2 border-blue-900" />
            <div className="pointer-events-none absolute bottom-3 left-3 h-5 w-5 border-b-2 border-l-2 border-blue-900" />

            <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-full border-2 border-amber-500 bg-blue-950 text-amber-300">
              <Award className="h-7 w-7" aria-hidden="true" />
            </div>

            <p className="text-sm font-extrabold tracking-wide text-blue-900" dir="ltr">
              Super Mind · by Fatma Eldeep
            </p>
            <p className="mt-1 text-xs font-bold text-amber-700">فكّر أسرع.. احسب أذكى.</p>

            <h3 className="mt-6 text-3xl font-extrabold text-blue-950 sm:text-4xl">
              شهادة تقدير وتفوق
            </h3>

            <p className="mt-5 text-sm font-semibold text-slate-600">
              تتشرف إدارة برنامج Super Mind بمنح هذه الشهادة للطالب / الطالبة
            </p>

            <p className="mx-auto mt-3 max-w-md border-b-2 border-amber-400 pb-2 text-2xl font-extrabold text-slate-900 sm:text-3xl">
              {activeCertificate.studentName}
            </p>

            <p className="mx-auto mt-5 max-w-lg text-sm leading-relaxed text-slate-700 sm:text-base">
              وذلك تقديراً لـ{' '}
              <strong className="text-blue-950">{activeCertificate.achievement}</strong> ضمن{' '}
              <strong className="text-blue-950">{activeCertificate.programTitle}</strong>
            </p>

            <div className="mt-5 inline-flex items-center gap-2 rounded-xl border border-amber-300 bg-amber-50 px-5 py-2 text-sm font-extrabold text-amber-900">
              <span>التقدير / النتيجة:</span>
              <span className="text-blue-950">{activeCertificate.scoreText}</span>
            </div>

            <div className="mt-10 grid grid-cols-2 gap-6 border-t border-slate-200 pt-6 text-xs sm:text-sm">
              <div className="text-right">
                <p className="font-bold text-slate-500">تاريخ الإصدار</p>
                <p className="mt-1 font-mono font-bold text-slate-900 tabular-nums" dir="ltr">
                  {activeCertificate.issuedDate}
                </p>
              </div>
              <div className="text-left">
                <p className="font-bold text-slate-500">المدربة وإدارة البرنامج</p>
                <p className="mt-1 font-extrabold text-blue-950" dir="ltr">
                  {activeCertificate.issuedBy}
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
