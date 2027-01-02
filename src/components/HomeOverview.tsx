import {
  ArrowLeft,
  Award,
  BookOpen,
  ClipboardCheck,
  Gift,
  Images,
  MessageCircle,
  Sparkles,
  Zap,
} from 'lucide-react';
import { getAgePreset } from '../data/ageGroups';
import { AppView } from '../types/evaluation';
import { AuthSessionUser } from '../types/exams';
import {
  CustomBlockAccent,
  HERO_THEME_META,
  ProgramTrack,
  SiteConfig,
  VisibilityPermissions,
} from '../types/platform';
import { HeroSection } from './HeroSection';

interface HomeOverviewProps {
  siteConfig: SiteConfig;
  selectedAge: number;
  totalTestsCompleted: number;
  studentPoints: number;
  permissions: VisibilityPermissions;
  programs: ProgramTrack[];
  sessionUser?: AuthSessionUser | null;
  onNavigate: (view: AppView) => void;
}

const BLOCK_ACCENT_STYLES: Record<
  CustomBlockAccent,
  { border: string; badge: string; bar: string }
> = {
  blue: {
    border: 'border-blue-200',
    badge: 'bg-blue-100 text-blue-900',
    bar: 'bg-blue-800',
  },
  amber: {
    border: 'border-amber-200',
    badge: 'bg-amber-100 text-amber-900',
    bar: 'bg-amber-500',
  },
  emerald: {
    border: 'border-emerald-200',
    badge: 'bg-emerald-100 text-emerald-900',
    bar: 'bg-emerald-600',
  },
  indigo: {
    border: 'border-indigo-200',
    badge: 'bg-indigo-100 text-indigo-900',
    bar: 'bg-indigo-600',
  },
  rose: {
    border: 'border-rose-200',
    badge: 'bg-rose-100 text-rose-900',
    bar: 'bg-rose-600',
  },
};

