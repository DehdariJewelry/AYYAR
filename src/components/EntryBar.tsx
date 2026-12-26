import { FormEvent, KeyboardEvent, RefObject, useEffect, useRef, useState } from 'react';
import { CornerDownLeft, Plus } from 'lucide-react';
import { DecimalPrecision } from '../types';
import {
  COMMON_PURITIES,
  calcEquivalent750,
  formatWeight,
  sanitizeDecimalKeystroke,
  validatePurity,
  validateWeight,
} from '../utils/gold';

interface EntryBarProps {
  nextIndex: number;
  precision: DecimalPrecision;
  weightInputRef: RefObject<HTMLInputElement | null>;
  onAddPiece: (weight: number, purity: number) => void;
}

export function EntryBar({
  nextIndex,
  precision,
  weightInputRef,
  onAddPiece,
}: EntryBarProps) {
  const purityInputRef = useRef<HTMLInputElement | null>(null);

  const [weightRaw, setWeightRaw] = useState('');
  const [purityRaw, setPurityRaw] = useState('');
  const [weightError, setWeightError] = useState<string | null>(null);
  const [purityError, setPurityError] = useState<string | null>(null);

  useEffect(() => {
    weightInputRef.current?.focus();
  }, [weightInputRef]);

  const parsedWeight = validateWeight(weightRaw).value;
  const parsedPurity = validatePurity(purityRaw).value;
  const liveEquivalent =
    parsedWeight !== null && parsedPurity !== null
      ? calcEquivalent750(parsedWeight, parsedPurity)
      : null;

  const clearDraft = () => {
    setWeightRaw('');
    setPurityRaw('');
    setWeightError(null);
    setPurityError(null);
    weightInputRef.current?.focus();
  };

  const commitPiece = () => {
    const wCheck = validateWeight(weightRaw);
    const pCheck = validatePurity(purityRaw);

    setWeightError(wCheck.error);
    setPurityError(pCheck.error);

    if (wCheck.value === null) {
      weightInputRef.current?.focus();
      weightInputRef.current?.select();
      return;
    }

    if (pCheck.value === null) {
      purityInputRef.current?.focus();
      purityInputRef.current?.select();
      return;
    }

    onAddPiece(wCheck.value, pCheck.value);
    setWeightRaw('');
    setPurityRaw('');
    setWeightError(null);
    setPurityError(null);

    // Immediately return focus to weight input for rapid consecutive entry.
    requestAnimationFrame(() => {
      weightInputRef.current?.focus();
    });
  };

  const handleWeightKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      const wCheck = validateWeight(weightRaw);
      if (wCheck.value === null) {
        setWeightError(wCheck.error);
        return;
      }
      setWeightError(null);
      purityInputRef.current?.focus();
      purityInputRef.current?.select();
    } else if (e.key === 'Escape') {
      e.preventDefault();
      clearDraft();
    }
  };

  const handlePurityKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      if (e.shiftKey) {
        weightInputRef.current?.focus();
        weightInputRef.current?.select();
        return;
      }
      commitPiece();
    } else if (e.key === 'Backspace' && purityRaw.length === 0) {
      e.preventDefault();
      weightInputRef.current?.focus();
    } else if (e.key === 'Escape') {
      e.preventDefault();
      clearDraft();
    }
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    commitPiece();
  };

  const handlePresetClick = (value: number) => {
    setPurityRaw(String(value));
    setPurityError(null);
    if (parsedWeight !== null) {
      purityInputRef.current?.focus();
      requestAnimationFrame(() => {
        purityInputRef.current?.select();
      });
    } else {
      weightInputRef.current?.focus();
    }
  };

  return (
    <section
      aria-label="ثبت سریع قطعه جدید"
      className="no-print bg-white border border-[#E5E3DC] rounded-xl p-5 md:p-6"
    >
      <div className="flex items-center justify-between gap-4 mb-4">
        <div className="flex items-center gap-2.5 text-sm">
          <h2 className="font-semibold text-[#18181B]">
            ثبت قطعه شماره{' '}
            <span dir="ltr" className="tabular-nums text-[#8F5E0E]">
              {nextIndex}
            </span>
          </h2>
          <span aria-hidden="true" className="text-[#C7C3B8]">
            ·
          </span>
          <span className="text-xs text-[#6B665E]">
            وزن ← Enter ← عیار ← Enter
          </span>
        </div>

        <button
          type="button"
          onClick={clearDraft}
          className={`text-xs text-[#6B665E] hover:text-[#18181B] transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
            weightRaw || purityRaw ? 'opacity-100' : 'opacity-0 pointer-events-none'
          }`}
        >
          پاک کردن ورودی
        </button>
      </div>

      <form onSubmit={handleSubmit} noValidate>
        <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-start">
          {/* Weight Input */}
          <div className="md:col-span-4">
            <label
              htmlFor="weight-input"
              className="flex items-center justify-between text-xs font-medium text-[#57534E] mb-1.5"
            >
              <span>وزن ناخالص (گرم)</span>
              <span className="text-[#78716C] flex items-center gap-1">
                بعدی: عیار
                <CornerDownLeft className="w-3 h-3" aria-hidden="true" />
              </span>
            </label>
            <input
              ref={weightInputRef}
              id="weight-input"
              type="text"
              inputMode="decimal"
              dir="ltr"
              autoComplete="off"
              spellCheck={false}
              placeholder="12.45"
              value={weightRaw}
              onChange={(e) => {
                setWeightRaw(sanitizeDecimalKeystroke(e.target.value));
                if (weightError) setWeightError(null);
              }}
              onKeyDown={handleWeightKeyDown}
              aria-invalid={Boolean(weightError)}
              aria-describedby={weightError ? 'weight-error' : undefined}
              className={`w-full h-12 px-4 rounded-lg border text-lg font-semibold tabular-nums text-left text-[#18181B] placeholder:text-[#B5B0A6] placeholder:font-normal bg-[#FCFBF9] focus:bg-white focus:outline-none transition-colors ${
                weightError
                  ? 'border-[#DC2626] focus:ring-2 focus:ring-[#DC2626]/20'
                  : 'border-[#D6D3C9] focus:border-[#9A6712] focus:ring-2 focus:ring-[#9A6712]/20'
              }`}
            />
            {weightError ? (
              <p id="weight-error" className="mt-1.5 text-xs text-[#991B1B]" role="alert">
                {weightError}
              </p>
            ) : null}
          </div>

          {/* Purity Input */}
          <div className="md:col-span-3">
            <label
              htmlFor="purity-input"
              className="flex items-center justify-between text-xs font-medium text-[#57534E] mb-1.5"
            >
              <span>عیار (از ۱۰۰۰)</span>
              <span className="text-[#78716C] flex items-center gap-1">
                ثبت
                <CornerDownLeft className="w-3 h-3" aria-hidden="true" />
              </span>
            </label>
            <input
              ref={purityInputRef}
              id="purity-input"
              type="text"
              inputMode="decimal"
              dir="ltr"
              autoComplete="off"
              spellCheck={false}
              placeholder="745"
              value={purityRaw}
              onChange={(e) => {
                setPurityRaw(sanitizeDecimalKeystroke(e.target.value));
                if (purityError) setPurityError(null);
              }}
              onKeyDown={handlePurityKeyDown}
              aria-invalid={Boolean(purityError)}
              aria-describedby={purityError ? 'purity-error' : undefined}
              className={`w-full h-12 px-4 rounded-lg border text-lg font-semibold tabular-nums text-left text-[#18181B] placeholder:text-[#B5B0A6] placeholder:font-normal bg-[#FCFBF9] focus:bg-white focus:outline-none transition-colors ${
                purityError
                  ? 'border-[#DC2626] focus:ring-2 focus:ring-[#DC2626]/20'
                  : 'border-[#D6D3C9] focus:border-[#9A6712] focus:ring-2 focus:ring-[#9A6712]/20'
              }`}
            />
            {purityError ? (
              <p id="purity-error" className="mt-1.5 text-xs text-[#991B1B]" role="alert">
                {purityError}
              </p>
            ) : null}
          </div>

          {/* Live Preview */}
          <div className="md:col-span-3 flex flex-col">
            <span className="text-xs font-medium text-[#57534E] mb-1.5">
              پیش‌نمایش معادل ۷۵۰
            </span>
            <div className="h-12 px-4 rounded-lg bg-[#F6F5F2] border border-[#ECEAE3] flex items-baseline justify-between gap-2">
              <span
                dir="ltr"
                className={`tabular-nums text-lg font-semibold self-center ${
                  liveEquivalent !== null ? 'text-[#8F5E0E]' : 'text-[#A8A29E]'
                }`}
              >
                {liveEquivalent !== null
                  ? formatWeight(liveEquivalent, precision)
                  : '—'}
              </span>
              <span className="text-xs text-[#78716C] self-center">گرم</span>
            </div>
          </div>

          {/* Submit Button */}
          <div className="md:col-span-2 flex flex-col">
            <span className="hidden md:block text-xs mb-1.5 select-none opacity-0" aria-hidden="true">
              ثبت
            </span>
            <button
              type="submit"
              className="w-full h-12 px-5 rounded-lg bg-[#18181B] hover:bg-[#2E2E32] active:scale-[0.99] text-white text-sm font-medium inline-flex items-center justify-center gap-1.5 transition-all whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#9A6712] focus-visible:ring-offset-2"
            >
              <Plus className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>افزودن</span>
            </button>
          </div>
        </div>

        {/* Subtle Quick Purity Presets */}
        <div className="mt-4 pt-3.5 border-t border-[#F0EEE8] flex items-center justify-between gap-4 flex-wrap">
          <div className="flex items-center gap-1.5 flex-wrap">
            <span className="text-xs text-[#78716C] ml-1.5">عیارهای رایج:</span>
            {COMMON_PURITIES.map((val) => {
              const isSelected = purityRaw === String(val);
              return (
                <button
                  key={val}
                  type="button"
                  onClick={() => handlePresetClick(val)}
                  dir="ltr"
                  className={`tabular-nums px-2.5 py-1 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    isSelected
                      ? 'bg-[#9A6712] text-white'
                      : 'bg-[#F4F3EF] text-[#44403C] hover:bg-[#E8E5DC] hover:text-[#18181B]'
                  }`}
                >
                  {val}
                </button>
              );
            })}
          </div>

          <div className="hidden lg:flex items-center gap-2 text-xs text-[#78716C]">
            <span>
              <kbd className="px-1.5 py-0.5 rounded border border-[#E0DDD4] bg-[#F8F7F4] font-sans text-[11px] text-[#44403C]">
                Backspace
              </kbd>{' '}
              در عیار خالی: برگشت به وزن
            </span>
            <span aria-hidden="true">·</span>
            <span>
              <kbd className="px-1.5 py-0.5 rounded border border-[#E0DDD4] bg-[#F8F7F4] font-sans text-[11px] text-[#44403C]">
                Esc
              </kbd>{' '}
              پاک کردن
            </span>
          </div>
        </div>
      </form>
    </section>
  );
}
