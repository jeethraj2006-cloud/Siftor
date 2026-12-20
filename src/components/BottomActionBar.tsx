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
      className="mx-auto flex w-full max-w-[440px] items-center justify-between gap-2.5 pt-4"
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
        className="flex h-12 w-12 items-center justify-center rounded-xl border border-[#DCD7CB] bg-[#FAF8F3] text-[#6B6860] transition-colors duration-150 hover:border-[#181715]/40 hover:text-[#181715] active:scale-95 disabled:cursor-not-allowed disabled:opacity-35 dark:border-[#38332D] dark:bg-[#25221E] dark:text-[#9C968B] dark:hover:border-[#9C968B]/60 dark:hover:text-[#F3F0E8]"
      >
        <RotateCcw className="h-[18px] w-[18px]" />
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
        className="flex h-12 w-12 items-center justify-center rounded-xl border border-[#A46D1B]/35 bg-[#FAF8F3] text-[#9C6A1A] transition-colors duration-150 hover:bg-[#A46D1B]/10 active:scale-95 disabled:cursor-not-allowed disabled:opacity-35 dark:border-[#DCA852]/35 dark:bg-[#25221E] dark:text-[#DCA852] dark:hover:bg-[#DCA852]/12"
      >
        <Clock className="h-[20px] w-[20px]" />
      </button>

      {/* Center: Voice Reply Mic in burnt orange accent */}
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
        className="flex h-15 w-15 items-center justify-center rounded-xl border border-[#C84C21] bg-[#E05A2B] text-[#FAF8F3] transition-colors duration-150 hover:bg-[#C84C21] active:scale-95 disabled:cursor-not-allowed disabled:opacity-40"
      >
        <Mic className="h-6 w-6 stroke-[2]" />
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
        className="flex h-12 w-12 items-center justify-center rounded-xl border border-[#2E6F4E]/35 bg-[#FAF8F3] text-[#2E6F4E] transition-colors duration-150 hover:bg-[#2E6F4E]/10 active:scale-95 disabled:cursor-not-allowed disabled:opacity-35 dark:border-[#78C097]/35 dark:bg-[#25221E] dark:text-[#78C097] dark:hover:bg-[#78C097]/12"
      >
        <Check className="h-[22px] w-[22px] stroke-[2.2]" />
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
        className="flex h-12 w-12 items-center justify-center rounded-xl border border-[#9E3424]/35 bg-[#FAF8F3] text-[#9E3424] transition-colors duration-150 hover:bg-[#9E3424]/10 active:scale-95 disabled:cursor-not-allowed disabled:opacity-35 dark:border-[#E07868]/35 dark:bg-[#25221E] dark:text-[#E07868] dark:hover:bg-[#E07868]/12"
      >
        <Ban className="h-[18px] w-[18px]" />
      </button>
    </nav>
  );
}
