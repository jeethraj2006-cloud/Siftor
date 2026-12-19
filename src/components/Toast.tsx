import { Ban, Check, Clock, RotateCcw } from 'lucide-react';
import type { ToastMessage } from '../types';

interface ToastProps {
  toast: ToastMessage | null;
  onUndo?: () => void;
}

export function Toast({ toast, onUndo }: ToastProps) {
  if (!toast) return null;

  const Icon =
    toast.tone === 'done'
      ? Check
      : toast.tone === 'later'
        ? Clock
        : toast.tone === 'unsub'
          ? Ban
          : null;

  const iconTone =
    toast.tone === 'done'
      ? 'text-emerald-400'
      : toast.tone === 'later'
        ? 'text-amber-400'
        : toast.tone === 'unsub'
          ? 'text-rose-400'
          : 'text-slate-300';

  return (
    <div
      role="status"
      aria-live="polite"
      className="pointer-events-none fixed bottom-24 left-1/2 z-40 w-[calc(100%-2rem)] max-w-[380px] -translate-x-1/2 lg:bottom-8"
    >
      <div className="animate-toast-in pointer-events-auto flex items-center justify-between gap-3 rounded-2xl border border-slate-700/80 bg-slate-900/95 px-4 py-3 text-sm text-slate-100 shadow-2xl backdrop-blur-md dark:border-slate-600/70 dark:bg-slate-800/95">
        <div className="flex min-w-0 items-center gap-2.5">
          {Icon && <Icon className={`h-4 w-4 shrink-0 ${iconTone}`} />}
          <span className="truncate font-medium">{toast.text}</span>
        </div>

        {toast.canUndo && onUndo && (
          <button
            type="button"
            onClick={onUndo}
            className="inline-flex shrink-0 items-center gap-1 rounded-lg px-2 py-1 text-xs font-semibold text-indigo-300 transition-colors hover:bg-white/10 hover:text-indigo-200"
          >
            <RotateCcw className="h-3 w-3" />
            <span>Undo</span>
          </button>
        )}
      </div>
    </div>
  );
}
