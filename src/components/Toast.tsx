import { RotateCcw, X } from 'lucide-react';

interface ToastProps {
  message: string;
  onUndo?: () => void;
  onClose: () => void;
}

export function Toast({ message, onUndo, onClose }: ToastProps) {
  return (
    <div
      role="status"
      aria-live="polite"
      className="no-print fixed bottom-5 left-1/2 -translate-x-1/2 z-50 flex items-center gap-3 px-4 py-2.5 rounded-lg bg-[#18181B] text-white text-sm shadow-lg max-w-[calc(100vw-2rem)]"
    >
      <span className="whitespace-nowrap truncate">{message}</span>
      {onUndo ? (
        <button
          type="button"
          onClick={onUndo}
          className="inline-flex items-center gap-1 text-xs font-semibold text-[#FCD34D] hover:text-[#FDE68A] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
          <span>واگرد</span>
        </button>
      ) : null}
      <button
        type="button"
        onClick={onClose}
        aria-label="بستن پیام"
        className="text-[#A1A1AA] hover:text-white transition-colors shrink-0 cursor-pointer"
      >
        <X className="w-4 h-4" aria-hidden="true" />
      </button>
    </div>
  );
}
