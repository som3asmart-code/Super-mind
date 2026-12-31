import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  CheckCircle2,
  Clock,
  Delete,
  LogOut,
  Play,
  RotateCcw,
  Square,
  Trophy,
  XCircle,
} from 'lucide-react';
import {
  AuthSessionUser,
  OPERATION_META,
  TimedExamConfig,
} from '../types/exams';
import { isExamSuitableForAge } from '../data/ageGroups';
import { EvaluationRecord } from '../types/evaluation';
import { api } from '../utils/api';
import {
  GeneratedQuestion,
  formatTimerMMSS,
  generateTimedQuestion,
} from '../utils/examGenerator';
import { playErrorTone, playSuccessChime, playTone } from '../utils/sound';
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

const DIFF_LABELS = {
  easy: 'سهل',
  medium: 'متوسط',
  hard: 'متقدم',
} as const;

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
  const [selectedExamId, setSelectedExamId] = useState<string>(exams[0]?.id || '');
  const [phase, setPhase] = useState<'idle' | 'running' | 'done'>('idle');
  const [timeLeft, setTimeLeft] = useState(0);
  const [currentQ, setCurrentQ] = useState<GeneratedQuestion | null>(null);
  const [inputVal, setInputVal] = useState('');
  const [score, setScore] = useState(0);
  const [answered, setAnswered] = useState(0);
  const [feedback, setFeedback] = useState<'none' | 'ok' | 'bad'>('none');
  const [saveError, setSaveError] = useState('');

  const timerRef = useRef<number | null>(null);
  const startedAtRef = useRef<number>(0);
  const scoreRef = useRef(0);
  const answeredRef = useRef(0);
  const activeExamRef = useRef<TimedExamConfig | null>(null);
  const finalizedRef = useRef(false);

  const [showAllExams, setShowAllExams] = useState(false);

  const effectiveAge = sessionUser?.role === 'student' && sessionUser.age ? sessionUser.age : selectedAge;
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

  const finishExam = useCallback(
    async (finalScore: number, finalAnswered: number) => {
      if (finalizedRef.current) return;
      finalizedRef.current = true;
      stopTimer();
      setPhase('done');
      setCurrentQ(null);
      playSuccessChime(soundEnabled);

      const exam = activeExamRef.current;
      if (!exam) return;

      const elapsed = Math.min(
        exam.durationSeconds,
        Math.max(1, Math.round((Date.now() - startedAtRef.current) / 1000))
      );
      const accuracy =
        finalAnswered > 0 ? Math.round((finalScore / finalAnswered) * 100) : 0;

      onRecordEvaluation({
        kind: 'quiz',
        age: sessionUser?.age ?? selectedAge,
        score: finalScore,
        total: Math.max(finalAnswered, 1),
        accuracy,
        detail: exam.title,
      });

      setSaveError('');
      try {
        await api.submitAttempt({
          examId: exam.id,
          score: finalScore,
          answered: finalAnswered,
          timeSpentSeconds: elapsed,
          age: sessionUser?.age ?? selectedAge,
        });
      } catch (err) {
        setSaveError(
          err instanceof Error ? err.message : 'تعذر حفظ النتيجة على الخادم.'
        );
      }
    },
    [stopTimer, soundEnabled, onRecordEvaluation, sessionUser, selectedAge]
  );

  const startExam = (exam: TimedExamConfig) => {
    stopTimer();
    finalizedRef.current = false;
    activeExamRef.current = exam;
    scoreRef.current = 0;
    answeredRef.current = 0;
    startedAtRef.current = Date.now();

    setScore(0);
    setAnswered(0);
    setInputVal('');
    setFeedback('none');
    setSaveError('');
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
    if (phase !== 'running' || !currentQ || !activeExamRef.current) return;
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

    const limit = activeExamRef.current.questionCount;
    if (limit > 0 && answeredRef.current >= limit) {
      void finishExam(scoreRef.current, answeredRef.current);
      return;
    }

    setCurrentQ(
      generateTimedQuestion(
        activeExamRef.current.operations,
        activeExamRef.current.difficulty
      )
    );
  };

  // Allow desktop physical keyboard typing without triggering mobile OS keyboard
  useEffect(() => {
    if (phase !== 'running') return;
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT')) {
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

  if (exams.length === 0) {
    return (
      <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-sm sm:rounded-3xl">
        <p className="text-base font-bold text-slate-800">لا توجد اختبارات مفعلة حالياً.</p>
      </div>
    );
  }

  const accuracy = answered > 0 ? Math.round((score / answered) * 100) : 0;

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:rounded-3xl sm:p-8">
      {/* Signed-in student bar */}
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
        <div className="flex flex-wrap items-center gap-2 text-sm font-bold text-slate-800">
          {sessionUser ? (
            <>
              <span>{sessionUser.displayName}</span>
              <span aria-hidden="true" className="text-slate-300">·</span>
              <span className="font-mono text-xs text-slate-500" dir="ltr">
                {sessionUser.username}
              </span>
            </>
          ) : (
            <span className="text-slate-600">الاختبارات المحددة بوقت</span>
          )}
        </div>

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

      {/* Exam selector cards */}
      {phase !== 'running' && (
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

                  {/* Clean separated operation symbols */}
                  <div className="mt-4 flex flex-wrap gap-1.5" dir="ltr">
                    {exam.operations.map((op) => (
                      <span
                        key={op}
                        title={OPERATION_META[op].label}
                        className="inline-flex min-w-8 items-center justify-center rounded-lg border border-slate-200 bg-slate-50 px-2 py-1 font-mono text-xs font-bold text-slate-800"
                      >
                        {OPERATION_META[op].symbol}
                      </span>
                    ))}
                  </div>
                </div>

                {/* Clear bottom metadata row */}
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

      {/* Stage */}
      {activeExam && (
        <div className="flex min-h-[270px] flex-col items-center justify-center rounded-2xl bg-gradient-to-b from-slate-900 to-slate-950 px-4 py-7 text-center text-white sm:px-6 sm:py-8">
          {phase === 'idle' && (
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
                onClick={() => startExam(activeExam)}
                className="mt-6 inline-flex min-h-12 cursor-pointer items-center gap-2 rounded-xl bg-amber-500 px-8 py-3 text-sm font-bold text-slate-950 transition-colors hover:bg-amber-400"
              >
                <Play className="h-4 w-4" aria-hidden="true" />
                ابدأ الاختبار
              </button>
            </>
          )}

          {phase === 'running' && currentQ && (
            <>
              <div className="mb-5 grid w-full max-w-lg grid-cols-3 gap-2 rounded-2xl border border-white/10 bg-white/[0.06] p-3 text-sm font-bold">
                <div>
                  <div className="text-[11px] font-medium text-slate-300">الوقت</div>
                  <div
                    dir="ltr"
                    className={`font-mono text-2xl tabular-nums ${
                      timeLeft <= 10 ? 'text-rose-400' : 'text-amber-300'
                    }`}
                  >
                    {formatTimerMMSS(timeLeft)}
                  </div>
                </div>
                <div className="border-x border-white/10">
                  <div className="text-[11px] font-medium text-slate-300">الصح</div>
                  <div className="font-mono text-2xl text-emerald-300 tabular-nums">{score}</div>
                </div>
                <div>
                  <div className="text-[11px] font-medium text-slate-300">الأسئلة</div>
                  <div className="font-mono text-2xl text-white tabular-nums" dir="ltr">
                    {activeExam.questionCount > 0
                      ? `${answered}/${activeExam.questionCount}`
                      : answered}
                  </div>
                </div>
              </div>

              <div
                dir="ltr"
                className="mb-2 flex min-h-[76px] items-center justify-center font-mono text-5xl font-bold tracking-wide text-white tabular-nums sm:text-6xl"
              >
                {currentQ.text}
              </div>

              <div className="mb-4 min-h-5 text-xs font-bold">
                {feedback === 'ok' && (
                  <span className="inline-flex items-center gap-1 text-emerald-400">
                    <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                    صحيح
                  </span>
                )}
                {feedback === 'bad' && (
                  <span className="inline-flex items-center gap-1 text-rose-400">
                    <XCircle className="h-3.5 w-3.5" aria-hidden="true" />
                    خطأ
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
                  value={inputVal}
                  placeholder="استخدم لوحة الأرقام"
                  dir="ltr"
                  aria-label="الناتج"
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
                    aria-label="مسح"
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
                  إنهاء الاختبار
                </button>
              </div>
            </>
          )}

          {phase === 'done' && (
            <div className="w-full max-w-md space-y-4">
              <div className="inline-flex items-center gap-2 text-amber-300">
                <Trophy className="h-6 w-6" aria-hidden="true" />
                <span className="text-xl font-extrabold">انتهى الاختبار</span>
              </div>

              <div className="grid grid-cols-3 gap-2 rounded-2xl bg-white/[0.07] p-4">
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
                  <div className="text-xs text-slate-300">الدقة</div>
                  <div className="font-mono text-2xl font-bold text-amber-300 tabular-nums">
                    {accuracy}%
                  </div>
                </div>
              </div>

              {saveError && (
                <p className="rounded-xl bg-rose-950/70 px-3 py-2 text-xs font-bold text-rose-200">
                  {saveError}
                </p>
              )}

              <button
                type="button"
                onClick={() => startExam(activeExam)}
                className="inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-xl bg-amber-500 px-6 py-2.5 text-sm font-bold text-slate-950 hover:bg-amber-400"
              >
                <RotateCcw className="h-4 w-4" aria-hidden="true" />
                إعادة الاختبار
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
