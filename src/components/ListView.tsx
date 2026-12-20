import { useMemo } from 'react';
import { Ban, Check, Clock, Search, SearchX, X } from 'lucide-react';
import { haptics } from '../logic/haptics';
import type { PriorityTier, ScoredEmail, TriageAction } from '../types';
import { PriorityBadge } from './PriorityBadge';

interface ListViewProps {
  emails: ScoredEmail[];
  searchQuery: string;
  onSearchQueryChange: (query: string) => void;
  selectedIds: string[];
  onToggleSelect: (id: string) => void;
  onSetSelectedIds: (ids: string[]) => void;
  onClearSelection: () => void;
  onOpenInStack: (email: ScoredEmail) => void;
  onBulkAction: (action: Exclude<TriageAction, 'replied'>, targetIds: string[]) => void;
}

const TIER_META: Record<PriorityTier, { title: string; hint: string }> = {
  1: {
    title: 'Priority',
    hint: 'Humans, OTPs, flights & alerts',
  },
  2: {
    title: 'General',
    hint: 'Regular updates',
  },
  3: {
    title: 'Low Priority',
    hint: 'Newsletters & promos',
  },
};

function firstPreviewLine(body: string): string {
  return body
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean)
    .join(' ');
}

function matchesQuery(email: ScoredEmail, normalizedQuery: string): boolean {
  if (!normalizedQuery) return true;
  return (
    email.senderName.toLowerCase().includes(normalizedQuery) ||
    email.senderEmail.toLowerCase().includes(normalizedQuery) ||
    email.subject.toLowerCase().includes(normalizedQuery) ||
    email.body.toLowerCase().includes(normalizedQuery) ||
    email.priority.label.toLowerCase().includes(normalizedQuery)
  );
}

