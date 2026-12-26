import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowDownUp,
  Check,
  Copy,
  Download,
  ImageDown,
  Printer,
  RotateCcw,
  Trash2,
} from 'lucide-react';
import { EntryBar } from './components/EntryBar';
import { PiecesTable } from './components/PiecesTable';
import { SummaryStrip } from './components/SummaryStrip';
import { Toast } from './components/Toast';
import { DecimalPrecision, GoldPiece, SortOrder, UndoSnapshot } from './types';
import {
  buildCsvContent,
  buildSummaryText,
  formatPersianDate,
  summarizePieces,
} from './utils/gold';
import { generateReceiptPngBlob } from './utils/exportPng';

const STORAGE_PIECES_KEY = 'abshodeh_750_pieces_v1';
const STORAGE_PRECISION_KEY = 'abshodeh_750_precision_v1';

interface ToastState {
  message: string;
  canUndo: boolean;
}

function loadInitialPieces(): GoldPiece[] {
  try {
    const raw = window.localStorage.getItem(STORAGE_PIECES_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is GoldPiece =>
        item &&
        typeof item.id === 'string' &&
        typeof item.weight === 'number' &&
        Number.isFinite(item.weight) &&
        item.weight > 0 &&
        typeof item.purity === 'number' &&
        Number.isFinite(item.purity) &&
        item.purity > 0 &&
        typeof item.note === 'string' &&
        typeof item.createdAt === 'number'
    );
  } catch {
    return [];
  }
}

function loadInitialPrecision(): DecimalPrecision {
  try {
    const raw = window.localStorage.getItem(STORAGE_PRECISION_KEY);
    return raw === '3' ? 3 : 2;
  } catch {
    return 2;
  }
}

function createId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

