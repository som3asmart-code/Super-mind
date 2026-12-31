interface FooterProps {
  academyName: string;
  footerText?: string;
}

export function Footer({ academyName, footerText }: FooterProps) {
  return (
    <footer className="mt-10 border-t border-slate-200 bg-slate-950 px-4 py-9 text-center text-slate-300">
      <div className="mx-auto max-w-6xl">
        <p className="text-sm font-semibold text-white">{academyName}</p>
        <p className="mt-1.5 text-xs text-slate-400">
          {footerText || '© 2026 Super Mind by Fatma Eldeep · فكّر أسرع.. احسب أذكى.'}
        </p>
      </div>
    </footer>
  );
}
