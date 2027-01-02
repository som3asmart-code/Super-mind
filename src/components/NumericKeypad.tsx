import { Delete, RotateCcw } from 'lucide-react';

interface NumericKeypadProps {
  disabled?: boolean;
  onDigit: (digit: string) => void;
  onBackspace: () => void;
  onClear: () => void;
}

const ROWS = [
  ['1', '2', '3'],
  ['4', '5', '6'],
  ['7', '8', '9'],
] as const;

export function NumericKeypad({
  disabled = false,
  onDigit,
  onBackspace,
  onClear,
}: NumericKeypadProps) {
  const digitClass =
    'flex h-13 sm:h-14 w-full cursor-pointer select-none touch-manipulation items-center justify-center rounded-2xl border border-slate-200/90 bg-white font-mono text-2xl font-extrabold text-slate-900 shadow-xs transition-all hover:border-blue-300 hover:bg-blue-50 active:scale-95 active:bg-blue-100 disabled:cursor-not-allowed disabled:opacity-50';

  return (
    <div
      className="grid grid-cols-3 gap-2 rounded-2xl border border-slate-200 bg-slate-100 p-2.5"
      dir="ltr"
      role="group"
      aria-label="لوحة أرقام مدير النظام"
    >
      {ROWS.flat().map((digit) => (
        <button
          key={digit}
          type="button"
          disabled={disabled}
          onClick={() => onDigit(digit)}
          aria-label={`رقم ${digit}`}
          className={digitClass}
        >
          {digit}
        </button>
      ))}

      <button
        type="button"
        disabled={disabled}
        onClick={onClear}
        aria-label="مسح الكل"
        className="flex h-13 sm:h-14 w-full cursor-pointer select-none touch-manipulation items-center justify-center gap-1 rounded-2xl border border-slate-300/80 bg-slate-200/90 text-xs sm:text-sm font-extrabold text-slate-700 shadow-xs transition-all hover:bg-slate-300 active:scale-95 disabled:cursor-not-allowed disabled:opacity-50"
      >
        <RotateCcw className="h-4 w-4 shrink-0" aria-hidden="true" />
        <span>مسح</span>
      </button>

      <button
        type="button"
        disabled={disabled}
        onClick={() => onDigit('0')}
        aria-label="رقم 0"
        className={digitClass}
      >
        0
      </button>

      <button
        type="button"
        disabled={disabled}
        onClick={onBackspace}
        aria-label="حذف آخر رقم"
        className="flex h-13 sm:h-14 w-full cursor-pointer select-none touch-manipulation items-center justify-center rounded-2xl border border-rose-200 bg-rose-50 text-rose-700 shadow-xs transition-all hover:bg-rose-100 active:scale-95 disabled:cursor-not-allowed disabled:opacity-50"
      >
        <Delete className="h-6 w-6" aria-hidden="true" />
      </button>
    </div>
  );
}
