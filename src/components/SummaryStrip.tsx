import { DecimalPrecision, GoldSummary } from '../types';
import { formatAvgPurity, formatSignedWeight, formatWeight } from '../utils/gold';

interface SummaryStripProps {
  summary: GoldSummary;
  precision: DecimalPrecision;
}

export function SummaryStrip({ summary, precision }: SummaryStripProps) {
  const diffThreshold = precision === 3 ? 0.0005 : 0.005;
  const isPositive = summary.totalDiff > diffThreshold;
  const isNegative = summary.totalDiff < -diffThreshold;

  const diffColorClass = isPositive
    ? 'text-[#166534]'
    : isNegative
      ? 'text-[#991B1B]'
      : 'text-[#57534E]';

  const diffLabel =
    summary.count === 0
      ? 'بدون قطعه'
      : isPositive
        ? 'مازاد نسبت به ۷۵۰'
        : isNegative
          ? 'کسری نسبت به ۷۵۰'
          : 'دقیقاً برابر با ۷۵۰';

  return (
    <section
      aria-label="خلاصه محاسبه"
      className="print-surface bg-white border border-[#E5E3DC] rounded-xl overflow-hidden"
    >
      <div className="grid grid-cols-1 md:grid-cols-12 divide-y md:divide-y-0 md:divide-x md:divide-x-reverse divide-[#ECEAE3]">
        {/* Dominant Focal Anchor: Total 750 Equivalent Weight */}
        <div className="md:col-span-5 p-5 md:p-6 flex flex-col justify-between bg-[#FCFBF9]">
          <div className="text-sm font-medium text-[#57534E]">
            مجموع وزن معادل ۷۵۰
          </div>
          <div className="mt-2 flex items-baseline gap-2.5 flex-wrap">
            <span
              dir="ltr"
              className="tabular-nums font-bold tracking-tight text-[#18181B] leading-none"
              style={{ fontSize: 'clamp(2.1rem, 3.8vw, 2.85rem)' }}
            >
              {formatWeight(summary.totalWeight750, precision)}
            </span>
            <span className="text-sm font-semibold text-[#8F5E0E]">گرم</span>
          </div>
          <div className="mt-3 text-xs text-[#6B665E] flex items-center gap-2 flex-wrap">
            <span className="tabular-nums">
              {summary.count} قطعه ثبت‌شده
            </span>
            <span aria-hidden="true">·</span>
            <span>بر پایه عیار استاندارد ۷۵۰</span>
          </div>
        </div>

        {/* Gross Weight */}
        <div className="md:col-span-2 p-5 md:p-6 flex flex-col justify-center">
          <div className="text-xs font-medium text-[#6B665E]">
            جمع وزن ناخالص
          </div>
          <div className="mt-2 flex items-baseline gap-1.5">
            <span
              dir="ltr"
              className="tabular-nums text-2xl font-semibold text-[#18181B] leading-tight"
            >
              {formatWeight(summary.totalWeight, precision)}
            </span>
            <span className="text-xs text-[#78716C]">گرم</span>
          </div>
          <div className="mt-1.5 text-xs text-[#78716C]">وزن واقعی روی ترازو</div>
        </div>

        {/* Weighted Average Purity */}
        <div className="md:col-span-2 p-5 md:p-6 flex flex-col justify-center">
          <div className="text-xs font-medium text-[#6B665E]">
            میانگین وزنی عیار
          </div>
          <div className="mt-2 flex items-baseline gap-1.5">
            <span
              dir="ltr"
              className="tabular-nums text-2xl font-semibold text-[#18181B] leading-tight"
            >
              {formatAvgPurity(summary.avgPurity)}
            </span>
          </div>
          <div className="mt-1.5 text-xs text-[#78716C]">از مقیاس ۱۰۰۰</div>
        </div>

        {/* Difference vs 750 */}
        <div className="md:col-span-3 p-5 md:p-6 flex flex-col justify-center">
          <div className="text-xs font-medium text-[#6B665E]">
            اختلاف با وزن ناخالص
          </div>
          <div className="mt-2 flex items-baseline gap-1.5">
            <span
              dir="ltr"
              className={`tabular-nums text-2xl font-semibold leading-tight ${diffColorClass}`}
            >
              {formatSignedWeight(summary.totalDiff, precision)}
            </span>
            <span className="text-xs text-[#78716C]">گرم</span>
          </div>
          <div className={`mt-1.5 text-xs ${diffColorClass}`}>{diffLabel}</div>
        </div>
      </div>
    </section>
  );
}
