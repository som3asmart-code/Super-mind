import { useEffect, useMemo, useState } from 'react';
import { Calculator, Clock, Timer, Zap } from 'lucide-react';
import { EvaluationRecord } from '../types/evaluation';
import { AuthSessionUser, TimedExamConfig } from '../types/exams';
import { HERO_THEME_META, SiteConfig, VisibilityPermissions } from '../types/platform';
import { SorobanAbacus } from './SorobanAbacus';
import { SpeedTests } from './SpeedTests';
import { TimedExamRunner } from './TimedExamRunner';

type TestSectionId = 'timed' | 'flash' | 'quiz' | 'soroban';

interface TestsHubProps {
  siteConfig: SiteConfig;
  permissions: VisibilityPermissions;
  exams: TimedExamConfig[];
  requireStudentLogin: boolean;
  sessionUser: AuthSessionUser | null;
  selectedAge: number;
  soundEnabled: boolean;
  onChangeAge: (age: number) => void;
  onToggleSound: () => void;
  onLoginSuccess: (user: AuthSessionUser) => void;
  onLogout: () => void;
  onRecordEvaluation: (record: Omit<EvaluationRecord, 'id' | 'createdAt'>) => void;
  onExamCompleted: () => void;
}

export function TestsHub({
  siteConfig,
  permissions,
  exams,
  requireStudentLogin,
  sessionUser,
  selectedAge,
  soundEnabled,
  onChangeAge,
  onToggleSound,
  onLoginSuccess,
  onLogout,
  onRecordEvaluation,
  onExamCompleted,
}: TestsHubProps) {
  const theme = HERO_THEME_META[siteConfig.heroTheme] || HERO_THEME_META.navy;

  const tabs = useMemo(
    () =>
      (
        [
          {
            id: 'timed' as const,
            label: 'اختبارات بوقت',
            hint: 'حسب المنهج والعمر',
            icon: Clock,
            visible: permissions.showTests,
            activeBg: `${theme.primaryBg} text-white shadow-sm`,
            iconTint: 'bg-blue-50 text-blue-900',
          },
          {
            id: 'flash' as const,
            label: 'الفلاش أنزان',
            hint: 'تحت بعض / وميض',
            icon: Zap,
            visible: permissions.showFlashAnzan,
            activeBg: 'bg-amber-500 text-slate-950 shadow-sm',
            iconTint: 'bg-amber-50 text-amber-700',
          },
          {
            id: 'quiz' as const,
            label: 'تحدي السرعة',
            hint: 'مسائل سريعة بوقت',
            icon: Timer,
            visible: permissions.showFlashAnzan,
            activeBg: 'bg-emerald-700 text-white shadow-sm',
            iconTint: 'bg-emerald-50 text-emerald-700',
          },
          {
            id: 'soroban' as const,
            label: 'المعداد',
            hint: 'سوروبان تفاعلي ملوّن',
            icon: Calculator,
            visible: permissions.showSoroban,
            activeBg: 'bg-indigo-800 text-white shadow-sm',
            iconTint: 'bg-indigo-50 text-indigo-800',
          },
        ] as const
      ).filter((t) => t.visible),
    [permissions.showTests, permissions.showFlashAnzan, permissions.showSoroban, theme.primaryBg]
  );

  const [activeTab, setActiveTab] = useState<TestSectionId>(() => tabs[0]?.id || 'soroban');

  useEffect(() => {
    if (!tabs.some((t) => t.id === activeTab) && tabs[0]) {
      setActiveTab(tabs[0].id);
    }
  }, [tabs, activeTab]);

  if (tabs.length === 0) {
    return (
      <section className="mx-auto max-w-4xl px-4 py-12 text-center">
        <div className="rounded-3xl border border-slate-200 bg-white p-8 shadow-sm">
          <p className="text-base font-extrabold text-slate-800">
            لا توجد أقسام تدريب أو اختبارات مفعلة حالياً لهذا الحساب.
          </p>
        </div>
      </section>
    );
  }

  const gridColsClass =
    tabs.length === 4
      ? 'grid-cols-2 sm:grid-cols-4'
      : tabs.length === 3
        ? 'grid-cols-3'
        : tabs.length === 2
          ? 'grid-cols-2'
          : 'grid-cols-1';

  return (
    <div className="mx-auto max-w-6xl px-3 pb-10 pt-5 sm:px-6 sm:pt-7">
      {/* Dedicated Icon Switcher Bar — shows only one section at a time */}
      <div className="mb-5 rounded-2xl border border-slate-200 bg-white p-2.5 shadow-sm sm:rounded-3xl sm:p-3">
        <div
          role="tablist"
          aria-label="أقسام الاختبارات والتدريب"
          className={`grid ${gridColsClass} gap-2`}
        >
          {tabs.map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                role="tab"
                type="button"
                aria-selected={isActive}
                onClick={() => setActiveTab(tab.id)}
                className={`flex min-h-[68px] cursor-pointer flex-col items-center justify-center gap-1 rounded-2xl border px-2 py-2.5 text-center transition-all sm:min-h-[76px] sm:flex-row sm:gap-3 sm:px-4 sm:text-right ${
                  isActive
                    ? `border-transparent ${tab.activeBg}`
                    : 'border-slate-200 bg-slate-50/70 text-slate-800 hover:border-slate-300 hover:bg-slate-100'
                }`}
              >
                <span
                  className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl sm:h-10 sm:w-10 ${
                    isActive ? 'bg-white/20 text-current' : tab.iconTint
                  }`}
                >
                  <Icon className="h-5 w-5" aria-hidden="true" />
                </span>
                <span className="min-w-0">
                  <span className="block whitespace-nowrap text-xs font-extrabold sm:text-sm">
                    {tab.label}
                  </span>
                  <span
                    className={`hidden truncate text-[11px] font-semibold sm:block ${
                      isActive ? 'opacity-85' : 'text-slate-500'
                    }`}
                  >
                    {tab.hint}
                  </span>
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Active Section Only (no vertical scrolling through multiple tools) */}
      {activeTab === 'timed' && permissions.showTests && (
        <div className="animate-stage-pop">
          <div className="mb-4 text-center">
            <h1 className="text-xl font-extrabold tracking-tight text-slate-900 sm:text-2xl">
              {siteConfig.timedExamsHeading}
            </h1>
            {siteConfig.timedExamsSubtitle.trim() && (
              <p className="mt-1 text-xs text-slate-600 sm:text-sm">
                {siteConfig.timedExamsSubtitle}
              </p>
            )}
          </div>
          <TimedExamRunner
            exams={exams}
            requireStudentLogin={requireStudentLogin}
            sessionUser={sessionUser}
            selectedAge={selectedAge}
            soundEnabled={soundEnabled}
            onLoginSuccess={onLoginSuccess}
            onLogout={onLogout}
            onRecordEvaluation={(rec) => {
              onRecordEvaluation(rec);
              onExamCompleted();
            }}
          />
        </div>
      )}

      {activeTab === 'flash' && permissions.showFlashAnzan && (
        <div className="animate-stage-pop">
          <SpeedTests
            lockedMode="flash"
            soundEnabled={soundEnabled}
            selectedAge={selectedAge}
            onChangeAge={onChangeAge}
            onRecordResult={onRecordEvaluation}
          />
        </div>
      )}

      {activeTab === 'quiz' && permissions.showFlashAnzan && (
        <div className="animate-stage-pop">
          <SpeedTests
            lockedMode="quiz"
            soundEnabled={soundEnabled}
            selectedAge={selectedAge}
            onChangeAge={onChangeAge}
            onRecordResult={onRecordEvaluation}
          />
        </div>
      )}

      {activeTab === 'soroban' && permissions.showSoroban && (
        <div className="animate-stage-pop">
          <SorobanAbacus
            soundEnabled={soundEnabled}
            onToggleSound={onToggleSound}
            selectedAge={selectedAge}
            defaultTheme={siteConfig.abacusTheme}
            onChallengeSolved={(target) =>
              onRecordEvaluation({
                kind: 'soroban',
                age: selectedAge,
                score: 1,
                total: 1,
                accuracy: 100,
                detail: `تمثيل الرقم ${target.toLocaleString('en-US')}`,
              })
            }
          />
        </div>
      )}
    </div>
  );
}