export function HomeOverview({
  siteConfig,
  selectedAge,
  totalTestsCompleted,
  studentPoints,
  permissions,
  programs,
  sessionUser,
  onNavigate,
}: HomeOverviewProps) {
  const showTestsEntry =
    permissions.showTests || permissions.showFlashAnzan || permissions.showSoroban;
  const studentAge = sessionUser?.role === 'student' && sessionUser.age ? sessionUser.age : selectedAge;
  const agePreset = getAgePreset(studentAge);
  const theme = HERO_THEME_META[siteConfig.heroTheme] || HERO_THEME_META.navy;

  const allSections: {
    id: AppView;
    visible: boolean;
    title: string;
    subtitle: string;
    description: string;
    action: string;
    icon: typeof BookOpen;
    iconBg: string;
    accentText: string;
  }[] = [
    {
      id: 'explain',
      visible: permissions.showExplain,
      title: 'شرح البرنامج',
      subtitle: `${siteConfig.brandName} · دليل ولي الأمر والطالب`,
      description:
        'تعرّف على فوائد الحساب الذهني، مستويات البرنامج، وطريقة قراءة وتحريك خرزات المعداد بسهولة.',
      action: 'افتح الشرح والدليل',
      icon: BookOpen,
      iconBg: 'bg-blue-50 text-blue-900',
      accentText: 'text-blue-900',
    },
    {
      id: 'tests',
      visible: showTestsEntry,
      title: 'التدريب والاختبارات',
      subtitle: `مناسب لعمر ${selectedAge} ${selectedAge <= 10 ? 'سنوات' : 'سنة'}`,
      description:
        'معداد السوروبان داخل إطاره بدون تمرير، مع اختبارات الوقت والفلاش أنزان وتحدي السرعة.',
      action: 'ابدأ التدريب',
      icon: Zap,
      iconBg: 'bg-amber-50 text-amber-700',
      accentText: 'text-amber-800',
    },
    {
      id: 'evaluate',
      visible: permissions.showEvaluate,
      title: 'التقييم والمتابعة',
      subtitle:
        totalTestsCompleted > 0
          ? `${totalTestsCompleted} محاولة مسجّلة`
          : 'تحديد مستوى سريع',
      description:
        'اختبار تحديد مستوى في 5 أسئلة، سجل درجات ودقة تلقائي، ومشاركة النتيجة عبر واتساب.',
      action: 'افتح التقييم',
      icon: ClipboardCheck,
      iconBg: 'bg-emerald-50 text-emerald-700',
      accentText: 'text-emerald-800',
    },
    {
      id: 'rewards',
      visible: permissions.showRewards,
      title: 'البرامج والهدايا',
      subtitle: `${studentPoints} نقطة مكتسبة`,
      description:
        'تصفح البرامج التدريبية المخصصة، افتح الهدايا بنقاطك، واطبع شهادة التقدير الرسمية.',
      action: 'افتح الهدايا والشهادة',
      icon: Gift,
      iconBg: 'bg-indigo-50 text-indigo-800',
      accentText: 'text-indigo-800',
    },
    {
      id: 'gallery',
      visible: permissions.showGallery,
      title: 'مجلة الحضور',
      subtitle: 'صور وفيديوهات الطلاب',
      description:
        'تصفح شريط المجلة المصوّر الذي يضم لحظات وتدريبات الطلاب أثناء الحضور.',
      action: 'افتح شريط المجلة',
      icon: Images,
      iconBg: 'bg-amber-50 text-amber-800',
      accentText: 'text-amber-800',
    },
  ];
  const sections = allSections.filter((sec) => sec.visible);

  const gridColsClass =
    sections.length >= 5
      ? 'sm:grid-cols-2 lg:grid-cols-3'
      : sections.length === 4
        ? 'sm:grid-cols-2 lg:grid-cols-4'
        : sections.length === 3
          ? 'md:grid-cols-3'
          : sections.length === 2
            ? 'md:grid-cols-2'
            : 'grid-cols-1';

  const visibleCustomBlocks = siteConfig.customBlocks.filter((b) => b.active);

  return (
    <div>
      {sessionUser?.role === 'student' && (
        <section className="mx-auto max-w-6xl px-3 pt-4 sm:px-6 sm:pt-5">
          <div
            className={`flex flex-wrap items-center justify-between gap-3 rounded-2xl border px-4 py-3.5 shadow-sm sm:px-5 ${theme.border} ${theme.softBg}`}
          >
            <div className="flex items-start gap-3">
              <div
                className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-white ${theme.primaryBg}`}
              >
                <Sparkles className="h-5 w-5" aria-hidden="true" />
              </div>
              <div>
                <h2 className="text-sm font-extrabold text-slate-900 sm:text-base">
                  أهلاً بك يا بطل، {sessionUser.displayName}
                </h2>
                <p className="mt-0.5 text-xs font-semibold text-slate-700">
                  عمر {studentAge} {studentAge <= 10 ? 'سنوات' : 'سنة'} · {agePreset.stageLabel} · تم ضبط الأقسام تلقائياً لتناسب عمرك
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('messages')}
              className={`inline-flex min-h-9 shrink-0 cursor-pointer items-center gap-1.5 rounded-xl px-3.5 text-xs font-bold text-white transition-colors ${theme.primaryBg} ${theme.primaryHover}`}
            >
              <MessageCircle className="h-4 w-4" aria-hidden="true" />
              مراسلة المعلمة
            </button>
          </div>
        </section>
      )}

      <HeroSection siteConfig={siteConfig} onNavigate={onNavigate} />

      {/* Owner-added custom home cards/announcements */}
      {visibleCustomBlocks.length > 0 && (
        <section className="mx-auto max-w-6xl px-4 pb-8 sm:px-6">
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {visibleCustomBlocks.map((blk) => {
              const style = BLOCK_ACCENT_STYLES[blk.accent] || BLOCK_ACCENT_STYLES.blue;
              return (
                <div
                  key={blk.id}
                  className={`relative overflow-hidden rounded-2xl border bg-white p-5 shadow-sm ${style.border}`}
                >
                  <div className={`pointer-events-none absolute inset-x-0 top-0 h-1 ${style.bar}`} />
                  {blk.badge && (
                    <span
                      className={`mb-2.5 inline-block rounded-lg px-2.5 py-0.5 text-[11px] font-bold ${style.badge}`}
                    >
                      {blk.badge}
                    </span>
                  )}
                  <h3 className="text-base font-extrabold text-slate-900">{blk.title}</h3>
                  {blk.body && (
                    <p className="mt-1.5 whitespace-pre-line text-sm leading-relaxed text-slate-600">
                      {blk.body}
                    </p>
                  )}
                </div>
              );
            })}
          </div>
        </section>
      )}

      {sections.length > 0 && (
        <section className="mx-auto max-w-6xl px-4 pb-12 pt-4 sm:px-6 lg:pb-14">
          <div className="mb-8 text-center">
            <p className="mb-1.5 text-sm font-bold text-blue-800">
              {siteConfig.sectionsSubheading}
            </p>
            <h2 className="text-2xl font-extrabold tracking-tight text-slate-900 [text-wrap:balance] sm:text-3xl">
              {siteConfig.sectionsHeading}
            </h2>
          </div>

          <div className={`grid gap-4 sm:gap-5 ${gridColsClass}`}>
            {sections.map((sec) => {
              const Icon = sec.icon;
              return (
                <button
                  key={sec.id}
                  type="button"
                  onClick={() => onNavigate(sec.id)}
                  className="group flex h-full cursor-pointer flex-col rounded-2xl border border-slate-200 bg-white p-6 text-right shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:border-blue-300 hover:shadow-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-900"
                >
                  <div
                    className={`mb-4 flex h-12 w-12 items-center justify-center rounded-xl ${sec.iconBg}`}
                  >
                    <Icon className="h-6 w-6" aria-hidden="true" />
                  </div>
                  <p className="text-xs font-bold text-slate-500">{sec.subtitle}</p>
                  <h3 className="mt-1 text-lg font-extrabold text-slate-900">{sec.title}</h3>
                  <p className="mt-2 flex-1 text-sm leading-relaxed text-slate-600">
                    {sec.description}
                  </p>
                  <span
                    className={`mt-5 inline-flex items-center gap-2 text-sm font-extrabold ${sec.accentText}`}
                  >
                    <span>{sec.action}</span>
                    <ArrowLeft
                      className="h-4 w-4 transition-transform duration-150 group-hover:-translate-x-1"
                      aria-hidden="true"
                    />
                  </span>
                </button>
              );
            })}
          </div>
        </section>
      )}

      {/* Compact Programs & Certificate highlight on Home */}
      {permissions.showRewards && programs.length > 0 && (
        <section className="mx-auto max-w-6xl px-4 pb-12 sm:px-6 lg:pb-14">
          <div className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm sm:p-8">
            <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
              <div>
                <p className="text-xs font-bold text-amber-700">برامج {siteConfig.brandName}</p>
                <h2 className="mt-1 text-xl font-extrabold text-slate-900 sm:text-2xl">
                  مسارات التدريب والهدايا وشهادة التقدير
                </h2>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('rewards')}
                className="inline-flex min-h-10 cursor-pointer items-center gap-2 rounded-xl bg-blue-900 px-4 text-xs font-bold text-white transition-colors hover:bg-blue-800 sm:text-sm"
              >
                <Award className="h-4 w-4" aria-hidden="true" />
                <span>عرض الهدايا والشهادة</span>
              </button>
            </div>

            <div className="grid gap-4 md:grid-cols-3">
              {programs.slice(0, 3).map((prog) => (
                <div
                  key={prog.id}
                  className="flex flex-col rounded-2xl border border-slate-200/80 bg-slate-50/70 p-4"
                >
                  <div className="mb-2 flex items-center justify-between text-xs font-bold">
                    <span className="text-blue-900">{prog.ageRange}</span>
                    <span className="text-amber-700">{prog.levelCount}</span>
                  </div>
                  <h3 className="text-base font-extrabold text-slate-900">{prog.title}</h3>
                  <p className="mt-1.5 text-xs leading-relaxed text-slate-600">{prog.summary}</p>
                </div>
              ))}
            </div>
          </div>
        </section>
      )}
    </div>
  );
}