export default function App() {
  const [pieces, setPieces] = useState<GoldPiece[]>(loadInitialPieces);
  const [precision, setPrecision] = useState<DecimalPrecision>(loadInitialPrecision);
  const [sortOrder, setSortOrder] = useState<SortOrder>('asc');
  const [lastAddedId, setLastAddedId] = useState<string | null>(null);
  const [undoSnapshot, setUndoSnapshot] = useState<UndoSnapshot | null>(null);
  const [confirmClear, setConfirmClear] = useState(false);
  const [copied, setCopied] = useState(false);
  const [exportingPng, setExportingPng] = useState(false);
  const [toast, setToast] = useState<ToastState | null>(null);

  const weightInputRef = useRef<HTMLInputElement | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const confirmTimerRef = useRef<number | null>(null);
  const copiedTimerRef = useRef<number | null>(null);

  const summary = useMemo(() => summarizePieces(pieces), [pieces]);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_PIECES_KEY, JSON.stringify(pieces));
    } catch {
      // Ignore storage quota or privacy-mode restrictions.
    }
  }, [pieces]);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_PRECISION_KEY, String(precision));
    } catch {
      // Ignore storage restrictions.
    }
  }, [precision]);

  const showToast = useCallback((message: string, canUndo = false) => {
    setToast({ message, canUndo });
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      setToast(null);
      toastTimerRef.current = null;
    }, 4500);
  }, []);

  const handleUndo = useCallback(() => {
    if (!undoSnapshot) return;
    if (undoSnapshot.kind === 'delete') {
      setPieces((prev) => {
        const next = [...prev];
        const insertIndex = Math.min(Math.max(undoSnapshot.index, 0), next.length);
        next.splice(insertIndex, 0, undoSnapshot.piece);
        return next;
      });
      setLastAddedId(undoSnapshot.piece.id);
    } else {
      setPieces(undoSnapshot.pieces);
    }
    setUndoSnapshot(null);
    setToast(null);
    weightInputRef.current?.focus();
  }, [undoSnapshot]);

  // Global Ctrl+Z / Cmd+Z undo when not actively typing inside an input.
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z' && !e.shiftKey) {
        const target = e.target as HTMLElement | null;
        const isTyping =
          target &&
          (target.tagName === 'INPUT' ||
            target.tagName === 'TEXTAREA' ||
            target.isContentEditable);
        if (!isTyping && undoSnapshot) {
          e.preventDefault();
          handleUndo();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleUndo, undoSnapshot]);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current !== null) window.clearTimeout(toastTimerRef.current);
      if (confirmTimerRef.current !== null) window.clearTimeout(confirmTimerRef.current);
      if (copiedTimerRef.current !== null) window.clearTimeout(copiedTimerRef.current);
    };
  }, []);

  const handleAddPiece = useCallback((weight: number, purity: number) => {
    const newPiece: GoldPiece = {
      id: createId(),
      weight,
      purity,
      note: '',
      createdAt: Date.now(),
    };
    setPieces((prev) => [...prev, newPiece]);
    setLastAddedId(newPiece.id);
    setConfirmClear(false);
  }, []);

  const handleUpdatePiece = useCallback(
    (id: string, patch: Partial<Pick<GoldPiece, 'weight' | 'purity' | 'note'>>) => {
      setPieces((prev) =>
        prev.map((item) => (item.id === id ? { ...item, ...patch } : item))
      );
    },
    []
  );

  const handleDeletePiece = useCallback(
    (id: string) => {
      const idx = pieces.findIndex((p) => p.id === id);
      if (idx === -1) return;
      const target = pieces[idx];
      setUndoSnapshot({ kind: 'delete', piece: target, index: idx });
      setPieces((prev) => prev.filter((item) => item.id !== id));
      if (lastAddedId === id) {
        setLastAddedId(null);
      }
      showToast(`قطعه شماره ${idx + 1} حذف شد.`, true);
    },
    [lastAddedId, pieces, showToast]
  );

  const handleClearAll = useCallback(() => {
    if (pieces.length === 0) {
      weightInputRef.current?.focus();
      return;
    }
    if (!confirmClear) {
      setConfirmClear(true);
      if (confirmTimerRef.current !== null) {
        window.clearTimeout(confirmTimerRef.current);
      }
      confirmTimerRef.current = window.setTimeout(() => {
        setConfirmClear(false);
        confirmTimerRef.current = null;
      }, 4000);
      return;
    }
    setUndoSnapshot({ kind: 'clear', pieces });
    setPieces([]);
    setLastAddedId(null);
    setConfirmClear(false);
    showToast('لیست پاک شد.', true);
    weightInputRef.current?.focus();
  }, [confirmClear, pieces, showToast]);

  const handleCopySummary = useCallback(async () => {
    if (pieces.length === 0) return;
    const text = buildSummaryText(pieces, summary, precision);
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const textarea = document.createElement('textarea');
      textarea.value = text;
      textarea.style.position = 'fixed';
      textarea.style.opacity = '0';
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand('copy');
      document.body.removeChild(textarea);
    }
    setCopied(true);
    showToast('خلاصه محاسبه در حافظه کپی شد.');
    if (copiedTimerRef.current !== null) {
      window.clearTimeout(copiedTimerRef.current);
    }
    copiedTimerRef.current = window.setTimeout(() => {
      setCopied(false);
      copiedTimerRef.current = null;
    }, 2000);
  }, [pieces, precision, showToast, summary]);

  const handleDownloadCsv = useCallback(() => {
    if (pieces.length === 0) return;
    const csv = buildCsvContent(pieces, summary, precision);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    const dateStamp = new Date().toISOString().slice(0, 10);
    link.download = `abshodeh-750-${dateStamp}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    showToast('فایل اکسل (CSV) دانلود شد.');
  }, [pieces, precision, showToast, summary]);

  const handleDownloadPng = useCallback(async () => {
    if (pieces.length === 0 || exportingPng) return;
    setExportingPng(true);
    try {
      const blob = await generateReceiptPngBlob(pieces, summary, precision);
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      const dateStamp = new Date().toISOString().slice(0, 10);
      link.download = `abshodeh-750-${dateStamp}.png`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      showToast('تصویر PNG دانلود شد.');
    } catch {
      showToast('ساخت تصویر PNG ناموفق بود. لطفاً دوباره تلاش کنید.');
    } finally {
      setExportingPng(false);
    }
  }, [exportingPng, pieces, precision, showToast, summary]);

  const handlePrint = useCallback(() => {
    window.print();
  }, []);

  const focusEntry = useCallback(() => {
    weightInputRef.current?.focus();
  }, []);

  return (
    <div className="min-h-screen flex flex-col bg-[#F6F5F2] text-[#18181B]">
      {/* Top Bar */}
      <header className="no-print bg-white border-b border-[#E5E3DC]">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-6">
          <span className="text-base sm:text-lg font-bold tracking-tight text-[#18181B] whitespace-nowrap shrink-0">
            محاسبه‌گر آبشده ۷۵۰
          </span>

          <nav
            aria-label="ابزارهای خروجی"
            className="hidden sm:flex items-center gap-6 text-sm text-[#57534E]"
          >
            <button
              type="button"
              onClick={handleCopySummary}
              disabled={pieces.length === 0}
              className="inline-flex items-center gap-1.5 hover:text-[#18181B] disabled:opacity-40 disabled:cursor-not-allowed transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {copied ? (
                <Check className="w-4 h-4 text-[#166534]" aria-hidden="true" />
              ) : (
                <Copy className="w-4 h-4" aria-hidden="true" />
              )}
              <span>{copied ? 'کپی شد' : 'کپی خلاصه'}</span>
            </button>
            <button
              type="button"
              onClick={handleDownloadCsv}
              disabled={pieces.length === 0}
              className="inline-flex items-center gap-1.5 hover:text-[#18181B] disabled:opacity-40 disabled:cursor-not-allowed transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Download className="w-4 h-4" aria-hidden="true" />
              <span>خروجی اکسل</span>
            </button>
            <button
              type="button"
              onClick={handleDownloadPng}
              disabled={pieces.length === 0 || exportingPng}
              className="inline-flex items-center gap-1.5 hover:text-[#18181B] disabled:opacity-40 disabled:cursor-not-allowed transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <ImageDown className="w-4 h-4" aria-hidden="true" />
              <span>{exportingPng ? 'در حال ساخت…' : 'خروجی PNG'}</span>
            </button>
            <button
              type="button"
              onClick={handlePrint}
              disabled={pieces.length === 0}
              className="inline-flex items-center gap-1.5 hover:text-[#18181B] disabled:opacity-40 disabled:cursor-not-allowed transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Printer className="w-4 h-4" aria-hidden="true" />
              <span>چاپ</span>
            </button>
          </nav>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleClearAll}
              disabled={pieces.length === 0}
              className={`px-3.5 py-2 rounded-lg text-xs sm:text-sm font-medium inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${
                confirmClear
                  ? 'bg-[#991B1B] text-white hover:bg-[#7F1D1D]'
                  : 'bg-[#F4F3EF] text-[#18181B] hover:bg-[#E8E5DC]'
              }`}
            >
              <Trash2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>{confirmClear ? 'تایید پاک کردن' : 'پاک کردن همه'}</span>
            </button>
          </div>
        </div>
      </header>

      {/* Print-Only Header */}
      <div className="hidden print-only max-w-6xl mx-auto w-full px-6 pt-2 pb-4 border-b border-[#D4D4D8] mb-5">
        <div className="flex items-baseline justify-between gap-4">
          <h1 className="text-xl font-bold text-black">
            صورت‌حساب وزن معادل ۷۵۰ طلای آبشده
          </h1>
          <span className="text-xs text-[#52525B]">{formatPersianDate()}</span>
        </div>
      </div>

      {/* Main Content */}
      <main className="flex-1 max-w-6xl mx-auto w-full px-4 sm:px-6 py-6 sm:py-8 space-y-5 sm:space-y-6">
        {/* Dominant Summary Totals */}
        <SummaryStrip summary={summary} precision={precision} />

        {/* Fast Keyboard-First Entry Bar */}
        <EntryBar
          nextIndex={pieces.length + 1}
          precision={precision}
          weightInputRef={weightInputRef}
          onAddPiece={handleAddPiece}
        />

        {/* Table Toolbar */}
        <div className="no-print flex items-center justify-between gap-4 flex-wrap">
          <div className="flex items-center gap-2 text-sm text-[#57534E]">
            <h2 className="font-semibold text-[#18181B]">فهرست قطعات</h2>
            <span aria-hidden="true" className="text-[#C7C3B8]">
              ·
            </span>
            <span className="text-xs tabular-nums">
              {pieces.length} ردیف
            </span>
            {pieces.length > 0 ? (
              <>
                <span aria-hidden="true" className="hidden sm:inline text-[#C7C3B8]">
                  ·
                </span>
                <span className="hidden sm:inline text-xs text-[#78716C]">
                  برای ویرایش هر عدد روی آن کلیک کنید
                </span>
              </>
            ) : null}
          </div>

          <div className="flex items-center gap-3 flex-wrap">
            {undoSnapshot ? (
              <button
                type="button"
                onClick={handleUndo}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-[#8F5E0E] hover:text-[#6B460A] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                <span>واگرد آخرین حذف</span>
              </button>
            ) : null}

            {/* Sort Order Toggle */}
            {pieces.length > 1 ? (
              <button
                type="button"
                onClick={() => setSortOrder((prev) => (prev === 'asc' ? 'desc' : 'asc'))}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white border border-[#E5E3DC] text-xs font-medium text-[#44403C] hover:bg-[#FAF9F6] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <ArrowDownUp className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{sortOrder === 'asc' ? 'ترتیب: اول به آخر' : 'ترتیب: جدیدترین بالا'}</span>
              </button>
            ) : null}

            {/* Decimal Precision Segmented Control */}
            <div
              role="group"
              aria-label="دقت اعشار"
              className="inline-flex items-center p-0.5 rounded-lg bg-[#EAE8E1]"
            >
              <button
                type="button"
                onClick={() => setPrecision(2)}
                className={`px-2.5 py-1 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  precision === 2
                    ? 'bg-white text-[#18181B] shadow-sm'
                    : 'text-[#57534E] hover:text-[#18181B]'
                }`}
              >
                ۰.۰۱ گرم
              </button>
              <button
                type="button"
                onClick={() => setPrecision(3)}
                className={`px-2.5 py-1 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  precision === 3
                    ? 'bg-white text-[#18181B] shadow-sm'
                    : 'text-[#57534E] hover:text-[#18181B]'
                }`}
              >
                ۰.۰۰۱ گرم
              </button>
            </div>
          </div>
        </div>

        {/* Pieces Ledger Table */}
        <PiecesTable
          pieces={pieces}
          summary={summary}
          precision={precision}
          sortOrder={sortOrder}
          lastAddedId={lastAddedId}
          onUpdatePiece={handleUpdatePiece}
          onDeletePiece={handleDeletePiece}
          onFocusEntry={focusEntry}
        />

        {/* Mobile Quick Export Bar */}
        {pieces.length > 0 ? (
          <div className="no-print sm:hidden grid grid-cols-4 gap-2 pt-1">
            <button
              type="button"
              onClick={handleCopySummary}
              className="h-10 rounded-lg bg-white border border-[#E5E3DC] text-xs font-medium text-[#18181B] inline-flex items-center justify-center gap-1 cursor-pointer"
            >
              {copied ? (
                <Check className="w-3.5 h-3.5 text-[#166534]" aria-hidden="true" />
              ) : (
                <Copy className="w-3.5 h-3.5" aria-hidden="true" />
              )}
              <span>{copied ? 'کپی شد' : 'کپی'}</span>
            </button>
            <button
              type="button"
              onClick={handleDownloadCsv}
              className="h-10 rounded-lg bg-white border border-[#E5E3DC] text-xs font-medium text-[#18181B] inline-flex items-center justify-center gap-1 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" aria-hidden="true" />
              <span>اکسل</span>
            </button>
            <button
              type="button"
              onClick={handleDownloadPng}
              disabled={exportingPng}
              className="h-10 rounded-lg bg-white border border-[#E5E3DC] text-xs font-medium text-[#18181B] disabled:opacity-50 inline-flex items-center justify-center gap-1 cursor-pointer"
            >
              <ImageDown className="w-3.5 h-3.5" aria-hidden="true" />
              <span>PNG</span>
            </button>
            <button
              type="button"
              onClick={handlePrint}
              className="h-10 rounded-lg bg-white border border-[#E5E3DC] text-xs font-medium text-[#18181B] inline-flex items-center justify-center gap-1 cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" aria-hidden="true" />
              <span>چاپ</span>
            </button>
          </div>
        ) : null}
      </main>

      {/* Subtle Footer */}
      <footer className="max-w-6xl mx-auto w-full px-4 sm:px-6 py-5 border-t border-[#E8E6DF] text-xs text-[#78716C] flex flex-col sm:flex-row items-center justify-between gap-2">
        <span>فرمول محاسبه: وزن معادل ۷۵۰ = (وزن ناخالص × عیار) ÷ ۷۵۰</span>
        <span className="no-print">ذخیره خودکار در مرورگر</span>
      </footer>

      {toast ? (
        <Toast
          message={toast.message}
          onUndo={toast.canUndo && undoSnapshot ? handleUndo : undefined}
          onClose={() => setToast(null)}
        />
      ) : null}
    </div>
  );
}