export function ListView({
  emails,
  searchQuery: query,
  onSearchQueryChange: setQuery,
  selectedIds,
  onToggleSelect,
  onSetSelectedIds,
  onClearSelection,
  onOpenInStack,
  onBulkAction,
}: ListViewProps) {
  const normalizedQuery = query.trim().toLowerCase();

  const filteredEmails = useMemo(
    () => emails.filter((email) => matchesQuery(email, normalizedQuery)),
    [emails, normalizedQuery]
  );

  const visibleSelectedIds = useMemo(() => {
    if (selectedIds.length === 0) return [];
    const visibleSet = new Set(filteredEmails.map((e) => e.id));
    return selectedIds.filter((id) => visibleSet.has(id));
  }, [filteredEmails, selectedIds]);

  const selectedSet = useMemo(() => new Set(visibleSelectedIds), [visibleSelectedIds]);
  const selectedCount = visibleSelectedIds.length;
  const allFilteredSelected =
    filteredEmails.length > 0 && selectedCount === filteredEmails.length;

  const tiers: PriorityTier[] = [1, 2, 3];
  const grouped = tiers
    .map((tier) => ({
      tier,
      meta: TIER_META[tier],
      items: filteredEmails.filter((e) => e.priority.tier === tier),
    }))
    .filter((g) => g.items.length > 0);

  const handleSelectAllFilteredToggle = () => {
    haptics.tap();
    if (allFilteredSelected) {
      onClearSelection();
    } else {
      onSetSelectedIds(filteredEmails.map((e) => e.id));
    }
  };

  const handleClearSearch = () => {
    haptics.tap();
    setQuery('');
    onClearSelection();
  };

  const handleQueryChange = (nextQuery: string) => {
    setQuery(nextQuery);
    const nextNormalized = nextQuery.trim().toLowerCase();
    if (selectedIds.length > 0) {
      const nextVisible = new Set(
        emails.filter((e) => matchesQuery(e, nextNormalized)).map((e) => e.id)
      );
      const pruned = selectedIds.filter((id) => nextVisible.has(id));
      if (pruned.length !== selectedIds.length) {
        onSetSelectedIds(pruned);
      }
    }
  };

  return (
    <section
      aria-label="Sorted inbox list view"
      className={`mx-auto w-full max-w-[620px] ${selectedCount > 0 ? 'pb-32' : 'pb-4'}`}
    >
      {/* Instant Search Bar */}
      <div className="relative mb-4">
        <Search
          aria-hidden="true"
          className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#6B6860] dark:text-[#9C968B]"
        />
        <input
          type="search"
          value={query}
          onChange={(e) => handleQueryChange(e.target.value)}
          placeholder="Search senders, subjects, or keywords..."
          aria-label="Search senders, subjects, or keywords"
          className="h-11 w-full rounded-lg border border-[#DCD7CB] bg-[#FAF8F3] pr-10 pl-10 font-sans text-sm text-[#181715] transition-colors placeholder:text-[#6B6860] focus:border-[#E05A2B] focus:outline-none dark:border-[#38332D] dark:bg-[#25221E] dark:text-[#F3F0E8] dark:placeholder:text-[#9C968B] dark:focus:border-[#E05A2B] [&::-webkit-search-cancel-button]:hidden"
        />
        {query.length > 0 && (
          <button
            type="button"
            onClick={handleClearSearch}
            aria-label="Clear search"
            className="absolute top-1/2 right-1.5 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-md text-[#6B6860] transition-colors hover:bg-[#F3F0E8] hover:text-[#181715] dark:text-[#9C968B] dark:hover:bg-[#1C1A17] dark:hover:text-[#F3F0E8]"
          >
            <X className="h-4 w-4" />
          </button>
        )}
      </div>

      {/* Quiet quick-select / result count row */}
      {filteredEmails.length > 0 && (
        <div className="mb-4 flex items-center justify-between px-0.5 font-mono text-[11px] uppercase tracking-[0.08em]">
          <p className="text-[#6B6860] dark:text-[#9C968B]">
            {normalizedQuery ? (
              <span>
                <span className="tabular-nums text-[#181715] dark:text-[#F3F0E8]">
                  {filteredEmails.length}
                </span>{' '}
                {filteredEmails.length === 1 ? 'Match' : 'Matches'}
              </span>
            ) : (
              'Tap row to triage · Avatar selects'
            )}
          </p>
          <button
            type="button"
            onClick={handleSelectAllFilteredToggle}
            className="font-semibold text-[#E05A2B] transition-opacity hover:opacity-80"
          >
            {allFilteredSelected ? 'Clear All' : 'Select All'}
          </button>
        </div>
      )}

      {/* Empty Search State */}
      {filteredEmails.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-xl border border-[#DCD7CB] bg-[#FAF8F3] px-6 py-12 text-center dark:border-[#38332D] dark:bg-[#25221E]">
          <div className="flex h-11 w-11 items-center justify-center rounded-lg border border-[#DCD7CB] bg-[#F3F0E8] text-[#6B6860] dark:border-[#38332D] dark:bg-[#1C1A17] dark:text-[#9C968B]">
            <SearchX className="h-5 w-5" />
          </div>
          <h2 className="mt-4 font-serif text-2xl text-[#181715] dark:text-[#F3F0E8]">
            No emails match your search
          </h2>
          <p className="mt-1.5 max-w-[290px] font-sans text-sm text-[#6B6860] dark:text-[#9C968B]">
            Try searching by sender name, email address, subject, or badge like Urgent or Newsletter.
          </p>
          <button
            type="button"
            onClick={handleClearSearch}
            className="mt-5 inline-flex h-10 items-center justify-center rounded-lg bg-[#E05A2B] px-5 font-mono text-[11px] font-semibold uppercase tracking-[0.08em] text-[#FAF8F3] transition-colors hover:bg-[#C84C21] active:scale-[0.98]"
          >
            Clear search
          </button>
        </div>
      ) : (
        /* Grouped 3-tier editorial list */
        <div className="space-y-6">
          {grouped.map(({ tier, meta, items }) => (
            <div key={tier}>
              <div className="mb-2 flex items-baseline justify-between border-b border-[#DCD7CB] pb-1.5 dark:border-[#38332D]">
                <div className="flex items-baseline gap-2.5">
                  <h2 className="font-mono text-[11px] font-semibold uppercase tracking-[0.08em] text-[#181715] dark:text-[#F3F0E8]">
                    0{tier} / {meta.title}
                  </h2>
                  <span className="hidden font-sans text-xs text-[#6B6860] sm:inline dark:text-[#9C968B]">
                    {meta.hint}
                  </span>
                </div>
                <span className="font-mono text-[11px] tabular-nums text-[#6B6860] dark:text-[#9C968B]">
                  {items.length}
                </span>
              </div>

              <ul className="divide-y divide-[#DCD7CB] overflow-hidden rounded-xl border border-[#DCD7CB] bg-[#FAF8F3] dark:divide-[#38332D] dark:border-[#38332D] dark:bg-[#25221E]">
                {items.map((email) => {
                  const isSelected = selectedSet.has(email.id);
                  const preview = firstPreviewLine(email.body);

                  return (
                    <li
                      key={email.id}
                      className={`group flex items-start gap-1 transition-colors ${
                        isSelected
                          ? 'bg-[#E05A2B]/8 dark:bg-[#E05A2B]/12'
                          : 'hover:bg-[#F3F0E8]/70 dark:hover:bg-[#1C1A17]/50'
                      }`}
                    >
                      {/* Accessible avatar / checkbox toggle (>= 44px touch target) */}
                      <button
                        type="button"
                        onClick={() => {
                          haptics.tap();
                          onToggleSelect(email.id);
                        }}
                        aria-pressed={isSelected}
                        aria-label={
                          isSelected
                            ? `Deselect email from ${email.senderName}`
                            : `Select email from ${email.senderName}`
                        }
                        className="flex min-h-[72px] w-14 shrink-0 items-start justify-center pt-4 pl-2"
                      >
                        <span
                          className={`flex h-9 w-9 items-center justify-center rounded-lg border font-mono text-[11px] font-semibold transition-all duration-150 ${
                            isSelected
                              ? 'border-[#C84C21] bg-[#E05A2B] text-[#FAF8F3]'
                              : 'border-black/10 text-[#FAF8F3] group-hover:border-[#E05A2B]/70 dark:border-white/10'
                          }`}
                          style={
                            isSelected ? undefined : { backgroundColor: email.avatarColor }
                          }
                        >
                          {isSelected ? (
                            <Check className="h-4 w-4 stroke-[2.5]" />
                          ) : (
                            email.avatarInitials
                          )}
                        </span>
                      </button>

                      {/* Heading-first row content opens email at top of Card Stack */}
                      <button
                        type="button"
                        onClick={() => {
                          haptics.tap();
                          onOpenInStack(email);
                        }}
                        className="flex min-w-0 flex-1 flex-col items-start py-3.5 pr-4 text-left sm:pr-5"
                      >
                        <div className="flex w-full items-baseline justify-between gap-2">
                          <span className="truncate font-sans text-xs font-semibold text-[#6B6860] dark:text-[#9C968B]">
                            {email.senderName}
                          </span>
                          <time className="shrink-0 font-mono text-[11px] uppercase tracking-[0.08em] tabular-nums text-[#6B6860] dark:text-[#9C968B]">
                            {email.timestamp}
                          </time>
                        </div>

                        <h3 className="mt-0.5 line-clamp-1 w-full font-serif text-[21px] leading-snug text-[#181715] dark:text-[#F3F0E8]">
                          {email.subject}
                        </h3>

                        <p className="mt-0.5 line-clamp-1 w-full font-sans text-[13px] leading-relaxed text-[#6B6860] dark:text-[#9C968B]">
                          {preview}
                        </p>

                        <div className="mt-2.5">
                          <PriorityBadge priority={email.priority} compact />
                        </div>
                      </button>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </div>
      )}

      {/* Sliding Bottom Bulk-Actions Bar */}
      {selectedCount > 0 && (
        <div
          role="toolbar"
          aria-label="Bulk email actions"
          className="animate-sheet-up fixed bottom-0 left-0 right-0 z-40 border-t border-[#DCD7CB] bg-[#FAF8F3]/95 px-4 pt-3 pb-safe backdrop-blur-md dark:border-[#38332D] dark:bg-[#25221E]/95"
        >
          <div className="mx-auto flex w-full max-w-[620px] flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    haptics.tap();
                    onClearSelection();
                  }}
                  aria-label="Clear selection"
                  className="flex h-8 w-8 items-center justify-center rounded-md text-[#6B6860] transition-colors hover:bg-[#F3F0E8] hover:text-[#181715] dark:text-[#9C968B] dark:hover:bg-[#1C1A17] dark:hover:text-[#F3F0E8]"
                >
                  <X className="h-4 w-4" />
                </button>
                <span className="font-mono text-xs font-semibold uppercase tracking-[0.08em] tabular-nums text-[#181715] dark:text-[#F3F0E8]">
                  {selectedCount} Selected
                </span>
              </div>

              <button
                type="button"
                onClick={handleSelectAllFilteredToggle}
                className="rounded-md px-2.5 py-1 font-mono text-[11px] font-semibold uppercase tracking-[0.08em] text-[#E05A2B] transition-colors hover:bg-[#E05A2B]/10"
              >
                {allFilteredSelected ? 'Clear' : 'Select All'}
              </button>
            </div>

            <div className="grid grid-cols-3 gap-2 sm:flex sm:items-center">
              <button
                type="button"
                onClick={() => {
                  haptics.commit();
                  onBulkAction('done', visibleSelectedIds);
                }}
                className="inline-flex h-10 items-center justify-center gap-1.5 rounded-lg border border-[#245A3F] bg-[#2E6F4E] px-3.5 font-mono text-[11px] font-semibold uppercase tracking-[0.08em] text-[#FAF8F3] transition-colors hover:bg-[#245A3F] active:scale-95"
              >
                <Check className="h-3.5 w-3.5 stroke-[2.4]" />
                <span>Done</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  haptics.commit();
                  onBulkAction('later', visibleSelectedIds);
                }}
                className="inline-flex h-10 items-center justify-center gap-1.5 rounded-lg border border-[#A46D1B]/40 bg-[#A46D1B]/10 px-3.5 font-mono text-[11px] font-semibold uppercase tracking-[0.08em] text-[#865812] transition-colors hover:bg-[#A46D1B]/18 active:scale-95 dark:border-[#DCA852]/40 dark:bg-[#DCA852]/12 dark:text-[#DCA852]"
              >
                <Clock className="h-3.5 w-3.5" />
                <span>Later</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  haptics.commit();
                  onBulkAction('unsub', visibleSelectedIds);
                }}
                className="inline-flex h-10 items-center justify-center gap-1.5 rounded-lg border border-[#9E3424]/40 bg-[#9E3424]/10 px-3.5 font-mono text-[11px] font-semibold uppercase tracking-[0.08em] text-[#9E3424] transition-colors hover:bg-[#9E3424]/18 active:scale-95 dark:border-[#E07868]/40 dark:bg-[#E07868]/12 dark:text-[#E99082]"
              >
                <Ban className="h-3.5 w-3.5" />
                <span>Unsub</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
