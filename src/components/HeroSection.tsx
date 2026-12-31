import { useState } from 'react';
import { BookOpen, ClipboardCheck, MessageCircle, Zap } from 'lucide-react';
import missFatmaLogo from '../assets/images/miss_fatma_logo_1798747486763.jpg';
import { AppView } from '../types/evaluation';
import { HERO_THEME_META, SiteConfig } from '../types/platform';

interface HeroSectionProps {
  siteConfig: SiteConfig;
  onNavigate: (view: AppView) => void;
}

export function HeroSection({ siteConfig, onNavigate }: HeroSectionProps) {
  const [imgFailed, setImgFailed] = useState(false);
  const theme = HERO_THEME_META[siteConfig.heroTheme] || HERO_THEME_META.navy;

  const cleanPhone = siteConfig.teacherWhatsapp.replace(/\D/g, '');
  const whatsappUrl = cleanPhone
    ? `https://wa.me/${cleanPhone}`
    : 'https://wa.me/201000000000';
  const trimmedName = siteConfig.teacherName.trim();
  const isLatin = /^[A-Za-z]/.test(trimmedName);
  const avatarSrc =
    !imgFailed && (siteConfig.teacherAvatar || siteConfig.logoImage)
      ? siteConfig.teacherAvatar || siteConfig.logoImage
      : missFatmaLogo;

  return (
    <section id="top" className="mx-auto max-w-6xl px-4 pb-8 pt-6 sm:px-6 lg:pt-10">
      <div
        className={`overflow-hidden rounded-3xl bg-gradient-to-bl ${theme.heroBg} px-6 py-8 text-white shadow-xl sm:px-10 sm:py-11 lg:px-12`}
      >
        <div className="grid items-stretch gap-8 lg:grid-cols-12 lg:gap-12">
          {/* Primary editorial column */}
          <div className="flex flex-col justify-center lg:col-span-7">
            <p className="mb-3 text-sm font-semibold text-amber-300" dir="ltr">
              {siteConfig.brandName}{' '}
              <span aria-hidden="true" className="mx-1.5 text-white/40">
                ·
              </span>{' '}
              {siteConfig.teacherName}
            </p>
            <h1 className="max-w-2xl text-3xl font-extrabold leading-[1.3] tracking-tight text-white [text-wrap:balance] sm:text-4xl lg:text-[2.7rem]">
              {siteConfig.heroTitle}
            </h1>
            <p className="mt-4 max-w-xl text-base leading-relaxed text-slate-200 sm:text-lg">
              {siteConfig.heroSubtitle}
            </p>

            <div className="mt-7 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => onNavigate('tests')}
                className="inline-flex min-h-12 cursor-pointer items-center justify-center gap-2 whitespace-nowrap rounded-xl bg-amber-500 px-5 py-3 text-sm font-bold text-slate-950 transition-colors hover:bg-amber-400 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-300"
              >
                <Zap className="h-4 w-4" aria-hidden="true" />
                {siteConfig.ctaTestsLabel}
              </button>
              <button
                type="button"
                onClick={() => onNavigate('explain')}
                className="inline-flex min-h-12 cursor-pointer items-center justify-center gap-2 whitespace-nowrap rounded-xl border border-white/25 bg-white/10 px-5 py-3 text-sm font-bold text-white transition-colors hover:bg-white/18 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
              >
                <BookOpen className="h-4 w-4" aria-hidden="true" />
                {siteConfig.ctaExplainLabel}
              </button>
              <button
                type="button"
                onClick={() => onNavigate('evaluate')}
                className="inline-flex min-h-12 cursor-pointer items-center justify-center gap-2 whitespace-nowrap rounded-xl border border-white/25 bg-white/10 px-5 py-3 text-sm font-bold text-white transition-colors hover:bg-white/18 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
              >
                <ClipboardCheck className="h-4 w-4" aria-hidden="true" />
                {siteConfig.ctaEvaluateLabel}
              </button>
              <a
                href={whatsappUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-12 items-center justify-center gap-2 whitespace-nowrap rounded-xl bg-emerald-600 px-5 py-3 text-sm font-bold text-white transition-colors hover:bg-emerald-500 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-300"
              >
                <MessageCircle className="h-4 w-4" aria-hidden="true" />
                {siteConfig.ctaWhatsappLabel}
              </a>
            </div>
          </div>

          {/* Teacher profile column */}
          <div className="flex flex-col justify-center rounded-2xl border border-white/15 bg-white/[0.07] p-7 text-center backdrop-blur-sm lg:col-span-5">
            <div className="mx-auto mb-5 flex h-28 w-28 items-center justify-center overflow-hidden rounded-full border-4 border-amber-400 bg-blue-950 shadow-md">
              <img
                src={avatarSrc}
                alt={`صورة ${siteConfig.teacherName}`}
                referrerPolicy="no-referrer"
                onError={() => setImgFailed(true)}
                className="h-full w-full object-cover"
              />
            </div>

            <h2
              dir={isLatin ? 'ltr' : 'rtl'}
              className="text-2xl font-extrabold text-white"
            >
              {siteConfig.teacherName}
            </h2>
            <p className="mt-1.5 text-sm font-semibold text-amber-300">
              {siteConfig.teacherTitle}
            </p>
            <p className="mt-1 text-sm text-slate-200">{siteConfig.teacherCity}</p>

            <div className="mt-7 grid grid-cols-3 gap-2 border-t border-white/15 pt-6">
              <div>
                <div className="font-mono text-2xl font-bold text-amber-300 tabular-nums" dir="ltr">
                  {siteConfig.teacherExp}
                </div>
                <div className="mt-1 text-xs font-medium text-slate-200">سنوات خبرة</div>
              </div>
              <div className="border-x border-white/15 px-2">
                <div className="font-mono text-2xl font-bold text-amber-300 tabular-nums" dir="ltr">
                  {siteConfig.teacherStudents}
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
