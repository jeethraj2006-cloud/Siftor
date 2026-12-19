import { CheckCircle2, Clock, RotateCw } from 'lucide-react';
import { haptics } from '../logic/haptics';

interface InboxZeroViewProps {
  emailsCleared: number;
  newslettersMuted: number;
  estimatedMinutesSaved: number;
  savedCount: number;
  onReloadDemo: () => void;
  onOpenSaved: () => void;
}

export function InboxZeroView({
  emailsCleared,
  newslettersMuted,
  estimatedMinutesSaved,
  savedCount,
  onReloadDemo,
  onOpenSaved,
}: InboxZeroViewProps) {
  return (
    <section
      aria-label="Inbox Zero celebration"
      className="animate-modal-pop mx-auto flex w-full max-w-[440px] flex-col items-center rounded-3xl border border-slate-200/90 bg-white px-6 py-10 text-center shadow-[0_18px_44px_-18px_rgba(15,23,42,0.16)] dark:border-slate-700/70 dark:bg-[#141C24] dark:shadow-[0_24px_56px_-22px_rgba(0,0,0,0.65)] sm:px-8 sm:py-12"
    >
      <div className="flex h-16 w-16 items-center justify-center rounded-full bg-emerald-500/12 text-emerald-600 dark:bg-emerald-400/15 dark:text-emerald-300">
        <CheckCircle2 className="h-9 w-9 stroke-[2.2]" />
      </div>

      <h2 className="mt-5 font-display text-3xl font-extrabold tracking-tight text-slate-900 dark:text-slate-50">
        Inbox Zero!
      </h2>

      <p className="mt-2 max-w-[300px] text-sm leading-relaxed text-slate-600 dark:text-slate-400">
        Every message in your deck has been triaged right on your device—nothing left hanging.
      </p>

      {/* Hairline stat grid with tabular numbers */}
      <dl className="mt-7 grid w-full grid-cols-3 divide-x divide-slate-200 rounded-2xl bg-slate-50 py-4 dark:divide-slate-800 dark:bg-[#0F161D]">
        <div className="px-2">
          <dd className="font-mono text-2xl font-semibold tabular-nums text-slate-900 dark:text-slate-50">
            {emailsCleared}
          </dd>
          <dt className="mt-1 text-[11px] font-medium leading-tight text-slate-500 dark:text-slate-400">
            Emails Cleared
          </dt>
        </div>

        <div className="px-2">
          <dd className="font-mono text-2xl font-semibold tabular-nums text-rose-600 dark:text-rose-400">
            {newslettersMuted}
          </dd>
          <dt className="mt-1 text-[11px] font-medium leading-tight text-slate-500 dark:text-slate-400">
            Newsletters Muted
          </dt>
        </div>

        <div className="px-2">
          <dd className="font-mono text-2xl font-semibold tabular-nums text-emerald-600 dark:text-emerald-400">
            {estimatedMinutesSaved}m
          </dd>
          <dt className="mt-1 text-[11px] font-medium leading-tight text-slate-500 dark:text-slate-400">
            Time Saved
          </dt>
        </div>
      </dl>

      <div className="mt-7 flex w-full flex-col gap-2.5">
        <button
          type="button"
          onClick={() => {
            haptics.commit();
            onReloadDemo();
          }}
          className="flex h-12 w-full items-center justify-center gap-2 rounded-2xl bg-indigo-600 px-5 font-display text-sm font-semibold text-white shadow-lg shadow-indigo-600/20 transition-all hover:bg-indigo-500 active:scale-[0.985] dark:bg-indigo-500 dark:shadow-indigo-500/20 dark:hover:bg-indigo-400"
        >
          <RotateCw className="h-4 w-4" />
          <span>Reload Demo Inbox</span>
        </button>

        {savedCount > 0 && (
          <button
            type="button"
            onClick={() => {
              haptics.tap();
              onOpenSaved();
            }}
            className="flex h-11 w-full items-center justify-center gap-2 rounded-2xl border border-amber-500/30 bg-amber-500/10 px-4 text-sm font-medium text-amber-700 transition-colors hover:bg-amber-500/18 dark:border-amber-400/30 dark:bg-amber-400/12 dark:text-amber-300"
          >
            <Clock className="h-4 w-4" />
            <span>Review {savedCount} Saved for Later</span>
          </button>
        )}
      </div>
    </section>
  );
}
