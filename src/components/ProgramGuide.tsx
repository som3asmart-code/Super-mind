import { useState } from 'react';
import {
  ArrowLeft,
  Award,
  Brain,
  Calculator,
  CalendarCheck,
  Check,
  Gamepad2,
  Gift,
  Sparkles,
  Target,
  Zap,
} from 'lucide-react';
import { AppView } from '../types/evaluation';

type ProgramTabId = 'parent' | 'student' | 'howto' | 'friends' | 'levels';

const PROGRAM_TABS: { id: ProgramTabId; label: string }[] = [
  { id: 'parent', label: 'لولي الأمر' },
  { id: 'student', label: 'للطالب البطل' },
  { id: 'howto', label: 'قواعد المعداد' },
  { id: 'friends', label: 'أصدقاء 5 و 10' },
  { id: 'levels', label: 'المستويات والاختبارات' },
];

const MINI_EXAMPLES: { value: number; upper: boolean; lower: number; note: string }[] = [
  { value: 0, upper: false, lower: 0, note: 'المعداد مصفّر (كل الخرزات بعيدة عن العارضة)' },
  { value: 3, upper: false, lower: 3, note: 'رفع 3 خرزات أرضية نحو العارضة الوسطى' },
  { value: 5, upper: true, lower: 0, note: 'إنزال خرزة السماء العلوية (قيمتها 5)' },
  { value: 7, upper: true, lower: 2, note: 'خرزة السماء (5) + خرزتان أرضيتان (2) = 7' },
  { value: 9, upper: true, lower: 4, note: 'خرزة السماء (5) + أربع خرزات أرضية (4) = 9' },
];

const SMALL_FRIENDS_ADD = [
  { rule: '+4 = +5 − 1', example: 'مثال: 3 + 4 = 3 + 5 − 1 = 7' },
  { rule: '+3 = +5 − 2', example: 'مثال: 4 + 3 = 4 + 5 − 2 = 7' },
  { rule: '+2 = +5 − 3', example: 'مثال: 4 + 2 = 4 + 5 − 3 = 6' },
  { rule: '+1 = +5 − 4', example: 'مثال: 4 + 1 = 4 + 5 − 4 = 5' },
];

const SMALL_FRIENDS_SUB = [
  { rule: '−4 = −5 + 1', example: 'مثال: 6 − 4 = 6 − 5 + 1 = 2' },
  { rule: '−3 = −5 + 2', example: 'مثال: 5 − 3 = 5 − 5 + 2 = 2' },
  { rule: '−2 = −5 + 3', example: 'مثال: 6 − 2 = 6 − 5 + 3 = 4' },
  { rule: '−1 = −5 + 4', example: 'مثال: 5 − 1 = 5 − 5 + 4 = 4' },
];

const BIG_FRIENDS_ADD = [
  { rule: '+9 = +10 − 1', example: 'مثال: 8 + 9 = 8 + 10 − 1 = 17' },
  { rule: '+8 = +10 − 2', example: 'مثال: 6 + 8 = 6 + 10 − 2 = 14' },
  { rule: '+7 = +10 − 3', example: 'مثال: 5 + 7 = 5 + 10 − 3 = 12' },
  { rule: '+6 = +10 − 4', example: 'مثال: 7 + 6 = 7 + 10 − 4 = 13' },
  { rule: '+5 = +10 − 5', example: 'مثال: 8 + 5 = 8 + 10 − 5 = 13' },
];

const BIG_FRIENDS_SUB = [
  { rule: '−9 = −10 + 1', example: 'مثال: 14 − 9 = 14 − 10 + 1 = 5' },
  { rule: '−8 = −10 + 2', example: 'مثال: 13 − 8 = 13 − 10 + 2 = 5' },
  { rule: '−7 = −10 + 3', example: 'مثال: 12 − 7 = 12 − 10 + 3 = 5' },
  { rule: '−6 = −10 + 4', example: 'مثال: 11 − 6 = 11 − 10 + 4 = 5' },
  { rule: '−5 = −10 + 5', example: 'مثال: 12 − 5 = 12 − 10 + 5 = 7' },
];

