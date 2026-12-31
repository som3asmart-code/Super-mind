import { useState } from 'react';
import { Menu, SlidersHorizontal, X } from 'lucide-react';

interface HeaderProps {
  brandName: string;
  onOpenCustomize: () => void;
}

const NAV_LINKS = [
  { href: '#program', label: 'عن البرنامج' },
  { href: '#abacus', label: 'المعداد' },
  { href: '#tests', label: 'اختبارات السرعة' },
  { href: '#gallery', label: 'المعرض' },
] as const;

export function Header({ brandName, onOpenCustomize }: HeaderProps) {
  const [menuOpen, setMenuOpen] = useState(false);

  return (
    <header className="sticky top-0 z-50 border-b border-slate-200/90 bg-white/95 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-8 px-4 sm:px-6">
        {/* Zone 1: Single-line brand wordmark */}
        <a
          href="#top"
          className="max-w-[240px] shrink-0 truncate whitespace-nowrap text-lg font-extrabold tracking-tight text-blue-950 transition-colors hover:text-blue-800 sm:max-w-[300px]"
        >
          {brandName}
        </a>

        {/* Zone 2: 4 concise single-line text links */}
        <nav
          aria-label="التنقل الرئيسي"
          className="hidden items-center gap-7 text-sm font-semibold text-slate-600 md:flex"
        >
          {NAV_LINKS.map((link) => (
            <a
              key={link.href}
              href={link.href}
              className="shrink-0 whitespace-nowrap py-1 transition-colors hover:text-blue-900"
            >
              {link.label}
            </a>
          ))}
        </nav>

        {/* Zone 3: Single primary action */}
        <div className="flex shrink-0 items-center gap-2">
          <button
            type="button"
            onClick={onOpenCustomize}
            className="hidden min-h-10 shrink-0 cursor-pointer items-center gap-2 whitespace-nowrap rounded-xl bg-blue-900 px-4 py-2 text-sm font-bold text-white transition-colors hover:bg-blue-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-900 md:inline-flex"
          >
            <SlidersHorizontal className="h-4 w-4" aria-hidden="true" />
            تخصيص المعلم
          </button>

          <button
            type="button"
            onClick={() => setMenuOpen((prev) => !prev)}
            aria-label={menuOpen ? 'إغلاق القائمة' : 'فتح القائمة'}
            aria-expanded={menuOpen}
            className="inline-flex h-11 w-11 cursor-pointer items-center justify-center rounded-xl border border-slate-200 text-slate-700 transition-colors hover:bg-slate-100 md:hidden"
          >
            {menuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {/* Compact mobile navigation drawer */}
      {menuOpen && (
        <div className="border-t border-slate-200 bg-white px-4 pb-4 pt-2 md:hidden">
          <nav aria-label="قائمة الجوال" className="flex flex-col gap-1">
            {NAV_LINKS.map((link) => (
              <a
                key={link.href}
                href={link.href}
                onClick={() => setMenuOpen(false)}
                className="flex min-h-11 items-center rounded-xl px-3 text-sm font-semibold text-slate-700 transition-colors hover:bg-slate-100 hover:text-blue-900"
              >
                {link.label}
              </a>
            ))}
            <button
              type="button"
              onClick={() => {
                setMenuOpen(false);
                onOpenCustomize();
              }}
              className="mt-2 inline-flex min-h-11 w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-blue-900 px-4 py-2.5 text-sm font-bold text-white transition-colors hover:bg-blue-800"
            >
              <SlidersHorizontal className="h-4 w-4" aria-hidden="true" />
              تخصيص بيانات المعلم
            </button>
          </nav>
        </div>
      )}
    </header>
  );
}
