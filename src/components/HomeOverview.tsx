import {
  ArrowLeft,
  BookOpen,
  ClipboardCheck,
  Zap,
} from 'lucide-react';
import { AppView } from '../types/evaluation';
import { TeacherProfile } from '../types/ucmas';
import { HeroSection } from './HeroSection';

interface HomeOverviewProps {
  profile: TeacherProfile;
  selectedAge: number;
  totalTestsCompleted: number;
  onNavigate: (view: AppView) => void;
}

export function HomeOverview({
  profile,
  selectedAge,
  totalTestsCompleted,
  onNavigate,
}: HomeOverviewProps) {
  const sections: {
    id: AppView;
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
      title: 'الشرح والدليل',
      subtitle: 'قسم مستقل لولي الأمر والطالب',
      description:
        'فوائد برنامج سوبر مايند، خطة المتابعة المنزلية، مستويات البرنامج الأربعة، وطريقة قراءة خرزات المعداد ببساطة.',
      action: 'افتح قسم الشرح',
      icon: BookOpen,
      iconBg: 'bg-blue-50 text-blue-900',
      accentText: 'text-blue-900',
    },
    {
      id: 'tests',
      title: 'التدريب والاختبارات',
      subtitle: `مضبوط حالياً لعمر ${selectedAge} ${selectedAge <= 10 ? 'سنوات' : 'سنة'}`,
      description:
        'معداد سوروبان تفاعلي يناسب الهاتف بدون تمرير، مع اختبار الفلاش أنزان وتحدي الدقيقة المناسبة لأعمار 4 إلى 16 سنة.',
      action: 'ابدأ التدريب والاختبارات',
      icon: Zap,
      iconBg: 'bg-amber-50 text-amber-700',
      accentText: 'text-amber-800',
    },
    {
      id: 'evaluate',
      title: 'التقييم والمتابعة',
      subtitle:
        totalTestsCompleted > 0
          ? `${totalTestsCompleted} محاولة مسجّلة`
          : 'اختبار تحديد مستوى سريع',
      description:
        'أجرِ اختبار تحديد المستوى في 5 أسئلة، وتابع سجل الدرجات ونسبة الدقة وتوصيات المتابعة، مع إرسال النتيجة بالواتساب.',
      action: 'افتح التقييم والمتابعة',
      icon: ClipboardCheck,
      iconBg: 'bg-emerald-50 text-emerald-700',
      accentText: 'text-emerald-800',
    },
  ];

  return (
    <div>
      <HeroSection profile={profile} onNavigate={onNavigate} />

      <section className="mx-auto max-w-6xl px-4 pb-12 pt-4 sm:px-6 lg:pb-16">
        <div className="mb-8 text-center">
          <p className="mb-1.5 text-sm font-bold text-blue-800">واجهة سهلة لولي الأمر والطالب</p>
          <h2 className="text-2xl font-extrabold tracking-tight text-slate-900 [text-wrap:balance] sm:text-3xl">
            اختر القسم الذي تريد البدء به
          </h2>
        </div>

        <div className="grid gap-5 md:grid-cols-3">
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
                  className={`mb-5 flex h-12 w-12 items-center justify-center rounded-xl ${sec.iconBg}`}
                >
                  <Icon className="h-6 w-6" aria-hidden="true" />
                </div>
                <p className="text-xs font-bold text-slate-500">{sec.subtitle}</p>
                <h3 className="mt-1 text-xl font-extrabold text-slate-900">{sec.title}</h3>
                <p className="mt-2.5 flex-1 text-sm leading-relaxed text-slate-600">
                  {sec.description}
                </p>
                <span
                  className={`mt-6 inline-flex items-center gap-2 text-sm font-extrabold ${sec.accentText}`}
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
    </div>
  );
}
