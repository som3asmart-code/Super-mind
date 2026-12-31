import { useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  Palette,
  RotateCcw,
  Target,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { getAgePreset } from '../data/ageGroups';
import { ABACUS_THEME_META, AbacusTheme } from '../types/platform';
import { ROD_LABELS_AR, RodState } from '../types/ucmas';
import { readStorage, writeStorage } from '../utils/storage';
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
  defaultTheme?: AbacusTheme;
  onChallengeSolved?: (target: number) => void;
}

const ABACUS_THEME_KEY = 'supermind_abacus_theme_v1';

export function SorobanAbacus({
  soundEnabled,
  onToggleSound,
  selectedAge,
  defaultTheme = 'classic',
  onChallengeSolved,
}: SorobanAbacusProps) {
  const [rods, setRods] = useState<RodState[]>(createEmptyRods);
  const [challengeTarget, setChallengeTarget] = useState<number | null>(null);
  const [challengeLevel, setChallengeLevel] = useState<ChallengeLevel>('age');
  const [solvedCount, setSolvedCount] = useState(0);
  const [abacusTheme, setAbacusTheme] = useState<AbacusTheme>(() =>
    readStorage<AbacusTheme>(ABACUS_THEME_KEY, defaultTheme)
  );

  useEffect(() => {
    const saved = readStorage<AbacusTheme | null>(ABACUS_THEME_KEY, null);
    if (!saved && defaultTheme) {
      setAbacusTheme(defaultTheme);
    }
  }, [defaultTheme]);

  const handleSelectTheme = (next: AbacusTheme) => {
    setAbacusTheme(next);
    writeStorage(ABACUS_THEME_KEY, next);
  };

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
    <section id="abacus" className="mx-auto max-w-6xl px-2.5 py-10 sm:px-6 sm:py-14">
      <div className="mx-auto mb-7 max-w-2xl px-1.5 text-center sm:mb-9">
        <p className="mb-1.5 text-sm font-bold text-amber-700">تطبيق عملي مباشر</p>
        <h2 className="text-2xl font-extrabold tracking-tight text-slate-900 [text-wrap:balance] sm:text-3xl">
          المعداد التفاعلي (السوروبان)
        </h2>
      </div>

      <div className="rounded-2xl border border-slate-200 bg-white p-3 shadow-sm sm:rounded-3xl sm:p-7">
        {/* Top readout & controls */}
        <div className="flex flex-col gap-4 border-b border-slate-200 pb-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-wrap items-center justify-between gap-3 sm:justify-start sm:gap-4">
            <div>
              <span className="mb-1 block text-xs font-bold text-slate-500">
                القيمة الحالية
              </span>
              <div
                dir="ltr"
                aria-live="polite"
                className="min-w-[140px] rounded-xl bg-slate-950 px-4 py-2 text-center font-mono text-2xl font-bold tracking-wider text-amber-300 tabular-nums sm:min-w-[180px] sm:rounded-2xl sm:px-6 sm:py-2.5 sm:text-3xl"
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
                  <p className="mt-0.5 text-[11px] font-semibold text-emerald-800 sm:text-xs">
                    أحسنت! (المحلولة: {solvedCount})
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
                عمر {selectedAge} (1–{agePreset.sorobanMax.toLocaleString('en-US')})
              </option>
              <option value="easy">1 – 99</option>
              <option value="medium">1 – 999</option>
              <option value="hard">1 – 9,999</option>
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

        {/* Live Abacus color theme selector */}
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-100 bg-slate-50/70 px-3 py-2">
          <div className="flex items-center gap-1.5 text-xs font-bold text-slate-600">
            <Palette className="h-3.5 w-3.5 text-slate-500" aria-hidden="true" />
            <span>لون المعداد:</span>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {(Object.keys(ABACUS_THEME_META) as AbacusTheme[]).map((themeId) => {
              const meta = ABACUS_THEME_META[themeId];
              const active = abacusTheme === themeId;
              return (
                <button
                  key={themeId}
                  type="button"
                  onClick={() => handleSelectTheme(themeId)}
                  className={`inline-flex min-h-7 cursor-pointer items-center gap-1.5 rounded-lg border px-2 text-[11px] font-bold transition-all ${
                    active
                      ? 'border-blue-900 bg-white text-blue-950 shadow-sm'
                      : 'border-slate-200 bg-white/70 text-slate-600 hover:bg-white'
                  }`}
                >
                  <span className={`h-3 w-3 rounded-full ${meta.swatch}`} aria-hidden="true" />
                  <span>{meta.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Complete self-contained themed Soroban frame with integrated labels & digits INSIDE */}
        <div className="mt-4 sm:mt-5">
          <div
            dir="ltr"
            data-abacus-theme={abacusTheme}
            className="soroban-themed soroban-frame-surface mx-auto w-full max-w-[780px] overflow-hidden rounded-2xl border-[6px] p-1.5 select-none sm:border-[10px] sm:p-2.5"
          >
            {/* Integrated Top Header Bar INSIDE the frame showing each rod's Arabic name */}
            <div className="soroban-rail mb-1 grid grid-cols-7 gap-[3px] rounded-t-lg px-0.5 py-1.5 text-center sm:mb-1.5 sm:gap-2 sm:py-2">
              {ROD_LABELS_AR.map((label, idx) => (
                <div key={label} className="truncate font-bold">
                  <span className="text-[9.5px] sm:hidden">{ROD_SHORT_LABELS_AR[idx]}</span>
                  <span className="hidden text-xs sm:inline">{label}</span>
                </div>
              ))}
            </div>

            {/* Interactive Beads Grid strictly clipped inside frame */}
            <div className="grid grid-cols-7 gap-[3px] overflow-hidden rounded-sm sm:gap-2">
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
                    <div className="soroban-paper-deck relative h-[72px] w-full overflow-hidden">
                      <button
                        type="button"
                        onClick={() => toggleUpper(rodIdx)}
                        aria-label={`${placeLabel}: خرزة الخمسة ${rod.upper ? 'مفعلة' : 'غير مفعلة'}`}
                        aria-pressed={rod.upper}
                        style={{
                          top: 6,
                          transform: `translate(-50%, ${rod.upper ? 38 : 0}px)`,
                        }}
                        className={`soroban-bead soroban-bead-hit absolute left-1/2 z-[2] h-[26px] w-[88%] max-w-[60px] cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-blue-800 ${
                          rod.upper ? 'soroban-bead-active' : ''
                        }`}
                      />
                    </div>

                    {/* Reckoning bar with unit dots on Millions, Thousands, Units */}
                    <div className="soroban-bar relative z-[3] flex h-[10px] w-full items-center justify-center sm:h-[12px]">
                      {(rodIdx === 0 || rodIdx === 3 || rodIdx === 6) && (
                        <span
                          aria-hidden="true"
                          className="h-1.5 w-1.5 rounded-full bg-amber-100 shadow-inner sm:h-2 sm:w-2"
                        />
                      )}
                    </div>

                    {/* Lower deck (4 Earth beads = 1 each) */}
                    <div className="soroban-paper-deck relative h-[162px] w-full overflow-hidden">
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
                            className={`soroban-bead soroban-bead-hit absolute left-1/2 z-[2] h-[26px] w-[88%] max-w-[60px] cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-blue-800 ${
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

            {/* Integrated Bottom Digit Rail INSIDE the frame */}
            <div className="soroban-rail mt-1 grid grid-cols-7 gap-[3px] rounded-b-lg px-0.5 py-1.5 text-center sm:mt-1.5 sm:gap-2 sm:py-2">
              {rodDigits.map((digit, idx) => (
                <div
                  key={ROD_LABELS_AR[idx]}
                  className={`rounded-md py-0.5 font-mono text-sm font-bold tabular-nums transition-colors sm:text-lg ${
                    digit > 0 ? 'soroban-digit-active' : 'opacity-75'
                  }`}
                >
                  {digit}
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Helpful quick-example triggers */}
        <div className="mt-4 flex flex-wrap items-center justify-between gap-2.5 border-t border-slate-100 pt-3.5 text-xs text-slate-600">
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