function MiniRodDiagram({
  value,
  upper,
  lower,
  note,
}: {
  value: number;
  upper: boolean;
  lower: number;
  note: string;
}) {
  return (
    <div className="flex flex-col items-center rounded-2xl border border-slate-200 bg-white p-4 text-center shadow-sm">
      <div className="mb-2 font-mono text-2xl font-extrabold text-blue-950 tabular-nums">
        {value}
      </div>
      <div className="relative flex w-16 flex-col overflow-hidden rounded-lg border-2 border-amber-900 bg-amber-50/70">
        {/* Upper deck */}
        <div className="relative flex h-10 flex-col items-center justify-center">
          <div className="absolute inset-y-0 w-1 bg-stone-400" />
          <div
            className={`relative z-10 h-4 w-11 rounded-full transition-transform ${
              upper
                ? 'translate-y-2 bg-gradient-to-b from-amber-300 to-amber-600 shadow'
                : '-translate-y-2 bg-gradient-to-b from-amber-700 to-amber-950'
            }`}
          />
        </div>
        {/* Reckoning bar */}
        <div className="h-2 w-full bg-slate-800" />
        {/* Lower deck */}
        <div className="relative flex h-24 flex-col items-center justify-center gap-1 py-1">
          <div className="absolute inset-y-0 w-1 bg-stone-400" />
          {[0, 1, 2, 3].map((i) => {
            const active = i < lower;
            return (
              <div
                key={i}
                className={`relative z-10 h-4 w-11 rounded-full transition-transform ${
                  active
                    ? '-translate-y-1 bg-gradient-to-b from-amber-300 to-amber-600 shadow'
                    : 'translate-y-1 bg-gradient-to-b from-amber-700 to-amber-950'
                }`}
              />
            );
          })}
        </div>
      </div>
      <p className="mt-3 text-xs leading-relaxed text-slate-600">{note}</p>
    </div>
  );
}

interface ProgramGuideProps {
  onNavigate?: (view: AppView) => void;
}

