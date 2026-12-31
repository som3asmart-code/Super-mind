import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  CheckCircle2,
  Clock,
  Delete,
  LogOut,
  Play,
  RotateCcw,
  Send,
  Sparkles,
  Square,
  TrendingUp,
  Trophy,
  XCircle,
} from 'lucide-react';
import { isExamSuitableForAge } from '../data/ageGroups';
import {
  ALL_OPERATIONS,
  AuthSessionUser,
  MathOperation,
  OPERATION_META,
  TimedExamConfig,
} from '../types/exams';
import { EvaluationRecord } from '../types/evaluation';
import { CertificateRecord } from '../types/platform';
import { api } from '../utils/api';
import {
  GeneratedQuestion,
  evaluateStudentPerformance,
  formatTimerMMSS,
  generateAdaptiveQuestion,
  generateTimedQuestion,
  getAgeBaseTier,
} from '../utils/examGenerator';
import { playErrorTone, playSuccessChime, playTone } from '../utils/sound';
import { LandscapeCertificate } from './LandscapeCertificate';
import { StudentLoginCard } from './StudentLoginCard';

interface TimedExamRunnerProps {
  exams: TimedExamConfig[];
  requireStudentLogin: boolean;
  sessionUser: AuthSessionUser | null;
  selectedAge: number;
  soundEnabled: boolean;
  onLoginSuccess: (user: AuthSessionUser) => void;
  onLogout: () => void;
  onRecordEvaluation: (record: Omit<EvaluationRecord, 'id' | 'createdAt'>) => void;
}

type RunnerMode = 'adaptive' | 'owner';

const DIFF_LABELS = {
  easy: 'سهل',
  medium: 'متوسط',
  hard: 'متقدم',
} as const;

const ADAPTIVE_TOTAL_QUESTIONS = 10;
const ADAPTIVE_DURATION_SECONDS = 300;

function getDefaultOpsForAge(age: number): MathOperation[] {
  if (age <= 5) return ['add'];
  if (age <= 7) return ['add', 'sub'];
  if (age <= 10) return ['add', 'sub', 'mul', 'div'];
  if (age <= 13) return ['add', 'sub', 'mul', 'div', 'pow2', 'sqrt'];
  return ['add', 'sub', 'mul', 'div', 'pow2', 'sqrt', 'pow3', 'cbrt'];
}

