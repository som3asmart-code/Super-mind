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
  const squareBase =
    'flex aspect-square w-full cursor-pointer select-none touch-manipulation flex-col items-center justify-center rounded-xl border-2 shadow-xs transition-all active:scale-95 disabled:cursor-not-allowed disabled:opacity-50';

  const digitClass = `${squareBase} border-slate-300 bg-white font-mono text-3xl font-extrabold text-slate-900 hover:border-blue-600 hover:bg-blue-50 active:border-blue-700 active:bg-blue-100`;

  return (
    <div
      className="mx-auto grid w-full max-w-[264px] grid-cols-3 gap-2.5 rounded-2xl border-2 border-slate-200 bg-slate-100 p-3"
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
        className={`${squareBase} gap-1 border-slate-300 bg-slate-200 text-xs font-extrabold text-slate-800 hover:bg-slate-300`}
      >
        <RotateCcw className="h-5 w-5 shrink-0" aria-hidden="true" />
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
        className={`${squareBase} gap-1 border-rose-300 bg-rose-50 text-xs font-extrabold text-rose-700 hover:bg-rose-100`}
      >
        <Delete className="h-6 w-6 shrink-0" aria-hidden="true" />
        <span>حذف</span>
      </button>
    </div>
  );
}
