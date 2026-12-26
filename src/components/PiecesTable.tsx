import { KeyboardEvent, useEffect, useRef, useState } from 'react';
import { Scale, Trash2 } from 'lucide-react';
import { DecimalPrecision, GoldPiece, GoldSummary, SortOrder } from '../types';
import {
  calcEquivalent750,
  formatAvgPurity,
  formatPurity,
  formatSignedWeight,
  formatWeight,
  sanitizeDecimalKeystroke,
  validatePurity,
  validateWeight,
} from '../utils/gold';

interface PiecesTableProps {
  pieces: GoldPiece[];
  summary: GoldSummary;
  precision: DecimalPrecision;
  sortOrder: SortOrder;
  lastAddedId: string | null;
  onUpdatePiece: (id: string, patch: Partial<Pick<GoldPiece, 'weight' | 'purity' | 'note'>>) => void;
  onDeletePiece: (id: string) => void;
  onFocusEntry: () => void;
}

type EditableField = 'weight' | 'purity' | 'note';

interface EditingState {
  id: string;
  field: EditableField;
  value: string;
  error: string | null;
}

export function PiecesTable({
  pieces,
  summary,
  precision,
  sortOrder,
  lastAddedId,
  onUpdatePiece,
  onDeletePiece,
  onFocusEntry,
}: PiecesTableProps) {
  const [editing, setEditing] = useState<EditingState | null>(null);
  const editInputRef = useRef<HTMLInputElement | null>(null);
  const latestRowRef = useRef<HTMLTableRowElement | null>(null);

  useEffect(() => {
    if (editing) {
      editInputRef.current?.focus();
      editInputRef.current?.select();
    }
  }, [editing?.id, editing?.field]);

  useEffect(() => {
    if (lastAddedId && latestRowRef.current) {
      latestRowRef.current.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
  }, [lastAddedId]);

  const startEdit = (piece: GoldPiece, field: EditableField) => {
    const initialValue =
      field === 'weight'
        ? String(piece.weight)
        : field === 'purity'
          ? String(piece.purity)
          : piece.note;
    setEditing({ id: piece.id, field, value: initialValue, error: null });
  };

  const commitEdit = () => {
    if (!editing) return;
    if (editing.field === 'note') {
      onUpdatePiece(editing.id, { note: editing.value.trim() });
      setEditing(null);
      return;
    }

    if (editing.field === 'weight') {
      const check = validateWeight(editing.value);
      if (check.value === null) {
        setEditing((prev) => (prev ? { ...prev, error: check.error } : null));
        return;
      }
      onUpdatePiece(editing.id, { weight: check.value });
      setEditing(null);
      return;
    }

    const check = validatePurity(editing.value);
    if (check.value === null) {
      setEditing((prev) => (prev ? { ...prev, error: check.error } : null));
      return;
    }
    onUpdatePiece(editing.id, { purity: check.value });
    setEditing(null);
  };

  const handleEditBlur = () => {
    if (!editing) return;
    if (editing.field === 'note') {
      onUpdatePiece(editing.id, { note: editing.value.trim() });
      setEditing(null);
      return;
    }
    const check =
      editing.field === 'weight'
        ? validateWeight(editing.value)
        : validatePurity(editing.value);
    if (check.value !== null) {
      if (editing.field === 'weight') {
        onUpdatePiece(editing.id, { weight: check.value });
      } else {
        onUpdatePiece(editing.id, { purity: check.value });
      }
    }
    setEditing(null);
  };

  const handleEditKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      commitEdit();
    } else if (e.key === 'Escape') {
      e.preventDefault();
      setEditing(null);
    }
  };

  const orderedEntries = pieces.map((piece, idx) => ({ piece, rowNumber: idx + 1 }));
  if (sortOrder === 'desc') {
    orderedEntries.reverse();
  }

  const diffThreshold = precision === 3 ? 0.0005 : 0.005;

  if (pieces.length === 0) {
    return (
      <div className="print-surface bg-white border border-[#E5E3DC] rounded-xl px-6 py-16 text-center">
        <div className="w-11 h-11 mx-auto rounded-xl bg-[#F6F5F2] border border-[#ECEAE3] flex items-center justify-center text-[#8F5E0E]">
          <Scale className="w-5 h-5" aria-hidden="true" />
        </div>
        <h3 className="mt-4 text-base font-semibold text-[#18181B]">
          هنوز قطعه‌ای ثبت نشده است
        </h3>
        <p className="mt-1.5 text-sm text-[#6B665E] max-w-md mx-auto leading-relaxed">
          وزن قطعه اول را در کادر بالا وارد کنید، کلید Enter را بزنید، عیار را بنویسید و دوباره Enter بزنید تا لیست و جمع معادل ۷۵۰ بلافاصله محاسبه شود.
        </p>
        <button
          type="button"
          onClick={onFocusEntry}
          className="no-print mt-6 px-5 py-2.5 rounded-lg bg-[#18181B] hover:bg-[#2E2E32] text-white text-sm font-medium transition-colors cursor-pointer whitespace-nowrap"
        >
          شروع ثبت اولین قطعه
        </button>
      </div>
    );
  }

  const totalIsPositive = summary.totalDiff > diffThreshold;
  const totalIsNegative = summary.totalDiff < -diffThreshold;

  return (
    <div className="print-surface bg-white border border-[#E5E3DC] rounded-xl overflow-hidden">
      <div className="overflow-x-auto">
        <table className="w-full text-sm border-collapse">
          <thead>
            <tr className="bg-[#FAF9F6] border-b border-[#E5E3DC] text-[#57534E]">
              <th className="py-3 px-4 text-right font-medium text-xs whitespace-nowrap w-16">
                ردیف
              </th>
              <th className="py-3 px-4 text-left font-medium text-xs whitespace-nowrap">
                وزن ناخالص (گرم)
              </th>
              <th className="py-3 px-4 text-left font-medium text-xs whitespace-nowrap">
                عیار (از ۱۰۰۰)
              </th>
              <th className="py-3 px-4 text-left font-medium text-xs whitespace-nowrap text-[#18181B]">
                وزن معادل ۷۵۰ (گرم)
              </th>
              <th className="py-3 px-4 text-left font-medium text-xs whitespace-nowrap">
                اختلاف با ۷۵۰
              </th>
              <th className="py-3 px-4 text-right font-medium text-xs whitespace-nowrap min-w-[140px]">
                یادداشت
              </th>
              <th className="no-print py-3 px-3 text-center font-medium text-xs whitespace-nowrap w-14">
                <span className="sr-only">حذف</span>
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#F0EEE8]">
            {orderedEntries.map(({ piece, rowNumber }) => {
              const eq750 = calcEquivalent750(piece.weight, piece.purity);
              const diff = eq750 - piece.weight;
              const isPos = diff > diffThreshold;
              const isNeg = diff < -diffThreshold;
              const isNewest = piece.id === lastAddedId;

              const isEditingWeight = editing?.id === piece.id && editing.field === 'weight';
              const isEditingPurity = editing?.id === piece.id && editing.field === 'purity';
              const isEditingNote = editing?.id === piece.id && editing.field === 'note';

              return (
                <tr
                  key={piece.id}
                  ref={isNewest ? latestRowRef : null}
                  className={`group h-11 hover:bg-[#FAF9F6] transition-colors ${
                    isNewest ? 'animate-row-flash' : ''
                  }`}
                >
                  <td
                    dir="ltr"
                    className="py-2 px-4 text-right tabular-nums text-xs text-[#78716C] whitespace-nowrap"
                  >
                    {rowNumber}
                  </td>

                  {/* Editable Weight */}
                  <td className="py-1.5 px-4 text-left whitespace-nowrap">
                    {isEditingWeight ? (
                      <div className="flex flex-col items-end">
                        <input
                          ref={editInputRef}
                          type="text"
                          inputMode="decimal"
                          dir="ltr"
                          value={editing.value}
                          onChange={(e) =>
                            setEditing({
                              ...editing,
                              value: sanitizeDecimalKeystroke(e.target.value),
                              error: null,
                            })
                          }
                          onKeyDown={handleEditKeyDown}
                          onBlur={handleEditBlur}
                          className={`w-28 h-8 px-2.5 rounded-md border text-sm font-medium tabular-nums text-left bg-white focus:outline-none ${
                            editing.error
                              ? 'border-[#DC2626]'
                              : 'border-[#9A6712] ring-2 ring-[#9A6712]/20'
                          }`}
                        />
                        {editing.error ? (
                          <span className="text-[11px] text-[#991B1B] mt-0.5">
                            {editing.error}
                          </span>
                        ) : null}
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => startEdit(piece, 'weight')}
                        title="برای ویرایش وزن کلیک کنید"
                        dir="ltr"
                        className="tabular-nums text-[#18181B] font-medium px-2 py-1 -mx-2 rounded hover:bg-[#ECEAE3] transition-colors cursor-pointer"
                      >
                        {formatWeight(piece.weight, precision)}
                      </button>
                    )}
                  </td>

                  {/* Editable Purity */}
                  <td className="py-1.5 px-4 text-left whitespace-nowrap">
                    {isEditingPurity ? (
                      <div className="flex flex-col items-end">
                        <input
                          ref={editInputRef}
                          type="text"
                          inputMode="decimal"
                          dir="ltr"
                          value={editing.value}
                          onChange={(e) =>
                            setEditing({
                              ...editing,
                              value: sanitizeDecimalKeystroke(e.target.value),
                              error: null,
                            })
                          }
                          onKeyDown={handleEditKeyDown}
                          onBlur={handleEditBlur}
                          className={`w-24 h-8 px-2.5 rounded-md border text-sm font-medium tabular-nums text-left bg-white focus:outline-none ${
                            editing.error
                              ? 'border-[#DC2626]'
                              : 'border-[#9A6712] ring-2 ring-[#9A6712]/20'
                          }`}
                        />
                        {editing.error ? (
                          <span className="text-[11px] text-[#991B1B] mt-0.5">
                            {editing.error}
                          </span>
                        ) : null}
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => startEdit(piece, 'purity')}
                        title="برای ویرایش عیار کلیک کنید"
                        dir="ltr"
                        className="tabular-nums text-[#44403C] px-2 py-1 -mx-2 rounded hover:bg-[#ECEAE3] transition-colors cursor-pointer"
                      >
                        {formatPurity(piece.purity)}
                      </button>
                    )}
                  </td>

                  {/* Equivalent 750 */}
                  <td
                    dir="ltr"
                    className="py-2 px-4 text-left tabular-nums font-semibold text-[#18181B] whitespace-nowrap"
                  >
                    {formatWeight(eq750, precision)}
                  </td>

                  {/* Diff */}
                  <td
                    dir="ltr"
                    className={`py-2 px-4 text-left tabular-nums text-xs font-medium whitespace-nowrap ${
                      isPos
                        ? 'text-[#166534]'
                        : isNeg
                          ? 'text-[#991B1B]'
                          : 'text-[#78716C]'
                    }`}
                  >
                    {formatSignedWeight(diff, precision)}
                  </td>

                  {/* Optional Note */}
                  <td className="py-1.5 px-4 text-right">
                    {isEditingNote ? (
                      <input
                        ref={editInputRef}
                        type="text"
                        placeholder="مثلاً شماره انگ..."
                        value={editing.value}
                        onChange={(e) => setEditing({ ...editing, value: e.target.value })}
                        onKeyDown={handleEditKeyDown}
                        onBlur={handleEditBlur}
                        className="w-full max-w-[200px] h-8 px-2.5 rounded-md border border-[#9A6712] ring-2 ring-[#9A6712]/20 text-xs bg-white focus:outline-none"
                      />
                    ) : (
                      <button
                        type="button"
                        onClick={() => startEdit(piece, 'note')}
                        className={`text-xs px-2 py-1 -mx-2 rounded hover:bg-[#ECEAE3] transition-colors cursor-pointer text-right max-w-[200px] truncate block ${
                          piece.note ? 'text-[#44403C]' : 'text-[#A8A29E] opacity-70 group-hover:opacity-100'
                        }`}
                      >
                        {piece.note || 'افزودن یادداشت...'}
                      </button>
                    )}
                  </td>

                  {/* Delete */}
                  <td className="no-print py-1.5 px-3 text-center">
                    <button
                      type="button"
                      onClick={() => onDeletePiece(piece.id)}
                      aria-label={`حذف قطعه شماره ${rowNumber}`}
                      title="حذف ردیف"
                      className="w-8 h-8 inline-flex items-center justify-center rounded-md text-[#A8A29E] hover:text-[#991B1B] hover:bg-[#FEE2E2]/60 transition-colors cursor-pointer opacity-100 md:opacity-0 md:group-hover:opacity-100 focus:opacity-100"
                    >
                      <Trash2 className="w-4 h-4" aria-hidden="true" />
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
          <tfoot>
            <tr className="bg-[#FAF9F6] border-t border-[#DCD9D0] font-semibold text-[#18181B]">
              <td className="py-3 px-4 text-right text-xs text-[#57534E] whitespace-nowrap">
                جمع کل
              </td>
              <td
                dir="ltr"
                className="py-3 px-4 text-left tabular-nums whitespace-nowrap"
              >
                {formatWeight(summary.totalWeight, precision)}
              </td>
              <td
                dir="ltr"
                className="py-3 px-4 text-left tabular-nums text-xs text-[#57534E] whitespace-nowrap"
                title="میانگین وزنی عیار"
              >
                {formatAvgPurity(summary.avgPurity)}
              </td>
              <td
                dir="ltr"
                className="py-3 px-4 text-left tabular-nums text-[#8F5E0E] whitespace-nowrap"
              >
                {formatWeight(summary.totalWeight750, precision)}
              </td>
              <td
                dir="ltr"
                className={`py-3 px-4 text-left tabular-nums text-xs whitespace-nowrap ${
                  totalIsPositive
                    ? 'text-[#166534]'
                    : totalIsNegative
                      ? 'text-[#991B1B]'
                      : 'text-[#57534E]'
                }`}
              >
                {formatSignedWeight(summary.totalDiff, precision)}
              </td>
              <td className="py-3 px-4 text-right text-xs font-normal text-[#6B665E]">
                {summary.count} قطعه
              </td>
              <td className="no-print" />
            </tr>
          </tfoot>
        </table>
      </div>
    </div>
  );
}
