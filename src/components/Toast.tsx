import { Ban, Check, Clock, ExternalLink, RotateCcw } from 'lucide-react';
import type { ToastMessage } from '../types';

interface ToastProps {
  toast: ToastMessage | null;
  elevated?: boolean;
  onUndo?: () => void;
}

function isSafeExternalLink(href: string | undefined): boolean {
  if (!href) return false;
  return /^https:\/\//i.test(href) || /^mailto:/i.test(href);
}

export function Toast({ toast, elevated = false, onUndo }: ToastProps) {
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
      ? 'text-[#78C097]'
      : toast.tone === 'later'
        ? 'text-[#DCA852]'
        : toast.tone === 'unsub'
          ? 'text-[#E07868]'
          : 'text-[#9C968B]';

  const hasSafeActionLink =
    Boolean(toast.actionLabel) && isSafeExternalLink(toast.actionHref);

  return (
    <div
      role="status"
      aria-live="polite"
      className={`pointer-events-none fixed left-1/2 z-50 w-[calc(100%-2rem)] max-w-[420px] -translate-x-1/2 transition-all duration-150 ${
        elevated ? 'bottom-32 sm:bottom-24' : 'bottom-24 lg:bottom-8'
      }`}
    >
      <div className="animate-toast-in pointer-events-auto flex items-center justify-between gap-2.5 rounded-lg border border-[#38332D] bg-[#181715] px-4 py-3 text-sm text-[#F3F0E8] shadow-xl">
        <div className="flex min-w-0 items-center gap-2.5">
          {Icon && <Icon className={`h-4 w-4 shrink-0 ${iconTone}`} />}
          <span className="truncate font-sans text-[13px] font-medium">{toast.text}</span>
        </div>

        <div className="flex shrink-0 items-center gap-1">
          {hasSafeActionLink && (
            <a
              href={toast.actionHref}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 rounded px-2 py-1 font-mono text-[10.5px] font-semibold uppercase tracking-[0.08em] text-[#E07868] transition-colors hover:bg-white/10"
            >
              <span>{toast.actionLabel}</span>
              <ExternalLink className="h-3 w-3" />
            </a>
          )}

          {toast.canUndo && onUndo && (
            <button
              type="button"
              onClick={onUndo}
              className="inline-flex items-center gap-1 rounded px-2 py-1 font-mono text-[10.5px] font-semibold uppercase tracking-[0.08em] text-[#E05A2B] transition-colors hover:bg-white/10"
            >
              <RotateCcw className="h-3 w-3" />
              <span>Undo</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
