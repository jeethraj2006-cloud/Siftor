import { ArrowUpRight, CheckCircle2, Clock, RefreshCw, RotateCw } from 'lucide-react';
import { getVisibleStudioApps } from '../config/studioPromos';
import { haptics } from '../logic/haptics';
import type { DataSourceMode } from '../types';

interface InboxZeroViewProps {
  sourceMode: DataSourceMode;
  emailsCleared: number;
  newslettersMuted: number;
  estimatedMinutesSaved: number;
  savedCount: number;
  onReloadDemo: () => void;
  onRefreshGmail?: () => void;
  onOpenSaved: () => void;
}

export function InboxZeroView({
  sourceMode,
  emailsCleared,
  newslettersMuted,
  estimatedMinutesSaved,
  savedCount,
  onReloadDemo,
  onRefreshGmail,
  onOpenSaved,
}: InboxZeroViewProps) {
  const isGmail = sourceMode === 'gmail';
  const featuredStudioApp = getVisibleStudioApps()[0];

  const inboxZeroCard = (
    <section
      aria-label="Inbox Zero celebration"
      className="animate-modal-pop mx-auto flex w-full max-w-[440px] flex-col items-center rounded-xl border border-[#DCD7CB] bg-[#FAF8F3] px-6 py-10 text-center dark:border-[#38332D] dark:bg-[#25221E] sm:px-8 sm:py-12"
    >
      <div className="flex h-14 w-14 items-center justify-center rounded-xl border border-[#2E6F4E]/30 bg-[#2E6F4E]/10 text-[#2E6F4E] dark:border-[#78C097]/30 dark:bg-[#78C097]/12 dark:text-[#78C097]">
        <CheckCircle2 className="h-7 w-7 stroke-[1.9]" />
      </div>

      <h2 className="mt-5 font-serif text-[46px] leading-[1.05] tracking-[-0.015em] text-[#181715] dark:text-[#F3F0E8]">
        Inbox <em className="italic text-[#E05A2B]">Zero.</em>
      </h2>

      <p className="mt-2.5 max-w-[300px] font-sans text-sm leading-relaxed text-[#6B6860] dark:text-[#9C968B]">
        {isGmail
          ? 'Your fetched Gmail inbox batch is all clear.'
          : 'Every message in your deck has been triaged locally—nothing left hanging.'}
      </p>

      {/* Architectural hairline stat grid */}
      <dl className="mt-8 grid w-full grid-cols-3 divide-x divide-[#DCD7CB] rounded-lg border border-[#DCD7CB] bg-[#F3F0E8]/70 py-4 dark:divide-[#38332D] dark:border-[#38332D] dark:bg-[#1C1A17]/70">
        <div className="px-2">
          <dd className="font-serif text-3xl leading-none tabular-nums text-[#181715] dark:text-[#F3F0E8]">
            {emailsCleared}
          </dd>
          <dt className="mt-2 font-mono text-[10px] uppercase tracking-[0.08em] text-[#6B6860] dark:text-[#9C968B]">
            Cleared
          </dt>
        </div>

        <div className="px-2">
          <dd className="font-serif text-3xl leading-none tabular-nums text-[#9E3424] dark:text-[#E07868]">
            {newslettersMuted}
          </dd>
          <dt className="mt-2 font-mono text-[10px] uppercase tracking-[0.08em] text-[#6B6860] dark:text-[#9C968B]">
            Muted
          </dt>
        </div>

        <div className="px-2">
          <dd className="font-serif text-3xl leading-none tabular-nums text-[#2E6F4E] dark:text-[#78C097]">
            {estimatedMinutesSaved}m
          </dd>
          <dt className="mt-2 font-mono text-[10px] uppercase tracking-[0.08em] text-[#6B6860] dark:text-[#9C968B]">
            Saved
          </dt>
        </div>
      </dl>

      <div className="mt-7 flex w-full flex-col gap-2.5">
        {isGmail && onRefreshGmail ? (
          <button
            type="button"
            onClick={() => {
              haptics.commit();
              onRefreshGmail();
            }}
            className="flex h-11 w-full items-center justify-center gap-2 rounded-lg bg-[#E05A2B] px-5 font-mono text-[11px] font-semibold uppercase tracking-[0.08em] text-[#FAF8F3] transition-colors hover:bg-[#C84C21] active:scale-[0.985]"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            <span>Refresh Gmail Inbox</span>
          </button>
        ) : (
          <button
            type="button"
            onClick={() => {
              haptics.commit();
              onReloadDemo();
            }}
            className="flex h-11 w-full items-center justify-center gap-2 rounded-lg bg-[#E05A2B] px-5 font-mono text-[11px] font-semibold uppercase tracking-[0.08em] text-[#FAF8F3] transition-colors hover:bg-[#C84C21] active:scale-[0.985]"
          >
            <RotateCw className="h-3.5 w-3.5" />
            <span>Reload Demo Inbox</span>
          </button>
        )}

        {savedCount > 0 && (
          <button
            type="button"
            onClick={() => {
              haptics.tap();
              onOpenSaved();
            }}
            className="flex h-10 w-full items-center justify-center gap-2 rounded-lg border border-[#A46D1B]/35 bg-[#A46D1B]/10 px-4 font-mono text-[11px] font-semibold uppercase tracking-[0.08em] text-[#865812] transition-colors hover:bg-[#A46D1B]/18 dark:border-[#DCA852]/35 dark:bg-[#DCA852]/12 dark:text-[#DCA852]"
          >
            <Clock className="h-3.5 w-3.5" />
            <span>Review {savedCount} Saved for Later</span>
          </button>
        )}
      </div>
    </section>
  );

  if (!featuredStudioApp) {
    return inboxZeroCard;
  }

  return (
    <div className="mx-auto flex w-full max-w-[440px] flex-col gap-3.5">
      {inboxZeroCard}

      {/* Slot A: Quiet editorial studio card strictly below stats and reload action */}
      <a
        href={featuredStudioApp.safeUrl}
        target="_blank"
        rel="noopener noreferrer"
        className="group flex items-start justify-between gap-4 rounded-xl border border-[#DCD7CB] bg-[#FAF8F3] px-5 py-4 text-left transition-colors hover:border-[#E05A2B]/60 dark:border-[#38332D] dark:bg-[#25221E] dark:hover:border-[#E05A2B]/60"
      >
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <span className="font-mono text-[10px] font-medium uppercase tracking-[0.08em] text-[#6B6860] dark:text-[#9C968B]">
              More from the Studio
            </span>
            {featuredStudioApp.badge && (
              <span className="rounded border border-[#E05A2B]/35 bg-[#E05A2B]/10 px-1.5 py-0.5 font-mono text-[9px] font-semibold uppercase tracking-[0.08em] text-[#C84C21] dark:text-[#F07A50]">
                {featuredStudioApp.badge}
              </span>
            )}
          </div>
          <p className="mt-1.5 font-serif text-[23px] leading-tight text-[#181715] dark:text-[#F3F0E8]">
            {featuredStudioApp.name}
          </p>
          <p className="mt-1 line-clamp-1 font-sans text-xs text-[#6B6860] dark:text-[#9C968B]">
            {featuredStudioApp.tagline}
          </p>
        </div>

        <span
          aria-hidden="true"
          className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[#DCD7CB] text-[#6B6860] transition-colors group-hover:border-[#E05A2B]/50 group-hover:text-[#E05A2B] dark:border-[#38332D] dark:text-[#9C968B]"
        >
          <ArrowUpRight className="h-4 w-4" />
        </span>
      </a>
    </div>
  );
}
