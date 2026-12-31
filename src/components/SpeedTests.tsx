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
  lockedMode?: TestMode;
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
  lockedMode,
}: SpeedTestsProps) {
  const agePreset = getAgePreset(selectedAge);
  const [mode, setMode] = useState<TestMode>(lockedMode ?? 'flash');

  useEffect(() => {
    if (lockedMode) setMode(lockedMode);
  }, [lockedMode]);

  // Flash Anzan settings synced from selected age
  const [flashDigits, setFlashDigits] = useState<1 | 2 | 3>(agePreset.flash.digits);
  const [flashOps, setFlashOps] = useState<FlashOps>(agePreset.flash.ops);
  const [flashCount, setFlashCount] = useState<number>(agePreset.flash.count);
  const [flashSpeed, setFlashSpeed] = useState<number>(agePreset.flash.speedMs);
  const [flashGap, setFlashGap] = useState<number>(160);
  const [useCustomFlashCap, setUseCustomFlashCap] = useState<boolean>(
    agePreset.flash.maxSingleValue < 9
  );

  // Flash Anzan runtime state
  const [flashLayout, setFlashLayout] = useState<'column' | 'flash'>('column');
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

  // Speed Quiz state
  const [quizDuration, setQuizDuration] = useState<number>(60);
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
    setQuizTimeLeft(quizDuration);
    setQuizFeedback('none');
  }, [selectedAge, quizDuration, clearFlashTimer, clearQuizTimer]);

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

  const runFlashSequence = (sequence: number[], total: number) => {
    clearFlashTimer();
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
      }, flashGap);
    };

    flashTimeoutRef.current = window.setTimeout(showNext, 650);
  };

  const startFlash = () => {
    const cap = useCustomFlashCap ? agePreset.flash.maxSingleValue : undefined;
    const { sequence, total } = generateFlashSequence(flashDigits, flashOps, flashCount, cap);
    runFlashSequence(sequence, total);
  };

  const replayFlash = () => {
    if (flashSequence.length === 0) return;
    runFlashSequence(flashSequence, flashAnswer);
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
    const dur = quizDuration;
    quizScoreRef.current = 0;
    quizAttemptsRef.current = 0;
    setQuizScore(0);
    setQuizAttempts(0);
    setQuizTimeLeft(dur);
    setQuizFinished(false);
    setQuizRunning(true);
    setQuizFeedback('none');
    setQuizInput('');
    setQuizCurrent(createAgeQuizQuestion(ageAtStart));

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
              detail: `تحدي ${dur} ثانية · ${getAgePreset(ageAtStart).quiz.label}`,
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
    setQuizTimeLeft(quizDuration);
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
  };

  // Allow desktop physical keyboard typing without triggering mobile virtual keyboard
  useEffect(() => {
    const activeFlashAnswer = mode === 'flash' && flashPhase === 'answer';
    const activeQuiz = mode === 'quiz' && quizRunning;
    if (!activeFlashAnswer && !activeQuiz) return;

    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT')
      ) {
        if (!target.hasAttribute('data-exam-display')) return;
      }
      if (/^[0-9]$/.test(e.key)) {
        if (activeFlashAnswer) {
          setFlashInput((p) => (p.length < 10 ? p + e.key : p));
        } else {
          setQuizInput((p) => (p.length < 10 ? p + e.key : p));
        }
      } else if (e.key === 'Backspace') {
        if (activeFlashAnswer) {
          setFlashInput((p) => p.slice(0, -1));
        } else {
          setQuizInput((p) => p.slice(0, -1));
        }
      } else if (e.key === 'Enter') {
        e.preventDefault();
        if (activeFlashAnswer) {
          submitFlashAnswer();
        } else {
          submitQuizAnswer();
        }
      }
    };

    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const flashProgress =
    flashSequence.length > 0 ? Math.round((flashStep / flashSequence.length) * 100) : 0;

  const formatSignedRow = (v: number, idx: number) =>
    idx === 0 && v >= 0 ? `${v}` : v > 0 ? `+${v}` : `−${Math.abs(v)}`;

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
    <section
      id="tests"
      className={lockedMode ? 'mx-auto max-w-6xl' : 'mx-auto max-w-6xl px-3 py-12 sm:px-6 sm:py-16'}
    >
      {!lockedMode && (
        <div className="mx-auto mb-8 max-w-2xl text-center">
          <p className="mb-2 text-sm font-bold text-blue-800">تدريب الفلاش والسرعة حسب العمر</p>
          <h2 className="text-2xl font-extrabold tracking-tight text-slate-900 [text-wrap:balance] sm:text-3xl">
            اختبارات السرعة (Super Mind)
          </h2>
          <p className="mt-2.5 text-sm leading-relaxed text-slate-600 sm:text-base">
            اختر عمر الطالب من 4 إلى 16 سنة ليتم ضبط صعوبة الاختبارات وسرعتها تلقائياً بما يناسب
            مرحلته.
          </p>
        </div>
      )}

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

      {/* Mode Switcher (hidden when embedded in TestsHub with a dedicated icon tab) */}
      {!lockedMode && (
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
              تحدي السرعة ({quizDuration} ثانية)
            </button>
          </div>
        </div>
      )}

      {/* Flash Anzan Card */}
      {mode === 'flash' && (
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:rounded-3xl sm:p-8">
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-3 lg:gap-4">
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

            <div className="col-span-2 lg:col-span-1">
              <label
                htmlFor="flash-count"
                className="mb-1.5 flex items-center justify-between text-xs font-bold text-slate-600"
              >
                <span>عدد الأرقام في الجولة</span>
                <span className="font-mono text-blue-900 tabular-nums">{flashCount} أرقام</span>
              </label>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={flashPhase === 'ready' || flashPhase === 'running' || flashCount <= 2}
                  onClick={() => setFlashCount((c) => Math.max(2, c - 1))}
                  className="min-h-11 w-11 cursor-pointer rounded-xl border border-slate-300 bg-slate-50 font-mono text-lg font-bold text-slate-800 hover:bg-slate-100 disabled:opacity-50"
                >
                  −
                </button>
                <input
                  id="flash-count"
                  type="number"
                  min={2}
                  max={25}
                  disabled={flashPhase === 'ready' || flashPhase === 'running'}
                  value={flashCount}
                  onChange={(e) =>
                    setFlashCount(Math.max(2, Math.min(25, Number(e.target.value) || 2)))
                  }
                  dir="ltr"
                  className="min-h-11 w-full rounded-xl border border-slate-300 bg-slate-50 text-center font-mono text-sm font-bold text-slate-900 tabular-nums disabled:opacity-60"
                />
                <button
                  type="button"
                  disabled={flashPhase === 'ready' || flashPhase === 'running' || flashCount >= 25}
                  onClick={() => setFlashCount((c) => Math.min(25, c + 1))}
                  className="min-h-11 w-11 cursor-pointer rounded-xl border border-slate-300 bg-slate-50 font-mono text-lg font-bold text-slate-800 hover:bg-slate-100 disabled:opacity-50"
                >
                  +
                </button>
              </div>
            </div>
          </div>

          {/* Fine-grained Speed & Gap Timing Panel */}
          <div className="mt-4 rounded-2xl border border-blue-100 bg-blue-50/50 p-4">
            <div className="grid gap-4 md:grid-cols-2">
              <div>
                <div className="mb-1.5 flex items-center justify-between text-xs font-bold">
                  <label htmlFor="flash-speed-slider" className="text-slate-700">
                    مدة عرض كل رقم (السرعة)
                  </label>
                  <span className="font-mono text-sm text-blue-950 tabular-nums" dir="ltr">
                    {(flashSpeed / 1000).toFixed(2)} s
                  </span>
                </div>
                <input
                  id="flash-speed-slider"
                  type="range"
                  min={200}
                  max={3000}
                  step={50}
                  disabled={flashPhase === 'ready' || flashPhase === 'running'}
                  value={flashSpeed}
                  onChange={(e) => setFlashSpeed(Number(e.target.value))}
                  className="h-2.5 w-full cursor-pointer accent-blue-900 disabled:opacity-60"
                />
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {[
                    { ms: 2000, label: 'هادئ 2ث' },
                    { ms: 1200, label: 'مريح 1.2ث' },
                    { ms: 800, label: 'متوسط 0.8ث' },
                    { ms: 500, label: 'سريع 0.5ث' },
                    { ms: 250, label: 'بطولات 0.25ث' },
                  ].map((p) => (
                    <button
                      key={p.ms}
                      type="button"
                      disabled={flashPhase === 'ready' || flashPhase === 'running'}
                      onClick={() => setFlashSpeed(p.ms)}
                      className={`min-h-8 cursor-pointer rounded-lg border px-2.5 text-[11px] font-bold transition-colors disabled:opacity-50 ${
                        flashSpeed === p.ms
                          ? 'border-blue-900 bg-blue-900 text-white'
                          : 'border-slate-200 bg-white text-slate-700 hover:bg-blue-50'
                      }`}
                    >
                      {p.label}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <div className="mb-1.5 flex items-center justify-between text-xs font-bold">
                  <label htmlFor="flash-gap-slider" className="text-slate-700">
                    الفاصل بين الأرقام المتتالية
                  </label>
                  <span className="font-mono text-sm text-amber-800 tabular-nums" dir="ltr">
                    {(flashGap / 1000).toFixed(2)} s
                  </span>
                </div>
                <input
                  id="flash-gap-slider"
                  type="range"
                  min={80}
                  max={600}
                  step={20}
                  disabled={flashPhase === 'ready' || flashPhase === 'running'}
                  value={flashGap}
                  onChange={(e) => setFlashGap(Number(e.target.value))}
                  className="h-2.5 w-full cursor-pointer accent-amber-500 disabled:opacity-60"
                />
                <p className="mt-2.5 text-xs font-bold text-slate-600">
                  الزمن الكلي للجولة:{' '}
                  <span className="font-mono text-blue-950 tabular-nums" dir="ltr">
                    {((flashCount * (flashSpeed + flashGap)) / 1000).toFixed(1)} s
                  </span>{' '}
                  · {flashSpeed <= 450 ? 'سرعة فائقة' : flashSpeed <= 850 ? 'سرعة متوسطة' : 'سرعة مريحة للتدريب'}
                </p>
              </div>
            </div>

            {/* Display Layout Toggle: Vertical Stacked Column vs Sequential Flash */}
            <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-blue-200/70 pt-3">
              <span className="text-xs font-bold text-slate-700">طريقة عرض السؤال على الشاشة:</span>
              <div className="inline-flex gap-1.5 rounded-xl bg-white p-1 border border-slate-200">
                <button
                  type="button"
                  disabled={flashPhase === 'ready' || flashPhase === 'running'}
                  onClick={() => setFlashLayout('column')}
                  className={`min-h-8 cursor-pointer rounded-lg px-3 text-xs font-bold transition-colors disabled:opacity-50 ${
                    flashLayout === 'column'
                      ? 'bg-blue-900 text-white'
                      : 'text-slate-600 hover:bg-slate-100'
                  }`}
                >
                  تحت بعض (عمودي)
                </button>
                <button
                  type="button"
                  disabled={flashPhase === 'ready' || flashPhase === 'running'}
                  onClick={() => setFlashLayout('flash')}
                  className={`min-h-8 cursor-pointer rounded-lg px-3 text-xs font-bold transition-colors disabled:opacity-50 ${
                    flashLayout === 'flash'
                      ? 'bg-blue-900 text-white'
                      : 'text-slate-600 hover:bg-slate-100'
                  }`}
                >
                  فلاش متتالي
                </button>
              </div>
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
              <>
                <button
                  type="button"
                  onClick={startFlash}
                  className="inline-flex min-h-12 cursor-pointer items-center gap-2 rounded-xl bg-blue-900 px-8 py-2.5 text-sm font-bold text-white transition-colors hover:bg-blue-800"
                >
                  <Play className="h-4 w-4" aria-hidden="true" />
                  {flashPhase === 'result' ? 'جولة جديدة' : `ابدأ اختبار عمر ${selectedAge}`}
                </button>
                {flashPhase === 'result' && flashSequence.length > 0 && (
                  <button
                    type="button"
                    onClick={replayFlash}
                    className="inline-flex min-h-12 cursor-pointer items-center gap-2 rounded-xl border border-amber-300 bg-amber-50 px-5 py-2.5 text-sm font-bold text-amber-950 transition-colors hover:bg-amber-100"
                  >
                    إعادة نفس الأرقام
                  </button>
                )}
              </>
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

            {/* Stage display: Vertical stacked column OR classic sequential flash */}
            {flashLayout === 'column' && (flashPhase === 'running' || flashPhase === 'answer') ? (
              <div
                dir="ltr"
                aria-live="polite"
                className="my-2 inline-flex min-w-[140px] flex-col items-end rounded-2xl border border-white/15 bg-white/[0.05] px-6 py-4 font-mono tabular-nums"
              >
                {flashSequence.slice(0, flashStep).map((val, idx) => (
                  <div
                    key={idx}
                    className={`w-full text-right text-3xl font-extrabold leading-snug tracking-wide sm:text-4xl ${
                      val < 0 ? 'text-amber-300' : 'text-sky-200'
                    }`}
                  >
                    {formatSignedRow(val, idx)}
                  </div>
                ))}
                {flashPhase === 'answer' && (
                  <div className="mt-2 w-full border-t-2 border-amber-400 pt-2 text-right text-3xl font-extrabold text-amber-300 sm:text-4xl">
                    = ؟
                  </div>
                )}
              </div>
            ) : (
              <div
                dir="ltr"
                aria-live="assertive"
                className={`flex min-h-[88px] items-center justify-center font-mono text-6xl font-bold tracking-wider tabular-nums sm:min-h-[104px] sm:text-7xl ${
                  flashDisplaySign === 'plus'
                    ? 'text-sky-300'
                    : flashDisplaySign === 'minus'
                      ? 'text-amber-400'
                      : 'text-white'
                }`}
              >
                {flashDisplayVal}
              </div>
            )}

            <div className="mt-4 h-2 w-full max-w-md overflow-hidden rounded-full bg-white/10">
              <div
                className="h-full bg-amber-400 transition-[width] duration-150"
                style={{ width: `${flashProgress}%` }}
              />
            </div>

            {flashPhase === 'answer' && (
              <div className="mt-5 w-full max-w-xs space-y-3">
                <input
                  data-exam-display="true"
                  type="text"
                  readOnly
                  inputMode="none"
                  tabIndex={-1}
                  value={flashInput}
                  placeholder="استخدم لوحة الأرقام"
                  dir="ltr"
                  aria-label="الناتج النهائي لاختبار الفلاش"
                  className="min-h-13 w-full cursor-default select-none rounded-xl border-2 border-amber-400 bg-white px-4 text-center font-mono text-2xl font-bold text-slate-950 caret-transparent tabular-nums"
                />
                <TouchKeypad
                  onDigit={(d) => setFlashInput((prev) => (prev.length < 10 ? prev + d : prev))}
                  onBackspace={() => setFlashInput((prev) => prev.slice(0, -1))}
                  onSubmit={submitFlashAnswer}
                />
                <button
                  type="button"
                  onClick={submitFlashAnswer}
                  className="min-h-11 w-full cursor-pointer rounded-xl bg-amber-500 px-4 text-sm font-bold text-slate-950 transition-colors hover:bg-amber-400"
                >
                  تحقق من الإجابة
                </button>
              </div>
            )}

            {flashPhase === 'result' && flashResult && (
              <div
                className={`mt-5 w-full max-w-md rounded-2xl border p-4 text-center ${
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

                {/* Vertical stacked review of the sequence */}
                <div
                  dir="ltr"
                  className="mx-auto mt-3 inline-flex min-w-[130px] flex-col items-end rounded-xl bg-slate-950/50 px-5 py-3 font-mono tabular-nums"
                >
                  {flashSequence.map((val, idx) => (
                    <div
                      key={idx}
                      className={`text-lg font-bold leading-snug ${
                        val < 0 ? 'text-amber-300' : 'text-sky-200'
                      }`}
                    >
                      {formatSignedRow(val, idx)}
                    </div>
                  ))}
                  <div className="mt-1.5 w-full border-t-2 border-amber-400 pt-1.5 text-right text-xl font-extrabold text-amber-300">
                    {flashAnswer}
                  </div>
                </div>

                {!flashResult.correct && (
                  <p className="mt-2.5 text-xs font-bold text-rose-200">
                    إجابتك:{' '}
                    <strong className="font-mono text-sm tabular-nums" dir="ltr">
                      {flashResult.userVal}
                    </strong>
                  </p>
                )}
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
              <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
                <span className="text-xs font-bold text-slate-500">مدة التحدي:</span>
                {[30, 60, 90, 120, 180].map((sec) => (
                  <button
                    key={sec}
                    type="button"
                    disabled={quizRunning}
                    onClick={() => {
                      setQuizDuration(sec);
                      setQuizTimeLeft(sec);
                      setQuizFinished(false);
                    }}
                    className={`min-h-8 cursor-pointer rounded-lg border px-2.5 text-xs font-bold transition-colors disabled:opacity-50 ${
                      quizDuration === sec
                        ? 'border-blue-900 bg-blue-900 text-white'
                        : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    {sec >= 60 && sec % 60 === 0 ? `${sec / 60} د` : `${sec} ث`}
                  </button>
                ))}
              </div>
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
                {quizFinished ? 'إعادة التحدي' : `ابدأ تحدي ${quizDuration} ثانية`}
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
                    data-exam-display="true"
                    type="text"
                    readOnly
                    inputMode="none"
                    tabIndex={-1}
                    value={quizInput}
                    placeholder="استخدم لوحة الأرقام"
                    dir="ltr"
                    aria-label="إجابة المسألة"
                    className="min-h-13 w-full cursor-default select-none rounded-xl border-2 border-amber-400 bg-white px-4 text-center font-mono text-2xl font-bold text-slate-950 caret-transparent tabular-nums"
                  />
                  <TouchKeypad
                    onDigit={(d) => setQuizInput((prev) => (prev.length < 10 ? prev + d : prev))}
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
