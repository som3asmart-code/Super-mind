import { useEffect, useRef, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Images,
  Pause,
  Play,
  Video,
  X,
} from 'lucide-react';
import { GalleryItem } from '../types/platform';
import { resolveApiUrl } from '../utils/api';

interface MagazineGalleryViewProps {
  items: GalleryItem[];
  brandName?: string;
}

function getSafeMediaUrl(rawUrl: string): string {
  if (!rawUrl) return '';
  if (rawUrl.startsWith('/api/uploads/')) return resolveApiUrl(rawUrl);
  return rawUrl;
}

export function MagazineGalleryView({
  items,
  brandName = 'Super Mind',
}: MagazineGalleryViewProps) {
  const trackRef = useRef<HTMLDivElement | null>(null);
  const [autoPlay, setAutoPlay] = useState(true);
  const [isPausedByHover, setIsPausedByHover] = useState(false);
  const [activeIndex, setActiveIndex] = useState<number | null>(null);

  // Smooth horizontal ribbon auto-scroll respecting reduced motion and tab visibility
  useEffect(() => {
    if (!autoPlay || isPausedByHover || activeIndex !== null || items.length < 2) return;
    const reduced =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (reduced) return;

    const timer = window.setInterval(() => {
      if (document.visibilityState !== 'visible') return;
      const el = trackRef.current;
      if (!el) return;
      const step = 300;
      const maxScroll = el.scrollWidth - el.clientWidth;
      if (maxScroll <= 10) return;
      // Handle RTL negative/positive scrollLeft cleanly
      const isRtl = getComputedStyle(el).direction === 'rtl';
      if (isRtl) {
        if (Math.abs(el.scrollLeft) + step >= maxScroll - 8) {
          el.scrollTo({ left: 0, behavior: 'smooth' });
        } else {
          el.scrollBy({ left: -step, behavior: 'smooth' });
        }
      } else {
        if (el.scrollLeft + step >= maxScroll - 8) {
          el.scrollTo({ left: 0, behavior: 'smooth' });
        } else {
          el.scrollBy({ left: step, behavior: 'smooth' });
        }
      }
    }, 3200);

    return () => window.clearInterval(timer);
  }, [autoPlay, isPausedByHover, activeIndex, items.length]);

  const scrollRibbon = (dir: 'prev' | 'next') => {
    const el = trackRef.current;
    if (!el) return;
    const amount = dir === 'next' ? -320 : 320;
    el.scrollBy({ left: amount, behavior: 'smooth' });
  };

  const activeItem = activeIndex !== null ? items[activeIndex] || null : null;

  const navigateLightbox = (dir: 'prev' | 'next') => {
    if (activeIndex === null || items.length === 0) return;
    if (dir === 'next') {
      setActiveIndex((activeIndex + 1) % items.length);
    } else {
      setActiveIndex((activeIndex - 1 + items.length) % items.length);
    }
  };

  return (
    <section className="mx-auto max-w-6xl px-3 py-8 sm:px-6 sm:py-12">
      {/* Magazine Masthead */}
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4 border-b-2 border-amber-400 pb-4">
        <div>
          <p className="inline-flex items-center gap-1.5 text-xs font-extrabold text-amber-700 sm:text-sm">
            <Images className="h-4 w-4" aria-hidden="true" />
            مجلة الحضور والأنشطة
          </p>
          <h2 className="mt-1 text-2xl font-extrabold tracking-tight text-blue-950 sm:text-3xl">
            لقطات أبطال {brandName}
          </h2>
          <p className="mt-1 text-xs font-semibold text-slate-600 sm:text-sm">
            شريط مصوّر يضم صور وفيديوهات الطلاب أثناء الحضور والتدريب
          </p>
        </div>

        {items.length > 0 && (
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setAutoPlay((p) => !p)}
              className="inline-flex min-h-10 cursor-pointer items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 text-xs font-extrabold text-slate-800 hover:bg-slate-100"
            >
              {autoPlay ? (
                <>
                  <Pause className="h-3.5 w-3.5 text-amber-700" aria-hidden="true" />
                  <span>إيقاف الشريط</span>
                </>
              ) : (
                <>
                  <Play className="h-3.5 w-3.5 text-emerald-700" aria-hidden="true" />
                  <span>تشغيل الشريط</span>
                </>
              )}
            </button>
            <button
              type="button"
              onClick={() => scrollRibbon('prev')}
              aria-label="السابق"
              className="inline-flex h-10 w-10 cursor-pointer items-center justify-center rounded-xl border border-slate-300 bg-white text-slate-700 hover:bg-slate-100"
            >
              <ChevronRight className="h-5 w-5" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => scrollRibbon('next')}
              aria-label="التالي"
              className="inline-flex h-10 w-10 cursor-pointer items-center justify-center rounded-xl border border-slate-300 bg-white text-slate-700 hover:bg-slate-100"
            >
              <ChevronLeft className="h-5 w-5" aria-hidden="true" />
            </button>
          </div>
        )}
      </div>

      {/* Empty State */}
      {items.length === 0 ? (
        <div className="rounded-3xl border-2 border-dashed border-slate-300 bg-white px-6 py-16 text-center">
          <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-2xl bg-blue-50 text-blue-900">
            <Images className="h-7 w-7" aria-hidden="true" />
          </div>
          <h3 className="text-base font-extrabold text-slate-900">
            لم تُضف صور أو فيديوهات في المجلة بعد
          </h3>
          <p className="mt-1 text-xs font-semibold text-slate-500 sm:text-sm">
            يمكن لمدير النظام رفع صور وفيديوهات الطلاب من لوحة التحكم لتظهر هنا كشريط مجلة تفاعلي.
          </p>
        </div>
      ) : (
        /* Horizontal Magazine Filmstrip Ribbon */
        <div
          className="relative rounded-3xl border border-slate-200 bg-gradient-to-b from-slate-950 via-blue-950 to-slate-950 p-4 shadow-xl sm:p-5"
          onMouseEnter={() => setIsPausedByHover(true)}
          onMouseLeave={() => setIsPausedByHover(false)}
          onTouchStart={() => setIsPausedByHover(true)}
          onTouchEnd={() => setIsPausedByHover(false)}
        >
          {/* Subtle top/bottom magazine filmstrip trim */}
          <div className="mb-3 flex items-center justify-between text-[11px] font-bold text-amber-300">
            <span>شريط المجلة المصوّرة</span>
            <span className="font-mono tabular-nums" dir="ltr">
              {items.length} {items.length === 1 ? 'ITEM' : 'ITEMS'}
            </span>
          </div>

          <div
            ref={trackRef}
            className="flex snap-x snap-mandatory gap-4 overflow-x-auto pb-2 [scrollbar-width:thin]"
          >
            {items.map((item, idx) => {
              const src = getSafeMediaUrl(item.mediaUrl);
              return (
                <article
                  key={item.id}
                  onClick={() => setActiveIndex(idx)}
                  className="group w-[265px] shrink-0 snap-start cursor-pointer overflow-hidden rounded-2xl border border-amber-400/35 bg-white shadow-lg transition-transform duration-200 hover:-translate-y-1 sm:w-[300px]"
                >
                  <div className="relative aspect-[4/3] w-full overflow-hidden bg-slate-900">
                    {item.mediaType === 'video' ? (
                      <>
                        <video
                          src={src}
                          muted
                          playsInline
                          preload="metadata"
                          className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                        />
                        <div className="absolute inset-0 flex items-center justify-center bg-slate-950/35">
                          <span className="flex h-12 w-12 items-center justify-center rounded-full border-2 border-amber-300 bg-blue-950/85 text-amber-300 shadow-lg">
                            <Play className="h-5 w-5 fill-current" aria-hidden="true" />
                          </span>
                        </div>
                        <span className="absolute right-2.5 top-2.5 inline-flex items-center gap-1 rounded-lg bg-slate-950/80 px-2 py-1 text-[10px] font-extrabold text-amber-300">
                          <Video className="h-3 w-3" aria-hidden="true" />
                          فيديو
                        </span>
                      </>
                    ) : (
                      <img
                        src={src}
                        alt={item.title}
                        loading="lazy"
                        decoding="async"
                        className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                      />
                    )}
                    <span
                      className="absolute bottom-2 left-2 rounded-md bg-slate-950/80 px-2 py-0.5 font-mono text-[10px] font-bold text-white"
                      dir="ltr"
                    >
                      {item.dateLabel}
                    </span>
                  </div>

                  <div className="p-3.5 text-right">
                    <h3 className="line-clamp-1 text-sm font-extrabold text-blue-950">
                      {item.title}
                    </h3>
                    {item.caption ? (
                      <p className="mt-1 line-clamp-2 text-xs font-semibold leading-relaxed text-slate-600">
                        {item.caption}
                      </p>
                    ) : (
                      <p className="mt-1 text-[11px] font-bold text-slate-400">
                        اضغط للعرض بحجم كامل
                      </p>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        </div>
      )}

      {/* Lightbox Reader Modal */}
      {activeItem && activeIndex !== null && (
        <div
          className="fixed inset-0 z-[90] flex items-center justify-center bg-slate-950/90 p-3 backdrop-blur-sm sm:p-6"
          role="dialog"
          aria-modal="true"
          onClick={(e) => {
            if (e.target === e.currentTarget) setActiveIndex(null);
          }}
        >
          <div className="relative w-full max-w-3xl overflow-hidden rounded-3xl border border-amber-400/50 bg-slate-900 shadow-2xl">
            <div className="flex items-center justify-between border-b border-white/10 px-4 py-3 text-white">
              <div className="min-w-0">
                <h3 className="truncate text-sm font-extrabold sm:text-base">{activeItem.title}</h3>
                <p className="font-mono text-[11px] text-amber-300" dir="ltr">
                  {activeItem.dateLabel} · {activeIndex + 1} / {items.length}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setActiveIndex(null)}
                aria-label="إغلاق"
                className="inline-flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-xl bg-white/10 text-white hover:bg-white/20"
              >
                <X className="h-5 w-5" aria-hidden="true" />
              </button>
            </div>

            <div className="relative flex max-h-[68dvh] items-center justify-center bg-black">
              {activeItem.mediaType === 'video' ? (
                <video
                  src={getSafeMediaUrl(activeItem.mediaUrl)}
                  controls
                  autoPlay
                  playsInline
                  preload="metadata"
                  className="max-h-[68dvh] w-full object-contain"
                />
              ) : (
                <img
                  src={getSafeMediaUrl(activeItem.mediaUrl)}
                  alt={activeItem.title}
                  className="max-h-[68dvh] w-full object-contain"
                />
              )}

              {items.length > 1 && (
                <>
                  <button
                    type="button"
                    onClick={() => navigateLightbox('prev')}
                    aria-label="السابق"
                    className="absolute right-2 top-1/2 flex h-10 w-10 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full bg-slate-950/75 text-white hover:bg-blue-900"
                  >
                    <ChevronRight className="h-6 w-6" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    onClick={() => navigateLightbox('next')}
                    aria-label="التالي"
                    className="absolute left-2 top-1/2 flex h-10 w-10 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full bg-slate-950/75 text-white hover:bg-blue-900"
                  >
                    <ChevronLeft className="h-6 w-6" aria-hidden="true" />
                  </button>
                </>
              )}
            </div>

            {activeItem.caption && (
              <div className="border-t border-white/10 px-4 py-3 text-right text-xs font-semibold leading-relaxed text-slate-200 sm:text-sm">
                {activeItem.caption}
              </div>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