export function TimedExamRunner({
  exams,
  requireStudentLogin,
  sessionUser,
  selectedAge,
  soundEnabled,
  onLoginSuccess,
  onLogout,
  onRecordEvaluation,
}: TimedExamRunnerProps) {
  const effectiveAge =
    sessionUser?.role === 'student' && sessionUser.age ? sessionUser.age : selectedAge;

  const [runnerMode, setRunnerMode] = useState<RunnerMode>('adaptive');
  const [selectedOps, setSelectedOps] = useState<MathOperation[]>(() =>
    getDefaultOpsForAge(effectiveAge)
  );
  const [selectedExamId, setSelectedExamId] = useState<string>(exams[0]?.id || '');
  const [showAllExams, setShowAllExams] = useState(false);

  const [phase, setPhase] = useState<'idle' | 'running' | 'done'>('idle');
  const [timeLeft, setTimeLeft] = useState(0);
  const [currentQ, setCurrentQ] = useState<GeneratedQuestion | null>(null);
  const [currentLevel, setCurrentLevel] = useState<number>(() => getAgeBaseTier(effectiveAge));
  const [inputVal, setInputVal] = useState('');
  const [score, setScore] = useState(0);
  const [answered, setAnswered] = useState(0);
  const [feedback, setFeedback] = useState<'none' | 'ok' | 'bad'>('none');
  const [saveError, setSaveError] = useState('');
  const [submittingResult, setSubmittingResult] = useState(false);
  const [sentToOwner, setSentToOwner] = useState(false);
  const [issuedCert, setIssuedCert] = useState<CertificateRecord | null>(null);
  const [evalResult, setEvalResult] = useState<{
    accuracy: number;
    rating: string;
    summary: string;
    earnsCertificate: boolean;
  } | null>(null);

  const timerRef = useRef<number | null>(null);
  const startedAtRef = useRef<number>(0);
  const scoreRef = useRef(0);
  const answeredRef = useRef(0);
  const maxLevelRef = useRef(getAgeBaseTier(effectiveAge));
  const activeRunRef = useRef<{
    id: string;
    title: string;
    operations: MathOperation[];
    durationSeconds: number;
    questionCount: number;
    difficulty: 'easy' | 'medium' | 'hard';
    isAdaptive: boolean;
  } | null>(null);
  const finalizedRef = useRef(false);

  useEffect(() => {
    setSelectedOps(getDefaultOpsForAge(effectiveAge));
  }, [effectiveAge]);

  const ageSuitableExams = useMemo(
    () => exams.filter((e) => isExamSuitableForAge(e.operations, e.difficulty, effectiveAge)),
    [exams, effectiveAge]
  );
  const visibleExams =
    showAllExams || ageSuitableExams.length === 0 ? exams : ageSuitableExams;

  useEffect(() => {
    if (!visibleExams.some((e) => e.id === selectedExamId)) {
      setSelectedExamId(visibleExams[0]?.id || '');
    }
  }, [visibleExams, selectedExamId]);

  const activeExam = visibleExams.find((e) => e.id === selectedExamId) || visibleExams[0] || null;

  const stopTimer = useCallback(() => {
    if (timerRef.current !== null) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  useEffect(() => {
    return () => stopTimer();
  }, [stopTimer]);

  const toggleOperation = (op: MathOperation) => {
    setSelectedOps((prev) => {
      if (prev.includes(op)) {
        if (prev.length === 1) return prev; // Keep at least one operation active
        return prev.filter((item) => item !== op);
      }
      return [...prev, op];
    });
  };

  const finishExam = useCallback(
    async (finalScore: number, finalAnswered: number) => {
      if (finalizedRef.current) return;
      finalizedRef.current = true;
      stopTimer();
      setPhase('done');
      setCurrentQ(null);
      playSuccessChime(soundEnabled);

      const run = activeRunRef.current;
      if (!run) return;

      const elapsed = Math.min(
        run.durationSeconds,
        Math.max(1, Math.round((Date.now() - startedAtRef.current) / 1000))
      );
      const localEval = evaluateStudentPerformance(
        effectiveAge,
        finalScore,
        finalAnswered,
        maxLevelRef.current
      );
      setEvalResult(localEval);

      onRecordEvaluation({
        kind: 'quiz',
        age: effectiveAge,
        score: finalScore,
        total: Math.max(finalAnswered, 1),
        accuracy: localEval.accuracy,
        detail: `${run.title} · ${localEval.rating}`,
      });

      setSaveError('');
      setSentToOwner(false);
      setIssuedCert(null);
      setSubmittingResult(true);

      try {
        const res = await api.submitAttempt({
          examId: run.id,
          examTitle: run.title,
          operations: run.operations,
          totalQuestions: run.questionCount,
          maxLevelReached: maxLevelRef.current,
          score: finalScore,
          answered: finalAnswered,
          timeSpentSeconds: elapsed,
          age: effectiveAge,
        });
        setEvalResult(res.evaluation);
        setSentToOwner(res.sentToOwner);
        setIssuedCert(res.certificate);
      } catch (err) {
        setSaveError(
          err instanceof Error ? err.message : 'تعذر إرسال النتيجة إلى المدير.'
        );
      } finally {
        setSubmittingResult(false);
      }
    },
    [stopTimer, soundEnabled, onRecordEvaluation, effectiveAge]
  );

  const startAdaptiveExam = () => {
    stopTimer();
    const ops: MathOperation[] =
      selectedOps.length > 0 ? selectedOps : ['add', 'sub'];
    const opsTitle = ops.map((o) => OPERATION_META[o].label).join(' و');
    const run = {
      id: 'adaptive-10',
      title: `تقييم 10 أسئلة (${opsTitle})`,
      operations: ops,
      durationSeconds: ADAPTIVE_DURATION_SECONDS,
      questionCount: ADAPTIVE_TOTAL_QUESTIONS,
      difficulty: 'medium' as const,
      isAdaptive: true,
    };

    finalizedRef.current = false;
    activeRunRef.current = run;
    scoreRef.current = 0;
    answeredRef.current = 0;
    const baseLevel = getAgeBaseTier(effectiveAge);
    maxLevelRef.current = baseLevel;
    startedAtRef.current = Date.now();

    const firstQ = generateAdaptiveQuestion(ops, effectiveAge, 0, 0);
    maxLevelRef.current = firstQ.level;
    setCurrentLevel(firstQ.level);
    setCurrentQ(firstQ);
    setScore(0);
    setAnswered(0);
    setInputVal('');
    setFeedback('none');
    setSaveError('');
    setSentToOwner(false);
    setIssuedCert(null);
    setEvalResult(null);
    setTimeLeft(run.durationSeconds);
    setPhase('running');

    timerRef.current = window.setInterval(() => {
      setTimeLeft((prev) => {
        if (prev <= 1) {
          void finishExam(scoreRef.current, answeredRef.current);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
  };

  const startOwnerExam = (exam: TimedExamConfig) => {
    stopTimer();
    const run = {
      id: exam.id,
      title: exam.title,
      operations: exam.operations,
      durationSeconds: exam.durationSeconds,
      questionCount: exam.questionCount,
      difficulty: exam.difficulty,
      isAdaptive: false,
    };

    finalizedRef.current = false;
    activeRunRef.current = run;
    scoreRef.current = 0;
    answeredRef.current = 0;
    maxLevelRef.current = exam.difficulty === 'easy' ? 3 : exam.difficulty === 'medium' ? 6 : 9;
    startedAtRef.current = Date.now();

    setCurrentLevel(maxLevelRef.current);
    setScore(0);
    setAnswered(0);
    setInputVal('');
    setFeedback('none');
    setSaveError('');
    setSentToOwner(false);
    setIssuedCert(null);
    setEvalResult(null);
    setTimeLeft(exam.durationSeconds);
    setCurrentQ(generateTimedQuestion(exam.operations, exam.difficulty));
    setPhase('running');

    timerRef.current = window.setInterval(() => {
      setTimeLeft((prev) => {
        if (prev <= 1) {
          void finishExam(scoreRef.current, answeredRef.current);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
  };

  const submitAnswer = () => {
    if (phase !== 'running' || !currentQ || !activeRunRef.current) return;
    const trimmed = inputVal.trim();
    if (trimmed === '') return;
    const num = Number.parseInt(trimmed, 10);
    if (Number.isNaN(num)) return;

    const ok = num === currentQ.answer;
    answeredRef.current += 1;
    if (ok) {
      scoreRef.current += 1;
      setScore(scoreRef.current);
      setFeedback('ok');
      playTone(760, soundEnabled, 0.07, 'sine', 0.08);
    } else {
      setFeedback('bad');
      playErrorTone(soundEnabled);
    }
    setAnswered(answeredRef.current);
    setInputVal('');

    const run = activeRunRef.current;
    if (run.questionCount > 0 && answeredRef.current >= run.questionCount) {
      void finishExam(scoreRef.current, answeredRef.current);
      return;
    }

    if (run.isAdaptive) {
      const nextQ = generateAdaptiveQuestion(
        run.operations,
        effectiveAge,
        answeredRef.current,
        scoreRef.current
      );
      if (nextQ.level > maxLevelRef.current) {
        maxLevelRef.current = nextQ.level;
      }
      setCurrentLevel(nextQ.level);
      setCurrentQ(nextQ);
    } else {
      setCurrentQ(generateTimedQuestion(run.operations, run.difficulty));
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
        submitAnswer();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  if (requireStudentLogin && !sessionUser) {
    return (
      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:rounded-3xl sm:p-10">
        <StudentLoginCard
          title="تسجيل دخول الطالب لبدء الاختبار"
          onSuccess={onLoginSuccess}
        />
      </div>
    );
  }

  const accuracy = answered > 0 ? Math.round((score / answered) * 100) : 0;
  const activeRun = activeRunRef.current;

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:rounded-3xl sm:p-7">
      {/* Signed-in student bar */}
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3.5">
        <div className="flex flex-wrap items-center gap-2 text-xs font-bold text-slate-800 sm:text-sm">
          {sessionUser ? (
            <>
              <span>{sessionUser.displayName}</span>
              <span aria-hidden="true" className="text-slate-300">·</span>
              <span className="rounded-lg bg-blue-50 px-2 py-0.5 text-xs text-blue-900">
                عمر {effectiveAge} {effectiveAge <= 10 ? 'سنوات' : 'سنة'}
              </span>
            </>
          ) : (
            <span className="text-slate-600">نظام الاختبارات والتقييم الذكي</span>
          )}
        </div>

        <div className="flex items-center gap-2">
          {phase !== 'running' && exams.length > 0 && (
            <div className="inline-flex rounded-xl border border-slate-200 bg-slate-100 p-1 text-xs font-bold">
              <button
                type="button"
                onClick={() => {
                  setRunnerMode('adaptive');
                  setPhase('idle');
                }}
                className={`cursor-pointer rounded-lg px-3 py-1.5 transition-colors ${
                  runnerMode === 'adaptive'
                    ? 'bg-white text-blue-950 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                10 أسئلة تصاعدي
              </button>
              <button
                type="button"
                onClick={() => {
                  setRunnerMode('owner');
                  setPhase('idle');
                }}
                className={`cursor-pointer rounded-lg px-3 py-1.5 transition-colors ${
                  runnerMode === 'owner'
                    ? 'bg-white text-blue-950 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                اختبارات المدير ({exams.length})
              </button>
            </div>
          )}

          {sessionUser && (
            <button
              type="button"
              onClick={() => {
                stopTimer();
                setPhase('idle');
                onLogout();
              }}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-bold text-slate-600 hover:bg-slate-50"
            >
              <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
              خروج
            </button>
          )}
        </div>
      </div>

      {/* Mode 1: Adaptive 10-question Operation Selector */}
      {phase === 'idle' && runnerMode === 'adaptive' && (
        <div className="mb-5 space-y-4">
          <div className="rounded-2xl border border-blue-100 bg-blue-50/60 p-4">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="flex items-center gap-1.5 text-sm font-extrabold text-blue-950 sm:text-base">
                  <Sparkles className="h-4 w-4 text-amber-600" aria-hidden="true" />
                  اختر نوع العمليات الحسابية (10 أسئلة تصاعدية)
                </h3>
                <p className="mt-0.5 text-xs font-semibold text-slate-600">
                  تبدأ الأسئلة بمستوى عمرك ({effectiveAge} {effectiveAge <= 10 ? 'سنوات' : 'سنة'}) وتزداد صعوبتها تصاعدياً، وتُرسل النتيجة تلقائياً للمدير مع شهادة تقدير بالعرض عند التفوق فوق 50%.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedOps([...ALL_OPERATIONS])}
                className="cursor-pointer rounded-lg border border-blue-200 bg-white px-2.5 py-1 text-[11px] font-bold text-blue-900 hover:bg-blue-100"
              >
                اختيار الكل
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {ALL_OPERATIONS.map((op) => {
                const active = selectedOps.includes(op);
                return (
                  <button
                    key={op}
                    type="button"
                    aria-pressed={active}
                    onClick={() => toggleOperation(op)}
                    className={`flex min-h-11 cursor-pointer items-center justify-between gap-2 rounded-xl border px-3 py-2 text-xs font-extrabold transition-all sm:text-sm ${
                      active
                        ? 'border-blue-900 bg-blue-900 text-white shadow-sm'
                        : 'border-slate-200 bg-white text-slate-700 hover:border-blue-300'
                    }`}
                  >
                    <span>{OPERATION_META[op].label}</span>
                    <span
                      dir="ltr"
                      className={`inline-flex min-w-7 items-center justify-center rounded-lg px-1.5 py-0.5 font-mono text-xs font-bold ${
                        active ? 'bg-white/20 text-amber-200' : 'bg-slate-100 text-slate-800'
                      }`}
                    >
                      {OPERATION_META[op].symbol}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Mode 2: Owner-configured exam selector cards */}
      {phase !== 'running' && runnerMode === 'owner' && (
        <>
          {exams.length > ageSuitableExams.length && ageSuitableExams.length > 0 && (
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2 text-xs font-bold">
              <span className="text-slate-600">
                {showAllExams
                  ? `عرض جميع الاختبارات (${exams.length})`
                  : `الاختبارات المناسبة لعمر ${effectiveAge} ${effectiveAge <= 10 ? 'سنوات' : 'سنة'} (${ageSuitableExams.length})`}
              </span>
              <button
                type="button"
                onClick={() => setShowAllExams((v) => !v)}
                className="cursor-pointer rounded-lg border border-slate-200 bg-slate-50 px-3 py-1 text-blue-900 hover:bg-blue-50"
              >
                {showAllExams ? 'المناسبة لعمر الطالب فقط' : 'عرض جميع الاختبارات'}
              </button>
            </div>
          )}
          <div className="mb-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {visibleExams.map((exam) => {
              const selected = activeExam?.id === exam.id;
              const diffBadgeClass =
                exam.difficulty === 'easy'
                  ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                  : exam.difficulty === 'medium'
                    ? 'bg-amber-50 text-amber-800 border-amber-200'
                    : 'bg-rose-50 text-rose-800 border-rose-200';

              return (
                <button
                  key={exam.id}
                  type="button"
                  onClick={() => {
                    setSelectedExamId(exam.id);
                    setPhase('idle');
                  }}
                  className={`group flex h-full cursor-pointer flex-col justify-between rounded-2xl border p-5 text-right transition-all ${
                    selected
                      ? 'border-blue-900 bg-blue-50/70 shadow-sm ring-1 ring-blue-900/15'
                      : 'border-slate-200 bg-white hover:border-blue-300 hover:shadow-sm'
                  }`}
                >
                  <div>
                    <div className="flex items-start justify-between gap-3">
                      <h3 className="text-base font-extrabold leading-snug text-slate-900">
                        {exam.title}
                      </h3>
                      <span
                        dir="ltr"
                        className={`inline-flex shrink-0 items-center gap-1.5 rounded-xl px-2.5 py-1 font-mono text-xs font-extrabold tabular-nums ${
                          selected
                            ? 'bg-blue-900 text-white'
                            : 'bg-slate-100 text-blue-950'
                        }`}
                      >
                        <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                        {formatTimerMMSS(exam.durationSeconds)}
                      </span>
                    </div>

                    <div className="mt-4 flex flex-wrap gap-1.5">
                      {exam.operations.map((op) => (
                        <span
                          key={op}
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-2 py-1 text-[11px] font-bold text-slate-800"
                        >
                          <span>{OPERATION_META[op].label}</span>
                          <span dir="ltr" className="font-mono text-blue-900">
                            {OPERATION_META[op].symbol}
                          </span>
                        </span>
                      ))}
                    </div>
                  </div>

                  <div className="mt-4 flex items-center justify-between gap-2 border-t border-slate-200/70 pt-3 text-xs font-bold">
                    <span className={`rounded-lg border px-2.5 py-1 ${diffBadgeClass}`}>
                      {DIFF_LABELS[exam.difficulty]}
                    </span>
                    <span className="font-mono text-slate-600 tabular-nums">
                      {exam.questionCount > 0 ? `${exam.questionCount} سؤال` : 'أسئلة مفتوحة'}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        </>
      )}

      {/* Main Stage */}
      {(runnerMode === 'adaptive' || activeExam) && (
        <div className="flex min-h-[260px] flex-col items-center justify-center rounded-2xl bg-gradient-to-b from-slate-900 to-slate-950 px-4 py-6 text-center text-white sm:px-6 sm:py-8">
          {phase === 'idle' && runnerMode === 'adaptive' && (
            <>
              <div className="inline-flex items-center gap-1.5 rounded-full border border-amber-400/40 bg-amber-500/15 px-3.5 py-1 text-xs font-bold text-amber-300">
                <TrendingUp className="h-3.5 w-3.5" aria-hidden="true" />
                <span>تقييم تصاعدي ذكي · المستوى الابتدائي {getAgeBaseTier(effectiveAge)}/10</span>
              </div>
              <h3 className="mt-3 text-xl font-extrabold text-white sm:text-2xl">
                اختبار 10 أسئلة لتقييم {sessionUser?.displayName || 'الطالب'}
              </h3>
              <p className="mt-2 max-w-md text-xs font-semibold text-slate-300 sm:text-sm">
                العمليات المختارة:{' '}
                <strong className="text-amber-300">
                  {selectedOps.map((op) => OPERATION_META[op].label).join(' · ')}
                </strong>
              </p>

              <button
                type="button"
                onClick={startAdaptiveExam}
                className="mt-5 inline-flex min-h-12 cursor-pointer items-center gap-2 rounded-xl bg-amber-500 px-8 py-3 text-sm font-extrabold text-slate-950 transition-colors hover:bg-amber-400"
              >
                <Play className="h-4 w-4" aria-hidden="true" />
                ابدأ الاختبار الآن (10 أسئلة)
              </button>
            </>
          )}

          {phase === 'idle' && runnerMode === 'owner' && activeExam && (
            <>
              <h3 className="text-xl font-extrabold text-white sm:text-2xl">
                {activeExam.title}
              </h3>
              <div className="mt-3 flex flex-wrap items-center justify-center gap-3 text-sm font-bold text-slate-300">
                <span className="font-mono text-amber-300 tabular-nums" dir="ltr">
                  {formatTimerMMSS(activeExam.durationSeconds)}
                </span>
                <span aria-hidden="true" className="text-slate-600">·</span>
                <span>
                  {activeExam.questionCount > 0
                    ? `${activeExam.questionCount} سؤال`
                    : 'بدون حد للأسئلة'}
                </span>
                <span aria-hidden="true" className="text-slate-600">·</span>
                <span>{DIFF_LABELS[activeExam.difficulty]}</span>
              </div>

              <button
                type="button"
                onClick={() => startOwnerExam(activeExam)}
                className="mt-6 inline-flex min-h-12 cursor-pointer items-center gap-2 rounded-xl bg-amber-500 px-8 py-3 text-sm font-bold text-slate-950 transition-colors hover:bg-amber-400"
              >
                <Play className="h-4 w-4" aria-hidden="true" />
                ابدأ الاختبار
              </button>
            </>
          )}

          {phase === 'running' && currentQ && (
            <>
              <div className="mb-4 grid w-full max-w-lg grid-cols-3 gap-2 rounded-2xl border border-white/10 bg-white/[0.06] p-3 text-sm font-bold">
                <div>
                  <div className="text-[11px] font-medium text-slate-300">الوقت</div>
                  <div
                    dir="ltr"
                    className={`font-mono text-xl tabular-nums sm:text-2xl ${
                      timeLeft <= 10 ? 'text-rose-400' : 'text-amber-300'
                    }`}
                  >
                    {formatTimerMMSS(timeLeft)}
                  </div>
                </div>
                <div className="border-x border-white/10">
                  <div className="text-[11px] font-medium text-slate-300">الصح</div>
                  <div className="font-mono text-xl text-emerald-300 tabular-nums sm:text-2xl">
                    {score}
                  </div>
                </div>
                <div>
                  <div className="text-[11px] font-medium text-slate-300">السؤال</div>
                  <div className="font-mono text-xl text-white tabular-nums sm:text-2xl" dir="ltr">
                    {activeRun && activeRun.questionCount > 0
                      ? `${Math.min(answered + 1, activeRun.questionCount)}/${activeRun.questionCount}`
                      : answered + 1}
                  </div>
                </div>
              </div>

              {/* Operation type + Progressive difficulty badge */}
              <div className="mb-2 flex flex-wrap items-center justify-center gap-2 text-xs font-bold">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-blue-500/25 px-3 py-1 text-sky-200">
                  <span>نوع العملية:</span>
                  <strong className="text-white">
                    {OPERATION_META[currentQ.operation].label}
                  </strong>
                  <span dir="ltr" className="font-mono text-amber-300">
                    ({OPERATION_META[currentQ.operation].symbol})
                  </span>
                </span>
                {activeRun?.isAdaptive && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/20 px-3 py-1 text-amber-300">
                    <TrendingUp className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>المستوى التصاعدي {currentLevel}/10</span>
                  </span>
                )}
              </div>

              <div
                dir="ltr"
                className="mb-1.5 flex min-h-[72px] items-center justify-center font-mono text-5xl font-bold tracking-wide text-white tabular-nums sm:text-6xl"
              >
                {currentQ.text}
              </div>

              <div className="mb-3 min-h-5 text-xs font-bold">
                {feedback === 'ok' && (
                  <span className="inline-flex items-center gap-1 text-emerald-400">
                    <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                    إجابة صحيحة — جاري التدرج للمستوى التالي
                  </span>
                )}
                {feedback === 'bad' && (
                  <span className="inline-flex items-center gap-1 text-rose-400">
                    <XCircle className="h-3.5 w-3.5" aria-hidden="true" />
                    إجابة خاطئة — حاول في السؤال التالي
                  </span>
                )}
              </div>

              <div className="w-full max-w-xs space-y-2.5">
                <input
                  data-exam-display="true"
                  type="text"
                  readOnly
                  inputMode="none"
                  tabIndex={-1}
                  value={inputVal}
                  placeholder="استخدم لوحة الأرقام"
                  dir="ltr"
                  aria-label="الناتج"
                  className="min-h-12 w-full cursor-default select-none rounded-xl border-2 border-amber-400 bg-white px-4 text-center font-mono text-2xl font-bold text-slate-950 caret-transparent tabular-nums"
                />

                <div dir="ltr" className="grid grid-cols-3 gap-2">
                  {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((d) => (
                    <button
                      key={d}
                      type="button"
                      onClick={() => setInputVal((p) => (p.length < 10 ? p + d : p))}
                      className="min-h-11 cursor-pointer rounded-xl bg-white/10 font-mono text-lg font-bold text-white transition-colors hover:bg-white/20"
                    >
                      {d}
                    </button>
                  ))}
                  <button
                    type="button"
                    onClick={() => setInputVal((p) => p.slice(0, -1))}
                    aria-label="مسح"
                    className="flex min-h-11 cursor-pointer items-center justify-center rounded-xl bg-white/10 text-slate-200 hover:bg-white/20"
                  >
                    <Delete className="h-5 w-5" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setInputVal((p) => (p.length < 10 ? p + '0' : p))}
                    className="min-h-11 cursor-pointer rounded-xl bg-white/10 font-mono text-lg font-bold text-white transition-colors hover:bg-white/20"
                  >
                    0
                  </button>
                  <button
                    type="button"
                    onClick={submitAnswer}
                    aria-label="تأكيد"
                    className="flex min-h-11 cursor-pointer items-center justify-center rounded-xl bg-emerald-600 text-white hover:bg-emerald-500"
                  >
                    <Check className="h-6 w-6" aria-hidden="true" />
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => void finishExam(scoreRef.current, answeredRef.current)}
                  className="inline-flex min-h-10 w-full cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-white/20 bg-white/5 text-xs font-bold text-slate-300 hover:bg-white/10"
                >
                  <Square className="h-3.5 w-3.5" aria-hidden="true" />
                  إنهاء وإرسال النتيجة
                </button>
              </div>
            </>
          )}

          {phase === 'done' && (
            <div className="w-full max-w-2xl space-y-4">
              <div className="inline-flex items-center gap-2 text-amber-300">
                <Trophy className="h-6 w-6" aria-hidden="true" />
                <span className="text-xl font-extrabold">
                  {evalResult?.rating || 'انتهى الاختبار'}
                </span>
              </div>

              <div className="mx-auto grid max-w-md grid-cols-3 gap-2 rounded-2xl bg-white/[0.08] p-4">
                <div>
                  <div className="text-xs text-slate-300">الصح</div>
                  <div className="font-mono text-2xl font-bold text-emerald-300 tabular-nums">
                    {score}
                  </div>
                </div>
                <div className="border-x border-white/10">
                  <div className="text-xs text-slate-300">المحلول</div>
                  <div className="font-mono text-2xl font-bold text-white tabular-nums">
                    {answered}
                  </div>
                </div>
                <div>
                  <div className="text-xs text-slate-300">النسبة</div>
                  <div className="font-mono text-2xl font-bold text-amber-300 tabular-nums">
                    {evalResult?.accuracy ?? accuracy}%
                  </div>
                </div>
              </div>

              {evalResult && (
                <p className="mx-auto max-w-lg text-xs font-semibold leading-relaxed text-slate-200 sm:text-sm">
                  {evalResult.summary}
                </p>
              )}

              <div className="flex flex-wrap items-center justify-center gap-2 text-xs font-bold">
                {submittingResult && (
                  <span className="rounded-xl bg-white/10 px-3 py-1.5 text-slate-200">
                    جاري إرسال النتيجة إلى المدير...
                  </span>
                )}
                {sentToOwner && (
                  <span className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-500/20 px-3.5 py-1.5 text-emerald-200">
                    <Send className="h-3.5 w-3.5" aria-hidden="true" />
                    تم إرسال النتيجة والتقييم تلقائياً إلى المدير لتقييم الطالب
                  </span>
                )}
                {saveError && (
                  <span className="rounded-xl bg-rose-950/80 px-3.5 py-1.5 text-rose-200">
                    {saveError}
                  </span>
                )}
              </div>

              <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={() =>
                    runnerMode === 'adaptive'
                      ? startAdaptiveExam()
                      : activeExam && startOwnerExam(activeExam)
                  }
                  className="inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-xl bg-amber-500 px-6 py-2.5 text-sm font-bold text-slate-950 hover:bg-amber-400"
                >
                  <RotateCcw className="h-4 w-4" aria-hidden="true" />
                  اختبار جديد
                </button>
                <button
                  type="button"
                  onClick={() => setPhase('idle')}
                  className="inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-xl border border-white/25 bg-white/10 px-5 py-2.5 text-sm font-bold text-white hover:bg-white/20"
                >
                  تغيير نوع العمليات
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Automatic Landscape Certificate rendered immediately when score > 50% */}
      {phase === 'done' && issuedCert && (
        <div className="mt-6 rounded-3xl border border-emerald-200 bg-emerald-50/40 p-4 sm:p-6">
          <LandscapeCertificate certificate={issuedCert} showPrintButton />
        </div>
      )}
    </div>
  );
}
