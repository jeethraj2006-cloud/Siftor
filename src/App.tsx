import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Ban,
  Check,
  Clock,
  Layers,
  Mic,
  Moon,
  RotateCcw,
  ShieldCheck,
  Sun,
} from 'lucide-react';
import { BottomActionBar } from './components/BottomActionBar';
import { InboxZeroView } from './components/InboxZeroView';
import { PriorityBadge } from './components/PriorityBadge';
import { PrivacyTrustCard } from './components/PrivacyTrustCard';
import { SavedLaterView } from './components/SavedLaterView';
import { SwipeCardDeck, type PendingExit } from './components/SwipeCardDeck';
import { Toast } from './components/Toast';
import { VoiceReplySheet } from './components/VoiceReplySheet';
import { DEMO_MOCK_EMAILS } from './data/mockEmails';
import { defaultPriorityScorer } from './logic/EmailPriorityScorer';
import { haptics } from './logic/haptics';
import type {
  HistoryEntry,
  ScoredEmail,
  ToastMessage,
  TriageAction,
  ViewMode,
} from './types';

const STORAGE_KEY_THEME = 'siftor_theme_v1';
const STORAGE_KEY_ONBOARDING = 'siftor_privacy_seen_v1';
const STORAGE_KEY_STATE = 'siftor_inbox_state_v1';

interface PersistedInboxState {
  deckIds: string[];
  savedIds: string[];
  archivedIds: string[];
  unsubIds: string[];
  history: Array<{
    emailId: string;
    action: TriageAction;
    previousIndex: number;
    timestamp: number;
    replyPreview?: string;
  }>;
}

function buildSortedInboxMap(): { sorted: ScoredEmail[]; byId: Map<string, ScoredEmail> } {
  const sorted = defaultPriorityScorer.sortInbox(DEMO_MOCK_EMAILS);
  const byId = new Map(sorted.map((email) => [email.id, email]));
  return { sorted, byId };
}

function loadInitialTheme(): 'dark' | 'light' {
  try {
    const saved = window.localStorage.getItem(STORAGE_KEY_THEME);
    if (saved === 'light' || saved === 'dark') return saved;
  } catch {
    // Ignore storage errors
  }
  return 'dark';
}

function loadInitialPrivacySeen(): boolean {
  try {
    return window.localStorage.getItem(STORAGE_KEY_ONBOARDING) === 'true';
  } catch {
    return false;
  }
}

