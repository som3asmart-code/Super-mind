import { useMemo, useState } from 'react';
import {
  CheckCircle2,
  RotateCcw,
  Target,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { getAgePreset } from '../data/ageGroups';
import { ROD_LABELS_AR, RodState } from '../types/ucmas';
import { playBeadClick, playSuccessChime, playTone } from '../utils/sound';

const ROD_COUNT = 7;
const ROD_SHORT_LABELS_AR = [
  'مليون',
  'م.آ',
  'ع.آ',
  'آلاف',
  'مئات',
  'عشرات',
  'آحاد',
] as const;

type ChallengeLevel = 'age' | 'easy' | 'medium' | 'hard';

function createEmptyRods(): RodState[] {
  return Array.from({ length: ROD_COUNT }, () => ({ upper: false, lower: 0 }));
}

function numberToRods(value: number): RodState[] {
  const safe = Math.max(0, Math.min(9999999, Math.floor(value)));
  const rods = createEmptyRods();
  let remaining = safe;
  for (let r = ROD_COUNT - 1; r >= 0; r--) {
    const digit = remaining % 10;
    rods[r] = { upper: digit >= 5, lower: digit % 5 };
    remaining = Math.floor(remaining / 10);
  }
  return rods;
}

interface SorobanAbacusProps {
  soundEnabled: boolean;
  onToggleSound: () => void;
  selectedAge: number;
  onChallengeSolved?: (target: number) => void;
}

export function SorobanAbacus({
  soundEnabled,
  onToggleSound,
  selectedAge,
  onChallengeSolved,
}: SorobanAbacusProps) {
  const [rods, setRods] = useState<RodState[]>(createEmptyRods);
  const [challengeTarget, setChallengeTarget] = useState<number | null>(null);
  const [challengeLevel, setChallengeLevel] = useState<ChallengeLevel>('age');
  const [solvedCount, setSolvedCount] = useState(0);

  const agePreset = getAgePreset(selectedAge);

  const getChallengeMax = (level: ChallengeLevel): number => {
    if (level === 'age') return agePreset.sorobanMax;
    if (level === 'easy') return 99;
    if (level === 'medium') return 999;
    return 9999;
  };

  const { rodDigits, total } = useMemo(() => {
    let sum = 0;
    const digits = rods.map((rod, idx) => {
      const digit = (rod.upper ? 5 : 0) + rod.lower;
      sum += digit * Math.pow(10, ROD_COUNT - 1 - idx);
      return digit;
    });
    return { rodDigits: digits, total: sum };
  }, [rods]);

  const isChallengeSolved = challengeTarget !== null && total === challengeTarget;

  const checkSolved = (nextRods: RodState[], target: number | null) => {
    if (target === null) return;
    const nextTotal = nextRods.reduce(
      (acc, r, idx) => acc + ((r.upper ? 5 : 0) + r.lower) * Math.pow(10, ROD_COUNT - 1 - idx),
      0
    );
    if (nextTotal === target) {
      playSuccessChime(soundEnabled);
      setSolvedCount((c) => c + 1);
      onChallengeSolved?.(target);
    }
  };

  const toggleUpper = (rodIndex: number) => {
    playBeadClick(true, soundEnabled);
    setRods((prev) => {
      const next = prev.map((r, i) => (i === rodIndex ? { ...r, upper: !r.upper } : r));
      checkSolved(next, challengeTarget);
      return next;
    });
  };

  const toggleLower = (rodIndex: number, beadIndex: number) => {
    playBeadClick(false, soundEnabled);
    setRods((prev) => {
      const next = prev.map((r, i) => {
        if (i !== rodIndex) return r;
        return {
          ...r,
          lower: beadIndex < r.lower ? beadIndex : beadIndex + 1,
        };
      });
      checkSolved(next, challengeTarget);
      return next;
    });
  };

  const handleReset = () => {
    playTone(360, soundEnabled, 0.08, 'triangle', 0.08);
    setRods(createEmptyRods());
  };

  const startNewChallenge = (levelOverride?: ChallengeLevel) => {
    const level = levelOverride ?? challengeLevel;
    const max = getChallengeMax(level);
    let next = Math.floor(Math.random() * max) + 1;
    if (next === challengeTarget) {
      next = (next % max) + 1;
    }
    setRods(createEmptyRods());
    setChallengeTarget(next);
    playTone(500, soundEnabled, 0.07, 'sine', 0.08);
  };

  const handleDemoPreset = (val: number) => {
    setChallengeTarget(null);
    setRods(numberToRods(val));
    playBeadClick(true, soundEnabled);
  };

  return (
    <section id="abacus" className="mx-auto max-w-6xl px-2.5 py-12 sm:px-6 sm:py-16">
      <div className="mx-auto mb-8 max-w-2xl px-1.5 text-center sm:mb-10">
        <p className="mb-2 text-sm font-bold text-amber-700">تطبيق عملي مباشر</p>
        <h2 className="text-2xl font-extrabold tracking-tight text-slate-900 [text-wrap:balance] sm:text-3xl">
          المعداد التفاعلي (السوروبان)
        </h2>
        <p className="mt-2.5 text-sm leading-relaxed text-slate-600 sm:text-base">
          اضغط على الخرزات لتحريكها نحو العارضة الوسطى وشاهد الرقم يتكوّن لحظياً — مصمم ليناسب شاشة
          الهاتف كاملة بدون تمرير جانبي.
        </p>
      </div>

      <div className="rounded-2xl border border-slate-200 bg-white p-3 shadow-sm sm:rounded-3xl sm:p-8">
        {/* Top readout & control bar */}
        <div className="flex flex-col gap-4 border-b border-slate-200 pb-5 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-wrap items-center justify-between gap-3 sm:justify-start sm:gap-4">
            <div>
              <span className="mb-1 block text-xs font-bold text-slate-500">
                القيمة الحالية على المعداد
              </span>
              <div
                dir="ltr"
                aria-live="polite"
                className="min-w-[150px] rounded-xl bg-slate-950 px-4 py-2 text-center font-mono text-2xl font-bold tracking-wider text-amber-300 tabular-nums sm:min-w-[190px] sm:rounded-2xl sm:px-6 sm:py-2.5 sm:text-4xl"
              >
                {total.toLocaleString('en-US')}
              </div>
            </div>

            {challengeTarget !== null && (
              <div
                className={`rounded-xl border px-3.5 py-2 text-xs font-bold sm:rounded-2xl sm:px-4 sm:py-2.5 sm:text-sm ${
                  isChallengeSolved
                    ? 'border-emerald-300 bg-emerald-50 text-emerald-900'
                    : 'border-amber-300 bg-amber-50 text-amber-950'
                }`}
              >
                <div className="flex items-center gap-1.5 sm:gap-2">
                  {isChallengeSolved ? (
                    <CheckCircle2 className="h-4 w-4 text-emerald-600 sm:h-5 sm:w-5" aria-hidden="true" />
                  ) : (
                    <Target className="h-4 w-4 text-amber-700 sm:h-5 sm:w-5" aria-hidden="true" />
                  )}
                  <span>
                    المطلوب:{' '}
                    <strong className="font-mono text-base tabular-nums sm:text-lg" dir="ltr">
                      {challengeTarget.toLocaleString('en-US')}
                    </strong>
                  </span>
                </div>
                {isChallengeSolved && (
                  <p className="mt-1 text-[11px] font-semibold text-emerald-800 sm:text-xs">
                    أحسنت! إجابة صحيحة (المحلولة: {solvedCount})
                  </p>
                )}
              </div>
            )}
          </div>

          {/* Primary actions */}
          <div className="flex flex-wrap items-center gap-2">
            <select
              aria-label="مستوى تحدي المعداد"
              value={challengeLevel}
              onChange={(e) => {
                const next = e.target.value as ChallengeLevel;
                setChallengeLevel(next);
                if (challengeTarget !== null) {
                  startNewChallenge(next);
                }
              }}
              className="min-h-10 cursor-pointer rounded-xl border border-slate-300 bg-slate-50 px-2.5 text-xs font-semibold text-slate-800 sm:px-3 sm:text-sm"
            >
              <option value="age">
                مناسب لعمر {selectedAge} ({`1–${agePreset.sorobanMax.toLocaleString('en-US')}`})
              </option>
              <option value="easy">نطاق 1 – 99</option>
              <option value="medium">نطاق 1 – 999</option>
              <option value="hard">نطاق 1 – 9,999</option>
            </select>

            <button
              type="button"
              onClick={() => startNewChallenge()}
              className="inline-flex min-h-10 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-xl bg-amber-500 px-3.5 py-2 text-xs font-bold text-slate-950 transition-colors hover:bg-amber-400 sm:gap-2 sm:px-4 sm:text-sm"
            >
              <Target className="h-4 w-4" aria-hidden="true" />
              {challengeTarget !== null ? 'رقم جديد' : 'تحدي رقم'}
            </button>

            <button
              type="button"
              onClick={onToggleSound}
              aria-label={soundEnabled ? 'كتم الصوت' : 'تفعيل الصوت'}
              className="inline-flex min-h-10 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50 sm:text-sm"
            >
              {soundEnabled ? (
                <>
                  <Volume2 className="h-4 w-4 text-blue-800" aria-hidden="true" />
                  <span className="hidden sm:inline">الصوت</span>
                </>
              ) : (
                <>
                  <VolumeX className="h-4 w-4 text-slate-500" aria-hidden="true" />
                  <span className="hidden sm:inline">صامت</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={handleReset}
              className="inline-flex min-h-10 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-xl bg-blue-900 px-3.5 py-2 text-xs font-bold text-white transition-colors hover:bg-blue-800 sm:px-4 sm:text-sm"
            >
              <RotateCcw className="h-4 w-4" aria-hidden="true" />
              تصفير
            </button>
          </div>
        </div>

        {/* Fluid Soroban frame: fits completely on mobile phones with ZERO horizontal scroll */}
        <div className="mt-5 sm:mt-7">
          <div className="mx-auto w-full max-w-[780px]">
            <div
              dir="ltr"
              className="soroban-frame-surface w-full rounded-xl border-[5px] border-[#361805] px-1.5 select-none sm:rounded-2xl sm:border-[10px] sm:px-4"
            >
              <div className="grid grid-cols-7 gap-[3px] sm:gap-2">
                {rods.map((rod, rodIdx) => {
                  const placeLabel = ROD_LABELS_AR[rodIdx];
                  return (
                    <div key={placeLabel} className="relative flex flex-col items-center">
                      {/* Rod metal shaft */}
                      <div
                        aria-hidden="true"
                        className="soroban-rod-shaft pointer-events-none absolute inset-y-0 left-1/2 z-[1] w-[4px] -translate-x-1/2 sm:w-[6px]"
                      />

                      {/* Upper deck (Heaven bead = 5) */}
                      <div className="soroban-paper-deck relative h-[72px] w-full">
                        <button
                          type="button"
                          onClick={() => toggleUpper(rodIdx)}
                          aria-label={`${placeLabel}: خرزة الخمسة ${rod.upper ? 'مفعلة' : 'غير مفعلة'}`}
                          aria-pressed={rod.upper}
                          style={{
                            top: 6,
                            transform: `translate(-50%, ${rod.upper ? 38 : 0}px)`,
                          }}
                          className={`soroban-bead soroban-bead-hit absolute left-1/2 z-[2] h-[26px] w-[90%] max-w-[60px] cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-blue-800 ${
                            rod.upper ? 'soroban-bead-active' : ''
                          }`}
                        />
                      </div>

                      {/* Reckoning bar with unit dots on Millions, Thousands, Units */}
                      <div className="soroban-bar relative z-[3] flex h-[10px] w-[calc(100%+4px)] items-center justify-center sm:h-[12px] sm:w-[calc(100%+8px)]">
                        {(rodIdx === 0 || rodIdx === 3 || rodIdx === 6) && (
                          <span
                            aria-hidden="true"
                            className="h-1.5 w-1.5 rounded-full bg-amber-100 shadow-inner sm:h-2 sm:w-2"
                          />
                        )}
                      </div>

                      {/* Lower deck (4 Earth beads = 1 each) */}
                      <div className="soroban-paper-deck relative h-[162px] w-full">
                        {[0, 1, 2, 3].map((beadIdx) => {
                          const isActive = beadIdx < rod.lower;
                          return (
                            <button
                              key={beadIdx}
                              type="button"
                              onClick={() => toggleLower(rodIdx, beadIdx)}
                              aria-label={`${placeLabel}: خرزة سفلية ${beadIdx + 1} ${isActive ? 'مفعلة' : 'غير مفعلة'}`}
                              aria-pressed={isActive}
                              style={{
                                top: 3 + beadIdx * 29,
                                transform: `translate(-50%, ${isActive ? 0 : 42}px)`,
                              }}
                              className={`soroban-bead soroban-bead-hit absolute left-1/2 z-[2] h-[26px] w-[90%] max-w-[60px] cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-blue-800 ${
                                isActive ? 'soroban-bead-active' : ''
                              }`}
                            />
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Place value readouts below rods */}
            <div dir="ltr" className="mt-2.5 grid grid-cols-7 gap-[3px] text-center sm:mt-3 sm:gap-2">
              {rodDigits.map((digit, idx) => (
                <div
                  key={ROD_LABELS_AR[idx]}
                  className={`rounded-lg border px-0.5 py-1.5 transition-colors sm:rounded-xl sm:px-1.5 sm:py-2 ${
                    digit > 0
                      ? 'border-amber-300 bg-amber-50'
                      : 'border-slate-200 bg-slate-50'
                  }`}
                >
                  <div className="font-mono text-sm font-bold text-blue-950 tabular-nums sm:text-lg">
                    {digit}
                  </div>
                  <div className="truncate text-[9.5px] font-semibold text-slate-600 sm:hidden">
                    {ROD_SHORT_LABELS_AR[idx]}
                  </div>
                  <div className="hidden truncate text-[11px] font-semibold text-slate-600 sm:block">
                    {ROD_LABELS_AR[idx]}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Helpful quick-example triggers for parents & students */}
        <div className="mt-5 flex flex-wrap items-center justify-between gap-2.5 border-t border-slate-100 pt-4 text-xs text-slate-600">
          <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
            <span className="font-bold text-slate-700">أمثلة سريعة:</span>
            {[7, 42, 365, 1250].map((sample) => (
              <button
                key={sample}
                type="button"
                onClick={() => handleDemoPreset(sample)}
                className="min-h-8 cursor-pointer rounded-lg border border-slate-200 bg-slate-50 px-2.5 font-mono font-semibold text-slate-800 tabular-nums transition-colors hover:border-blue-300 hover:bg-blue-50 hover:text-blue-900 sm:px-3"
              >
                {sample.toLocaleString('en-US')}
              </button>
            ))}
          </div>
          {challengeTarget !== null && (
            <button
              type="button"
              onClick={() => setChallengeTarget(null)}
              className="cursor-pointer font-semibold text-slate-500 underline-offset-4 hover:text-slate-800 hover:underline"
            >
              إيقاف التحدي
            </button>
          )}
        </div>
      </div>
    </section>
  );
}
