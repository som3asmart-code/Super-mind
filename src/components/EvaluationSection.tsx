import { useEffect, useMemo, useState } from 'react';
import {
  Check,
  CheckCircle2,
  ClipboardCheck,
  Delete,
  MessageCircle,
  Play,
  RotateCcw,
  Trash2,
  Trophy,
  XCircle,
} from 'lucide-react';
import { AGE_OPTIONS, getAgePreset } from '../data/ageGroups';
import {
  AppView,
  EvaluationKind,
  EvaluationRecord,
  getEvaluationVerdict,
} from '../types/evaluation';
import { TeacherProfile } from '../types/ucmas';
import { playErrorTone, playSuccessChime, playTone } from '../utils/sound';

interface EvaluationSectionProps {
  profile: TeacherProfile;
  selectedAge: number;
  onChangeAge: (age: number) => void;
  records: EvaluationRecord[];
  soundEnabled: boolean;
  onAddRecord: (record: Omit<EvaluationRecord, 'id' | 'createdAt'>) => void;
  onClearRecords: () => void;
  onNavigate: (view: AppView) => void;
}

interface PlacementQuestion {
  text: string;
  answer: number;
}

const KIND_LABELS: Record<EvaluationKind, string> = {
  placement: 'تحديد المستوى',
  flash: 'اختبار الفلاش',
  quiz: 'تحدي الدقيقة',
  soroban: 'تحدي المعداد',
};