export default function App() {
  const { sorted: freshSortedInbox, byId: inboxById } = useMemo(
    () => buildSortedInboxMap(),
    []
  );

  const [theme, setTheme] = useState<'dark' | 'light'>(() => loadInitialTheme());
  const [hasSeenPrivacy, setHasSeenPrivacy] = useState<boolean>(() =>
    loadInitialPrivacySeen()
  );
  const [showPrivacyModal, setShowPrivacyModal] = useState<boolean>(
    () => !loadInitialPrivacySeen()
  );
  const [viewMode, setViewMode] = useState<ViewMode>('stack');

  const [deck, setDeck] = useState<ScoredEmail[]>(() => {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY_STATE);
      if (raw) {
        const parsed = JSON.parse(raw) as PersistedInboxState;
        const hydrated = parsed.deckIds
          .map((id) => inboxById.get(id))
          .filter((e): e is ScoredEmail => Boolean(e));
        return hydrated;
      }
    } catch {
      // Fallback to fresh sorted demo inbox
    }
    return freshSortedInbox;
  });

  const [savedForLater, setSavedForLater] = useState<ScoredEmail[]>(() => {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY_STATE);
      if (raw) {
        const parsed = JSON.parse(raw) as PersistedInboxState;
        return parsed.savedIds
          .map((id) => inboxById.get(id))
          .filter((e): e is ScoredEmail => Boolean(e));
      }
    } catch {
      // Ignore
    }
    return [];
  });

  const [archivedEmails, setArchivedEmails] = useState<ScoredEmail[]>(() => {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY_STATE);
      if (raw) {
        const parsed = JSON.parse(raw) as PersistedInboxState;
        return parsed.archivedIds
          .map((id) => inboxById.get(id))
          .filter((e): e is ScoredEmail => Boolean(e));
      }
    } catch {
      // Ignore
    }
    return [];
  });

  const [unsubEmails, setUnsubEmails] = useState<ScoredEmail[]>(() => {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY_STATE);
      if (raw) {
        const parsed = JSON.parse(raw) as PersistedInboxState;
        return parsed.unsubIds
          .map((id) => inboxById.get(id))
          .filter((e): e is ScoredEmail => Boolean(e));
      }
    } catch {
      // Ignore
    }
    return [];
  });

  const [history, setHistory] = useState<HistoryEntry[]>(() => {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY_STATE);
      if (raw) {
        const parsed = JSON.parse(raw) as PersistedInboxState;
        return parsed.history
          .map((h) => {
            const email = inboxById.get(h.emailId);
            if (!email) return null;
            return {
              email,
              action: h.action,
              previousIndex: h.previousIndex,
              timestamp: h.timestamp,
              replyPreview: h.replyPreview,
            } as HistoryEntry;
          })
          .filter((entry): entry is HistoryEntry => Boolean(entry));
      }
    } catch {
      // Ignore
    }
    return [];
  });

  const [pendingExit, setPendingExit] = useState<PendingExit | null>(null);
  const [replyState, setReplyState] = useState<{
    email: ScoredEmail;
    autoRecord: boolean;
  } | null>(null);
  const [toast, setToast] = useState<ToastMessage | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  // Sync Tailwind v4 class-based dark mode and browser theme-color
  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) {
      metaTheme.setAttribute('content', theme === 'dark' ? '#0B1117' : '#F4F6F9');
    }
    try {
      window.localStorage.setItem(STORAGE_KEY_THEME, theme);
    } catch {
      // Ignore
    }
  }, [theme]);

  // Persist triage session purely on-device in localStorage
  useEffect(() => {
    const payload: PersistedInboxState = {
      deckIds: deck.map((e) => e.id),
      savedIds: savedForLater.map((e) => e.id),
      archivedIds: archivedEmails.map((e) => e.id),
      unsubIds: unsubEmails.map((e) => e.id),
      history: history.map((h) => ({
        emailId: h.email.id,
        action: h.action,
        previousIndex: h.previousIndex,
        timestamp: h.timestamp,
        replyPreview: h.replyPreview,
      })),
    };
    try {
      window.localStorage.setItem(STORAGE_KEY_STATE, JSON.stringify(payload));
    } catch {
      // Ignore
    }
  }, [deck, savedForLater, archivedEmails, unsubEmails, history]);

  const showToast = useCallback(
    (text: string, tone: ToastMessage['tone'], canUndo = false) => {
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
      }
      setToast({ id: String(Date.now()), text, tone, canUndo });
      toastTimerRef.current = window.setTimeout(() => {
        setToast(null);
        toastTimerRef.current = null;
      }, 2800);
    },
    []
  );

  useEffect(() => {
    return () => {
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
      }
    };
  }, []);

  const markPrivacySeen = useCallback(() => {
    setHasSeenPrivacy(true);
    setShowPrivacyModal(false);
    try {
      window.localStorage.setItem(STORAGE_KEY_ONBOARDING, 'true');
    } catch {
      // Ignore
    }
  }, []);

  const reloadDemoInbox = useCallback(() => {
    setDeck(freshSortedInbox);
    setSavedForLater([]);
    setArchivedEmails([]);
    setUnsubEmails([]);
    setHistory([]);
    setPendingExit(null);
    setViewMode('stack');
    showToast('Loaded 12 Human-First demo emails', 'neutral', false);
  }, [freshSortedInbox, showToast]);

  const handleTryDemoMode = useCallback(() => {
    markPrivacySeen();
    reloadDemoInbox();
  }, [markPrivacySeen, reloadDemoInbox]);

  const commitSwipe = useCallback(
    (email: ScoredEmail, action: Exclude<TriageAction, 'replied'>) => {
      setDeck((prev) => prev.filter((item) => item.id !== email.id));

      if (action === 'done') {
        setArchivedEmails((prev) => [email, ...prev.filter((i) => i.id !== email.id)]);
        showToast(`Archived · ${email.senderName}`, 'done', true);
      } else if (action === 'later') {
        setSavedForLater((prev) => [email, ...prev.filter((i) => i.id !== email.id)]);
        showToast(`Saved for Later · ${email.senderName}`, 'later', true);
      } else {
        setUnsubEmails((prev) => [email, ...prev.filter((i) => i.id !== email.id)]);
        showToast(`Unsubscribed · ${email.senderName}`, 'unsub', true);
      }

      setHistory((prev) => [
        {
          email,
          action,
          previousIndex: 0,
          timestamp: Date.now(),
        },
        ...prev,
      ]);
    },
    [showToast]
  );

  const triggerButtonSwipe = useCallback(
    (action: Exclude<TriageAction, 'replied'>) => {
      const top = deck[0];
      if (!top || pendingExit) return;
      setPendingExit({ emailId: top.id, direction: action });
    },
    [deck, pendingExit]
  );

  const handleUndo = useCallback(() => {
    const last = history[0];
    if (!last || pendingExit) return;

    setHistory((prev) => prev.slice(1));
    setArchivedEmails((prev) => prev.filter((i) => i.id !== last.email.id));
    setSavedForLater((prev) => prev.filter((i) => i.id !== last.email.id));
    setUnsubEmails((prev) => prev.filter((i) => i.id !== last.email.id));
    setDeck((prev) => [last.email, ...prev.filter((i) => i.id !== last.email.id)]);
    setViewMode('stack');
    showToast(`Restored · ${last.email.senderName}`, 'neutral', false);
  }, [history, pendingExit, showToast]);

  const handleSendReply = useCallback(
    (email: ScoredEmail, draft: string) => {
      setReplyState(null);
      setDeck((prev) => prev.filter((item) => item.id !== email.id));
      setArchivedEmails((prev) => [email, ...prev.filter((i) => i.id !== email.id)]);
      setHistory((prev) => [
        {
          email,
          action: 'replied',
          previousIndex: 0,
          timestamp: Date.now(),
          replyPreview: draft,
        },
        ...prev,
      ]);
      showToast(`Reply sent to ${email.senderName}`, 'done', true);
    },
    [showToast]
  );

  const handleMoveSavedToStack = useCallback(
    (email: ScoredEmail) => {
      setSavedForLater((prev) => prev.filter((i) => i.id !== email.id));
      setDeck((prev) => [email, ...prev.filter((i) => i.id !== email.id)]);
      setViewMode('stack');
      showToast(`Moved back to top · ${email.senderName}`, 'neutral', false);
    },
    [showToast]
  );

  const handleArchiveSaved = useCallback(
    (email: ScoredEmail) => {
      setSavedForLater((prev) => prev.filter((i) => i.id !== email.id));
      setArchivedEmails((prev) => [email, ...prev.filter((i) => i.id !== email.id)]);
      setHistory((prev) => [
        {
          email,
          action: 'done',
          previousIndex: 0,
          timestamp: Date.now(),
        },
        ...prev,
      ]);
      showToast(`Archived · ${email.senderName}`, 'done', true);
    },
    [showToast]
  );

  // Desktop keyboard triage shortcuts (ignored inside inputs or overlays)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (showPrivacyModal || replyState) return;
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.isContentEditable)
      ) {
        return;
      }

      if (e.key === 'z' || e.key === 'Z') {
        if (history.length > 0) {
          e.preventDefault();
          haptics.tap();
          handleUndo();
        }
        return;
      }

      if (viewMode !== 'stack' || deck.length === 0) return;

      if (e.key === 'ArrowRight') {
        e.preventDefault();
        haptics.tap();
        triggerButtonSwipe('done');
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        haptics.tap();
        triggerButtonSwipe('later');
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        haptics.tap();
        triggerButtonSwipe('unsub');
      } else if (e.key === 'r' || e.key === 'R') {
        e.preventDefault();
        haptics.tap();
        setReplyState({ email: deck[0], autoRecord: false });
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    showPrivacyModal,
    replyState,
    viewMode,
    deck,
    history.length,
    handleUndo,
    triggerButtonSwipe,
  ]);

  const activeEmail = deck[0] ?? null;
  const totalEmails = freshSortedInbox.length;
  const emailsCleared = archivedEmails.length + unsubEmails.length;
  const newslettersMuted = unsubEmails.length;
  const estimatedMinutesSaved =
    emailsCleared === 0
      ? 0
      : Math.max(1, Math.round((emailsCleared * 28 + newslettersMuted * 45) / 60));
  const progressPct = Math.round(((totalEmails - deck.length) / totalEmails) * 100);

  return (
    <div className="flex min-h-dvh flex-col bg-[#F4F6F9] text-slate-900 transition-colors duration-200 dark:bg-[#0B1117] dark:text-slate-100">
      {/* Minimal Material 3 Top App Bar */}
      <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-[#F4F6F9]/85 backdrop-blur-md dark:border-slate-800/80 dark:bg-[#0B1117]/85">
        <div className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-3 px-4 sm:px-6">
          {/* Brand + remaining count */}
          <div className="flex min-w-0 items-baseline gap-2.5">
            <h1 className="font-display text-lg font-extrabold tracking-tight text-slate-900 whitespace-nowrap shrink-0 dark:text-white">
              Siftor
            </h1>
            <span className="font-mono text-xs font-medium tabular-nums text-slate-500 whitespace-nowrap shrink-0 dark:text-slate-400">
              {deck.length} left
            </span>
          </div>

          {/* Right controls: View toggle, Theme toggle, Privacy/Settings */}
          <div className="flex items-center gap-1.5 sm:gap-2">
            <button
              type="button"
              onClick={() => {
                haptics.tap();
                setViewMode((prev) => (prev === 'stack' ? 'saved' : 'stack'));
              }}
              aria-label={
                viewMode === 'stack'
                  ? `Switch to Saved for Later (${savedForLater.length})`
                  : 'Switch to Card Stack'
              }
              className={`inline-flex h-10 items-center gap-1.5 rounded-full border px-3 text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
                viewMode === 'saved'
                  ? 'border-amber-500/40 bg-amber-500/12 text-amber-700 dark:border-amber-400/40 dark:bg-amber-400/15 dark:text-amber-300'
                  : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700/80 dark:bg-[#141C24] dark:text-slate-200 dark:hover:bg-slate-800'
              }`}
            >
              {viewMode === 'stack' ? (
                <>
                  <Clock className="h-3.5 w-3.5" />
                  <span>Later</span>
                  {savedForLater.length > 0 && (
                    <span className="font-mono tabular-nums text-amber-600 dark:text-amber-300">
                      {savedForLater.length}
                    </span>
                  )}
                </>
              ) : (
                <>
                  <Layers className="h-3.5 w-3.5" />
                  <span>Stack</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={() => {
                haptics.tap();
                setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'));
              }}
              aria-label={
                theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'
              }
              title={theme === 'dark' ? 'Light mode' : 'Dark mode'}
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-600 transition-colors hover:text-slate-900 dark:border-slate-700/80 dark:bg-[#141C24] dark:text-slate-300 dark:hover:text-white"
            >
              {theme === 'dark' ? (
                <Sun className="h-[18px] w-[18px]" />
              ) : (
                <Moon className="h-[18px] w-[18px]" />
              )}
            </button>

            <button
              type="button"
              onClick={() => {
                haptics.tap();
                setShowPrivacyModal(true);
              }}
              aria-label="Open Zero-Server Privacy settings"
              title="Zero-Server Privacy"
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-600 transition-colors hover:text-indigo-600 dark:border-slate-700/80 dark:bg-[#141C24] dark:text-slate-300 dark:hover:text-indigo-300"
            >
              <ShieldCheck className="h-[18px] w-[18px]" />
            </button>
          </div>
        </div>
      </header>

      {/* Main Responsive Stage: pure thumb-friendly flow on mobile, calm 3-column workspace on lg+ */}
      <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col justify-center px-4 py-4 pb-safe sm:px-6 lg:grid lg:grid-cols-[minmax(0,1fr)_440px_minmax(0,1fr)] lg:items-center lg:gap-8 lg:py-8">
        {/* Left Rail (Desktop only): On-device Human-First queue & score reason */}
        <aside className="hidden lg:flex lg:flex-col lg:gap-5">
          <div className="rounded-3xl border border-slate-200/80 bg-white p-5 dark:border-slate-800 dark:bg-[#121921]">
            <h2 className="font-display text-sm font-bold text-slate-900 dark:text-slate-100">
              Human-First Order
            </h2>
            <p className="mt-1 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
              Scored locally on your device so real people sit ahead of newsletters.
            </p>

            {activeEmail ? (
              <div className="mt-4 border-t border-slate-200/70 pt-3.5 dark:border-slate-800">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-medium text-slate-600 dark:text-slate-300">
                    Current card score
                  </span>
                  <span className="font-mono font-semibold tabular-nums text-indigo-600 dark:text-indigo-300">
                    {activeEmail.priority.score}/100
                  </span>
                </div>
                <ul className="mt-2.5 space-y-1.5 text-xs text-slate-500 dark:text-slate-400">
                  {activeEmail.priority.reasons.map((reason, idx) => (
                    <li key={idx} className="truncate">
                      · {reason}
                    </li>
                  ))}
                </ul>
              </div>
            ) : (
              <p className="mt-4 border-t border-slate-200/70 pt-3.5 text-xs text-emerald-600 dark:border-slate-800 dark:text-emerald-400">
                All sorted emails reviewed.
              </p>
            )}

            {deck.length > 1 && (
              <div className="mt-4 border-t border-slate-200/70 pt-3.5 dark:border-slate-800">
                <p className="mb-2.5 text-xs font-medium text-slate-600 dark:text-slate-300">
                  Up next
                </p>
                <ul className="space-y-2.5">
                  {deck.slice(1, 5).map((item) => (
                    <li key={item.id} className="flex items-center gap-2.5">
                      <span
                        className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full font-display text-[10px] font-bold text-white"
                        style={{ backgroundColor: item.avatarColor }}
                      >
                        {item.avatarInitials}
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-xs font-semibold text-slate-800 dark:text-slate-200">
                          {item.senderName}
                        </p>
                        <p className="truncate text-[11px] text-slate-500 dark:text-slate-400">
                          {item.priority.label} · {item.priority.score}
                        </p>
                      </div>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        </aside>

        {/* Center Focal Anchor: Card Stack / Saved for Later / Inbox Zero */}
        <section className="flex w-full flex-col items-center justify-center">
          {viewMode === 'saved' ? (
            <SavedLaterView
              items={savedForLater}
              onMoveToStack={handleMoveSavedToStack}
              onArchive={handleArchiveSaved}
              onBackToStack={() => setViewMode('stack')}
            />
          ) : activeEmail ? (
            <>
              <SwipeCardDeck
                cards={deck}
                pendingExit={pendingExit}
                onSwipeCommit={commitSwipe}
                onClearPendingExit={() => setPendingExit(null)}
              />

              <BottomActionBar
                canUndo={history.length > 0 && !pendingExit}
                hasActiveCard={Boolean(activeEmail)}
                onUndo={handleUndo}
                onAction={triggerButtonSwipe}
                onOpenVoiceReply={(autoRecord) => {
                  if (!activeEmail) return;
                  setReplyState({ email: activeEmail, autoRecord });
                }}
              />
            </>
          ) : (
            <InboxZeroView
              emailsCleared={emailsCleared}
              newslettersMuted={newslettersMuted}
              estimatedMinutesSaved={estimatedMinutesSaved}
              savedCount={savedForLater.length}
              onReloadDemo={reloadDemoInbox}
              onOpenSaved={() => setViewMode('saved')}
            />
          )}
        </section>

        {/* Right Rail (Desktop only): Triage progress & keyboard shortcuts */}
        <aside className="hidden lg:flex lg:flex-col lg:gap-5">
          <div className="rounded-3xl border border-slate-200/80 bg-white p-5 dark:border-slate-800 dark:bg-[#121921]">
            <div className="flex items-baseline justify-between">
              <h2 className="font-display text-sm font-bold text-slate-900 dark:text-slate-100">
                Session Progress
              </h2>
              <span className="font-mono text-xs font-semibold tabular-nums text-slate-500 dark:text-slate-400">
                {progressPct}%
              </span>
            </div>

            <div className="mt-2.5 h-1.5 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
              <div
                className="h-full rounded-full bg-indigo-600 transition-all duration-300 dark:bg-indigo-400"
                style={{ width: `${progressPct}%` }}
              />
            </div>

            <dl className="mt-4 grid grid-cols-3 gap-2 border-t border-slate-200/70 pt-3.5 text-center dark:border-slate-800">
              <div>
                <dd className="font-mono text-lg font-semibold tabular-nums text-emerald-600 dark:text-emerald-400">
                  {archivedEmails.length}
                </dd>
                <dt className="text-[11px] text-slate-500 dark:text-slate-400">
                  Done
                </dt>
              </div>
              <div>
                <dd className="font-mono text-lg font-semibold tabular-nums text-amber-600 dark:text-amber-400">
                  {savedForLater.length}
                </dd>
                <dt className="text-[11px] text-slate-500 dark:text-slate-400">
                  Later
                </dt>
              </div>
              <div>
                <dd className="font-mono text-lg font-semibold tabular-nums text-rose-600 dark:text-rose-400">
                  {unsubEmails.length}
                </dd>
                <dt className="text-[11px] text-slate-500 dark:text-slate-400">
                  Muted
                </dt>
              </div>
            </dl>
          </div>

          <div className="rounded-3xl border border-slate-200/80 bg-white p-5 dark:border-slate-800 dark:bg-[#121921]">
            <h2 className="font-display text-sm font-bold text-slate-900 dark:text-slate-100">
              Quick Keys
            </h2>
            <ul className="mt-3 space-y-2.5 text-xs text-slate-600 dark:text-slate-400">
              <li className="flex items-center justify-between">
                <span className="inline-flex items-center gap-2">
                  <Check className="h-3.5 w-3.5 text-emerald-500" />
                  Archive (Done)
                </span>
                <kbd className="rounded-md border border-slate-200 bg-slate-50 px-1.5 py-0.5 font-mono text-[10px] dark:border-slate-700 dark:bg-slate-800">
                  →
                </kbd>
              </li>
              <li className="flex items-center justify-between">
                <span className="inline-flex items-center gap-2">
                  <Clock className="h-3.5 w-3.5 text-amber-500" />
                  Save for Later
                </span>
                <kbd className="rounded-md border border-slate-200 bg-slate-50 px-1.5 py-0.5 font-mono text-[10px] dark:border-slate-700 dark:bg-slate-800">
                  ←
                </kbd>
              </li>
              <li className="flex items-center justify-between">
                <span className="inline-flex items-center gap-2">
                  <Ban className="h-3.5 w-3.5 text-rose-500" />
                  Unsubscribe
                </span>
                <kbd className="rounded-md border border-slate-200 bg-slate-50 px-1.5 py-0.5 font-mono text-[10px] dark:border-slate-700 dark:bg-slate-800">
                  ↓
                </kbd>
              </li>
              <li className="flex items-center justify-between">
                <span className="inline-flex items-center gap-2">
                  <Mic className="h-3.5 w-3.5 text-indigo-500" />
                  Voice Reply
                </span>
                <kbd className="rounded-md border border-slate-200 bg-slate-50 px-1.5 py-0.5 font-mono text-[10px] dark:border-slate-700 dark:bg-slate-800">
                  R
                </kbd>
              </li>
              <li className="flex items-center justify-between">
                <span className="inline-flex items-center gap-2">
                  <RotateCcw className="h-3.5 w-3.5 text-slate-500" />
                  Undo
                </span>
                <kbd className="rounded-md border border-slate-200 bg-slate-50 px-1.5 py-0.5 font-mono text-[10px] dark:border-slate-700 dark:bg-slate-800">
                  Z
                </kbd>
              </li>
            </ul>
          </div>
        </aside>
      </main>

      {/* Non-blocking Toast */}
      <Toast
        toast={toast}
        onUndo={history.length > 0 ? handleUndo : undefined}
      />

      {/* First-Launch / Settings Zero-Server Privacy Card */}
      {showPrivacyModal && (
        <PrivacyTrustCard
          isFirstLaunch={!hasSeenPrivacy}
          onTryDemoMode={handleTryDemoMode}
          onDismiss={markPrivacySeen}
        />
      )}

      {/* Voice Reply Bottom Sheet */}
      {replyState && (
        <VoiceReplySheet
          email={replyState.email}
          autoStartRecording={replyState.autoRecord}
          onClose={() => setReplyState(null)}
          onSendReply={handleSendReply}
        />
      )}
    </div>
  );
}
