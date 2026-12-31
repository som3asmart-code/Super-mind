import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Award,
  BookOpen,
  Check,
  CheckCircle2,
  ClipboardCheck,
  Delete,
  HelpCircle,
  Lightbulb,
  Play,
  RotateCcw,
  Square,
  Target,
  Timer,
  TrendingUp,
  Trophy,
  XCircle,
} from 'lucide-react';
import {
  MINDORA_PROGRESS_KEY,
  MINDORA_STAGES,
  StageProgressEntry,
  StageQuestion,
  generateStageQuestion,
} from '../data/mindoraCurriculum';
import { AppView, EvaluationRecord } from '../types/evaluation';
import { formatTimerMMSS } from '../utils/examGenerator';
import { playErrorTone, playSuccessChime, playTone } from '../utils/sound';
import { readStorage, writeStorage } from '../utils/storage';

type StageMode =
  | 'rules'
  | 'examples'
  | 'practice'
  | 'speed'
  | 'accuracy'
  | 'final'
  | 'progress';

interface CurriculumViewProps {
  selectedAge: number;
  soundEnabled: boolean;
  onRecordEvaluation: (record: Omit<EvaluationRecord, 'id' | 'createdAt'>) => void;
  onNavigate: (view: AppView) => void;
}

const MODE_TABS: { id: StageMode; label: string; icon: typeof BookOpen }[] = [
  { id: 'rules', label: 'الشرح والقواعد', icon: BookOpen },
  { id: 'examples', label: 'أمثلة محلولة', icon: Lightbulb },
  { id: 'practice', label: 'تدريب تدريجي', icon: HelpCircle },
  { id: 'speed', label: 'اختبار سرعة', icon: Timer },
  { id: 'accuracy', label: 'اختبار دقة', icon: Target },
  { id: 'final', label: 'اختبار نهائي شامل', icon: Award },
  { id: 'progress', label: 'التقدم والنتائج', icon: TrendingUp },
];

function emptyProgress(): StageProgressEntry {
  return {
    practiceCorrect: 0,
    speedBestScore: 0,
    accuracyBestPct: 0,
    finalBestPct: 0,
    completedModes: [],
    lastUpdated: Date.now(),
  };
}

