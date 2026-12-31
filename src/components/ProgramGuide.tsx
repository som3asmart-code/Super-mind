import { useState } from 'react';
import {
  ArrowLeft,
  Award,
  Brain,
  CalendarCheck,
  Check,
  Gamepad2,
  Zap,
} from 'lucide-react';
import { AppView } from '../types/evaluation';

type ProgramTabId = 'parent' | 'student' | 'levels' | 'howto';

const PROGRAM_TABS: { id: ProgramTabId; label: string }[] = [
  { id: 'parent', label: 'رسالة لولي الأمر' },
  { id: 'student', label: 'رسالة للطالب' },
  { id: 'levels', label: 'مستويات البرنامج' },
  { id: 'howto', label: 'كيف نقرأ المعداد؟' },
];

interface ProgramGuideProps {
  onNavigate?: (view: AppView) => void;
}

export function ProgramGuide({ onNavigate }: ProgramGuideProps) {
  const [activeTab, setActiveTab] = useState<ProgramTabId>('parent');

  return (
    <section id="program" className="mx-auto max-w-6xl px-4 py-14 sm:px-6 lg:py-16">
      <div className="mx-auto mb-10 max-w-2xl text-center">
        <p className="mb-2 text-sm font-bold text-blue-800">لولي الأمر والطالب</p>
        <h2 className="text-2xl font-extrabold tracking-tight text-slate-900 [text-wrap:balance] sm:text-3xl">
          ما هو برنامج سوبر مايند (Super Mind) والحساب الذهني؟
        </h2>
        <p className="mt-3 text-base leading-relaxed text-slate-600">
          برنامج علمي يعتمد على المعداد الياباني (السوروبان) لتحفيز الذاكرة التصويرية، ثم الانتقال
          للحساب التخيلي بدون معداد.
        </p>
      </div>

      {/* Segmented interactive tabs */}
      <div className="mb-8 flex justify-center">
        <div
          role="tablist"
          aria-label="أقسام شرح البرنامج"
          className="flex flex-wrap justify-center gap-1.5 rounded-2xl border border-slate-200 bg-slate-100/90 p-1.5"
        >
          {PROGRAM_TABS.map((tab) => {
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                role="tab"
                type="button"
                aria-selected={isActive}
                onClick={() => setActiveTab(tab.id)}
                className={`min-h-10 cursor-pointer whitespace-nowrap rounded-xl px-4 py-2 text-sm font-bold transition-colors ${
                  isActive
                    ? 'bg-white text-blue-950 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Tab Panels */}
      <div className="animate-stage-pop" key={activeTab}>
        {activeTab === 'parent' && (
          <div className="grid gap-6 md:grid-cols-2">
            <article className="rounded-2xl border border-slate-200 bg-white p-7">
              <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-xl bg-blue-50 text-blue-900">
                <Brain className="h-6 w-6" aria-hidden="true" />
              </div>
              <h3 className="text-xl font-extrabold text-slate-900">
                لماذا يختار ولي الأمر سوبر مايند (Super Mind) لطفله؟
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-slate-600">
                الهدف ليس مجرد السرعة في الجمع والطرح، بل بناء قدرات عقلية شاملة تنعكس على كل المواد
                الدراسية:
              </p>
              <ul className="mt-5 space-y-3 text-sm text-slate-700">
                {[
                  'تنمية التركيز والانتباه وتقليل التشتت أثناء المذاكرة.',
                  'تنشيط الذاكرة البصرية والسمعية عبر تدريبات الفلاش والاستماع.',
                  'كسر رهبة الرياضيات وبناء ثقة قوية بالنفس أمام الاختبارات.',
                  'متابعة دورية أسبوعية لولي الأمر لقياس تطور سرعة ودقة الطالب.',
                ].map((item) => (
                  <li key={item} className="flex items-start gap-2.5 leading-relaxed">
                    <span className="mt-0.5 inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-emerald-100 text-emerald-700">
                      <Check className="h-3.5 w-3.5" aria-hidden="true" />
                    </span>
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </article>

            <article className="rounded-2xl border border-slate-200 bg-white p-7">
              <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-xl bg-amber-50 text-amber-700">
                <CalendarCheck className="h-6 w-6" aria-hidden="true" />
              </div>
              <h3 className="text-xl font-extrabold text-slate-900">
                خطة التدريب والمتابعة المنزلية
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-slate-600">
                نعتمد منهجية واضحة وسهلة لا تثقل كاهل الأسرة:
              </p>
              <ul className="mt-5 space-y-3 text-sm text-slate-700">
                {[
                  'حصتان أسبوعياً (تدريب عملي + مسابقات تحفيزية).',
                  '10 دقائق يومياً في المنزل على المعداد أو اختبار السرعة هنا.',
                  'تقييم دوري بنهاية كل وحدة وشهادة تقدير عند اجتياز المستوى.',
                  'إشراك ولي الأمر في متابعة تقارير الأداء والاختبارات الشهرية.',
                ].map((item) => (
                  <li key={item} className="flex items-start gap-2.5 leading-relaxed">
                    <span className="mt-0.5 inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-emerald-100 text-emerald-700">
                      <Check className="h-3.5 w-3.5" aria-hidden="true" />
                    </span>
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </article>
          </div>
        )}

        {activeTab === 'student' && (
          <div className="grid gap-6 md:grid-cols-3">
            <article className="rounded-2xl border border-slate-200 bg-white p-7">
              <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-xl bg-blue-50 text-blue-900">
                <Gamepad2 className="h-6 w-6" aria-hidden="true" />
              </div>
              <h3 className="text-lg font-extrabold text-slate-900">التعلم باللعب والتحدي</h3>
              <p className="mt-2 text-sm leading-relaxed text-slate-600">
                تحريك الخرزات بالأصابع يحوّل الأرقام لألعاب ذكاء، وتحديات السرعة تجعلك تحسب أسرع من
                الآلة الحاسبة.
              </p>
            </article>

            <article className="rounded-2xl border border-slate-200 bg-white p-7">
              <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-xl bg-amber-50 text-amber-700">
                <Zap className="h-6 w-6" aria-hidden="true" />
              </div>
              <h3 className="text-lg font-extrabold text-slate-900">الحساب التخيلي (الأنزان)</h3>
              <p className="mt-2 text-sm leading-relaxed text-slate-600">
                بعد التعود على المعداد، ترسم المعداد داخل خيالك وتحرك خرزاته ذهنياً لتصل للناتج في
                ثوانٍ معدودة.
              </p>
            </article>

            <article className="rounded-2xl border border-slate-200 bg-white p-7">
              <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700">
                <Award className="h-6 w-6" aria-hidden="true" />
              </div>
              <h3 className="text-lg font-extrabold text-slate-900">أبطال المسابقات</h3>
              <p className="mt-2 text-sm leading-relaxed text-slate-600">
                كل مستوى تنهيه يقرّبك أكثر من لقب البطل ويؤهلك للمسابقات واختبارات السرعة المحلية
                والدولية.
              </p>
            </article>
          </div>
        )}

        {activeTab === 'levels' && (
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {[
              {
                step: 'المستوى 01',
                title: 'التأسيسي',
                desc: 'التعرف على المعداد، مسكة القلم، تمثيل الأعداد من 0 إلى 99، والجمع والطرح المباشر.',
              },
              {
                step: 'المستوى 02',
                title: 'الأصدقاء الصغار',
                desc: 'مكملات العدد 5 (أصدقاء الخمسة)، وبداية التدريب على التخيل البصري (الأنزان البسيط).',
              },
              {
                step: 'المستوى 03',
                title: 'الأصدقاء الكبار',
                desc: 'مكملات العدد 10 والجمع والطرح المركب، وزيادة سرعة الفلاش لثلاث خانات.',
              },
              {
                step: 'المستوى 04',
                title: 'المتقدم والبطولات',
                desc: 'الضرب والقسمة على المعداد، الفلاش السريع، وتأهيل الطالب للمسابقات.',
              },
            ].map((level) => (
              <article key={level.step} className="rounded-2xl border border-slate-200 bg-white p-6">
                <p className="mb-1.5 text-xs font-bold text-blue-800">{level.step}</p>
                <h3 className="text-lg font-extrabold text-slate-900">{level.title}</h3>
                <p className="mt-2.5 text-sm leading-relaxed text-slate-600">{level.desc}</p>
              </article>
            ))}
          </div>
        )}

        {activeTab === 'howto' && (
          <div className="grid gap-6 md:grid-cols-3">
            <article className="rounded-2xl border border-slate-200 bg-white p-7">
              <p className="mb-1.5 font-mono text-xs font-bold text-amber-700 tabular-nums">01</p>
              <h3 className="text-lg font-extrabold text-slate-900">الخرزة العلوية (السماء)</h3>
              <p className="mt-2 text-sm leading-relaxed text-slate-600">
                لكل عمود خرزة واحدة في الأعلى قيمتها <strong className="text-slate-900">5</strong>{' '}
                (في الآحاد) أو 50 في العشرات. عند إنزالها للعارضة الوسطى تُحتسب في الناتج.
              </p>
            </article>

            <article className="rounded-2xl border border-slate-200 bg-white p-7">
              <p className="mb-1.5 font-mono text-xs font-bold text-amber-700 tabular-nums">02</p>
              <h3 className="text-lg font-extrabold text-slate-900">الخرزات السفلية (الأرض)</h3>
              <p className="mt-2 text-sm leading-relaxed text-slate-600">
                أربع خرزات أسفل العارضة، قيمة كل خرزة <strong className="text-slate-900">1</strong>.
                عند رفعها للأعلى لتلامس العارضة الوسطى تُحتسب في الناتج.
              </p>
            </article>

            <article className="rounded-2xl border border-slate-200 bg-white p-7">
              <p className="mb-1.5 font-mono text-xs font-bold text-amber-700 tabular-nums">03</p>
              <h3 className="text-lg font-extrabold text-slate-900">الأعمدة والمنازل</h3>
              <p className="mt-2 text-sm leading-relaxed text-slate-600">
                نبدأ القراءة من <strong className="text-slate-900">اليمين لليسار</strong>: العمود
                الأول للآحاد، الثاني للعشرات، الثالث للمئات، وهكذا حتى الملايين.
              </p>
            </article>
          </div>
        )}
      </div>

      {onNavigate && (
        <div className="mt-10 flex flex-col items-center justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-6 text-center sm:flex-row sm:text-right">
          <div>
            <h3 className="text-lg font-extrabold text-slate-900">جاهز للتطبيق العملي؟</h3>
            <p className="mt-1 text-sm text-slate-600">
              انتقل مباشرة لتجربة المعداد والاختبارات أو أجرِ تقييم تحديد المستوى للطالب.
            </p>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => onNavigate('tests')}
              className="inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-xl bg-blue-900 px-5 py-2.5 text-sm font-bold text-white transition-colors hover:bg-blue-800"
            >
              <span>ابدأ الاختبارات</span>
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => onNavigate('evaluate')}
              className="inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-xl border border-slate-300 bg-white px-5 py-2.5 text-sm font-bold text-slate-800 transition-colors hover:bg-slate-50"
            >
              تقييم المستوى
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
