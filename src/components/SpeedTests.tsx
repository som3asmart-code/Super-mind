import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Check,
  CheckCircle2,
  Delete,
  Flag,
  Play,
  Square,
  Timer,
  Trophy,
  UserCheck,
  XCircle,
  Zap,
} from 'lucide-react';
import {
  AGE_OPTIONS,
  FlashOps,
  STAGE_SHORTCUTS,
  getAgePreset,
} from '../data/ageGroups';
import { EvaluationRecord } from '../types/evaluation';
import { STORAGE_KEYS } from '../types/ucmas';
import { playErrorTone, playSuccessChime, playTone } from '../utils/sound';
import { readStorage, writeStorage } from '../utils/storage';

type TestMode = 'flash' | 'quiz';
type FlashPhase = 'idle' | 'ready' | 'running' | 'answer' | 'result';

interface SpeedTestsProps {
  soundEnabled: boolean;
  selectedAge: number;
  onChangeAge: (age: number) => void;
  onRecordResult?: (record: Omit<EvaluationRecord, 'id' | 'createdAt'>) => void;
}

interface QuizQuestion {
  text: string;
  answer: number;
}

function randomInt(min: number, max: number): number {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

function generateFlashSequence(
  digits: 1 | 2 | 3,
  ops: FlashOps,
  count: number,
  maxSingleOverride?: number
): { sequence: number[]; total: number } {
  const minVal = digits === 1 ? 1 : digits === 2 ? 10 : 100;
  const defaultMax = digits === 1 ? 9 : digits === 2 ? 99 : 999;
  const maxVal =
    digits === 1 && maxSingleOverride && maxSingleOverride < 9
      ? maxSingleOverride
      : defaultMax;

  const sequence: number[] = [];
  let runningTotal = 0;

  for (let i = 0; i < count; i++) {
    let n = randomInt(minVal, maxVal);
    let sign = 1;

    if (ops === 'add_sub' && i > 0 && runningTotal >= minVal && Math.random() > 0.45) {
      sign = -1;
      if (runningTotal - n < 0) {
        n = randomInt(minVal, runningTotal);
      }
    }

    runningTotal += sign * n;
    sequence.push(sign * n);
  }

  return { sequence, total: runningTotal };
}

function createAgeQuizQuestion(age: number): QuizQuestion {
  const preset = getAgePreset(age).quiz;

  // Ages 11–16 get occasional multiplication mixed in
  if (preset.allowMultiply && Math.random() > 0.65) {
    const maxFactor = age >= 14 ? 12 : age >= 12 ? 9 : 7;
    const a = randomInt(2, maxFactor);
    const b = randomInt(2, 9);
    return { text: `${a} × ${b}`, answer: a * b };
  }

  if (preset.threeTerms) {
    const a = randomInt(preset.minA, preset.maxA);
    const b = randomInt(preset.minB, preset.maxB);
    const c = Math.min(randomInt(1, Math.max(4, Math.floor(preset.maxB / 1.2))), a + b);
    return { text: `${a} + ${b} − ${c}`, answer: a + b - c };
  }

  const a = randomInt(preset.minA, preset.maxA);
  const b = randomInt(preset.minB, preset.maxB);
  if (preset.allowSub && a >= b && Math.random() > 0.45) {
    return { text: `${a} − ${b}`, answer: a - b };
  }
  return { text: `${a} + ${b}`, answer: a + b };
}

interface KeypadProps {
  onDigit: (d: string) => void;
  onBackspace: () => void;
  onSubmit: () => void;
}

function TouchKeypad({ onDigit, onBackspace, onSubmit }: KeypadProps) {
  return (
    <div dir="ltr" className="grid grid-cols-3 gap-2">
      {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((d) => (
        <button
          key={d}
          type="button"
          onClick={() => onDigit(d)}
          className="min-h-12 cursor-pointer rounded-xl bg-white/10 font-mono text-xl font-bold text-white transition-colors hover:bg-white/20 active:bg-white/30"
        >
          {d}
        </button>
      ))}
      <button
        type="button"
        onClick={onBackspace}
        aria-label="مسح رقم"
        className="flex min-h-12 cursor-pointer items-center justify-center rounded-xl bg-white/10 text-slate-200 transition-colors hover:bg-white/20"
      >
        <Delete className="h-5 w-5" aria-hidden="true" />
      </button>
      <button
        type="button"
        onClick={() => onDigit('0')}
        className="min-h-12 cursor-pointer rounded-xl bg-white/10 font-mono text-xl font-bold text-white transition-colors hover:bg-white/20 active:bg-white/30"
      >
        0
      </button>
      <button
        type="button"
        onClick={onSubmit}
        aria-label="تحقق من الإجابة"
        className="flex min-h-12 cursor-pointer items-center justify-center rounded-xl bg-emerald-600 text-white transition-colors hover:bg-emerald-500"
      >
        <Check className="h-6 w-6" aria-hidden="true" />
      </button>
    </div>
  );
}

const QUIZ_BEST_BY_AGE_KEY = 'supermind_quiz_best_by_age_v1';

export function SpeedTests({
  soundEnabled,
  selectedAge,
  onChangeAge,
  onRecordResult,
}: SpeedTestsProps) {
  const agePreset = getAgePreset(selectedAge);
  const [mode, setMode] = useState<TestMode>('flash');

  // Flash Anzan settings synced from selected age
  const [flashDigits, setFlashDigits] = useState<1 | 2 | 3>(agePreset.flash.digits);
  const [flashOps, setFlashOps] = useState<FlashOps>(agePreset.flash.ops);
  const [flashCount, setFlashCount] = useState<number>(agePreset.flash.count);
  const [flashSpeed, setFlashSpeed] = useState<number>(agePreset.flash.speedMs);
  const [useCustomFlashCap, setUseCustomFlashCap] = useState<boolean>(
    agePreset.flash.maxSingleValue < 9
  );

  // Flash Anzan runtime state
  const [flashPhase, setFlashPhase] = useState<FlashPhase>('idle');
  const [flashSequence, setFlashSequence] = useState<number[]>([]);
  const [flashAnswer, setFlashAnswer] = useState(0);
  const [flashDisplayVal, setFlashDisplayVal] = useState<string>('—');
  const [flashDisplaySign, setFlashDisplaySign] = useState<'neutral' | 'plus' | 'minus'>('neutral');
  const [flashStep, setFlashStep] = useState(0);
  const [flashInput, setFlashInput] = useState('');
  const [flashResult, setFlashResult] = useState<{ correct: boolean; userVal: number } | null>(null);
  const [flashStreak, setFlashStreak] = useState<number>(() =>
    readStorage<number>(STORAGE_KEYS.flashBest, 0)
  );

  // 60s Quiz state
  const [quizRunning, setQuizRunning] = useState(false);
  const [quizFinished, setQuizFinished] = useState(false);
  const [quizTimeLeft, setQuizTimeLeft] = useState(60);
  const [quizScore, setQuizScore] = useState(0);
  const [quizAttempts, setQuizAttempts] = useState(0);
  const [quizBestByAge, setQuizBestByAge] = useState<Record<number, number>>(() =>
    readStorage<Record<number, number>>(QUIZ_BEST_BY_AGE_KEY, {})
  );
  const [quizCurrent, setQuizCurrent] = useState<QuizQuestion | null>(null);
  const [quizInput, setQuizInput] = useState('');
  const [quizFeedback, setQuizFeedback] = useState<'none' | 'ok' | 'bad'>('none');

  const flashTimeoutRef = useRef<number | null>(null);
  const quizIntervalRef = useRef<number | null>(null);
  const quizScoreRef = useRef(0);
  const quizAttemptsRef = useRef(0);
  const selectedAgeRef = useRef(selectedAge);
  const onRecordResultRef = useRef(onRecordResult);
  const flashInputRef = useRef<HTMLInputElement>(null);
  const quizInputRef = useRef<HTMLInputElement>(null);

  selectedAgeRef.current = selectedAge;
  onRecordResultRef.current = onRecordResult;
  const currentAgeBest = quizBestByAge[selectedAge] ?? 0;

  const clearFlashTimer = useCallback(() => {
    if (flashTimeoutRef.current !== null) {
      window.clearTimeout(flashTimeoutRef.current);
      flashTimeoutRef.current = null;
    }
  }, []);

  const clearQuizTimer = useCallback(() => {
    if (quizIntervalRef.current !== null) {
      window.clearInterval(quizIntervalRef.current);
      quizIntervalRef.current = null;
    }
  }, []);

  // Automatically sync test configuration whenever selectedAge changes
  useEffect(() => {
    clearFlashTimer();
    clearQuizTimer();
    const preset = getAgePreset(selectedAge);
    setFlashDigits(preset.flash.digits);
    setFlashOps(preset.flash.ops);
    setFlashCount(preset.flash.count);
    setFlashSpeed(preset.flash.speedMs);
    setUseCustomFlashCap(preset.flash.maxSingleValue < 9);
    setFlashPhase('idle');
    setFlashDisplayVal('—');
    setFlashDisplaySign('neutral');
    setFlashStep(0);
    setFlashResult(null);
    setQuizRunning(false);
    setQuizFinished(false);
    setQuizCurrent(null);
    setQuizTimeLeft(60);
    setQuizFeedback('none');
  }, [selectedAge, clearFlashTimer, clearQuizTimer]);

  useEffect(() => {
    return () => {
      clearFlashTimer();
      clearQuizTimer();
    };
  }, [clearFlashTimer, clearQuizTimer]);

  const stopFlash = () => {
    clearFlashTimer();
    setFlashPhase('idle');
    setFlashDisplayVal('—');
    setFlashDisplaySign('neutral');
    setFlashStep(0);
  };

  const startFlash = () => {
    clearFlashTimer();
    const cap = useCustomFlashCap ? agePreset.flash.maxSingleValue : undefined;
    const { sequence, total } = generateFlashSequence(flashDigits, flashOps, flashCount, cap);
    setFlashSequence(sequence);
    setFlashAnswer(total);
    setFlashInput('');
    setFlashResult(null);
    setFlashStep(0);
    setFlashPhase('ready');
    setFlashDisplayVal('استعد');
    setFlashDisplaySign('neutral');

    let idx = 0;

    const showNext = () => {
      if (idx >= sequence.length) {
        setFlashPhase('answer');
        setFlashDisplayVal('؟');
        setFlashDisplaySign('neutral');
        setTimeout(() => flashInputRef.current?.focus(), 60);
        return;
      }

      setFlashDisplayVal('');
      setFlashDisplaySign('neutral');

      flashTimeoutRef.current = window.setTimeout(() => {
        const val = sequence[idx];
        const formatted = idx === 0 && val > 0 ? `${val}` : val > 0 ? `+${val}` : `${val}`;
        setFlashPhase('running');
        setFlashDisplayVal(formatted);
        setFlashDisplaySign(val >= 0 ? 'plus' : 'minus');
        setFlashStep(idx + 1);
        playTone(val >= 0 ? 590 : 410, soundEnabled, 0.06, 'triangle', 0.08);
        idx += 1;
        flashTimeoutRef.current = window.setTimeout(showNext, flashSpeed);
      }, 130);
    };

    flashTimeoutRef.current = window.setTimeout(showNext, 750);
  };

  const submitFlashAnswer = () => {
    if (flashPhase !== 'answer') return;
    const trimmed = flashInput.trim();
    if (trimmed === '') return;
    const userVal = Number.parseInt(trimmed, 10);
    if (Number.isNaN(userVal)) return;

    const correct = userVal === flashAnswer;
    setFlashResult({ correct, userVal });
    setFlashPhase('result');

    onRecordResult?.({
      kind: 'flash',
      age: selectedAge,
      score: correct ? 1 : 0,
      total: 1,
      accuracy: correct ? 100 : 0,
      detail: `${flashCount} أرقام · ${(flashSpeed / 1000).toFixed(2)} ث · ${flashOps === 'add' ? 'جمع' : 'جمع وطرح'}`,
    });

    if (correct) {
      playSuccessChime(soundEnabled);
      setFlashStreak((prev) => {
        const next = prev + 1;
        writeStorage(STORAGE_KEYS.flashBest, next);
        return next;
      });
    } else {
      playErrorTone(soundEnabled);
    }
  };

  const startQuiz = () => {
    clearQuizTimer();
    const ageAtStart = selectedAgeRef.current;
    quizScoreRef.current = 0;
    quizAttemptsRef.current = 0;
    setQuizScore(0);
    setQuizAttempts(0);
    setQuizTimeLeft(60);
    setQuizFinished(false);
    setQuizRunning(true);
    setQuizFeedback('none');
    setQuizInput('');
    setQuizCurrent(createAgeQuizQuestion(ageAtStart));
    setTimeout(() => quizInputRef.current?.focus(), 60);

    quizIntervalRef.current = window.setInterval(() => {
      setQuizTimeLeft((prev) => {
        if (prev <= 1) {
          clearQuizTimer();
          setQuizRunning(false);
          setQuizFinished(true);
          const finalScore = quizScoreRef.current;
          const finalAttempts = Math.max(quizAttemptsRef.current, finalScore);
          const accuracy = finalAttempts > 0 ? Math.round((finalScore / finalAttempts) * 100) : 0;
          if (finalAttempts > 0) {
            onRecordResultRef.current?.({
              kind: 'quiz',
              age: ageAtStart,
              score: finalScore,
              total: finalAttempts,
              accuracy,
              detail: `تحدي 60 ثانية · ${getAgePreset(ageAtStart).quiz.label}`,
            });
          }
          setQuizBestByAge((prevMap) => {
            const oldBest = prevMap[ageAtStart] ?? 0;
            if (finalScore > oldBest) {
              const updated = { ...prevMap, [ageAtStart]: finalScore };
              writeStorage(QUIZ_BEST_BY_AGE_KEY, updated);
              return updated;
            }
            return prevMap;
          });
          playSuccessChime(soundEnabled);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
  };

  const stopQuiz = () => {
    clearQuizTimer();
    setQuizRunning(false);
    setQuizFinished(false);
    setQuizCurrent(null);
    setQuizTimeLeft(60);
  };

  const submitQuizAnswer = () => {
    if (!quizRunning || !quizCurrent) return;
    const trimmed = quizInput.trim();
    if (trimmed === '') return;
    const val = Number.parseInt(trimmed, 10);
    if (Number.isNaN(val)) return;

    quizAttemptsRef.current += 1;
    setQuizAttempts(quizAttemptsRef.current);
    if (val === quizCurrent.answer) {
      quizScoreRef.current += 1;
      setQuizScore(quizScoreRef.current);
      setQuizFeedback('ok');
      playTone(760, soundEnabled, 0.08, 'sine', 0.08);
    } else {
      setQuizFeedback('bad');
      playErrorTone(soundEnabled);
    }

    setQuizInput('');
    setQuizCurrent(createAgeQuizQuestion(selectedAgeRef.current));
    quizInputRef.current?.focus();
  };

  const flashProgress =
    flashSequence.length > 0 ? Math.round((flashStep / flashSequence.length) * 100) : 0;

  const sequenceFormatted = flashSequence
    .map((v, idx) => (idx === 0 ? `${v}` : v > 0 ? `+${v}` : `${v}`))
    .join('  ');

  const quizAccuracy =
    quizAttempts > 0 ? Math.round((quizScore / quizAttempts) * 100) : 0;

  const activeStageAge = (age: number) => {
    if (age <= 5) return 4;
    if (age <= 7) return 6;
    if (age <= 10) return 8;
    if (age <= 13) return 11;
    return 14;
  };

  const currentStageKey = activeStageAge(selectedAge);

  return (
    <section id="tests" className="mx-auto max-w-6xl px-3 py-12 sm:px-6 sm:py-16">
      <div className="mx-auto mb-8 max-w-2xl text-center">
        <p className="mb-2 text-sm font-bold text-blue-800">تدريب الفلاش والسرعة حسب العمر</p>
        <h2 className="text-2xl font-extrabold tracking-tight text-slate-900 [text-wrap:balance] sm:text-3xl">
          اختبارات السرعة (سوبر مايند | Super Mind)
        </h2>
        <p className="mt-2.5 text-sm leading-relaxed text-slate-600 sm:text-base">
          اختر عمر الطالب من 4 إلى 16 سنة ليتم ضبط صعوبة الاختبارات وسرعتها تلقائياً بما يناسب
          مرحلته.
        </p>
      </div>

      {/* Age Selector Panel (4 to 16 years) */}
      <div className="mb-6 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:rounded-3xl sm:p-6">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex items-start gap-3">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-blue-900">
              <UserCheck className="h-5 w-5" aria-hidden="true" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                <h3 className="text-base font-extrabold text-slate-900">
                  عمر الطالب: {selectedAge} {selectedAge >= 4 && selectedAge <= 10 ? 'سنوات' : 'سنة'}
                </h3>
                <span aria-hidden="true" className="text-slate-300">·</span>
                <span className="text-sm font-bold text-amber-700">{agePreset.stageLabel}</span>
              </div>
              <p className="mt-0.5 text-xs leading-relaxed text-slate-600 sm:text-sm">
                {agePreset.description}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <label htmlFor="student-age-select" className="text-sm font-bold text-slate-700 whitespace-nowrap">
              حدد العمر:
            </label>
            <select
              id="student-age-select"
              value={selectedAge}
              onChange={(e) => onChangeAge(Number(e.target.value))}
              className="min-h-11 min-w-[130px] cursor-pointer rounded-xl border border-blue-200 bg-blue-50 px-3 text-sm font-extrabold text-blue-950 focus:border-blue-700"
            >
              {AGE_OPTIONS.map((age) => (
                <option key={age} value={age}>
                  {age} {age <= 10 ? 'سنوات' : 'سنة'}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Stage quick shortcuts */}
        <div className="mt-4 flex flex-wrap gap-2 border-t border-slate-100 pt-4">
          {STAGE_SHORTCUTS.map((stage) => {
            const isSelected = currentStageKey === stage.age;
            return (
              <button
                key={stage.label}
                type="button"
                onClick={() => onChangeAge(stage.age)}
                className={`min-h-9 cursor-pointer whitespace-nowrap rounded-xl border px-3 py-1.5 text-xs font-bold transition-colors sm:px-3.5 sm:text-sm ${
                  isSelected
                    ? 'border-blue-900 bg-blue-900 text-white'
                    : 'border-slate-200 bg-slate-50 text-slate-700 hover:border-blue-300 hover:bg-blue-50'
                }`}
              >
                {stage.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Mode Switcher */}
      <div className="mb-6 flex justify-center">
        <div
          role="tablist"
          aria-label="نوع اختبار السرعة"
          className="inline-flex flex-wrap justify-center gap-1.5 rounded-2xl border border-slate-200 bg-slate-100/90 p-1.5"
        >
          <button
            role="tab"
            type="button"
            aria-selected={mode === 'flash'}
            onClick={() => setMode('flash')}
            className={`inline-flex min-h-10 cursor-pointer items-center gap-2 whitespace-nowrap rounded-xl px-4 py-2 text-xs font-bold transition-colors sm:px-5 sm:text-sm ${
              mode === 'flash'
                ? 'bg-white text-blue-950 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Zap className="h-4 w-4" aria-hidden="true" />
            اختبار الفلاش (Flash Anzan)
          </button>
          <button
            role="tab"
            type="button"
            aria-selected={mode === 'quiz'}
            onClick={() => setMode('quiz')}
            className={`inline-flex min-h-10 cursor-pointer items-center gap-2 whitespace-nowrap rounded-xl px-4 py-2 text-xs font-bold transition-colors sm:px-5 sm:text-sm ${
              mode === 'quiz'
                ? 'bg-white text-blue-950 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Timer className="h-4 w-4" aria-hidden="true" />
            تحدي الدقيقة (60 ثانية)
          </button>
        </div>
      </div>

      {/* Flash Anzan Card */}
      {mode === 'flash' && (
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:rounded-3xl sm:p-8">
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-4">
            <div>
              <label
                htmlFor="flash-digits"
                className="mb-1.5 block text-xs font-bold text-slate-600"
              >
                عدد الخانات
              </label>
              <select
                id="flash-digits"
                value={flashDigits}
                disabled={flashPhase === 'ready' || flashPhase === 'running'}
                onChange={(e) => {
                  const next = Number(e.target.value) as 1 | 2 | 3;
                  setFlashDigits(next);
                  setUseCustomFlashCap(false);
                }}
                className="min-h-11 w-full rounded-xl border border-slate-300 bg-slate-50 px-2.5 text-xs font-semibold text-slate-800 disabled:opacity-60 sm:px-3 sm:text-sm"
              >
                <option value={1}>
                  {useCustomFlashCap && agePreset.flash.maxSingleValue < 9
                    ? `تمهيدي (1 – ${agePreset.flash.maxSingleValue})`
                    : 'آحاد (1 – 9)'}
                </option>
                <option value={2}>عشرات (10 – 99)</option>
                <option value={3}>مئات (100 – 999)</option>
              </select>
            </div>

            <div>
              <label
                htmlFor="flash-ops"
                className="mb-1.5 block text-xs font-bold text-slate-600"
              >
                نوع العمليات
              </label>
              <select
                id="flash-ops"
                value={flashOps}
                disabled={flashPhase === 'ready' || flashPhase === 'running'}
                onChange={(e) => setFlashOps(e.target.value as FlashOps)}
                className="min-h-11 w-full rounded-xl border border-slate-300 bg-slate-50 px-2.5 text-xs font-semibold text-slate-800 disabled:opacity-60 sm:px-3 sm:text-sm"
              >
                <option value="add">جمع فقط</option>
                <option value="add_sub">جمع وطرح</option>
              </select>
            </div>

            <div>
              <label
                htmlFor="flash-count"
                className="mb-1.5 block text-xs font-bold text-slate-600"
              >
                عدد الأرقام
              </label>
              <select
                id="flash-count"
                value={flashCount}
                disabled={flashPhase === 'ready' || flashPhase === 'running'}
                onChange={(e) => setFlashCount(Number(e.target.value))}
                className="min-h-11 w-full rounded-xl border border-slate-300 bg-slate-50 px-2.5 text-xs font-semibold text-slate-800 disabled:opacity-60 sm:px-3 sm:text-sm"
              >
                {[3, 4, 5, 6, 7, 8, 10].map((c) => (
                  <option key={c} value={c}>
                    {c} أرقام
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="flash-speed"
                className="mb-1.5 block text-xs font-bold text-slate-600"
              >
                سرعة العرض
              </label>
              <select
                id="flash-speed"
                value={flashSpeed}
                disabled={flashPhase === 'ready' || flashPhase === 'running'}
                onChange={(e) => setFlashSpeed(Number(e.target.value))}
                className="min-h-11 w-full rounded-xl border border-slate-300 bg-slate-50 px-2.5 text-xs font-semibold text-slate-800 disabled:opacity-60 sm:px-3 sm:text-sm"
              >
                {[
                  { ms: 1800, label: 'هادئ جداً (1.8 ث)' },
                  { ms: 1650, label: 'هادئ (1.65 ث)' },
                  { ms: 1450, label: 'بطيء (1.45 ث)' },
                  { ms: 1250, label: 'مريح (1.25 ث)' },
                  { ms: 1200, label: 'متوسط بطيء (1.2 ث)' },
                  { ms: 1000, label: 'متوسط (1 ث)' },
                  { ms: 850, label: 'نشيط (0.85 ث)' },
                  { ms: 700, label: 'سريع (0.7 ث)' },
                  { ms: 650, label: 'سريع جداً (0.65 ث)' },
                  { ms: 600, label: 'خارق (0.6 ث)' },
                  { ms: 380, label: 'بطولات (0.38 ث)' },
                ].map((opt) => (
                  <option key={opt.ms} value={opt.ms}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="my-5 flex flex-wrap items-center justify-center gap-3 sm:my-6">
            {flashPhase === 'ready' || flashPhase === 'running' ? (
              <button
                type="button"
                onClick={stopFlash}
                className="inline-flex min-h-12 cursor-pointer items-center gap-2 rounded-xl border border-slate-300 bg-white px-7 py-2.5 text-sm font-bold text-slate-800 transition-colors hover:bg-slate-50"
              >
                <Square className="h-4 w-4" aria-hidden="true" />
                إيقاف العرض
              </button>
            ) : (
              <button
                type="button"
                onClick={startFlash}
                className="inline-flex min-h-12 cursor-pointer items-center gap-2 rounded-xl bg-blue-900 px-8 py-2.5 text-sm font-bold text-white transition-colors hover:bg-blue-800"
              >
                <Play className="h-4 w-4" aria-hidden="true" />
                {flashPhase === 'result' ? 'جولة جديدة' : `ابدأ اختبار عمر ${selectedAge}`}
              </button>
            )}
          </div>

          {/* Dark high-contrast stage */}
          <div className="flex min-h-[270px] flex-col items-center justify-center rounded-2xl bg-gradient-to-b from-slate-900 to-slate-950 px-4 py-7 text-center text-white sm:min-h-[290px] sm:px-6 sm:py-8">
            <div className="mb-3 flex flex-wrap items-center justify-center gap-3 text-xs font-semibold text-slate-300">
              <span>
                {flashPhase === 'idle' && `جاهز لاختبار الفلاش المناسب لعمر ${selectedAge}`}
                {flashPhase === 'ready' && 'ركّز نظرك على الشاشة...'}
                {flashPhase === 'running' && `الرقم ${flashStep} من ${flashSequence.length}`}
                {flashPhase === 'answer' && 'انتهى العرض — اكتب الناتج النهائي'}
                {flashPhase === 'result' && 'نتيجة الجولة'}
              </span>
              <span aria-hidden="true" className="text-slate-600">·</span>
              <span className="inline-flex items-center gap-1.5 text-amber-300">
                <Trophy className="h-3.5 w-3.5" aria-hidden="true" />
                الإجابات الصحيحة: <strong className="font-mono tabular-nums">{flashStreak}</strong>
              </span>
            </div>

            <div
              dir="ltr"
              aria-live="assertive"
              className={`flex min-h-[96px] items-center justify-center font-mono text-6xl font-bold tracking-wider tabular-nums sm:min-h-[104px] sm:text-7xl ${
                flashDisplaySign === 'plus'
                  ? 'text-sky-300'
                  : flashDisplaySign === 'minus'
                    ? 'text-amber-400'
                    : 'text-white'
              }`}
            >
              {flashDisplayVal}
            </div>

            <div className="mt-4 h-2 w-full max-w-md overflow-hidden rounded-full bg-white/10">
              <div
                className="h-full bg-amber-400 transition-[width] duration-150"
                style={{ width: `${flashProgress}%` }}
              />
            </div>

            {flashPhase === 'answer' && (
              <div className="mt-6 w-full max-w-xs space-y-3">
                <input
                  ref={flashInputRef}
                  type="number"
                  inputMode="numeric"
                  value={flashInput}
                  onChange={(e) => setFlashInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') submitFlashAnswer();
                  }}
                  placeholder="اكتب الناتج"
                  dir="ltr"
                  aria-label="الناتج النهائي لاختبار الفلاش"
                  className="min-h-14 w-full rounded-xl border-2 border-amber-400 bg-white px-4 text-center font-mono text-2xl font-bold text-slate-950 tabular-nums"
                />
                <TouchKeypad
                  onDigit={(d) => setFlashInput((prev) => prev + d)}
                  onBackspace={() => setFlashInput((prev) => prev.slice(0, -1))}
                  onSubmit={submitFlashAnswer}
                />
                <button
                  type="button"
                  onClick={submitFlashAnswer}
                  className="min-h-12 w-full cursor-pointer rounded-xl bg-amber-500 px-4 text-sm font-bold text-slate-950 transition-colors hover:bg-amber-400"
                >
                  تحقق من الإجابة
                </button>
              </div>
            )}

            {flashPhase === 'result' && flashResult && (
              <div
                className={`mt-6 w-full max-w-md rounded-2xl border p-4 text-center ${
                  flashResult.correct
                    ? 'border-emerald-400/50 bg-emerald-950/60 text-emerald-100'
                    : 'border-rose-400/50 bg-rose-950/60 text-rose-100'
                }`}
              >
                <div className="flex items-center justify-center gap-2 text-base font-extrabold">
                  {flashResult.correct ? (
                    <>
                      <CheckCircle2 className="h-5 w-5 text-emerald-400" aria-hidden="true" />
                      <span>ممتاز! إجابة صحيحة</span>
                    </>
                  ) : (
                    <>
                      <XCircle className="h-5 w-5 text-rose-400" aria-hidden="true" />
                      <span>إجابة غير صحيحة — حاول مجدداً</span>
                    </>
                  )}
                </div>
                <p className="mt-2 text-sm">
                  الناتج الصحيح:{' '}
                  <strong className="font-mono text-lg text-amber-300 tabular-nums" dir="ltr">
                    {flashAnswer}
                  </strong>
                  {!flashResult.correct && (
                    <>
                      {' '}
                      · إجابتك:{' '}
                      <strong className="font-mono text-base tabular-nums" dir="ltr">
                        {flashResult.userVal}
                      </strong>
                    </>
                  )}
                </p>
                <p className="mt-2 font-mono text-xs text-slate-300 tabular-nums" dir="ltr">
                  {sequenceFormatted}
                </p>
              </div>
            )}
          </div>
        </div>
      )}

      {/* 60-Second Speed Quiz Card */}
      {mode === 'quiz' && (
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:rounded-3xl sm:p-8">
          <div className="mb-5 flex flex-wrap items-center justify-between gap-3 sm:mb-6">
            <div>
              <p className="text-xs font-bold text-slate-500">نوع مسائل السباق لعمر {selectedAge}</p>
              <p className="text-sm font-extrabold text-blue-950 sm:text-base">
                {agePreset.quiz.label}
              </p>
            </div>

            {quizRunning ? (
              <button
                type="button"
                onClick={stopQuiz}
                className="inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-xl border border-slate-300 bg-white px-6 text-sm font-bold text-slate-800 transition-colors hover:bg-slate-50"
              >
                <Square className="h-4 w-4" aria-hidden="true" />
                إنهاء السباق
              </button>
            ) : (
              <button
                type="button"
                onClick={startQuiz}
                className="inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-xl bg-amber-500 px-7 text-sm font-bold text-slate-950 transition-colors hover:bg-amber-400"
              >
                <Flag className="h-4 w-4" aria-hidden="true" />
                {quizFinished ? 'إعادة التحدي' : 'ابدأ تحدي 60 ثانية'}
              </button>
            )}
          </div>

          <div className="flex min-h-[270px] flex-col items-center justify-center rounded-2xl bg-gradient-to-b from-slate-900 to-slate-950 px-4 py-7 text-center text-white sm:min-h-[290px] sm:px-6 sm:py-8">
            <div className="mb-6 grid w-full max-w-lg grid-cols-3 gap-2 rounded-2xl border border-white/10 bg-white/[0.06] p-3 text-sm font-bold">
              <div>
                <div className="text-xs font-medium text-slate-300">الوقت</div>
                <div
                  className={`font-mono text-2xl tabular-nums ${
                    quizTimeLeft <= 10 && quizRunning ? 'text-rose-400' : 'text-white'
                  }`}
                >
                  {quizTimeLeft}ث
                </div>
              </div>
              <div className="border-x border-white/10">
                <div className="text-xs font-medium text-slate-300">النقاط</div>
                <div className="font-mono text-2xl text-emerald-300 tabular-nums">
                  {quizScore}
                </div>
              </div>
              <div>
                <div className="text-xs font-medium text-slate-300">أعلى لعمر {selectedAge}</div>
                <div className="font-mono text-2xl text-amber-300 tabular-nums">
                  {currentAgeBest}
                </div>
              </div>
            </div>

            {!quizRunning && !quizFinished && (
              <p className="text-2xl font-extrabold text-white sm:text-3xl">
                جاهز لسباق عمر {selectedAge}؟
              </p>
            )}

            {quizRunning && quizCurrent && (
              <>
                <div
                  dir="ltr"
                  className="mb-2 flex min-h-[72px] items-center justify-center font-mono text-4xl font-bold tracking-wide text-white tabular-nums sm:text-6xl"
                >
                  {quizCurrent.text}
                </div>

                <div className="mb-4 min-h-5 text-xs font-bold">
                  {quizFeedback === 'ok' && (
                    <span className="inline-flex items-center gap-1 text-emerald-400">
                      <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                      إجابة صحيحة
                    </span>
                  )}
                  {quizFeedback === 'bad' && (
                    <span className="inline-flex items-center gap-1 text-rose-400">
                      <XCircle className="h-3.5 w-3.5" aria-hidden="true" />
                      حاول في المسألة التالية
                    </span>
                  )}
                </div>

                <div className="w-full max-w-xs space-y-3">
                  <input
                    ref={quizInputRef}
                    type="number"
                    inputMode="numeric"
                    value={quizInput}
                    onChange={(e) => setQuizInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') submitQuizAnswer();
                    }}
                    placeholder="الناتج + Enter"
                    dir="ltr"
                    aria-label="إجابة المسألة"
                    className="min-h-14 w-full rounded-xl border-2 border-amber-400 bg-white px-4 text-center font-mono text-2xl font-bold text-slate-950 tabular-nums"
                  />
                  <TouchKeypad
                    onDigit={(d) => setQuizInput((prev) => prev + d)}
                    onBackspace={() => setQuizInput((prev) => prev.slice(0, -1))}
                    onSubmit={submitQuizAnswer}
                  />
                </div>
              </>
            )}

            {quizFinished && (
              <div className="w-full max-w-md rounded-2xl border border-emerald-400/50 bg-emerald-950/60 p-5 text-emerald-100">
                <div className="flex items-center justify-center gap-2 text-lg font-extrabold">
                  <Trophy className="h-5 w-5 text-amber-300" aria-hidden="true" />
                  <span>انتهى السباق!</span>
                </div>
                <p className="mt-2 text-sm leading-relaxed">
                  حققت <strong className="font-mono text-lg text-amber-300 tabular-nums">{quizScore}</strong>{' '}
                  إجابة صحيحة من أصل{' '}
                  <strong className="font-mono tabular-nums">{quizAttempts}</strong> محاولة
                  (دقة <strong className="font-mono tabular-nums">{quizAccuracy}%</strong>).
                </p>
              </div>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
