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

      {/* Landscape wrapper allows clean horizontal preview on narrow phones while keeping A4 landscape proportions */}
      <div className="w-full overflow-x-auto pb-1">
        <div
          id={elementId}
          className="relative mx-auto aspect-[297/210] w-full min-w-[540px] max-w-4xl overflow-hidden rounded-2xl border-[8px] border-blue-950 bg-gradient-to-br from-amber-50/90 via-white to-blue-50/50 p-3 shadow-lg sm:min-w-0 sm:p-4"
        >
          <div className="relative flex h-full w-full flex-col justify-between rounded-xl border-[3px] border-amber-500 px-6 py-5 text-center sm:px-10 sm:py-7">
            {/* Decorative double corner frames */}
            <div className="pointer-events-none absolute right-2.5 top-2.5 h-6 w-6 border-r-[3px] border-t-[3px] border-blue-900" />
            <div className="pointer-events-none absolute left-2.5 top-2.5 h-6 w-6 border-l-[3px] border-t-[3px] border-blue-900" />
            <div className="pointer-events-none absolute bottom-2.5 right-2.5 h-6 w-6 border-b-[3px] border-r-[3px] border-blue-900" />
            <div className="pointer-events-none absolute bottom-2.5 left-2.5 h-6 w-6 border-b-[3px] border-l-[3px] border-blue-900" />

            {/* Top Crest & Brand Header */}
            <div className="flex flex-col items-center">
              <div className="mb-1.5 flex h-12 w-12 items-center justify-center rounded-full border-2 border-amber-500 bg-blue-950 text-amber-300 shadow-sm sm:h-14 sm:w-14">
                <Award className="h-6 w-6 sm:h-7 sm:w-7" aria-hidden="true" />
              </div>
              <p className="text-xs font-extrabold tracking-widest text-blue-900 sm:text-sm" dir="ltr">
                SUPER MIND · BY FATMA ELDEEP
              </p>
              <p className="text-[11px] font-bold text-amber-700 sm:text-xs">
                فكّر أسرع.. احسب أذكى.
              </p>
            </div>

            {/* Main Certificate Content (Horizontal spacious hierarchy) */}
            <div className="my-auto py-2">
              <h3 className="text-2xl font-extrabold text-blue-950 sm:text-4xl">
                شهادة تقدير وتفوق
              </h3>

              <p className="mt-2.5 text-xs font-semibold text-slate-600 sm:text-sm">
                تتشرف إدارة برنامج Super Mind بمنح هذه الشهادة للطالب / الطالبة
              </p>

              <p className="mx-auto mt-2 max-w-xl border-b-2 border-amber-400 pb-1.5 text-2xl font-extrabold text-slate-950 sm:text-3xl">
                {certificate.studentName}
              </p>

              <p className="mx-auto mt-2.5 max-w-2xl text-xs leading-relaxed text-slate-700 sm:text-sm">
                وذلك تقديراً لـ{' '}
                <strong className="text-blue-950">{certificate.achievement}</strong>{' '}
                ضمن{' '}
                <strong className="text-blue-950">{certificate.programTitle}</strong>
              </p>

              <div className="mt-3 inline-flex items-center gap-2 rounded-full border border-amber-400 bg-amber-50 px-5 py-1.5 text-xs font-extrabold text-amber-950 sm:text-sm">
                <span>التقدير / النتيجة:</span>
                <span className="text-blue-950">{certificate.scoreText}</span>
              </div>
            </div>

            {/* Footer Signatures */}
            <div className="grid grid-cols-3 items-end gap-4 border-t border-slate-200/90 pt-3 text-[11px] sm:text-xs">
              <div className="text-right">
                <p className="font-bold text-slate-500">تاريخ الإصدار</p>
                <p className="mt-0.5 font-mono font-bold text-slate-900 tabular-nums" dir="ltr">
                  {certificate.issuedDate}
                </p>
              </div>
              <div className="flex flex-col items-center justify-center">
                <div className="flex h-10 w-10 items-center justify-center rounded-full border-2 border-amber-500 bg-amber-100/80 text-[9px] font-extrabold text-blue-950 sm:h-11 sm:w-11">
                  معتمد
                </div>
              </div>
              <div className="text-left">
                <p className="font-bold text-slate-500">إشراف وإدارة البرنامج</p>
                <p className="mt-0.5 font-extrabold text-blue-950" dir="ltr">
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
