import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Ban, Check, Clock } from 'lucide-react';
import { haptics } from '../logic/haptics';
import type { ScoredEmail, TriageAction } from '../types';
import { PriorityBadge } from './PriorityBadge';

export interface PendingExit {
  emailId: string;
  direction: Exclude<TriageAction, 'replied'>;
}

interface SwipeCardDeckProps {
  cards: ScoredEmail[];
  pendingExit: PendingExit | null;
  onSwipeCommit: (email: ScoredEmail, action: Exclude<TriageAction, 'replied'>) => void;
  onClearPendingExit: () => void;
}

const HORIZONTAL_THRESHOLD = 108;
const DOWN_THRESHOLD = 102;
const EXIT_DURATION_MS = 250;

export function SwipeCardDeck({
  cards,
  pendingExit,
  onSwipeCommit,
  onClearPendingExit,
}: SwipeCardDeckProps) {
  const [dragOffset, setDragOffset] = useState({ x: 0, y: 0 });
  const [isDragging, setIsDragging] = useState(false);
  const [exitDirection, setExitDirection] = useState<Exclude<TriageAction, 'replied'> | null>(null);

  const dragStartRef = useRef<{ x: number; y: number; scrollTop: number; axis: 'undecided' | 'horizontal' | 'down' | 'scroll' } | null>(null);
  const pointerIdRef = useRef<number | null>(null);
  const bodyRef = useRef<HTMLDivElement | null>(null);
  const crossedThresholdRef = useRef(false);
  const exitTimerRef = useRef<number | null>(null);
  const topCardRef = useRef<ScoredEmail | null>(cards[0] ?? null);

  topCardRef.current = cards[0] ?? null;

  const commitAnimatedExit = useCallback(
    (email: ScoredEmail, direction: Exclude<TriageAction, 'replied'>) => {
      if (exitTimerRef.current !== null) {
        window.clearTimeout(exitTimerRef.current);
      }
      setIsDragging(false);
      setExitDirection(direction);
      haptics.commit();

      exitTimerRef.current = window.setTimeout(() => {
        setExitDirection(null);
        setDragOffset({ x: 0, y: 0 });
        crossedThresholdRef.current = false;
        onClearPendingExit();
        onSwipeCommit(email, direction);
        exitTimerRef.current = null;
      }, EXIT_DURATION_MS);
    },
    [onClearPendingExit, onSwipeCommit]
  );

  useEffect(() => {
    return () => {
      if (exitTimerRef.current !== null) {
        window.clearTimeout(exitTimerRef.current);
      }
    };
  }, []);

  // Trigger exit animation when bottom action bar or keyboard shortcut initiates a swipe
  useEffect(() => {
    if (!pendingExit || exitDirection) return;
    const active = cards[0];
    if (active && active.id === pendingExit.emailId) {
      commitAnimatedExit(active, pendingExit.direction);
    } else {
      onClearPendingExit();
    }
  }, [pendingExit, cards, exitDirection, commitAnimatedExit, onClearPendingExit]);

  // Reset drag state whenever the active card changes (e.g., Undo or Reload)
  const topCardId = cards[0]?.id;
  useEffect(() => {
    if (!exitDirection) {
      setDragOffset({ x: 0, y: 0 });
      setIsDragging(false);
      crossedThresholdRef.current = false;
      if (bodyRef.current) {
        bodyRef.current.scrollTop = 0;
      }
    }
  }, [topCardId, exitDirection]);

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (exitDirection || !cards[0]) return;
    // Ignore secondary mouse buttons
    if (e.pointerType === 'mouse' && e.button !== 0) return;

    const currentScrollTop = bodyRef.current ? bodyRef.current.scrollTop : 0;
    const startedInsideBody = Boolean(
      bodyRef.current && bodyRef.current.contains(e.target as Node)
    );

    dragStartRef.current = {
      x: e.clientX,
      y: e.clientY,
      scrollTop: startedInsideBody ? currentScrollTop : 0,
      axis: 'undecided',
    };
    pointerIdRef.current = e.pointerId;
    crossedThresholdRef.current = false;
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const start = dragStartRef.current;
    if (!start || exitDirection || pointerIdRef.current !== e.pointerId) return;

    const dx = e.clientX - start.x;
    const dy = e.clientY - start.y;

    if (start.axis === 'undecided') {
      const absX = Math.abs(dx);
      const absY = Math.abs(dy);
      if (absX < 8 && absY < 8) return;

      if (absX >= absY * 0.9) {
        start.axis = 'horizontal';
        e.currentTarget.setPointerCapture(e.pointerId);
        setIsDragging(true);
      } else if (dy > 0 && start.scrollTop <= 2) {
        start.axis = 'down';
        e.currentTarget.setPointerCapture(e.pointerId);
        setIsDragging(true);
      } else {
        // Allow natural vertical scrolling inside long email previews
        start.axis = 'scroll';
        return;
      }
    }

    if (start.axis === 'scroll') return;

    const clampedY = start.axis === 'down' ? Math.max(0, dy) : dy * 0.25;
    const clampedX = start.axis === 'down' ? dx * 0.2 : dx;

    setDragOffset({ x: clampedX, y: clampedY });

    const crossedNow =
      clampedX >= HORIZONTAL_THRESHOLD ||
      clampedX <= -HORIZONTAL_THRESHOLD ||
      (start.axis === 'down' && clampedY >= DOWN_THRESHOLD);

    if (crossedNow && !crossedThresholdRef.current) {
      crossedThresholdRef.current = true;
      haptics.threshold();
    } else if (!crossedNow && crossedThresholdRef.current) {
      crossedThresholdRef.current = false;
    }
  };

  const handlePointerEnd = (e: React.PointerEvent<HTMLDivElement>) => {
    const start = dragStartRef.current;
    if (!start || pointerIdRef.current !== e.pointerId) return;

    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }

    const active = topCardRef.current;
    const axis = start.axis;
    dragStartRef.current = null;
    pointerIdRef.current = null;

    if (!active || exitDirection || axis === 'scroll' || axis === 'undecided') {
      setIsDragging(false);
      setDragOffset({ x: 0, y: 0 });
      return;
    }

    if (axis === 'horizontal' && dragOffset.x >= HORIZONTAL_THRESHOLD) {
      commitAnimatedExit(active, 'done');
    } else if (axis === 'horizontal' && dragOffset.x <= -HORIZONTAL_THRESHOLD) {
      commitAnimatedExit(active, 'later');
    } else if (axis === 'down' && dragOffset.y >= DOWN_THRESHOLD) {
      commitAnimatedExit(active, 'unsub');
    } else {
      setIsDragging(false);
      setDragOffset({ x: 0, y: 0 });
      crossedThresholdRef.current = false;
    }
  };

  const visibleCards = cards.slice(0, 3);
  if (visibleCards.length === 0) return null;

  // Stamp opacities follow real drag progress smoothly
  const rightProgress =
    exitDirection === 'done'
      ? 1
      : Math.max(0, Math.min(1, dragOffset.x / HORIZONTAL_THRESHOLD));
  const leftProgress =
    exitDirection === 'later'
      ? 1
      : Math.max(0, Math.min(1, -dragOffset.x / HORIZONTAL_THRESHOLD));
  const downProgress =
    exitDirection === 'unsub'
      ? 1
      : Math.max(
          0,
          Math.min(
            1,
            (dragOffset.y - Math.abs(dragOffset.x) * 0.4) / DOWN_THRESHOLD
          )
        );

  const activeTransform = exitDirection
    ? exitDirection === 'done'
      ? 'translate3d(135%, 36px, 0) rotate(18deg)'
      : exitDirection === 'later'
        ? 'translate3d(-135%, 36px, 0) rotate(-18deg)'
        : 'translate3d(0, 128%, 0) rotate(4deg)'
    : `translate3d(${dragOffset.x}px, ${dragOffset.y}px, 0) rotate(${dragOffset.x * 0.045}deg)`;

  const activeDragRatio = Math.min(
    1,
    Math.max(rightProgress, leftProgress, downProgress)
  );

  return (
    <div
      className="relative mx-auto w-full max-w-[440px] select-none"
      style={{ height: 'clamp(410px, 58dvh, 520px)' }}
    >
      {/* Render back-to-front so top card receives pointer input */}
      {visibleCards
        .slice()
        .reverse()
        .map((email, reversedIdx) => {
          const stackIndex = visibleCards.length - 1 - reversedIdx;
          const isTop = stackIndex === 0;

          // Peeked cards subtly rise into focus as user drags top card away
          const peekScale =
            stackIndex === 0
              ? 1
              : stackIndex === 1
                ? 0.955 + activeDragRatio * 0.045
                : 0.91 + activeDragRatio * 0.045;
          const peekTranslateY =
            stackIndex === 0
              ? 0
              : stackIndex === 1
                ? 14 - activeDragRatio * 14
                : 28 - activeDragRatio * 14;
          const peekOpacity =
            stackIndex === 0
              ? exitDirection
                ? 0
                : 1
              : stackIndex === 1
                ? 0.72 + activeDragRatio * 0.28
                : 0.4;

          const cardTransition = isTop && isDragging
            ? 'none'
            : exitDirection && isTop
              ? `transform ${EXIT_DURATION_MS}ms cubic-bezier(0.32, 0, 0.67, 0), opacity ${EXIT_DURATION_MS}ms ease-out`
              : 'transform 380ms cubic-bezier(0.22, 1.25, 0.36, 1), opacity 220ms ease-out';

          return (
            <article
              key={email.id}
              onPointerDown={isTop ? handlePointerDown : undefined}
              onPointerMove={isTop ? handlePointerMove : undefined}
              onPointerUp={isTop ? handlePointerEnd : undefined}
              onPointerCancel={isTop ? handlePointerEnd : undefined}
              style={{
                transform: isTop
                  ? activeTransform
                  : `translate3d(0, ${peekTranslateY}px, 0) scale(${peekScale})`,
                opacity: peekOpacity,
                transition: cardTransition,
                zIndex: 30 - stackIndex,
                touchAction: isTop ? 'pan-y' : 'none',
              }}
              aria-hidden={!isTop}
              className={`absolute inset-0 flex flex-col overflow-hidden rounded-3xl border border-slate-200/90 bg-white shadow-[0_18px_44px_-18px_rgba(15,23,42,0.18)] dark:border-slate-700/70 dark:bg-[#141C24] dark:shadow-[0_24px_56px_-22px_rgba(0,0,0,0.68)] ${
                isTop
                  ? 'cursor-grab active:cursor-grabbing'
                  : 'pointer-events-none bg-slate-50 dark:bg-[#111820]'
              }`}
            >
              {/* Colored swipe outcome overlay stamps */}
              {isTop && (
                <>
                  <div
                    aria-hidden="true"
                    style={{
                      opacity: rightProgress,
                      transform: `rotate(-11deg) scale(${0.88 + rightProgress * 0.12})`,
                    }}
                    className="pointer-events-none absolute top-6 left-6 z-20 flex items-center gap-1.5 rounded-xl border-[3px] border-emerald-500 bg-emerald-500/12 px-3.5 py-1.5 font-display text-lg font-extrabold tracking-wider text-emerald-600 backdrop-blur-[2px] dark:border-emerald-400 dark:bg-emerald-400/15 dark:text-emerald-300"
                  >
                    <Check className="h-5 w-5 stroke-[2.8]" />
                    <span>DONE</span>
                  </div>

                  <div
                    aria-hidden="true"
                    style={{
                      opacity: leftProgress,
                      transform: `rotate(11deg) scale(${0.88 + leftProgress * 0.12})`,
                    }}
                    className="pointer-events-none absolute top-6 right-6 z-20 flex items-center gap-1.5 rounded-xl border-[3px] border-amber-500 bg-amber-500/12 px-3.5 py-1.5 font-display text-lg font-extrabold tracking-wider text-amber-600 backdrop-blur-[2px] dark:border-amber-400 dark:bg-amber-400/15 dark:text-amber-300"
                  >
                    <Clock className="h-5 w-5 stroke-[2.6]" />
                    <span>LATER</span>
                  </div>

                  <div
                    aria-hidden="true"
                    style={{
                      opacity: downProgress,
                      transform: `translateX(-50%) scale(${0.88 + downProgress * 0.12})`,
                    }}
                    className="pointer-events-none absolute bottom-6 left-1/2 z-20 flex items-center gap-1.5 rounded-xl border-[3px] border-rose-500 bg-rose-500/12 px-4 py-1.5 font-display text-lg font-extrabold tracking-wider text-rose-600 backdrop-blur-[2px] dark:border-rose-400 dark:bg-rose-400/15 dark:text-rose-300"
                  >
                    <Ban className="h-5 w-5 stroke-[2.6]" />
                    <span>UNSUB</span>
                  </div>
                </>
              )}

              {/* Sender header (touch-none allows instant horizontal or downward swipe) */}
              <div className="flex touch-none items-start gap-3.5 px-5 pt-5 pb-3 sm:px-6 sm:pt-6">
                <div
                  className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full font-display text-sm font-bold text-white shadow-sm"
                  style={{ backgroundColor: email.avatarColor }}
                >
                  {email.avatarInitials}
                </div>

                <div className="min-w-0 flex-1">
                  <div className="flex items-baseline justify-between gap-2">
                    <h2 className="truncate font-display text-[15px] font-bold tracking-tight text-slate-900 dark:text-slate-50">
                      {email.senderName}
                    </h2>
                    <time className="shrink-0 font-mono text-[11px] font-medium tabular-nums text-slate-500 dark:text-slate-400">
                      {email.timestamp}
                    </time>
                  </div>
                  <p className="truncate text-xs text-slate-500 dark:text-slate-400">
                    {email.senderEmail}
                  </p>
                  <div className="mt-2.5">
                    <PriorityBadge priority={email.priority} />
                  </div>
                </div>
              </div>

              {/* Subtle hairline divider */}
              <div className="mx-5 h-px bg-slate-200/80 dark:bg-slate-700/60 sm:mx-6" />

              {/* Subject & scrollable email body preview */}
              <div
                ref={isTop ? bodyRef : undefined}
                className="siftor-scroll flex-1 overflow-y-auto px-5 py-4 sm:px-6 sm:py-5"
              >
                <h3
                  className="font-display text-lg font-bold leading-snug tracking-tight text-slate-900 dark:text-slate-50 sm:text-[19px]"
                  style={{ textWrap: 'balance' }}
                >
                  {email.subject}
                </h3>

                <div className="mt-3.5 space-y-3 text-[14.5px] leading-[1.62] text-slate-700 dark:text-slate-300 sm:text-[15px]">
                  {email.body.split('\n\n').map((paragraph, idx) => (
                    <p key={idx} className="whitespace-pre-line">
                      {paragraph}
                    </p>
                  ))}
                </div>
              </div>

              {/* Quiet drag-cue footer */}
              <div className="flex items-center justify-between border-t border-slate-100 bg-slate-50/70 px-5 py-2.5 text-[11px] font-medium text-slate-500 dark:border-slate-800/80 dark:bg-[#10171E] dark:text-slate-400 sm:px-6">
                <span>Swipe left: Later</span>
                <span>Down: Unsub</span>
                <span>Right: Done</span>
              </div>
            </article>
          );
        })}
    </div>
  );
}