export function ProgramGuide({ onNavigate }: ProgramGuideProps) {
  const [activeTab, setActiveTab] = useState<ProgramTabId>('parent');

  return (
    <section id="program" className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:py-14">
      <div className="mx-auto mb-8 max-w-2xl text-center">
        <p className="mb-2 text-sm font-bold text-blue-800">دليل ولي الأمر والطالب</p>
        <h1 className="text-2xl font-extrabold tracking-tight text-slate-900 [text-wrap:balance] sm:text-3xl">
          شرح برنامج Super Mind والحساب الذهني
        </h1>
        <p className="mt-3 text-sm leading-relaxed text-slate-600 sm:text-base">
          كل ما تحتاجه لفهم طريقة عمل المعداد الياباني (السوروبان)، قواعد الجمع والطرح السريع،
          والانتقال إلى الحساب التخيلي بثقة وسهولة.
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
                className={`min-h-10 cursor-pointer whitespace-nowrap rounded-xl px-4 py-2 text-xs font-bold transition-colors sm:text-sm ${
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
            <article className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-7">
              <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-xl bg-blue-50 text-blue-900">
                <Brain className="h-6 w-6" aria-hidden="true" />
              </div>
              <h2 className="text-xl font-extrabold text-slate-900">
                لماذا يختار ولي الأمر Super Mind لطفله؟
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-slate-600">
                البرنامج لا يدرّب الطفل على السرعة فقط، بل يبني قدرات ذهنية تدعمه في كل المواد
                الدراسية:
              </p>
              <ul className="mt-5 space-y-3 text-sm text-slate-700">
                {[
                  'رفع التركيز والانتباه وتقليل التشتت أثناء المذاكرة والاختبارات.',
                  'تنشيط الذاكرة البصرية عبر تخيل خرزات المعداد في الذهن (الفلاش أنزان).',
                  'كسر رهبة الرياضيات وبناء ثقة عالية بالنفس أمام المسائل الصعبة.',
                  'تقارير واضحة لولي الأمر ومتابعة مستمرة لسرعة ودقة الطالب.',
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

            <article className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-7">
              <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-xl bg-amber-50 text-amber-700">
                <CalendarCheck className="h-6 w-6" aria-hidden="true" />
              </div>
              <h2 className="text-xl font-extrabold text-slate-900">
                خطة التدريب اليومي السهلة في المنزل
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-slate-600">
                10 دقائق هادئة يومياً أفضل بكثير من ساعة طويلة متقطعة:
              </p>
              <ul className="mt-5 space-y-3 text-sm text-slate-700">
                {[
                  'دقيقتان: تصفير المعداد وتمثيل 5 أرقام سريعة باليد.',
                  '4 دقائق: جولة فلاش أنزان بسرعة مريحة تزداد تدريجياً مع الإتقان.',
                  '3 دقائق: تحدي سرعة قصير (30 أو 60 ثانية) لقياس التقدم.',
                  'دقيقة تشجيع: احتفل بالنقاط الجديدة وراجع الأخطاء بهدوء وابتسامة.',
                ].map((item) => (
                  <li key={item} className="flex items-start gap-2.5 leading-relaxed">
                    <span className="mt-0.5 inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-amber-100 text-amber-800">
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
          <div className="grid gap-5 md:grid-cols-3">
            <article className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
              <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-xl bg-blue-50 text-blue-900">
                <Gamepad2 className="h-6 w-6" aria-hidden="true" />
              </div>
              <h2 className="text-lg font-extrabold text-slate-900">الخرزات لعبة ذكاء</h2>
              <p className="mt-2 text-sm leading-relaxed text-slate-600">
                تعلّم تحريك الخرزة العلوية (5) والخرزات السفلية (1) بسرعة لتكوّن أي رقم في ثوانٍ.
              </p>
            </article>

            <article className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
              <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-xl bg-amber-50 text-amber-700">
                <Zap className="h-6 w-6" aria-hidden="true" />
              </div>
              <h2 className="text-lg font-extrabold text-slate-900">قوة الفلاش أنزان</h2>
              <p className="mt-2 text-sm leading-relaxed text-slate-600">
                الأرقام تومض أمامك واحدة تلو الأخرى — تخيّل المعداد في عقلك واجمعها أسرع من الآلة
                الحاسبة!
              </p>
            </article>

            <article className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
              <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700">
                <Gift className="h-6 w-6" aria-hidden="true" />
              </div>
              <h2 className="text-lg font-extrabold text-slate-900">اجمع نقاطك وهداياك</h2>
              <p className="mt-2 text-sm leading-relaxed text-slate-600">
                كل إجابة صحيحة تقرّبك من الهدايا والميداليات وشهادة التقدير الرسمية باسمك من{' '}
                <span dir="ltr" className="font-bold text-blue-950">
                  Super Mind
                </span>
                .
              </p>
            </article>
          </div>
        )}

        {activeTab === 'howto' && (
          <div className="space-y-6">
            <div className="grid gap-5 md:grid-cols-3">
              <article className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
                <p className="mb-1.5 font-mono text-xs font-bold text-amber-700 tabular-nums">01</p>
                <h2 className="text-lg font-extrabold text-slate-900">الخرزة العلوية (السماء)</h2>
                <p className="mt-2 text-sm leading-relaxed text-slate-600">
                  لكل عمود خرزة واحدة أعلى العارضة قيمتها{' '}
                  <strong className="text-blue-950">5</strong> في الآحاد (أو 50 في العشرات). عند
                  إنزالها لتلامس العارضة الوسطى تُحتسب في الناتج.
                </p>
              </article>

              <article className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
                <p className="mb-1.5 font-mono text-xs font-bold text-amber-700 tabular-nums">02</p>
                <h2 className="text-lg font-extrabold text-slate-900">الخرزات السفلية (الأرض)</h2>
                <p className="mt-2 text-sm leading-relaxed text-slate-600">
                  أربع خرزات أسفل العارضة، قيمة كل واحدة{' '}
                  <strong className="text-blue-950">1</strong>. عند رفعها للأعلى لتلامس العارضة
                  تُحتسب في الناتج.
                </p>
              </article>

              <article className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
                <p className="mb-1.5 font-mono text-xs font-bold text-amber-700 tabular-nums">03</p>
                <h2 className="text-lg font-extrabold text-slate-900">الأعمدة والمنازل</h2>
                <p className="mt-2 text-sm leading-relaxed text-slate-600">
                  نقرأ من <strong className="text-blue-950">اليمين لليسار</strong>: الأول آحاد،
                  الثاني عشرات، الثالث مئات، الرابع آلاف، وهكذا حتى الملايين.
                </p>
              </article>
            </div>

            <div className="rounded-3xl border border-slate-200 bg-slate-50/90 p-5 sm:p-6">
              <div className="mb-4 flex items-center gap-2">
                <Calculator className="h-5 w-5 text-blue-900" aria-hidden="true" />
                <h3 className="text-base font-extrabold text-slate-900">
                  أمثلة مصوّرة لتمثيل الأرقام على عمود الآحاد
                </h3>
              </div>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
                {MINI_EXAMPLES.map((ex) => (
                  <MiniRodDiagram
                    key={ex.value}
                    value={ex.value}
                    upper={ex.upper}
                    lower={ex.lower}
                    note={ex.note}
                  />
                ))}
              </div>
            </div>
          </div>
        )}

        {activeTab === 'friends' && (
          <div className="grid gap-6 lg:grid-cols-2">
            {/* Small Friends (5) */}
            <div className="rounded-2xl border border-amber-200 bg-white p-6 shadow-sm">
              <div className="mb-4 flex items-center gap-2.5">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-100 text-amber-800">
                  <Sparkles className="h-5 w-5" aria-hidden="true" />
                </div>
                <div>
                  <h2 className="text-lg font-extrabold text-slate-900">
                    الأصدقاء الصغار (مكملات العدد 5)
                  </h2>
                  <p className="text-xs text-slate-600">
                    نستخدمها عندما لا تكفي الخرزات الأرضية في نفس العمود.
                  </p>
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <h3 className="mb-2 text-xs font-extrabold text-emerald-700">قواعد الجمع (+)</h3>
                  <div className="space-y-2">
                    {SMALL_FRIENDS_ADD.map((item) => (
                      <div
                        key={item.rule}
                        className="rounded-xl border border-emerald-100 bg-emerald-50/50 p-3"
                      >
                        <div className="font-mono text-sm font-extrabold text-blue-950" dir="ltr">
                          {item.rule}
                        </div>
                        <div className="mt-1 text-xs font-semibold text-slate-600">
                          {item.example}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                <div>
                  <h3 className="mb-2 text-xs font-extrabold text-rose-700">قواعد الطرح (−)</h3>
                  <div className="space-y-2">
                    {SMALL_FRIENDS_SUB.map((item) => (
                      <div
                        key={item.rule}
                        className="rounded-xl border border-rose-100 bg-rose-50/50 p-3"
                      >
                        <div className="font-mono text-sm font-extrabold text-blue-950" dir="ltr">
                          {item.rule}
                        </div>
                        <div className="mt-1 text-xs font-semibold text-slate-600">
                          {item.example}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>

            {/* Big Friends (10) */}
            <div className="rounded-2xl border border-blue-200 bg-white p-6 shadow-sm">
              <div className="mb-4 flex items-center gap-2.5">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-100 text-blue-900">
                  <Target className="h-5 w-5" aria-hidden="true" />
                </div>
                <div>
                  <h2 className="text-lg font-extrabold text-slate-900">
                    الأصدقاء الكبار (مكملات العدد 10)
                  </h2>
                  <p className="text-xs text-slate-600">
                    نستخدمها عندما نحتاج الاستعانة بعمود العشرات المجاور.
                  </p>
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <h3 className="mb-2 text-xs font-extrabold text-emerald-700">قواعد الجمع (+)</h3>
                  <div className="space-y-2">
                    {BIG_FRIENDS_ADD.map((item) => (
                      <div
                        key={item.rule}
                        className="rounded-xl border border-emerald-100 bg-emerald-50/50 p-3"
                      >
                        <div className="font-mono text-sm font-extrabold text-blue-950" dir="ltr">
                          {item.rule}
                        </div>
                        <div className="mt-1 text-xs font-semibold text-slate-600">
                          {item.example}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                <div>
                  <h3 className="mb-2 text-xs font-extrabold text-rose-700">قواعد الطرح (−)</h3>
                  <div className="space-y-2">
                    {BIG_FRIENDS_SUB.map((item) => (
                      <div
                        key={item.rule}
                        className="rounded-xl border border-rose-100 bg-rose-50/50 p-3"
                      >
                        <div className="font-mono text-sm font-extrabold text-blue-950" dir="ltr">
                          {item.rule}
                        </div>
                        <div className="mt-1 text-xs font-semibold text-slate-600">
                          {item.example}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {activeTab === 'levels' && (
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {[
              {
                step: 'المرحلة 01',
                title: 'التأسيس السليم',
                desc: 'معرفة المعداد، تمثيل الأعداد من 0 إلى 99، والجمع والطرح المباشر بدون تعقيد.',
              },
              {
                step: 'المرحلة 02',
                title: 'الأصدقاء الصغار',
                desc: 'إتقان مكملات العدد 5 مع بداية التدريب على الفلاش البصري السهل.',
              },
              {
                step: 'المرحلة 03',
                title: 'الأصدقاء الكبار',
                desc: 'إتقان مكملات العدد 10 والعمليات المركبة وزيادة سرعة عرض الأرقام.',
              },
              {
                step: 'المرحلة 04',
                title: 'المتقدم والبطولات',
                desc: 'الضرب والقسمة والجذور والتربيع والتكعيب واختبارات السرعة والتكريم بالشهادات.',
              },
            ].map((level) => (
              <article
                key={level.step}
                className="flex h-full flex-col rounded-2xl border border-slate-200 bg-white p-6 shadow-sm"
              >
                <p className="mb-1.5 text-xs font-bold text-blue-800">{level.step}</p>
                <h2 className="text-lg font-extrabold text-slate-900">{level.title}</h2>
                <p className="mt-2.5 flex-1 text-sm leading-relaxed text-slate-600">{level.desc}</p>
                <div className="mt-4 flex items-center gap-1.5 text-xs font-bold text-amber-700">
                  <Award className="h-4 w-4" aria-hidden="true" />
                  <span>اختبار وتقييم بنهاية المرحلة</span>
                </div>
              </article>
            ))}
          </div>
        )}
      </div>

      {onNavigate && (
        <div className="mt-10 flex flex-col items-center justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-6 text-center shadow-sm sm:flex-row sm:text-right">
          <div>
            <h3 className="text-lg font-extrabold text-slate-900">جاهز للتطبيق العملي؟</h3>
            <p className="mt-1 text-sm text-slate-600">
              انتقل مباشرة لتجربة المعداد وضبط سرعة الفلاش أنزان أو إجراء تقييم تحديد المستوى.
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