export function CurriculumView({
  selectedAge,
  soundEnabled,
  onRecordEvaluation,
  onNavigate,
}: CurriculumViewProps) {
  const [stageId, setStageId] = useState<number>(1);
  const [mode, setMode] = useState<StageMode>('rules');
  const [progressMap, setProgressMap] = useState<Record<number, StageProgressEntry>>(() =>
    readStorage<Record<number, StageProgressEntry>>(MINDORA_PROGRESS_KEY, {})
  );

  // Practice state
  const [practiceQ, setPracticeQ] = useState<StageQuestion>(() => generateStageQuestion(1));
  const [practiceInput, setPracticeInput] = useState('');
  const [practiceShowHint, setPracticeShowHint] = useState(false);
  const [practiceFeedback, setPracticeFeedback] = useState<'none' | 'ok' | 'bad'>('none');

  // Runner state for speed (60s), accuracy (10Q), final (15Q / 120s)
  const [runPhase, setRunPhase] = useState<'idle' | 'running' | 'done'>('idle');
  const [runQ, setRunQ] = useState<StageQuestion | null>(null);
  const [runInput, setRunInput] = useState('');
  const [runScore, setRunScore] = useState(0);
  const [runAnswered, setRunAnswered] = useState(0);
  const [runTimeLeft, setRunTimeLeft] = useState(60);
  const [runFeedback, setRunFeedback] = useState<'none' | 'ok' | 'bad'>('none');

  const timerRef = useRef<number | null>(null);
  const runScoreRef = useRef(0);
  const runAnsweredRef = useRef(0);
  const runInputRef = useRef<HTMLInputElement>(null);
  const practiceInputRef = useRef<HTMLInputElement>(null);
  const finalizedRef = useRef(false);

  const stage = MINDORA_STAGES.find((s) => s.id === stageId) || MINDORA_STAGES[0];
  const stageProgress = progressMap[stage.id] || emptyProgress();

  const stopTimer = useCallback(() => {
    if (timerRef.current !== null) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  useEffect(() => {
    return () => stopTimer();
  }, [stopTimer]);

  // Reset interactive state when switching stage or mode
  useEffect(() => {
    stopTimer();
    setRunPhase('idle');
    setRunQ(null);
    setRunInput('');
    setRunFeedback('none');
    setPracticeQ(generateStageQuestion(stageId));
    setPracticeInput('');
    setPracticeShowHint(false);
    setPracticeFeedback('none');
  }, [stageId, mode, stopTimer]);

  const saveStageUpdate = useCallback(
    (id: number, updater: (prev: StageProgressEntry) => StageProgressEntry) => {
      setProgressMap((prevMap) => {
        const current = prevMap[id] || emptyProgress();
        const updated = { ...updater(current), lastUpdated: Date.now() };
        const nextMap = { ...prevMap, [id]: updated };
        writeStorage(MINDORA_PROGRESS_KEY, nextMap);
        return nextMap;
      });
    },
    []
  );

  // ---- Practice handlers ----
  const handleCheckPractice = () => {
    const trimmed = practiceInput.trim();
    if (!trimmed) return;
    const val = Number.parseInt(trimmed, 10);
    if (Number.isNaN(val)) return;

    if (val === practiceQ.answer) {
      setPracticeFeedback('ok');
      playSuccessChime(soundEnabled);
      saveStageUpdate(stageId, (p) => ({
        ...p,
        practiceCorrect: p.practiceCorrect + 1,
        completedModes: Array.from(new Set([...p.completedModes, 'practice'])),
      }));
    } else {
      setPracticeFeedback('bad');
      setPracticeShowHint(true);
      playErrorTone(soundEnabled);
    }
  };

  const handleNextPractice = () => {
    setPracticeQ(generateStageQuestion(stageId));
    setPracticeInput('');
    setPracticeShowHint(false);
    setPracticeFeedback('none');
    practiceInputRef.current?.focus();
  };

  // ---- Exam runner handlers ----
  const getModeConfig = (m: StageMode) => {
    if (m === 'speed') return { title: 'اختبار سرعة', duration: 60, count: 0 };
    if (m === 'accuracy') return { title: 'اختبار دقة', duration: 0, count: 10 };
    return { title: 'اختبار نهائي شامل', duration: 120, count: 15 };
  };

  const finishStageRun = useCallback(
    (runMode: StageMode, finalScore: number, finalAnswered: number) => {
      if (finalizedRef.current) return;
      finalizedRef.current = true;
      stopTimer();
      setRunPhase('done');
      setRunQ(null);
      playSuccessChime(soundEnabled);

      const accuracy = finalAnswered > 0 ? Math.round((finalScore / finalAnswered) * 100) : 0;
      const cfg = getModeConfig(runMode);

      saveStageUpdate(stageId, (p) => ({
        ...p,
        speedBestScore:
          runMode === 'speed' ? Math.max(p.speedBestScore, finalScore) : p.speedBestScore,
        accuracyBestPct:
          runMode === 'accuracy' ? Math.max(p.accuracyBestPct, accuracy) : p.accuracyBestPct,
        finalBestPct:
          runMode === 'final' ? Math.max(p.finalBestPct, accuracy) : p.finalBestPct,
        completedModes: Array.from(new Set([...p.completedModes, runMode])),
      }));

      if (finalAnswered > 0) {
        onRecordEvaluation({
          kind: runMode === 'final' ? 'placement' : 'quiz',
          age: selectedAge,
          score: finalScore,
          total: finalAnswered,
          accuracy,
          detail: `${stage.numberLabel} · ${cfg.title}`,
        });
      }
    },
    [stopTimer, soundEnabled, saveStageUpdate, stageId, onRecordEvaluation, selectedAge, stage.numberLabel]
  );

  const startStageRun = () => {
    const cfg = getModeConfig(mode);
    stopTimer();
    finalizedRef.current = false;
    runScoreRef.current = 0;
    runAnsweredRef.current = 0;
    setRunScore(0);
    setRunAnswered(0);
    setRunInput('');
    setRunFeedback('none');
    setRunTimeLeft(cfg.duration);
    setRunQ(generateStageQuestion(stageId));
    setRunPhase('running');
    setTimeout(() => runInputRef.current?.focus(), 60);

    if (cfg.duration > 0) {
      const currentMode = mode;
      timerRef.current = window.setInterval(() => {
        setRunTimeLeft((prev) => {
          if (prev <= 1) {
            finishStageRun(currentMode, runScoreRef.current, runAnsweredRef.current);
            return 0;
          }
          return prev - 1;
        });
      }, 1000);
    }
  };

  const submitStageRunAnswer = () => {
    if (runPhase !== 'running' || !runQ) return;
    const trimmed = runInput.trim();
    if (!trimmed) return;
    const num = Number.parseInt(trimmed, 10);
    if (Number.isNaN(num)) return;

    const ok = num === runQ.answer;
    runAnsweredRef.current += 1;
    if (ok) {
      runScoreRef.current += 1;
      setRunScore(runScoreRef.current);
      setRunFeedback('ok');
      playTone(760, soundEnabled, 0.07, 'sine', 0.08);
    } else {
      setRunFeedback('bad');
      playErrorTone(soundEnabled);
    }
    setRunAnswered(runAnsweredRef.current);
    setRunInput('');

    const cfg = getModeConfig(mode);
    if (cfg.count > 0 && runAnsweredRef.current >= cfg.count) {
      finishStageRun(mode, runScoreRef.current, runAnsweredRef.current);
      return;
    }

    setRunQ(generateStageQuestion(stageId));
    runInputRef.current?.focus();
  };

  const isExamMode = mode === 'speed' || mode === 'accuracy' || mode === 'final';
  const modeCfg = getModeConfig(mode);
  const runAccuracy = runAnswered > 0 ? Math.round((runScore / runAnswered) * 100) : 0;

  const totalCompletedStages = MINDORA_STAGES.filter(
    (s) => (progressMap[s.id]?.finalBestPct ?? 0) > 0
  ).length;

  return (
    <section className="mx-auto max-w-6xl px-3 py-8 sm:px-6 sm:py-12">
      {/* Header */}
      <div className="mx-auto mb-8 max-w-3xl text-center">
        <p className="mb-2 text-sm font-bold text-amber-700" dir="ltr">
          MINDORA · Mental Math &amp; Vedic Mathematics
        </p>
        <h1 className="text-2xl font-extrabold tracking-tight text-slate-900 [text-wrap:balance] sm:text-3xl">
          المنهج التدريبي الأساسي (6 مراحل)
        </h1>
        <p className="mt-2 text-sm font-semibold text-slate-600 sm:text-base">
          Super mind by Fatma Eldeep · فكّر أسرع.. احسب أذكى.
        </p>
      </div>

      {/* 6 Stages Selector Grid */}
      <div className="mb-6 grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-6">
        {MINDORA_STAGES.map((item) => {
          const active = item.id === stageId;
          const p = progressMap[item.id];
          const doneFinal = (p?.finalBestPct ?? 0) >= 60;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setStageId(item.id)}
              className={`flex cursor-pointer flex-col rounded-2xl border p-3 text-right transition-colors ${
                active
                  ? 'border-blue-900 bg-blue-900 text-white shadow-sm'
                  : 'border-slate-200 bg-white text-slate-800 hover:border-blue-300'
              }`}
            >
              <div className="flex items-center justify-between gap-1">
                <span
                  className={`font-mono text-xs font-bold tabular-nums ${
                    active ? 'text-amber-300' : 'text-blue-800'
                  }`}
                >
                  0{item.id}
                </span>
                {doneFinal && (
                  <CheckCircle2
                    className={`h-4 w-4 ${active ? 'text-emerald-300' : 'text-emerald-600'}`}
                    aria-hidden="true"
                  />
                )}
              </div>
              <span className="mt-1 text-xs font-extrabold leading-snug sm:text-sm">
                {item.shortTitle}
              </span>
            </button>
          );
        })}
      </div>

      {/* Active Stage Container */}
      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:rounded-3xl sm:p-7">
        {/* Stage Title & Summary */}
        <div className="border-b border-slate-200 pb-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="text-xs font-bold text-amber-700">{stage.numberLabel}</p>
              <h2 className="mt-0.5 text-xl font-extrabold text-slate-900 sm:text-2xl">
                {stage.title}
              </h2>
            </div>
            <div className="text-xs font-bold text-slate-500">
              المراحل المكتملة:{' '}
              <strong className="font-mono text-sm text-emerald-700 tabular-nums">
                {totalCompletedStages}/6
              </strong>
            </div>
          </div>
          <p className="mt-2 text-sm leading-relaxed text-slate-600">{stage.summary}</p>

          {/* Exact topic chips (unboxed clean list with separators) */}
          <div className="mt-3 flex flex-wrap gap-x-3 gap-y-1 text-xs font-semibold text-blue-950">
            {stage.topics.map((topic, idx) => (
              <span key={topic} className="inline-flex items-center gap-1.5">
                {idx > 0 && (
                  <span aria-hidden="true" className="text-slate-300">
                    ·
                  </span>
                )}
                <span>{topic}</span>
              </span>
            ))}
          </div>
        </div>

        {/* 7 Interactive Training & Assessment Modes for This Stage */}
        <div className="my-5 flex flex-wrap gap-1.5 rounded-2xl border border-slate-200 bg-slate-100 p-1.5">
          {MODE_TABS.map((t) => {
            const Icon = t.icon;
            const active = mode === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setMode(t.id)}
                className={`inline-flex min-h-9 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-xl px-3 py-1.5 text-xs font-bold transition-colors sm:min-h-10 sm:px-3.5 sm:text-sm ${
                  active
                    ? 'bg-white text-blue-950 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Icon className="h-3.5 w-3.5 sm:h-4 sm:w-4" aria-hidden="true" />
                {t.label}
              </button>
            );
          })}
        </div>

        {/* MODE 1: Detailed Rules */}
        {mode === 'rules' && (
          <div className="grid gap-4 md:grid-cols-2">
            {stage.rules.map((rule) => (
              <article
                key={rule.title}
                className="rounded-2xl border border-slate-200 bg-slate-50/70 p-5"
              >
                <h3 className="text-base font-extrabold text-slate-900">{rule.title}</h3>
                <div
                  dir="ltr"
                  className="mt-2.5 rounded-xl bg-slate-950 px-3.5 py-2 text-center font-mono text-xs font-semibold text-amber-300 sm:text-sm"
                >
                  {rule.formula}
                </div>
                <p className="mt-3 text-sm leading-relaxed text-slate-700">{rule.explanation}</p>
              </article>
            ))}
          </div>
        )}

        {/* MODE 2: Solved Examples */}
        {mode === 'examples' && (
          <div className="grid gap-4 md:grid-cols-2">
            {stage.examples.map((ex) => (
              <article
                key={ex.problem}
                className="flex flex-col rounded-2xl border border-slate-200 bg-white p-5"
              >
                <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                  <span
                    dir="ltr"
                    className="font-mono text-xl font-bold text-blue-950 tabular-nums"
                  >
                    {ex.problem}
                  </span>
                  <span
                    dir="ltr"
                    className="rounded-lg bg-emerald-50 px-3 py-1 font-mono text-sm font-bold text-emerald-800"
                  >
                    = {ex.answer}
                  </span>
                </div>
                <ol className="mt-3 space-y-2 text-sm text-slate-700">
                  {ex.steps.map((st, idx) => (
                    <li key={idx} className="flex items-start gap-2 leading-relaxed">
                      <span className="mt-0.5 font-mono text-xs font-bold text-amber-700">
                        {idx + 1}.
                      </span>
                      <span>{st}</span>
                    </li>
                  ))}
                </ol>
              </article>
            ))}
          </div>
        )}

        {/* MODE 3: Progressive Practice */}
        {mode === 'practice' && (
          <div className="mx-auto max-w-md rounded-2xl bg-gradient-to-b from-slate-900 to-slate-950 px-5 py-7 text-center text-white">
            <p className="text-xs font-semibold text-amber-300">{practiceQ.topicTag}</p>
            <div
              dir="ltr"
              className="my-4 font-mono text-4xl font-bold tracking-wide text-white tabular-nums sm:text-5xl"
            >
              {practiceQ.text}
            </div>

            <div className="mx-auto max-w-xs space-y-3">
              <input
                ref={practiceInputRef}
                type="number"
                inputMode="numeric"
                value={practiceInput}
                onChange={(e) => setPracticeInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    if (practiceFeedback === 'ok') handleNextPractice();
                    else handleCheckPractice();
                  }
                }}
                placeholder="اكتب الناتج"
                dir="ltr"
                className="min-h-13 w-full rounded-xl border-2 border-amber-400 bg-white px-4 text-center font-mono text-2xl font-bold text-slate-950 tabular-nums"
              />

              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={handleCheckPractice}
                  className="min-h-11 flex-1 cursor-pointer rounded-xl bg-amber-500 px-4 text-sm font-bold text-slate-950 hover:bg-amber-400"
                >
                  تحقق
                </button>
                <button
                  type="button"
                  onClick={() => setPracticeShowHint((v) => !v)}
                  className="min-h-11 cursor-pointer rounded-xl border border-white/25 bg-white/10 px-4 text-xs font-bold text-white hover:bg-white/20"
                >
                  القاعدة
                </button>
                <button
                  type="button"
                  onClick={handleNextPractice}
                  className="min-h-11 cursor-pointer rounded-xl bg-blue-800 px-4 text-xs font-bold text-white hover:bg-blue-700"
                >
                  التالي
                </button>
              </div>
            </div>

            {practiceShowHint && (
              <p className="mt-4 rounded-xl bg-white/[0.08] px-3.5 py-2.5 text-xs font-semibold text-amber-200">
                {practiceQ.hint}
              </p>
            )}

            {practiceFeedback === 'ok' && (
              <div className="mt-4 inline-flex items-center gap-1.5 text-sm font-extrabold text-emerald-400">
                <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                أحسنت! إجابة صحيحة
              </div>
            )}
            {practiceFeedback === 'bad' && (
              <div className="mt-4 inline-flex items-center gap-1.5 text-sm font-extrabold text-rose-400">
                <XCircle className="h-4 w-4" aria-hidden="true" />
                حاول مرة أخرى
              </div>
            )}
          </div>
        )}

        {/* MODES 4, 5, 6: Speed / Accuracy / Final Stage Exam */}
        {isExamMode && (
          <div className="flex min-h-[260px] flex-col items-center justify-center rounded-2xl bg-gradient-to-b from-slate-900 to-slate-950 px-4 py-7 text-center text-white sm:px-6 sm:py-8">
            {runPhase === 'idle' && (
              <>
                <h3 className="text-xl font-extrabold text-white">
                  {modeCfg.title} — {stage.numberLabel}
                </h3>
                <p className="mt-2 text-sm text-slate-300">
                  {modeCfg.duration > 0 ? `الوقت: ${formatTimerMMSS(modeCfg.duration)}` : 'بدون مؤقت'}
                  {' · '}
                  {modeCfg.count > 0 ? `${modeCfg.count} سؤال` : 'أكبر عدد من الإجابات الصحيحة'}
                </p>
                <button
                  type="button"
                  onClick={startStageRun}
                  className="mt-6 inline-flex min-h-12 cursor-pointer items-center gap-2 rounded-xl bg-amber-500 px-8 py-3 text-sm font-bold text-slate-950 hover:bg-amber-400"
                >
                  <Play className="h-4 w-4" aria-hidden="true" />
                  ابدأ الآن
                </button>
              </>
            )}

            {runPhase === 'running' && runQ && (
              <>
                <div className="mb-5 grid w-full max-w-md grid-cols-3 gap-2 rounded-2xl border border-white/10 bg-white/[0.06] p-3 text-sm font-bold">
                  <div>
                    <div className="text-[11px] text-slate-300">
                      {modeCfg.duration > 0 ? 'الوقت' : 'النوع'}
                    </div>
                    <div dir="ltr" className="font-mono text-xl text-amber-300 tabular-nums">
                      {modeCfg.duration > 0 ? formatTimerMMSS(runTimeLeft) : 'دقة'}
                    </div>
                  </div>
                  <div className="border-x border-white/10">
                    <div className="text-[11px] text-slate-300">الصح</div>
                    <div className="font-mono text-xl text-emerald-300 tabular-nums">{runScore}</div>
                  </div>
                  <div>
                    <div className="text-[11px] text-slate-300">الأسئلة</div>
                    <div dir="ltr" className="font-mono text-xl text-white tabular-nums">
                      {modeCfg.count > 0 ? `${runAnswered}/${modeCfg.count}` : runAnswered}
                    </div>
                  </div>
                </div>

                <div
                  dir="ltr"
                  className="mb-2 font-mono text-4xl font-bold text-white tabular-nums sm:text-5xl"
                >
                  {runQ.text}
                </div>

                <div className="mb-4 min-h-5 text-xs font-bold">
                  {runFeedback === 'ok' && (
                    <span className="inline-flex items-center gap-1 text-emerald-400">
                      <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                      صحيح
                    </span>
                  )}
                  {runFeedback === 'bad' && (
                    <span className="inline-flex items-center gap-1 text-rose-400">
                      <XCircle className="h-3.5 w-3.5" aria-hidden="true" />
                      خطأ
                    </span>
                  )}
                </div>

                <div className="w-full max-w-xs space-y-3">
                  <input
                    ref={runInputRef}
                    type="number"
                    inputMode="numeric"
                    value={runInput}
                    onChange={(e) => setRunInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') submitStageRunAnswer();
                    }}
                    placeholder="الناتج"
                    dir="ltr"
                    className="min-h-13 w-full rounded-xl border-2 border-amber-400 bg-white px-4 text-center font-mono text-2xl font-bold text-slate-950 tabular-nums"
                  />

                  <div dir="ltr" className="grid grid-cols-3 gap-2">
                    {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((d) => (
                      <button
                        key={d}
                        type="button"
                        onClick={() => setRunInput((p) => p + d)}
                        className="min-h-11 cursor-pointer rounded-xl bg-white/10 font-mono text-lg font-bold text-white hover:bg-white/20"
                      >
                        {d}
                      </button>
                    ))}
                    <button
                      type="button"
                      onClick={() => setRunInput((p) => p.slice(0, -1))}
                      aria-label="مسح"
                      className="flex min-h-11 cursor-pointer items-center justify-center rounded-xl bg-white/10 text-slate-200 hover:bg-white/20"
                    >
                      <Delete className="h-5 w-5" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setRunInput((p) => p + '0')}
                      className="min-h-11 cursor-pointer rounded-xl bg-white/10 font-mono text-lg font-bold text-white hover:bg-white/20"
                    >
                      0
                    </button>
                    <button
                      type="button"
                      onClick={submitStageRunAnswer}
                      aria-label="تأكيد"
                      className="flex min-h-11 cursor-pointer items-center justify-center rounded-xl bg-emerald-600 text-white hover:bg-emerald-500"
                    >
                      <Check className="h-6 w-6" aria-hidden="true" />
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={() => finishStageRun(mode, runScoreRef.current, runAnsweredRef.current)}
                    className="inline-flex min-h-9 w-full cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-white/20 text-xs font-bold text-slate-300 hover:bg-white/10"
                  >
                    <Square className="h-3 w-3" aria-hidden="true" />
                    إنهاء الاختبار
                  </button>
                </div>
              </>
            )}

            {runPhase === 'done' && (
              <div className="w-full max-w-md space-y-4">
                <div className="inline-flex items-center gap-2 text-amber-300">
                  <Trophy className="h-6 w-6" aria-hidden="true" />
                  <span className="text-xl font-extrabold">تم تسجيل النتيجة</span>
                </div>
                <div className="grid grid-cols-3 gap-2 rounded-2xl bg-white/[0.08] p-4">
                  <div>
                    <div className="text-xs text-slate-300">الصح</div>
                    <div className="font-mono text-2xl font-bold text-emerald-300 tabular-nums">
                      {runScore}
                    </div>
                  </div>
                  <div className="border-x border-white/10">
                    <div className="text-xs text-slate-300">المحلول</div>
                    <div className="font-mono text-2xl font-bold text-white tabular-nums">
                      {runAnswered}
                    </div>
                  </div>
                  <div>
                    <div className="text-xs text-slate-300">الدقة</div>
                    <div className="font-mono text-2xl font-bold text-amber-300 tabular-nums">
                      {runAccuracy}%
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={startStageRun}
                  className="inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-xl bg-amber-500 px-6 text-sm font-bold text-slate-950 hover:bg-amber-400"
                >
                  <RotateCcw className="h-4 w-4" aria-hidden="true" />
                  إعادة الاختبار
                </button>
              </div>
            )}
          </div>
        )}

        {/* MODE 7: Student Stage Progress */}
        {mode === 'progress' && (
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
              <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
                <p className="text-xs font-bold text-slate-500">إجابات التدريب الصحيحة</p>
                <p className="mt-1 font-mono text-2xl font-bold text-blue-950 tabular-nums">
                  {stageProgress.practiceCorrect}
                </p>
              </div>
              <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
                <p className="text-xs font-bold text-slate-500">أعلى سرعة (60 ث)</p>
                <p className="mt-1 font-mono text-2xl font-bold text-amber-700 tabular-nums">
                  {stageProgress.speedBestScore > 0 ? stageProgress.speedBestScore : '—'}
                </p>
              </div>
              <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
                <p className="text-xs font-bold text-slate-500">أعلى دقة</p>
                <p className="mt-1 font-mono text-2xl font-bold text-emerald-700 tabular-nums">
                  {stageProgress.accuracyBestPct > 0 ? `${stageProgress.accuracyBestPct}%` : '—'}
                </p>
              </div>
              <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
                <p className="text-xs font-bold text-slate-500">الاختبار النهائي الشامل</p>
                <p className="mt-1 font-mono text-2xl font-bold text-slate-900 tabular-nums">
                  {stageProgress.finalBestPct > 0 ? `${stageProgress.finalBestPct}%` : '—'}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4">
              <p className="text-sm font-semibold text-slate-700">
                لمتابعة السجل الكامل لجميع المراحل والاختبارات، انتقل إلى صفحة التقييم.
              </p>
              <button
                type="button"
                onClick={() => onNavigate('evaluate')}
                className="inline-flex min-h-10 cursor-pointer items-center gap-2 rounded-xl bg-blue-900 px-4 text-xs font-bold text-white hover:bg-blue-800"
              >
                <ClipboardCheck className="h-4 w-4" aria-hidden="true" />
                فتح سجل التقييم
              </button>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
