import { ArrowUpRight, Check, Clock, Inbox } from 'lucide-react';
import { getStudioFooterUrl } from '../config/studioPromos';
import { haptics } from '../logic/haptics';
import type { ScoredEmail } from '../types';
import { PriorityBadge } from './PriorityBadge';

interface SavedLaterViewProps {
  items: ScoredEmail[];
  onMoveToStack: (email: ScoredEmail) => void;
  onArchive: (email: ScoredEmail) => void;
  onBackToStack: () => void;
}

export function SavedLaterView({
  items,
  onMoveToStack,
  onArchive,
  onBackToStack,
}: SavedLaterViewProps) {
  const studioFooterUrl = getStudioFooterUrl();

  if (items.length === 0) {
    return (
      <div className="mx-auto flex w-full max-w-[440px] flex-col items-center justify-center rounded-xl border border-[#DCD7CB] bg-[#FAF8F3] px-6 py-14 text-center dark:border-[#38332D] dark:bg-[#25221E]">
        <div className="flex h-12 w-12 items-center justify-center rounded-lg border border-[#A46D1B]/30 bg-[#A46D1B]/10 text-[#9C6A1A] dark:border-[#DCA852]/30 dark:bg-[#DCA852]/12 dark:text-[#DCA852]">
          <Clock className="h-6 w-6" />
        </div>
        <h2 className="mt-5 font-serif text-3xl text-[#181715] dark:text-[#F3F0E8]">
          Nothing saved for <em className="italic text-[#E05A2B]">later.</em>
        </h2>
        <p className="mt-2 max-w-[280px] font-sans text-sm leading-relaxed text-[#6B6860] dark:text-[#9C968B]">
          Swipe left on any email you want to revisit calmly—it will wait right here.
        </p>
        <button
          type="button"
          onClick={() => {
            haptics.tap();
            onBackToStack();
          }}
          className="mt-6 flex h-11 items-center gap-2 rounded-lg bg-[#E05A2B] px-5 font-mono text-[11px] font-semibold uppercase tracking-[0.08em] text-[#FAF8F3] transition-colors hover:bg-[#C84C21] active:scale-[0.98]"
        >
          <Inbox className="h-4 w-4" />
          <span>Back to Card Stack</span>
        </button>
      </div>
    );
  }

  return (
    <section
      aria-label="Saved for Later emails"
      className="mx-auto w-full max-w-[540px]"
    >
      <div className="mb-3 flex items-baseline justify-between border-b border-[#DCD7CB] pb-1.5 dark:border-[#38332D]">
        <h2 className="font-mono text-[11px] font-semibold uppercase tracking-[0.08em] text-[#181715] dark:text-[#F3F0E8]">
          Saved for Later
        </h2>
        <span className="font-mono text-[11px] uppercase tracking-[0.08em] tabular-nums text-[#6B6860] dark:text-[#9C968B]">
          {items.length} {items.length === 1 ? 'Email' : 'Emails'}
        </span>
      </div>

      <ul className="divide-y divide-[#DCD7CB] overflow-hidden rounded-xl border border-[#DCD7CB] bg-[#FAF8F3] dark:divide-[#38332D] dark:border-[#38332D] dark:bg-[#25221E]">
        {items.map((email) => (
          <li key={email.id} className="p-4 sm:p-5">
            <div className="flex items-start gap-3.5">
              <div
                className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-black/10 font-mono text-[11px] font-semibold text-[#FAF8F3] dark:border-white/10"
                style={{ backgroundColor: email.avatarColor }}
              >
                {email.avatarInitials}
              </div>

              <div className="min-w-0 flex-1">
                <div className="flex items-baseline justify-between gap-2">
                  <p className="truncate font-sans text-xs font-semibold text-[#6B6860] dark:text-[#9C968B]">
                    {email.senderName}
                  </p>
                  <time className="shrink-0 font-mono text-[11px] uppercase tracking-[0.08em] tabular-nums text-[#6B6860] dark:text-[#9C968B]">
                    {email.timestamp}
                  </time>
                </div>

                <p className="mt-0.5 line-clamp-1 font-serif text-[21px] leading-snug text-[#181715] dark:text-[#F3F0E8]">
                  {email.subject}
                </p>

                <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2">
                  <PriorityBadge priority={email.priority} compact />

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        haptics.tap();
                        onMoveToStack(email);
                      }}
                      className="inline-flex h-9 items-center gap-1 rounded-lg border border-[#DCD7CB] bg-[#F3F0E8] px-3 font-mono text-[10.5px] font-semibold uppercase tracking-[0.08em] text-[#181715] transition-colors hover:border-[#E05A2B]/60 hover:text-[#E05A2B] dark:border-[#38332D] dark:bg-[#1C1A17] dark:text-[#F3F0E8] dark:hover:border-[#E05A2B]/60 dark:hover:text-[#E05A2B]"
                    >
                      <ArrowUpRight className="h-3.5 w-3.5" />
                      <span>Stack</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        haptics.commit();
                        onArchive(email);
                      }}
                      className="inline-flex h-9 items-center gap-1 rounded-lg border border-[#2E6F4E]/35 bg-[#2E6F4E]/10 px-3 font-mono text-[10.5px] font-semibold uppercase tracking-[0.08em] text-[#245A3F] transition-colors hover:bg-[#2E6F4E]/18 dark:border-[#78C097]/35 dark:bg-[#78C097]/12 dark:text-[#8FD1AA]"
                    >
                      <Check className="h-3.5 w-3.5 stroke-[2.2]" />
                      <span>Done</span>
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </li>
        ))}
      </ul>

      {/* Slot C: Subtle single-line studio attribution link below the last item */}
      {studioFooterUrl && (
        <div className="mt-4 flex justify-center">
          <a
            href={studioFooterUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="font-mono text-[10.5px] uppercase tracking-[0.08em] text-[#6B6860] transition-colors hover:text-[#E05A2B] dark:text-[#9C968B] dark:hover:text-[#E05A2B]"
          >
            Built by Siftor Studio →
          </a>
        </div>
      )}
    </section>
  );
}
