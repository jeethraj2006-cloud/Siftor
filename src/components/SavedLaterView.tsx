import { ArrowUpRight, Check, Clock, Inbox } from 'lucide-react';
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
  if (items.length === 0) {
    return (
      <div className="mx-auto flex w-full max-w-[440px] flex-col items-center justify-center rounded-3xl border border-slate-200/90 bg-white px-6 py-14 text-center shadow-sm dark:border-slate-700/70 dark:bg-[#141C24]">
        <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-amber-500/12 text-amber-600 dark:bg-amber-400/14 dark:text-amber-300">
          <Clock className="h-7 w-7" />
        </div>
        <h2 className="mt-5 font-display text-xl font-bold tracking-tight text-slate-900 dark:text-slate-50">
          Nothing saved for later
        </h2>
        <p className="mt-2 max-w-[280px] text-sm leading-relaxed text-slate-600 dark:text-slate-400">
          Swipe left on any email you want to revisit calmly—it will wait right here.
        </p>
        <button
          type="button"
          onClick={() => {
            haptics.tap();
            onBackToStack();
          }}
          className="mt-6 flex h-11 items-center gap-2 rounded-2xl bg-indigo-600 px-5 font-display text-sm font-semibold text-white transition-all hover:bg-indigo-500 active:scale-[0.98] dark:bg-indigo-500 dark:hover:bg-indigo-400"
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
      className="mx-auto w-full max-w-[520px]"
    >
      <div className="mb-3 flex items-baseline justify-between px-1">
        <h2 className="font-display text-lg font-bold tracking-tight text-slate-900 dark:text-slate-50">
          Saved for Later
        </h2>
        <span className="font-mono text-xs tabular-nums text-slate-500 dark:text-slate-400">
          {items.length} {items.length === 1 ? 'email' : 'emails'}
        </span>
      </div>

      <ul className="divide-y divide-slate-200/80 overflow-hidden rounded-3xl border border-slate-200/90 bg-white shadow-sm dark:divide-slate-800 dark:border-slate-700/70 dark:bg-[#141C24]">
        {items.map((email) => (
          <li key={email.id} className="p-4 sm:p-5">
            <div className="flex items-start gap-3.5">
              <div
                className="mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-full font-display text-xs font-bold text-white"
                style={{ backgroundColor: email.avatarColor }}
              >
                {email.avatarInitials}
              </div>

              <div className="min-w-0 flex-1">
                <div className="flex items-baseline justify-between gap-2">
                  <p className="truncate font-display text-sm font-bold text-slate-900 dark:text-slate-50">
                    {email.senderName}
                  </p>
                  <time className="shrink-0 font-mono text-[11px] tabular-nums text-slate-500 dark:text-slate-400">
                    {email.timestamp}
                  </time>
                </div>

                <p className="mt-0.5 line-clamp-1 text-sm font-medium text-slate-800 dark:text-slate-200">
                  {email.subject}
                </p>

                <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
                  <PriorityBadge priority={email.priority} compact />

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        haptics.tap();
                        onMoveToStack(email);
                      }}
                      className="inline-flex h-9 items-center gap-1 rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-medium text-slate-700 transition-colors hover:border-indigo-400/50 hover:text-indigo-600 dark:border-slate-700 dark:bg-slate-800/70 dark:text-slate-200 dark:hover:border-indigo-400/50 dark:hover:text-indigo-300"
                    >
                      <ArrowUpRight className="h-3.5 w-3.5" />
                      <span>Back to Stack</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        haptics.commit();
                        onArchive(email);
                      }}
                      className="inline-flex h-9 items-center gap-1 rounded-xl bg-emerald-500/12 px-3 text-xs font-semibold text-emerald-700 transition-colors hover:bg-emerald-500/20 dark:bg-emerald-400/15 dark:text-emerald-300 dark:hover:bg-emerald-400/25"
                    >
                      <Check className="h-3.5 w-3.5 stroke-[2.5]" />
                      <span>Archive</span>
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}
