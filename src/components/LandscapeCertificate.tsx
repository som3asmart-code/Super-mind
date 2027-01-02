import { Award, Printer, Sparkles } from 'lucide-react';
import { CertificateRecord } from '../types/platform';

interface LandscapeCertificateProps {
  certificate: CertificateRecord;
  showPrintButton?: boolean;
  elementId?: string;
}

/**
 * Wide landscape (A4) diploma card rendered identically on screen and when printed / saved as PDF.
 */
export function LandscapeCertificate({
  certificate,
  showPrintButton = false,
  elementId = 'printable-certificate',
}: LandscapeCertificateProps) {
  return (
    <div className="space-y-3">
      {showPrintButton && (
        <div className="flex flex-wrap items-center justify-between gap-2 print:hidden">
          <p className="inline-flex items-center gap-1.5 text-xs font-extrabold text-emerald-700 sm:text-sm">
            <Sparkles className="h-4 w-4" aria-hidden="true" />
            تم إصدار شهادة التقدير بالعرض وحفظها تلقائياً باسم الطالب
          </p>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex min-h-10 cursor-pointer items-center gap-2 rounded-xl bg-blue-900 px-4 py-2 text-xs font-bold text-white transition-colors hover:bg-blue-800 sm:text-sm"
          >
            <Printer className="h-4 w-4" aria-hidden="true" />
            طباعة / حفظ PDF (بالعرض)
          </button>
        </div>
      )}

      {/* Responsive landscape diploma frame: content always stays comfortably inside both borders */}
      <div className="w-full pb-1">
        <div
          id={elementId}
          className="relative mx-auto w-full max-w-4xl rounded-2xl border-[6px] border-blue-950 bg-gradient-to-br from-amber-50/90 via-white to-blue-50/50 p-2 shadow-lg sm:border-[8px] sm:p-3.5"
        >
          <div className="relative flex w-full flex-col justify-between gap-4 rounded-xl border-[3px] border-amber-500 px-4 py-5 text-center sm:min-h-[420px] sm:gap-6 sm:px-10 sm:py-7">
            {/* Decorative double corner frames */}
            <div className="pointer-events-none absolute right-2 top-2 h-5 w-5 border-r-[3px] border-t-[3px] border-blue-900 sm:right-2.5 sm:top-2.5 sm:h-6 sm:w-6" />
            <div className="pointer-events-none absolute left-2 top-2 h-5 w-5 border-l-[3px] border-t-[3px] border-blue-900 sm:left-2.5 sm:top-2.5 sm:h-6 sm:w-6" />
            <div className="pointer-events-none absolute bottom-2 right-2 h-5 w-5 border-b-[3px] border-r-[3px] border-blue-900 sm:bottom-2.5 sm:right-2.5 sm:h-6 sm:w-6" />
            <div className="pointer-events-none absolute bottom-2 left-2 h-5 w-5 border-b-[3px] border-l-[3px] border-blue-900 sm:bottom-2.5 sm:left-2.5 sm:h-6 sm:w-6" />

            {/* Top Crest & Brand Header */}
            <div className="flex flex-col items-center">
              <div className="mb-1.5 flex h-11 w-11 items-center justify-center rounded-full border-2 border-amber-500 bg-blue-950 text-amber-300 shadow-sm sm:h-14 sm:w-14">
                <Award className="h-5 w-5 sm:h-7 sm:w-7" aria-hidden="true" />
              </div>
              <p className="text-[11px] font-extrabold tracking-widest text-blue-900 sm:text-sm" dir="ltr">
                SUPER MIND · BY FATMA ELDEEP
              </p>
              <p className="text-[11px] font-bold text-amber-700 sm:text-xs">
                فكّر أسرع.. احسب أذكى.
              </p>
            </div>

            {/* Main Certificate Content */}
            <div className="py-1 sm:py-2">
              <h3 className="text-xl font-extrabold text-blue-950 sm:text-4xl">
                شهادة تقدير وتفوق
              </h3>

              <p className="mt-2 text-xs font-semibold text-slate-600 sm:text-sm">
                تتشرف إدارة برنامج Super Mind بمنح هذه الشهادة للطالب / الطالبة
              </p>

              <p className="mx-auto mt-2 max-w-xl break-words border-b-2 border-amber-400 pb-1.5 text-xl font-extrabold text-slate-950 sm:text-3xl">
                {certificate.studentName}
              </p>

              <p className="mx-auto mt-2.5 max-w-2xl text-xs leading-relaxed text-slate-700 sm:text-sm">
                وذلك تقديراً لـ{' '}
                <strong className="text-blue-950">{certificate.achievement}</strong>{' '}
                ضمن{' '}
                <strong className="text-blue-950">{certificate.programTitle}</strong>
              </p>

              <div className="mt-3 inline-flex flex-wrap items-center justify-center gap-1.5 rounded-full border border-amber-400 bg-amber-50 px-4 py-1.5 text-xs font-extrabold text-amber-950 sm:px-5 sm:text-sm">
                <span>التقدير / النتيجة:</span>
                <span className="text-blue-950">{certificate.scoreText}</span>
              </div>
            </div>

            {/* Footer Signatures — strictly padded inside the amber border */}
            <div className="grid grid-cols-3 items-center gap-2 border-t border-slate-200/90 px-2 pb-1 pt-3 text-[10px] sm:gap-4 sm:px-4 sm:pb-2 sm:pt-4 sm:text-xs">
              <div className="text-right">
                <p className="font-bold text-slate-500">تاريخ الإصدار</p>
                <p className="mt-0.5 font-mono font-bold text-slate-900 tabular-nums" dir="ltr">
                  {certificate.issuedDate}
                </p>
              </div>
              <div className="flex flex-col items-center justify-center">
                <div className="flex h-10 w-10 items-center justify-center rounded-full border-2 border-amber-500 bg-amber-100/90 text-[9px] font-extrabold text-blue-950 shadow-xs sm:h-12 sm:w-12 sm:text-[10px]">
                  معتمد
                </div>
              </div>
              <div className="text-left">
                <p className="font-bold text-slate-500">إشراف وإدارة البرنامج</p>
                <p className="mt-0.5 break-words font-extrabold text-blue-950" dir="ltr">
                  {certificate.issuedBy}
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
