import { useState } from 'react';
import { BookOpen, ClipboardCheck, MessageCircle, Zap } from 'lucide-react';
import { AppView } from '../types/evaluation';
import { TeacherProfile } from '../types/ucmas';

interface HeroSectionProps {
  profile: TeacherProfile;
  onNavigate: (view: AppView) => void;
}

export function HeroSection({ profile, onNavigate }: HeroSectionProps) {
  const [imgFailed, setImgFailed] = useState(false);
  const cleanPhone = profile.whatsapp.replace(/\D/g, '');
  const whatsappUrl = cleanPhone
    ? `https://wa.me/${cleanPhone}`
    : 'https://wa.me/201000000000';
  const trimmedName = profile.name.trim();
  const isLatin = /^[A-Za-z]/.test(trimmedName);
  const displayMonogram = trimmedName.toLowerCase().includes('fatma eldeep')
    ? 'FE'
    : trimmedName.toLowerCase().includes('fatma samir')
      ? 'FS'
      : trimmedName.charAt(0).toUpperCase() || 'أ';

  return (
    <section id="top" className="mx-auto max-w-6xl px-4 pb-8 pt-6 sm:px-6 lg:pt-10">
      <div className="overflow-hidden rounded-3xl bg-gradient-to-bl from-blue-950 via-blue-900 to-slate-900 px-6 py-8 text-white shadow-xl sm:px-10 sm:py-11 lg:px-12">
        <div className="grid items-stretch gap-8 lg:grid-cols-12 lg:gap-12">
          {/* Primary editorial column */}
          <div className="flex flex-col justify-center lg:col-span-7">
            <p className="mb-3 text-sm font-semibold text-amber-300" dir="ltr">
              MINDORA <span aria-hidden="true" className="mx-1.5 text-white/40">·</span> Mental Math &amp; Vedic Mathematics
            </p>
            <h1 className="max-w-2xl text-3xl font-extrabold leading-[1.3] tracking-tight text-white [text-wrap:balance] sm:text-4xl lg:text-[2.7rem]">
              فكّر أسرع.. احسب أذكى.
            </h1>
            <p className="mt-2 text-sm font-bold text-sky-200 sm:text-base" dir="ltr">
              Super mind by Fatma Eldeep
            </p>
            <p className="mt-4 max-w-xl text-base leading-relaxed text-slate-200 sm:text-lg">
              {profile.bio}
            </p>

            <div className="mt-7 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => onNavigate('tests')}
                className="inline-flex min-h-12 cursor-pointer items-center justify-center gap-2 whitespace-nowrap rounded-xl bg-amber-500 px-5 py-3 text-sm font-bold text-slate-950 transition-colors hover:bg-amber-400 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-300"
              >
                <Zap className="h-4 w-4" aria-hidden="true" />
                ابدأ الاختبارات
              </button>
              <button
                type="button"
                onClick={() => onNavigate('explain')}
                className="inline-flex min-h-12 cursor-pointer items-center justify-center gap-2 whitespace-nowrap rounded-xl border border-white/25 bg-white/10 px-5 py-3 text-sm font-bold text-white transition-colors hover:bg-white/18 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
              >
                <BookOpen className="h-4 w-4" aria-hidden="true" />
                الشرح والدليل
              </button>
              <button
                type="button"
                onClick={() => onNavigate('evaluate')}
                className="inline-flex min-h-12 cursor-pointer items-center justify-center gap-2 whitespace-nowrap rounded-xl border border-white/25 bg-white/10 px-5 py-3 text-sm font-bold text-white transition-colors hover:bg-white/18 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
              >
                <ClipboardCheck className="h-4 w-4" aria-hidden="true" />
                التقييم
              </button>
              <a
                href={whatsappUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-12 items-center justify-center gap-2 whitespace-nowrap rounded-xl bg-emerald-600 px-5 py-3 text-sm font-bold text-white transition-colors hover:bg-emerald-500 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-300"
              >
                <MessageCircle className="h-4 w-4" aria-hidden="true" />
                واتساب
              </a>
            </div>
          </div>

          {/* Teacher profile column */}
          <div className="flex flex-col justify-center rounded-2xl border border-white/15 bg-white/[0.07] p-7 text-center backdrop-blur-sm lg:col-span-5">
            <div className="mx-auto mb-5 flex h-28 w-28 items-center justify-center overflow-hidden rounded-full border-4 border-amber-400 bg-white text-4xl font-extrabold text-blue-950 shadow-md">
              {profile.avatar && !imgFailed ? (
                <img
                  src={profile.avatar}
                  alt={`صورة ${profile.name}`}
                  referrerPolicy="no-referrer"
                  onError={() => setImgFailed(true)}
                  className="h-full w-full object-cover"
                />
              ) : (
                <span dir="ltr">{displayMonogram}</span>
              )}
            </div>

            <h2
              dir={isLatin ? 'ltr' : 'rtl'}
              className="text-2xl font-extrabold text-white"
            >
              {profile.name}
            </h2>
            <p className="mt-1.5 text-sm font-semibold text-amber-300">{profile.title}</p>
            <p className="mt-1 text-sm text-slate-200">{profile.city}</p>

            <div className="mt-7 grid grid-cols-3 gap-2 border-t border-white/15 pt-6">
              <div>
                <div className="font-mono text-2xl font-bold text-amber-300 tabular-nums" dir="ltr">
                  {profile.exp}
                </div>
                <div className="mt-1 text-xs font-medium text-slate-200">سنوات خبرة</div>
              </div>
              <div className="border-x border-white/15 px-2">
                <div className="font-mono text-2xl font-bold text-amber-300 tabular-nums" dir="ltr">
                  {profile.students}
                </div>
                <div className="mt-1 text-xs font-medium text-slate-200">طالب وطالبة</div>
              </div>
              <div>
                <div className="font-mono text-2xl font-bold text-amber-300 tabular-nums" dir="ltr">
                  4–16
                </div>
                <div className="mt-1 text-xs font-medium text-slate-200">الفئة العمرية</div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