function randomInt(min: number, max: number): number {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

function generatePlacementQuestions(age: number): PlacementQuestion[] {
  const preset = getAgePreset(age).quiz;
  const list: PlacementQuestion[] = [];

  for (let i = 0; i < 5; i++) {
    if (preset.allowMultiply && i === 4) {
      const maxFactor = age >= 14 ? 12 : age >= 12 ? 9 : 7;
      const a = randomInt(2, maxFactor);
      const b = randomInt(2, 9);
      list.push({ text: `${a} × ${b}`, answer: a * b });
      continue;
    }

    if (preset.threeTerms && i >= 2) {
      const a = randomInt(preset.minA, preset.maxA);
      const b = randomInt(preset.minB, preset.maxB);
      const c = Math.min(randomInt(1, Math.max(4, Math.floor(preset.maxB / 1.2))), a + b);
      list.push({ text: `${a} + ${b} − ${c}`, answer: a + b - c });
      continue;
    }

    const a = randomInt(preset.minA, preset.maxA);
    const b = randomInt(preset.minB, preset.maxB);
    if (preset.allowSub && a >= b && i % 2 === 1) {
      list.push({ text: `${a} − ${b}`, answer: a - b });
    } else {
      list.push({ text: `${a} + ${b}`, answer: a + b });
    }
  }

  return list;
}

function formatDateTime(ts: number): string {
  try {
    return new Intl.DateTimeFormat('ar-EG', {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }).format(new Date(ts));
  } catch {
    return '';
  }
}

export function EvaluationSection({
  profile,
  selectedAge,
  onChangeAge,
  records,
  soundEnabled,
  onAddRecord,
  onClearRecords,
  onNavigate,
}: EvaluationSectionProps) {
  const agePreset = getAgePreset(selectedAge);
  const [filterKind, setFilterKind] = useState<'all' | EvaluationKind>('all');
  const [confirmClear, setConfirmClear] = useState(false);

  // Quick 5-question placement assessment
  const [phase, setPhase] = useState<'idle' | 'running' | 'done'>('idle');
  const [questions, setQuestions] = useState<PlacementQuestion[]>([]);
  const [currentIdx, setCurrentIdx] = useState(0);
  const [inputVal, setInputVal] = useState('');
  const [correctCount, setCorrectCount] = useState(0);
  const [answersLog, setAnswersLog] = useState<
    { text: string; expected: number; user: number; ok: boolean }[]
  >([]);

  const stats = useMemo(() => {
    const total = records.length;
    const avgAccuracy =
      total > 0
        ? Math.round(records.reduce((sum, r) => sum + r.accuracy, 0) / total)
        : 0;
    const bestQuizForAge = records
      .filter((r) => r.kind === 'quiz' && r.age === selectedAge)
      .reduce((best, r) => Math.max(best, r.score), 0);
    return { total, avgAccuracy, bestQuizForAge };
  }, [records, selectedAge]);

  const overallVerdict = stats.total > 0 ? getEvaluationVerdict(stats.avgAccuracy) : null;

  const filteredRecords = useMemo(
    () => (filterKind === 'all' ? records : records.filter((r) => r.kind === filterKind)),
    [records, filterKind]
  );

  const startPlacement = () => {
    const q = generatePlacementQuestions(selectedAge);
    setQuestions(q);
    setCurrentIdx(0);
    setCorrectCount(0);
    setAnswersLog([]);
    setInputVal('');
    setPhase('running');
    playTone(540, soundEnabled, 0.07, 'sine', 0.08);
  };

  const submitPlacementStep = () => {
    if (phase !== 'running') return;
    const trimmed = inputVal.trim();
    if (trimmed === '') return;
    const num = Number.parseInt(trimmed, 10);
    if (Number.isNaN(num)) return;

    const currentQ = questions[currentIdx];
    const ok = num === currentQ.answer;
    const nextCorrect = correctCount + (ok ? 1 : 0);
    const nextLog = [
      ...answersLog,
      { text: currentQ.text, expected: currentQ.answer, user: num, ok },
    ];

    setAnswersLog(nextLog);
    setCorrectCount(nextCorrect);
    setInputVal('');

    if (ok) {
      playTone(760, soundEnabled, 0.08, 'sine', 0.08);
    } else {
      playErrorTone(soundEnabled);
    }

    if (currentIdx + 1 >= questions.length) {
      const accuracy = Math.round((nextCorrect / questions.length) * 100);
      setPhase('done');
      playSuccessChime(soundEnabled);
      onAddRecord({
        kind: 'placement',
        age: selectedAge,
        score: nextCorrect,
        total: questions.length,
        accuracy,
        detail: `${agePreset.stageLabel}`,
      });
    } else {
      setCurrentIdx((i) => i + 1);
    }
  };

  // Allow desktop physical keyboard typing without triggering mobile OS keyboard
  useEffect(() => {
    if (phase !== 'running') return;
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT')
      ) {
        if (!target.hasAttribute('data-exam-display')) return;
      }
      if (/^[0-9]$/.test(e.key)) {
        setInputVal((p) => (p.length < 10 ? p + e.key : p));
      } else if (e.key === 'Backspace') {
        setInputVal((p) => p.slice(0, -1));
      } else if (e.key === 'Enter') {
        e.preventDefault();
        submitPlacementStep();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const placementAccuracy =
    questions.length > 0 ? Math.round((correctCount / questions.length) * 100) : 0;
  const placementVerdict = getEvaluationVerdict(placementAccuracy);

  const cleanPhone = profile.whatsapp.replace(/\D/g, '') || '201000000000';
  const whatsappSummaryUrl = `https://wa.me/${cleanPhone}?text=${encodeURIComponent(
    `مرحباً ${profile.name}، نتيجة تقييم تحديد المستوى في برنامج Super Mind:\nالعمر: ${selectedAge} سنة\nالمرحلة: ${agePreset.stageLabel}\nالنتيجة: ${correctCount} من ${questions.length} (${placementAccuracy}%)\nالتقييم: ${placementVerdict.label}`
  )}`;

  return (
    <section className="mx-auto max-w-6xl px-3 py-8 sm:px-6 sm:py-12">
      <div className="mx-auto mb-8 max-w-2xl text-center">
        <p className="mb-2 text-sm font-bold text-emerald-700">تقييم المستوى ومتابعة الأداء</p>
        <h1 className="text-2xl font-extrabold tracking-tight text-slate-900 [text-wrap:balance] sm:text-3xl">
          التقييم وتحديد المستوى
        </h1>
        <p className="mt-2.5 text-sm leading-relaxed text-slate-600 sm:text-base">
          أداة بسيطة لولي الأمر والطالب لقياس المستوى الحالي لعمر {selectedAge}{' '}
          {selectedAge <= 10 ? 'سنوات' : 'سنة'} ومتابعة نتائج جميع الاختبارات في مكان واحد.
        </p>
      </div>

      {/* Summary KPI cards */}
      <div className="mb-6 grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        <div className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5">
          <p className="text-xs font-bold text-slate-500">عدد المحاولات المسجلة</p>
          <p className="mt-1.5 font-mono text-2xl font-bold text-blue-950 tabular-nums sm:text-3xl">
            {stats.total}
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5">
          <p className="text-xs font-bold text-slate-500">متوسط الدقة</p>
          <p className="mt-1.5 font-mono text-2xl font-bold text-emerald-700 tabular-nums sm:text-3xl">
            {stats.total > 0 ? `${stats.avgAccuracy}%` : '—'}
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5">
          <p className="text-xs font-bold text-slate-500">أعلى سرعة (عمر {selectedAge})</p>
          <p className="mt-1.5 font-mono text-2xl font-bold text-amber-700 tabular-nums sm:text-3xl">
            {stats.bestQuizForAge > 0 ? stats.bestQuizForAge : '—'}
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5">
          <p className="text-xs font-bold text-slate-500">التقييم العام</p>
          <p className="mt-2 text-lg font-extrabold text-slate-900">
            {overallVerdict ? overallVerdict.label : 'ابدأ أول تقييم'}
          </p>
        </div>
      </div>

      {/* Placement Assessment Card */}
      <div className="mb-8 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:rounded-3xl sm:p-8">
        <div className="flex flex-col gap-4 border-b border-slate-200 pb-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700">
              <ClipboardCheck className="h-5 w-5" aria-hidden="true" />
            </div>
            <div>
              <h2 className="text-lg font-extrabold text-slate-900 sm:text-xl">
                اختبار تحديد المستوى السريع (5 أسئلة)
              </h2>
              <p className="mt-0.5 text-xs text-slate-600 sm:text-sm">
                المرحلة الحالية: <strong className="text-amber-800">{agePreset.stageLabel}</strong> ·{' '}
                {agePreset.quiz.label}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <label htmlFor="eval-age-select" className="text-xs font-bold text-slate-700 sm:text-sm">
              عمر الطالب:
            </label>
            <select
              id="eval-age-select"
              value={selectedAge}
              disabled={phase === 'running'}
              onChange={(e) => {
                onChangeAge(Number(e.target.value));
                setPhase('idle');
              }}
              className="min-h-10 cursor-pointer rounded-xl border border-blue-200 bg-blue-50 px-3 text-sm font-extrabold text-blue-950 disabled:opacity-60"
            >
              {AGE_OPTIONS.map((age) => (
                <option key={age} value={age}>
                  {age} {age <= 10 ? 'سنوات' : 'سنة'}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="mt-6 flex min-h-[250px] flex-col items-center justify-center rounded-2xl bg-gradient-to-b from-slate-900 to-slate-950 px-4 py-7 text-center text-white sm:px-6 sm:py-9">
          {phase === 'idle' && (
            <>
              <p className="max-w-md text-base leading-relaxed text-slate-200 sm:text-lg">
                5 مسائل سريعة مناسبة لعمر{' '}
                <strong className="text-amber-300">{selectedAge}</strong> لتحديد نقطة البداية
                المناسبة للطفل وإعطاء نصيحة لولي الأمر.
              </p>
              <button
                type="button"
                onClick={startPlacement}
                className="mt-6 inline-flex min-h-12 cursor-pointer items-center gap-2 rounded-xl bg-amber-500 px-8 py-3 text-sm font-bold text-slate-950 transition-colors hover:bg-amber-400"
              >
                <Play className="h-4 w-4" aria-hidden="true" />
                ابدأ تقييم تحديد المستوى
              </button>
            </>
          )}

          {phase === 'running' && questions[currentIdx] && (
            <>
              <p className="mb-2 text-xs font-semibold text-slate-300">
                السؤال {currentIdx + 1} من {questions.length}
              </p>
              <div
                dir="ltr"
                className="mb-5 font-mono text-4xl font-bold tracking-wide text-white tabular-nums sm:text-6xl"
              >
                {questions[currentIdx].text}
              </div>

              <div className="w-full max-w-xs space-y-3">
                <input
                  data-exam-display="true"
                  type="text"
                  readOnly
                  inputMode="none"
                  tabIndex={-1}
                  value={inputVal}
                  placeholder="استخدم لوحة الأرقام"
                  dir="ltr"
                  aria-label="إجابة سؤال تحديد المستوى"
                  className="min-h-13 w-full cursor-default select-none rounded-xl border-2 border-amber-400 bg-white px-4 text-center font-mono text-2xl font-bold text-slate-950 caret-transparent tabular-nums"
                />

                <div dir="ltr" className="grid grid-cols-3 gap-2">
                  {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((d) => (
                    <button
                      key={d}
                      type="button"
                      onClick={() => setInputVal((p) => p + d)}
                      className="min-h-11 cursor-pointer rounded-xl bg-white/10 font-mono text-lg font-bold text-white transition-colors hover:bg-white/20"
                    >
                      {d}
                    </button>
                  ))}
                  <button
                    type="button"
                    onClick={() => setInputVal((p) => p.slice(0, -1))}
                    aria-label="مسح رقم"
                    className="flex min-h-11 cursor-pointer items-center justify-center rounded-xl bg-white/10 text-slate-200 hover:bg-white/20"
                  >
                    <Delete className="h-5 w-5" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setInputVal((p) => p + '0')}
                    className="min-h-11 cursor-pointer rounded-xl bg-white/10 font-mono text-lg font-bold text-white transition-colors hover:bg-white/20"
                  >
                    0
                  </button>
                  <button
                    type="button"
                    onClick={submitPlacementStep}
                    aria-label="إرسال الإجابة"
                    className="flex min-h-11 cursor-pointer items-center justify-center rounded-xl bg-emerald-600 text-white hover:bg-emerald-500"
                  >
                    <Check className="h-6 w-6" aria-hidden="true" />
                  </button>
                </div>
              </div>
            </>
          )}

          {phase === 'done' && (
            <div className="w-full max-w-lg text-center">
              <div className="inline-flex items-center gap-2 text-amber-300">
                <Trophy className="h-6 w-6" aria-hidden="true" />
                <span className="text-lg font-extrabold">اكتمل تقييم تحديد المستوى</span>
              </div>

              <div className="mt-4 flex flex-wrap items-center justify-center gap-6">
                <div>
                  <div className="text-xs text-slate-300">النتيجة</div>
                  <div className="font-mono text-3xl font-bold text-white tabular-nums" dir="ltr">
                    {correctCount} / {questions.length}
                  </div>
                </div>
                <div>
                  <div className="text-xs text-slate-300">نسبة الدقة</div>
                  <div className="font-mono text-3xl font-bold text-emerald-300 tabular-nums">
                    {placementAccuracy}%
                  </div>
                </div>
                <div>
                  <div className="text-xs text-slate-300">التقدير</div>
                  <div className="text-2xl font-extrabold text-amber-300">
                    {placementVerdict.label}
                  </div>
                </div>
              </div>

              <p className="mt-4 rounded-xl bg-white/[0.08] px-4 py-3 text-sm leading-relaxed text-slate-100">
                {placementVerdict.advice}
              </p>

              {/* Brief per-question review */}
              <div className="mt-4 grid grid-cols-1 gap-1.5 text-xs sm:grid-cols-2">
                {answersLog.map((item, idx) => (
                  <div
                    key={`${item.text}-${idx}`}
                    dir="ltr"
                    className={`flex items-center justify-between rounded-lg px-3 py-1.5 font-mono ${
                      item.ok
                        ? 'bg-emerald-950/70 text-emerald-200'
                        : 'bg-rose-950/70 text-rose-200'
                    }`}
                  >
                    <span>
                      {item.text} = {item.expected}
                    </span>
                    <span className="inline-flex items-center gap-1">
                      {item.ok ? (
                        <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                      ) : (
                        <>
                          <span>({item.user})</span>
                          <XCircle className="h-3.5 w-3.5" aria-hidden="true" />
                        </>
                      )}
                    </span>
                  </div>
                ))}
              </div>

              <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
                <a
                  href={whatsappSummaryUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-emerald-600 px-5 py-2.5 text-sm font-bold text-white transition-colors hover:bg-emerald-500"
                >
                  <MessageCircle className="h-4 w-4" aria-hidden="true" />
                  إرسال النتيجة على واتساب
                </a>
                <button
                  type="button"
                  onClick={startPlacement}
                  className="inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-xl bg-amber-500 px-5 py-2.5 text-sm font-bold text-slate-950 transition-colors hover:bg-amber-400"
                >
                  <RotateCcw className="h-4 w-4" aria-hidden="true" />
                  إعادة التقييم
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* History Log for Parent */}
      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:rounded-3xl sm:p-7">
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-extrabold text-slate-900">سجل الاختبارات والتقييمات</h2>
            <p className="mt-0.5 text-xs text-slate-600">
              تُسجَّل نتائج اختبارات الفلاش وتحدي الدقيقة والمعداد وتحديد المستوى تلقائياً هنا.
            </p>
          </div>

          {records.length > 0 && (
            <div>
              {confirmClear ? (
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      onClearRecords();
                      setConfirmClear(false);
                    }}
                    className="cursor-pointer rounded-xl bg-rose-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-rose-700"
                  >
                    تأكيد مسح السجل
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmClear(false)}
                    className="cursor-pointer rounded-xl px-3 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-100"
                  >
                    إلغاء
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmClear(true)}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-600 transition-colors hover:border-rose-200 hover:bg-rose-50 hover:text-rose-700"
                >
                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  مسح السجل
                </button>
              )}
            </div>
          )}
        </div>

        {/* Filter buttons */}
        <div className="mb-5 flex flex-wrap gap-1.5">
          {(
            [
              { id: 'all', label: 'الكل' },
              { id: 'placement', label: 'تحديد المستوى' },
              { id: 'flash', label: 'الفلاش' },
              { id: 'quiz', label: 'تحدي الدقيقة' },
              { id: 'soroban', label: 'المعداد' },
            ] as const
          ).map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => setFilterKind(f.id)}
              className={`min-h-9 cursor-pointer whitespace-nowrap rounded-xl border px-3 py-1.5 text-xs font-bold transition-colors ${
                filterKind === f.id
                  ? 'border-blue-900 bg-blue-900 text-white'
                  : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>

        {filteredRecords.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-slate-50 px-4 py-10 text-center">
            <p className="text-sm font-bold text-slate-700">لا توجد نتائج مسجلة بعد في هذا القسم.</p>
            <p className="mt-1 text-xs text-slate-500">
              ابدأ تقييم تحديد المستوى بالأعلى أو انتقل إلى قسم الاختبارات لتسجيل أول نتيجة.
            </p>
            <button
              type="button"
              onClick={() => onNavigate('tests')}
              className="mt-4 inline-flex min-h-10 cursor-pointer items-center gap-2 rounded-xl bg-blue-900 px-5 py-2 text-xs font-bold text-white hover:bg-blue-800"
            >
              الانتقال للاختبارات
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[520px] text-right text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-xs font-bold text-slate-500">
                  <th className="py-2.5 pl-3">نوع التقييم</th>
                  <th className="py-2.5 px-3">العمر</th>
                  <th className="py-2.5 px-3">النتيجة</th>
                  <th className="py-2.5 px-3">الدقة</th>
                  <th className="py-2.5 px-3">التقدير</th>
                  <th className="py-2.5 pr-3">الوقت</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredRecords.map((rec) => {
                  const verdict = getEvaluationVerdict(rec.accuracy);
                  return (
                    <tr key={rec.id} className="text-slate-700">
                      <td className="py-3 pl-3">
                        <div className="font-bold text-slate-900">{KIND_LABELS[rec.kind]}</div>
                        <div className="text-xs text-slate-500">{rec.detail}</div>
                      </td>
                      <td className="py-3 px-3 font-mono text-xs font-bold tabular-nums">
                        {rec.age} سنة
                      </td>
                      <td
                        dir="ltr"
                        className="py-3 px-3 text-right font-mono text-sm font-bold text-slate-900 tabular-nums"
                      >
                        {rec.score} / {rec.total}
                      </td>
                      <td className="py-3 px-3 font-mono text-sm font-bold tabular-nums">
                        {rec.accuracy}%
                      </td>
                      <td className="py-3 px-3">
                        <span
                          className={`inline-flex items-center gap-1 text-xs font-bold ${
                            verdict.tone === 'excellent'
                              ? 'text-emerald-700'
                              : verdict.tone === 'good'
                                ? 'text-amber-700'
                                : 'text-rose-700'
                          }`}
                        >
                          {verdict.tone === 'excellent' ? (
                            <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                          ) : verdict.tone === 'practice' ? (
                            <XCircle className="h-3.5 w-3.5" aria-hidden="true" />
                          ) : null}
                          {verdict.label}
                        </span>
                      </td>
                      <td className="py-3 pr-3 text-xs text-slate-500 whitespace-nowrap">
                        {formatDateTime(rec.createdAt)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </section>
  );
}
