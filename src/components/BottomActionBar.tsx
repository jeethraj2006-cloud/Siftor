import { useRef } from 'react';
import { Ban, Check, Clock, Mic, RotateCcw } from 'lucide-react';
import { haptics } from '../logic/haptics';
import type { TriageAction } from '../types';

interface BottomActionBarProps {
  canUndo: boolean;
  hasActiveCard: boolean;
  onUndo: () => void;
  onAction: (action: Exclude<TriageAction, 'replied'>) => void;
  onOpenVoiceReply: (autoRecord: boolean) => void;
}

export function BottomActionBar({
  canUndo,
  hasActiveCard,
  onUndo,
  onAction,
  onOpenVoiceReply,
}: BottomActionBarProps) {
  const holdTimerRef = useRef<number | null>(null);
  const triggeredHoldRef = useRef(false);

  const handleMicPointerDown = () => {
    if (!hasActiveCard) return;
    triggeredHoldRef.current = false;
    holdTimerRef.current = window.setTimeout(() => {
      triggeredHoldRef.current = true;
      haptics.threshold();
      onOpenVoiceReply(true);
    }, 340);
  };

  const handleMicPointerUp = () => {
    if (holdTimerRef.current !== null) {
      window.clearTimeout(holdTimerRef.current);
      holdTimerRef.current = null;
    }
    if (!hasActiveCard) return;
    if (!triggeredHoldRef.current) {
      haptics.tap();
      onOpenVoiceReply(false);
    }
  };

  const handleMicPointerLeave = () => {
    if (holdTimerRef.current !== null) {
      window.clearTimeout(holdTimerRef.current);
      holdTimerRef.current = null;
    }
  };

  return (
    <nav
      aria-label="Triage actions"
      className="mx-auto flex w-full max-w-[440px] items-center justify-between gap-2 pt-3"
    >
      {/* Undo */}
      <button
        type="button"
        disabled={!canUndo}
        onClick={() => {
          haptics.tap();
          onUndo();
        }}
        aria-label="Undo last swipe"
        title="Undo (Z)"
        className="flex h-12 w-12 flex-col items-center justify-center rounded-full border border-slate-200 bg-white text-slate-600 shadow-sm transition-all duration-150 hover:border-slate-300 hover:text-slate-900 active:scale-95 disabled:cursor-not-allowed disabled:opacity-35 dark:border-slate-700/70 dark:bg-[#141C24] dark:text-slate-300 dark:hover:border-slate-600 dark:hover:text-white"
      >
        <RotateCcw className="h-[19px] w-[19px]" />
      </button>

      {/* Left: Save for Later */}
      <button
        type="button"
        disabled={!hasActiveCard}
        onClick={() => {
          haptics.tap();
          onAction('later');
        }}
        aria-label="Save for later"
        title="Save for Later (←)"
        className="flex h-13 w-13 items-center justify-center rounded-full border border-amber-500/30 bg-amber-500/10 text-amber-600 shadow-sm transition-all duration-150 hover:bg-amber-500/18 active:scale-95 disabled:cursor-not-allowed disabled:opacity-35 dark:border-amber-400/30 dark:bg-amber-400/12 dark:text-amber-300 dark:hover:bg-amber-400/20"
      >
        <Clock className="h-[22px] w-[22px]" />
      </button>

      {/* Center: Voice Reply Mic (Tap or Hold) */}
      <button
        type="button"
        disabled={!hasActiveCard}
        onPointerDown={handleMicPointerDown}
        onPointerUp={handleMicPointerUp}
        onPointerLeave={handleMicPointerLeave}
        onPointerCancel={handleMicPointerLeave}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            haptics.tap();
            onOpenVoiceReply(false);
          }
        }}
        aria-label="Voice reply"
        title="Tap to reply or hold to record (R)"
        className="flex h-16 w-16 items-center justify-center rounded-full bg-indigo-600 text-white shadow-[0_12px_28px_-6px_rgba(79,70,229,0.55)] transition-all duration-150 hover:bg-indigo-500 active:scale-95 disabled:cursor-not-allowed disabled:opacity-40 dark:bg-indigo-500 dark:shadow-[0_12px_28px_-6px_rgba(99,102,241,0.5)] dark:hover:bg-indigo-400"
      >
        <Mic className="h-6 w-6" />
      </button>

      {/* Right: Archive / Done */}
      <button
        type="button"
        disabled={!hasActiveCard}
        onClick={() => {
          haptics.tap();
          onAction('done');
        }}
        aria-label="Archive email"
        title="Archive / Done (→)"
        className="flex h-13 w-13 items-center justify-center rounded-full border border-emerald-500/30 bg-emerald-500/10 text-emerald-600 shadow-sm transition-all duration-150 hover:bg-emerald-500/18 active:scale-95 disabled:cursor-not-allowed disabled:opacity-35 dark:border-emerald-400/30 dark:bg-emerald-400/12 dark:text-emerald-300 dark:hover:bg-emerald-400/20"
      >
        <Check className="h-6 w-6 stroke-[2.4]" />
      </button>

      {/* Down: Unsubscribe */}
      <button
        type="button"
        disabled={!hasActiveCard}
        onClick={() => {
          haptics.tap();
          onAction('unsub');
        }}
        aria-label="Unsubscribe sender"
        title="Unsubscribe (↓)"
        className="flex h-12 w-12 items-center justify-center rounded-full border border-rose-500/30 bg-rose-500/10 text-rose-600 shadow-sm transition-all duration-150 hover:bg-rose-500/18 active:scale-95 disabled:cursor-not-allowed disabled:opacity-35 dark:border-rose-400/30 dark:bg-rose-400/12 dark:text-rose-300 dark:hover:bg-rose-400/20"
      >
        <Ban className="h-[19px] w-[19px]" />
      </button>
    </nav>
  );
}
