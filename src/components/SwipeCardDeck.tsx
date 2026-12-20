import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Ban, Check, Clock } from 'lucide-react';
import { haptics } from '../logic/haptics';
import { sanitizeEmailHtml } from '../logic/sanitizeEmailHtml';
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

  const dragStartRef = useRef<{
    x: number;
    y: number;
    scrollTop: number;
    startedInsideBody: boolean;
    bodyIsScrollable: boolean;
    axis: 'undecided' | 'horizontal' | 'down' | 'scroll';
  } | null>(null);
  const lastOffsetRef = useRef({ x: 0, y: 0 });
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
        lastOffsetRef.current = { x: 0, y: 0 };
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

  useEffect(() => {
    if (!pendingExit || exitDirection) return;
    const active = cards[0];
    if (active && active.id === pendingExit.emailId) {
      commitAnimatedExit(active, pendingExit.direction);
    } else {
      onClearPendingExit();
    }
  }, [pendingExit, cards, exitDirection, commitAnimatedExit, onClearPendingExit]);

  const topCardId = cards[0]?.id;
  useEffect(() => {
    if (!exitDirection) {
      lastOffsetRef.current = { x: 0, y: 0 };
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
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    // Let clicks/taps on links inside HTML emails work without starting a card drag
    if ((e.target as HTMLElement | null)?.closest('a')) return;

    const bodyEl = bodyRef.current;
    const currentScrollTop = bodyEl ? bodyEl.scrollTop : 0;
    const startedInsideBody = Boolean(bodyEl && bodyEl.contains(e.target as Node));
    const bodyIsScrollable = Boolean(
      bodyEl && bodyEl.scrollHeight > bodyEl.clientHeight + 4
    );

    dragStartRef.current = {
      x: e.clientX,
      y: e.clientY,
      scrollTop: startedInsideBody ? currentScrollTop : 0,
      startedInsideBody,
      bodyIsScrollable,
      axis: 'undecided',
    };
    lastOffsetRef.current = { x: 0, y: 0 };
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

      // Inside a scrollable long email body, require a clearer horizontal angle
      // and never hijack vertical scrolling into Swipe Down: Unsub.
      const horizontalRatio =
        start.startedInsideBody && start.bodyIsScrollable ? 1.4 : 0.9;
      const canSwipeDown =
        !(start.startedInsideBody && start.bodyIsScrollable) &&
        dy > 0 &&
        start.scrollTop <= 2;

      if (absX > absY * horizontalRatio) {
        start.axis = 'horizontal';
        e.currentTarget.setPointerCapture(e.pointerId);
        setIsDragging(true);
      } else if (canSwipeDown) {
        start.axis = 'down';
        e.currentTarget.setPointerCapture(e.pointerId);
        setIsDragging(true);
      } else {
        start.axis = 'scroll';
        return;
      }
    }

    if (start.axis === 'scroll') return;

    const clampedY = start.axis === 'down' ? Math.max(0, dy) : dy * 0.25;
    const clampedX = start.axis === 'down' ? dx * 0.2 : dx;

    lastOffsetRef.current = { x: clampedX, y: clampedY };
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

  const handlePointerCancel = (e: React.PointerEvent<HTMLDivElement>) => {
    const start = dragStartRef.current;
    if (!start || pointerIdRef.current !== e.pointerId) return;

    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }

    dragStartRef.current = null;
    pointerIdRef.current = null;
    lastOffsetRef.current = { x: 0, y: 0 };
    crossedThresholdRef.current = false;
    setIsDragging(false);
    setDragOffset({ x: 0, y: 0 });
  };

  const handlePointerEnd = (e: React.PointerEvent<HTMLDivElement>) => {
    const start = dragStartRef.current;
    if (!start || pointerIdRef.current !== e.pointerId) return;

    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }

    const active = topCardRef.current;
    const axis = start.axis;
    const finalOffset = lastOffsetRef.current;
    dragStartRef.current = null;
    pointerIdRef.current = null;

    if (!active || exitDirection || axis === 'scroll' || axis === 'undecided') {
      lastOffsetRef.current = { x: 0, y: 0 };
      setIsDragging(false);
      setDragOffset({ x: 0, y: 0 });
      return;
    }

    if (axis === 'horizontal' && finalOffset.x >= HORIZONTAL_THRESHOLD) {
      commitAnimatedExit(active, 'done');
    } else if (axis === 'horizontal' && finalOffset.x <= -HORIZONTAL_THRESHOLD) {
      commitAnimatedExit(active, 'later');
    } else if (axis === 'down' && finalOffset.y >= DOWN_THRESHOLD) {
      commitAnimatedExit(active, 'unsub');
    } else {
      lastOffsetRef.current = { x: 0, y: 0 };
      setIsDragging(false);
      setDragOffset({ x: 0, y: 0 });
      crossedThresholdRef.current = false;
    }
  };

  const topCardHtml = cards[0]?.bodyHtml;
  const sanitizedTopHtml = useMemo(
    () => (topCardHtml ? sanitizeEmailHtml(topCardHtml) : null),
    [topCardHtml]
  );

  const visibleCards = cards.slice(0, 3);
  if (visibleCards.length === 0) return null;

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
      ? 'translate3d(135%, 36px, 0) rotate(16deg)'
      : exitDirection === 'later'
        ? 'translate3d(-135%, 36px, 0) rotate(-16deg)'
        : 'translate3d(0, 128%, 0) rotate(3deg)'
    : `translate3d(${dragOffset.x}px, ${dragOffset.y}px, 0) rotate(${dragOffset.x * 0.04}deg)`;

  const activeDragRatio = Math.min(
    1,
    Math.max(rightProgress, leftProgress, downProgress)
  );

  return (
    <div
      className="relative mx-auto w-full max-w-[440px] select-none"
      style={{ height: 'clamp(420px, 58dvh, 528px)' }}
    >
      {visibleCards
        .slice()
        .reverse()
        .map((email, reversedIdx) => {
          const stackIndex = visibleCards.length - 1 - reversedIdx;
          const isTop = stackIndex === 0;

          const peekScale =
            stackIndex === 0
              ? 1
              : stackIndex === 1
                ? 0.965 + activeDragRatio * 0.035
                : 0.93 + activeDragRatio * 0.035;
          const peekTranslateY =
            stackIndex === 0
              ? 0
              : stackIndex === 1
                ? 11 - activeDragRatio * 11
                : 22 - activeDragRatio * 11;
          const peekOpacity =
            stackIndex === 0
              ? exitDirection
                ? 0
                : 1
              : stackIndex === 1
                ? 0.8 + activeDragRatio * 0.2
                : 0.5;

          const cardTransition =
            isTop && isDragging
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
              onPointerCancel={isTop ? handlePointerCancel : undefined}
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
              className={`absolute inset-0 flex flex-col overflow-hidden rounded-xl border border-[#DCD7CB] dark:border-[#38332D] ${
                isTop
                  ? 'cursor-grab bg-[#FAF8F3] shadow-[0_8px_28px_-16px_rgba(24,23,21,0.18)] active:cursor-grabbing dark:bg-[#25221E] dark:shadow-[0_12px_36px_-18px_rgba(0,0,0,0.65)]'
                  : 'pointer-events-none bg-[#F3F0E8] dark:bg-[#211E1A]'
              }`}
            >
              {/* Refined editorial swipe overlay stamps */}
              {isTop && (
                <>
                  <div
                    aria-hidden="true"
                    style={{
                      opacity: rightProgress,
                      transform: `rotate(-8deg) scale(${0.92 + rightProgress * 0.08})`,
                    }}
                    className="pointer-events-none absolute top-6 left-6 z-20 flex items-center gap-1.5 rounded-md border-2 border-[#2E6F4E] bg-[#FAF8F3]/95 px-3 py-1 font-mono text-sm font-semibold uppercase tracking-[0.12em] text-[#2E6F4E] dark:border-[#78C097] dark:bg-[#25221E]/95 dark:text-[#78C097]"
                  >
                    <Check className="h-4 w-4 stroke-[2.4]" />
                    <span>DONE</span>
                  </div>

                  <div
                    aria-hidden="true"
                    style={{
                      opacity: leftProgress,
                      transform: `rotate(8deg) scale(${0.92 + leftProgress * 0.08})`,
                    }}
                    className="pointer-events-none absolute top-6 right-6 z-20 flex items-center gap-1.5 rounded-md border-2 border-[#A46D1B] bg-[#FAF8F3]/95 px-3 py-1 font-mono text-sm font-semibold uppercase tracking-[0.12em] text-[#A46D1B] dark:border-[#DCA852] dark:bg-[#25221E]/95 dark:text-[#DCA852]"
                  >
                    <Clock className="h-4 w-4 stroke-[2.2]" />
                    <span>LATER</span>
                  </div>

                  <div
                    aria-hidden="true"
                    style={{
                      opacity: downProgress,
                      transform: `translateX(-50%) scale(${0.92 + downProgress * 0.08})`,
                    }}
                    className="pointer-events-none absolute bottom-12 left-1/2 z-20 flex items-center gap-1.5 rounded-md border-2 border-[#9E3424] bg-[#FAF8F3]/95 px-3.5 py-1 font-mono text-sm font-semibold uppercase tracking-[0.12em] text-[#9E3424] dark:border-[#E07868] dark:bg-[#25221E]/95 dark:text-[#E07868]"
                  >
                    <Ban className="h-4 w-4 stroke-[2.2]" />
                    <span>UNSUB</span>
                  </div>
                </>
              )}

              {/* Fixed top card header: sender, timestamp, badge, and serif subject */}
              <div className="shrink-0 touch-none px-5 pt-5 pb-4 sm:px-6 sm:pt-6">
                <div className="flex items-start gap-3.5">
                  <div
                    className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-black/10 font-mono text-xs font-semibold text-[#FAF8F3] dark:border-white/10"
                    style={{ backgroundColor: email.avatarColor }}
                  >
                    {email.avatarInitials}
                  </div>

                  <div className="min-w-0 flex-1">
                    <div className="flex items-baseline justify-between gap-2">
                      <h2 className="truncate font-sans text-sm font-semibold tracking-tight text-[#181715] dark:text-[#F3F0E8]">
                        {email.senderName}
                      </h2>
                      <time className="shrink-0 font-mono text-[11px] font-medium uppercase tracking-[0.08em] tabular-nums text-[#6B6860] dark:text-[#9C968B]">
                        {email.timestamp}
                      </time>
                    </div>
                    <p className="truncate font-mono text-[11px] text-[#6B6860] dark:text-[#9C968B]">
                      {email.senderEmail}
                    </p>
                    <div className="mt-2">
                      <PriorityBadge priority={email.priority} />
                    </div>
                  </div>
                </div>

                <h3
                  className="mt-4 font-serif text-[25px] leading-[1.15] tracking-[-0.01em] text-[#181715] dark:text-[#F3F0E8] sm:text-[28px]"
                  style={{ textWrap: 'balance' }}
                >
                  {email.subject}
                </h3>
              </div>

              {/* Architectural hairline divider */}
              <div className="mx-5 h-px shrink-0 bg-[#DCD7CB] dark:bg-[#38332D] sm:mx-6" />

              {/* Scrollable email body strictly between header and hint bar */}
              <div
                ref={isTop ? bodyRef : undefined}
                className="siftor-scroll min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 pt-4 pb-6 sm:px-6 sm:pt-4 sm:pb-6"
              >
                {isTop && sanitizedTopHtml ? (
                  <div
                    className="siftor-email-html select-text"
                    dangerouslySetInnerHTML={{ __html: sanitizedTopHtml }}
                  />
                ) : (
                  <div className="space-y-3 font-sans text-[14.5px] leading-[1.66] text-[#35322C] dark:text-[#D9D4C9] sm:text-[15px]">
                    {email.body.split('\n\n').map((paragraph, idx) => (
                      <p key={idx} className="whitespace-pre-line">
                        {paragraph}
                      </p>
                    ))}
                  </div>
                )}
              </div>

              {/* Solid swipe hint bar sitting strictly below the scrollable body */}
              <div className="relative z-10 flex shrink-0 items-center justify-between gap-2 border-t border-[#DCD7CB] bg-[#FAF8F3] px-4 py-2.5 font-mono text-[10px] font-medium uppercase tracking-[0.08em] text-[#6B6860] dark:border-[#38332D] dark:bg-[#25221E] dark:text-[#9C968B] sm:px-6 sm:text-[10.5px]">
                <span className="whitespace-nowrap">Swipe Left: Later</span>
                <span className="whitespace-nowrap">Down: Unsub</span>
                <span className="whitespace-nowrap">Right: Done</span>
              </div>
            </article>
          );
        })}
    </div>
  );
}
