import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Ban,
  Check,
  Clock,
  Layers,
  List,
  Loader2,
  Mail,
  Mic,
  Moon,
  RotateCcw,
  ShieldCheck,
  Sun,
} from 'lucide-react';
import { BottomActionBar } from './components/BottomActionBar';
import { ConfirmDialog } from './components/ConfirmDialog';
import { InboxZeroView } from './components/InboxZeroView';
import { ListView } from './components/ListView';
import { PrivacyTrustCard } from './components/PrivacyTrustCard';
import { SavedLaterView } from './components/SavedLaterView';
import { SwipeCardDeck, type PendingExit } from './components/SwipeCardDeck';
import { Toast } from './components/Toast';
import { VoiceReplySheet } from './components/VoiceReplySheet';
import { DEMO_MOCK_EMAILS } from './data/mockEmails';
import { defaultPriorityScorer } from './logic/EmailPriorityScorer';
import {
  GmailAuthError,
  archiveGmailMessage,
  fetchGmailInbox,
  fetchGmailProfileEmail,
  getInMemoryToken,
  requestGmailAccessToken,
  revokeAndClearToken,
  sendGmailReplyMessage,
  unarchiveGmailMessage,
} from './logic/gmailClient';
import { haptics } from './logic/haptics';
import type {
  DataSourceMode,
  HistoryBatch,
  ScoredEmail,
  ToastMessage,
  TriageAction,
  ViewMode,
} from './types';

const STORAGE_KEY_THEME = 'siftor_theme_v1';
const STORAGE_KEY_ONBOARDING = 'siftor_privacy_seen_v1';
const STORAGE_KEY_DEMO_STATE = 'siftor_inbox_state_v2';
const STORAGE_KEY_SYNC_PREF = 'siftor_sync_gmail_v1';
const STORAGE_KEY_MUTED = 'siftor_muted_senders_v1';

interface PersistedDemoState {
  activeIds: string[];
  savedIds: string[];
  archivedIds: string[];
  unsubIds: string[];
  history: Array<{
    id: string;
    emailIds: string[];
    action: TriageAction;
    timestamp: number;
    replyPreview?: string;
    fromSaved?: boolean;
    addedMutedSenders?: string[];
  }>;
}

interface PendingConfirmState {
  title: string;
  description: string;
  confirmLabel: string;
  tone: 'primary' | 'danger';
  onConfirm: () => void;
}

function buildSortedDemoInbox(): { sorted: ScoredEmail[]; byId: Map<string, ScoredEmail> } {
  const sorted = defaultPriorityScorer.sortInbox(DEMO_MOCK_EMAILS);
  const byId = new Map(sorted.map((email) => [email.id, email]));
  return { sorted, byId };
}

function sortScoredByTierAndTime(emails: ScoredEmail[]): ScoredEmail[] {
  return [...emails].sort((a, b) => {
    if (a.priority.tier !== b.priority.tier) {
      return a.priority.tier - b.priority.tier;
    }
    return b.receivedAt - a.receivedAt;
  });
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

function loadInitialSyncPref(): boolean {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY_SYNC_PREF);
    if (raw === 'false') return false;
  } catch {
    // Ignore
  }
  return true;
}

function loadInitialMutedSenders(): string[] {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY_MUTED);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        return parsed.filter((v): v is string => typeof v === 'string');
      }
    }
  } catch {
    // Ignore
  }
  return [];
}

function loadDemoState(byId: Map<string, ScoredEmail>, fallback: ScoredEmail[]) {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY_DEMO_STATE);
    if (raw) {
      const parsed = JSON.parse(raw) as PersistedDemoState;
      const active = sortScoredByTierAndTime(
        parsed.activeIds.map((id) => byId.get(id)).filter((e): e is ScoredEmail => Boolean(e))
      );
      const saved = parsed.savedIds
        .map((id) => byId.get(id))
        .filter((e): e is ScoredEmail => Boolean(e));
      const archived = parsed.archivedIds
        .map((id) => byId.get(id))
        .filter((e): e is ScoredEmail => Boolean(e));
      const unsub = parsed.unsubIds
        .map((id) => byId.get(id))
        .filter((e): e is ScoredEmail => Boolean(e));
      const history: HistoryBatch[] = [];
      for (const h of parsed.history) {
        const emails = h.emailIds
          .map((id) => byId.get(id))
          .filter((e): e is ScoredEmail => Boolean(e));
        if (emails.length > 0) {
          history.push({
            id: h.id,
            emails,
            action: h.action,
            timestamp: h.timestamp,
            ...(h.replyPreview !== undefined ? { replyPreview: h.replyPreview } : {}),
            ...(h.fromSaved ? { fromSaved: true } : {}),
            ...(Array.isArray(h.addedMutedSenders) && h.addedMutedSenders.length > 0
              ? { addedMutedSenders: h.addedMutedSenders }
              : {}),
          });
        }
      }

      return { active, saved, archived, unsub, history };
    }
  } catch {
    // Fallback to fresh demo inbox
  }
  return {
    active: fallback,
    saved: [] as ScoredEmail[],
    archived: [] as ScoredEmail[],
    unsub: [] as ScoredEmail[],
    history: [] as HistoryBatch[],
  };
}

export default function App() {
  const { sorted: freshSortedDemo, byId: demoById } = useMemo(
    () => buildSortedDemoInbox(),
    []
  );

  const initialDemo = useMemo(
    () => loadDemoState(demoById, freshSortedDemo),
    [demoById, freshSortedDemo]
  );

  const [theme, setTheme] = useState<'dark' | 'light'>(() => loadInitialTheme());
  const [hasSeenPrivacy, setHasSeenPrivacy] = useState<boolean>(() =>
    loadInitialPrivacySeen()
  );
  const [showPrivacyModal, setShowPrivacyModal] = useState<boolean>(
    () => !loadInitialPrivacySeen()
  );
  const [viewMode, setViewMode] = useState<ViewMode>('stack');
  const [focusedEmailId, setFocusedEmailId] = useState<string | null>(null);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [listSearchQuery, setListSearchQuery] = useState<string>('');

  // Source mode: Demo Mode by default; switches to live Gmail strictly in memory
  const [sourceMode, setSourceMode] = useState<DataSourceMode>('demo');
  const [gmailEmail, setGmailEmail] = useState<string | null>(null);
  const [gmailTotalCount, setGmailTotalCount] = useState<number>(0);
  const [gmailError, setGmailError] = useState<string | null>(null);
  const [isConnectingGmail, setIsConnectingGmail] = useState<boolean>(false);
  const [isLoadingGmail, setIsLoadingGmail] = useState<boolean>(false);
  const [syncGmailActions, setSyncGmailActions] = useState<boolean>(() =>
    loadInitialSyncPref()
  );
  const [mutedSenders, setMutedSenders] = useState<string[]>(() =>
    loadInitialMutedSenders()
  );

  // Active inbox state (Demo or Gmail depending on sourceMode)
  const [activeEmails, setActiveEmails] = useState<ScoredEmail[]>(initialDemo.active);
  const [savedForLater, setSavedForLater] = useState<ScoredEmail[]>(initialDemo.saved);
  const [archivedEmails, setArchivedEmails] = useState<ScoredEmail[]>(initialDemo.archived);
  const [unsubEmails, setUnsubEmails] = useState<ScoredEmail[]>(initialDemo.unsub);
  const [history, setHistory] = useState<HistoryBatch[]>(initialDemo.history);

  const [pendingExit, setPendingExit] = useState<PendingExit | null>(null);
  const [pendingConfirm, setPendingConfirm] = useState<PendingConfirmState | null>(null);
  const [replyState, setReplyState] = useState<{
    email: ScoredEmail;
    autoRecord: boolean;
  } | null>(null);
  const [toast, setToast] = useState<ToastMessage | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const gmailFetchGenRef = useRef<number>(0);

  // Card Stack shares exact 3-tier order; if user clicked a row in List View, surface it on top
  const stackCards = useMemo(() => {
    if (!focusedEmailId) return activeEmails;
    const target = activeEmails.find((e) => e.id === focusedEmailId);
    if (!target) return activeEmails;
    return [target, ...activeEmails.filter((e) => e.id !== focusedEmailId)];
  }, [activeEmails, focusedEmailId]);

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
      metaTheme.setAttribute('content', theme === 'dark' ? '#1C1A17' : '#F3F0E8');
    }
    try {
      window.localStorage.setItem(STORAGE_KEY_THEME, theme);
    } catch {
      // Ignore
    }
  }, [theme]);

  // Persist sync preference & locally muted sender addresses
  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY_SYNC_PREF, String(syncGmailActions));
    } catch {
      // Ignore
    }
  }, [syncGmailActions]);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY_MUTED, JSON.stringify(mutedSenders));
    } catch {
      // Ignore
    }
  }, [mutedSenders]);

  // Persist Demo Mode state ONLY — never persist real Gmail messages or OAuth tokens
  useEffect(() => {
    if (sourceMode !== 'demo') return;
    const payload: PersistedDemoState = {
      activeIds: activeEmails.map((e) => e.id),
      savedIds: savedForLater.map((e) => e.id),
      archivedIds: archivedEmails.map((e) => e.id),
      unsubIds: unsubEmails.map((e) => e.id),
      history: history.map((h) => ({
        id: h.id,
        emailIds: h.emails.map((e) => e.id),
        action: h.action,
        timestamp: h.timestamp,
        replyPreview: h.replyPreview,
        fromSaved: h.fromSaved,
        addedMutedSenders: h.addedMutedSenders,
      })),
    };
    try {
      window.localStorage.setItem(STORAGE_KEY_DEMO_STATE, JSON.stringify(payload));
    } catch {
      // Ignore
    }
  }, [sourceMode, activeEmails, savedForLater, archivedEmails, unsubEmails, history]);

  // Drop stale selection IDs if activeEmails changes
  useEffect(() => {
    setSelectedIds((prev) => {
      if (prev.length === 0) return prev;
      const valid = new Set(activeEmails.map((e) => e.id));
      const next = prev.filter((id) => valid.has(id));
      return next.length === prev.length ? prev : next;
    });
  }, [activeEmails]);

  const showToast = useCallback(
    (
      text: string,
      tone: ToastMessage['tone'],
      options?: { canUndo?: boolean; actionLabel?: string; actionHref?: string }
    ) => {
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
      }
      setToast({
        id: String(Date.now()),
        text,
        tone,
        canUndo: options?.canUndo,
        actionLabel: options?.actionLabel,
        actionHref: options?.actionHref,
      });
      const duration = options?.actionHref ? 5500 : 3200;
      toastTimerRef.current = window.setTimeout(() => {
        setToast(null);
        toastTimerRef.current = null;
      }, duration);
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
    gmailFetchGenRef.current += 1;
    const demoSenders = new Set(
      freshSortedDemo.map((email) => email.senderEmail.toLowerCase())
    );
    setSourceMode('demo');
    setGmailEmail(null);
    setGmailError(null);
    setGmailTotalCount(0);
    setIsLoadingGmail(false);
    setActiveEmails(freshSortedDemo);
    setSavedForLater([]);
    setArchivedEmails([]);
    setUnsubEmails([]);
    setHistory([]);
    setMutedSenders((prev) => prev.filter((addr) => !demoSenders.has(addr)));
    setPendingExit(null);
    setPendingConfirm(null);
    setReplyState(null);
    setFocusedEmailId(null);
    setSelectedIds([]);
    setListSearchQuery('');
    setViewMode('stack');
    showToast('Loaded 12 emails sorted across 3 tiers', 'neutral');
  }, [freshSortedDemo, showToast]);

  const handleTryDemoMode = useCallback(() => {
    if (sourceMode === 'gmail') {
      revokeAndClearToken();
    }
    markPrivacySeen();
    reloadDemoInbox();
  }, [sourceMode, markPrivacySeen, reloadDemoInbox]);

  const handleDisconnectGmail = useCallback(() => {
    gmailFetchGenRef.current += 1;
    revokeAndClearToken();
    setSourceMode('demo');
    setGmailEmail(null);
    setGmailError(null);
    setGmailTotalCount(0);
    setIsLoadingGmail(false);
    setPendingExit(null);
    setPendingConfirm(null);
    setReplyState(null);
    setFocusedEmailId(null);
    setSelectedIds([]);
    setListSearchQuery('');
    const demo = loadDemoState(demoById, freshSortedDemo);
    setActiveEmails(demo.active);
    setSavedForLater(demo.saved);
    setArchivedEmails(demo.archived);
    setUnsubEmails(demo.unsub);
    setHistory(demo.history);
    setViewMode('stack');
    showToast('Disconnected Gmail · Switched to Demo Mode', 'neutral');
  }, [demoById, freshSortedDemo, showToast]);

  const loadGmailInboxWithToken = useCallback(
    async (accessToken: string, closeModalOnSuccess: boolean) => {
      const fetchGen = (gmailFetchGenRef.current += 1);
      setIsLoadingGmail(true);
      setGmailError(null);
      try {
        const [profileEmail, rawMessages] = await Promise.all([
          fetchGmailProfileEmail(accessToken),
          fetchGmailInbox(accessToken, 25),
        ]);
        // Discard results if user disconnected or switched back to Demo Mode mid-fetch
        if (fetchGen !== gmailFetchGenRef.current) return;
        const sortedGmail = defaultPriorityScorer.sortInbox(rawMessages);

        setSourceMode('gmail');
        setGmailEmail(profileEmail);
        setGmailTotalCount(sortedGmail.length);
        setActiveEmails(sortedGmail);
        setSavedForLater([]);
        setArchivedEmails([]);
        setUnsubEmails([]);
        setHistory([]);
        setPendingExit(null);
        setPendingConfirm(null);
        setReplyState(null);
        setFocusedEmailId(null);
        setSelectedIds([]);
        setListSearchQuery('');
        setViewMode('stack');

        if (closeModalOnSuccess) {
          markPrivacySeen();
        }
        showToast(
          sortedGmail.length === 0
            ? 'Connected — your Gmail inbox is empty!'
            : `Loaded ${sortedGmail.length} Gmail ${sortedGmail.length === 1 ? 'message' : 'messages'}`,
          'done'
        );
      } catch (err) {
        if (fetchGen !== gmailFetchGenRef.current) return;
        const message =
          err instanceof Error ? err.message : 'Failed to load Gmail messages.';
        setGmailError(message);
        if (err instanceof GmailAuthError && err.status === 401) {
          revokeAndClearToken();
          setShowPrivacyModal(true);
        }
        showToast(message, 'unsub');
      } finally {
        if (fetchGen === gmailFetchGenRef.current) {
          setIsLoadingGmail(false);
        }
      }
    },
    [markPrivacySeen, showToast]
  );

  const handleConnectGmail = useCallback(async () => {
    setIsConnectingGmail(true);
    setGmailError(null);
    try {
      const accessToken = await requestGmailAccessToken();
      await loadGmailInboxWithToken(accessToken, true);
    } catch (err) {
      const message =
        err instanceof Error
          ? err.message
          : 'Google sign-in failed. Please try again.';
      setGmailError(message);
    } finally {
      setIsConnectingGmail(false);
    }
  }, [loadGmailInboxWithToken]);

  const handleRefreshGmail = useCallback(async () => {
    const token = getInMemoryToken();
    if (!token) {
      setGmailError('Session expired. Please reconnect Gmail.');
      setShowPrivacyModal(true);
      return;
    }
    await loadGmailInboxWithToken(token, false);
  }, [loadGmailInboxWithToken]);

  // Unified batch triage handler (supports Demo Mode + Live Gmail with safe sync toggle)
  const executeBatchAction = useCallback(
    async (
      emails: ScoredEmail[],
      action: Exclude<TriageAction, 'replied'>,
      source: 'single' | 'bulk'
    ) => {
      if (emails.length === 0) return;
      const targetIds = new Set(emails.map((e) => e.id));
      const gmailTargets = emails.filter(
        (e) => e.source === 'gmail' && Boolean(e.gmailId)
      );
      const shouldSyncGmail =
        sourceMode === 'gmail' &&
        syncGmailActions &&
        (action === 'done' || action === 'unsub') &&
        gmailTargets.length > 0;

      // Capture snapshot for clean rollback if Gmail API call fails
      const prevActive = activeEmails;
      const prevArchived = archivedEmails;
      const prevSaved = savedForLater;
      const prevUnsub = unsubEmails;
      const prevMuted = mutedSenders;
      const existingMutedSet = new Set(mutedSenders);
      const addedMutedSenders =
        action === 'unsub'
          ? Array.from(
              new Set(
                emails
                  .map((e) => e.senderEmail.toLowerCase())
                  .filter((addr) => !existingMutedSet.has(addr))
              )
            )
          : [];

      // Optimistic local state update
      setActiveEmails((prev) => prev.filter((item) => !targetIds.has(item.id)));
      setFocusedEmailId((curr) => (curr && targetIds.has(curr) ? null : curr));

      if (action === 'done') {
        setArchivedEmails((prev) => [
          ...emails,
          ...prev.filter((i) => !targetIds.has(i.id)),
        ]);
      } else if (action === 'later') {
        setSavedForLater((prev) => [
          ...emails,
          ...prev.filter((i) => !targetIds.has(i.id)),
        ]);
      } else {
        setUnsubEmails((prev) => [
          ...emails,
          ...prev.filter((i) => !targetIds.has(i.id)),
        ]);
        if (addedMutedSenders.length > 0) {
          setMutedSenders((prev) =>
            Array.from(new Set([...prev, ...addedMutedSenders]))
          );
        }
      }

      if (shouldSyncGmail) {
        const token = getInMemoryToken();
        if (!token) {
          // Roll back cleanly and prompt reconnect
          setActiveEmails(prevActive);
          setArchivedEmails(prevArchived);
          setSavedForLater(prevSaved);
          setUnsubEmails(prevUnsub);
          setMutedSenders(prevMuted);
          setGmailError('Your Gmail session expired. Please reconnect.');
          setShowPrivacyModal(true);
          return;
        }
        try {
          await Promise.all(
            gmailTargets.map((e) => archiveGmailMessage(token, e.gmailId!))
          );
        } catch (err) {
          setActiveEmails(prevActive);
          setArchivedEmails(prevArchived);
          setSavedForLater(prevSaved);
          setUnsubEmails(prevUnsub);
          setMutedSenders(prevMuted);
          const msg =
            err instanceof Error ? err.message : 'Failed to update Gmail label.';
          if (err instanceof GmailAuthError && err.status === 401) {
            setGmailError(msg);
            setShowPrivacyModal(true);
          }
          showToast(msg, 'unsub');
          return;
        }
      }

      setHistory((prev) => [
        {
          id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          emails,
          action,
          timestamp: Date.now(),
          syncedToGmail: shouldSyncGmail,
          ...(addedMutedSenders.length > 0 ? { addedMutedSenders } : {}),
        },
        ...prev,
      ]);

      // Build helpful feedback toast (with safe List-Unsubscribe link when available)
      if (action === 'done') {
        showToast(
          source === 'bulk'
            ? `Archived ${emails.length} ${emails.length === 1 ? 'email' : 'emails'}${
                shouldSyncGmail ? ' in Gmail' : ''
              }`
            : `Archived · ${emails[0].senderName}${shouldSyncGmail ? ' (Gmail)' : ''}`,
          'done',
          { canUndo: true }
        );
      } else if (action === 'later') {
        showToast(
          source === 'bulk'
            ? `Saved ${emails.length} locally for Later`
            : `Saved for Later · ${emails[0].senderName}`,
          'later',
          { canUndo: true }
        );
      } else {
        const unsubLink =
          source === 'single' ? emails[0].unsubscribeUrl : undefined;
        showToast(
          source === 'bulk'
            ? `Muted ${emails.length} ${emails.length === 1 ? 'sender' : 'senders'}`
            : `Muted · ${emails[0].senderName}`,
          'unsub',
          {
            canUndo: true,
            ...(unsubLink ? { actionLabel: 'Unsub link', actionHref: unsubLink } : {}),
          }
        );
      }
    },
    [
      sourceMode,
      syncGmailActions,
      activeEmails,
      archivedEmails,
      savedForLater,
      unsubEmails,
      mutedSenders,
      showToast,
    ]
  );

  const commitSwipe = useCallback(
    (email: ScoredEmail, action: Exclude<TriageAction, 'replied'>) => {
      void executeBatchAction([email], action, 'single');
    },
    [executeBatchAction]
  );

  const handleBulkAction = useCallback(
    (action: Exclude<TriageAction, 'replied'>, targetIds?: string[]) => {
      const ids = targetIds ?? selectedIds;
      if (ids.length === 0) return;
      const selectedSet = new Set(ids);
      const batch = activeEmails.filter((e) => selectedSet.has(e.id));

      const run = () => {
        setSelectedIds([]);
        void executeBatchAction(batch, action, 'bulk');
      };

      // Always ask confirmation before bulk-modifying live Gmail labels
      if (
        sourceMode === 'gmail' &&
        syncGmailActions &&
        (action === 'done' || action === 'unsub') &&
        batch.length > 0
      ) {
        setPendingConfirm({
          title:
            action === 'done'
              ? `Archive ${batch.length} Gmail ${batch.length === 1 ? 'email' : 'emails'}?`
              : `Archive & mute ${batch.length} ${batch.length === 1 ? 'sender' : 'senders'}?`,
          description:
            action === 'done'
              ? 'This removes the INBOX label from these messages in your Gmail account. You can still Undo right afterward.'
              : 'This removes the INBOX label from these messages in Gmail and marks their senders as muted locally in Siftor.',
          confirmLabel: action === 'done' ? 'Archive' : 'Archive & Mute',
          tone: action === 'unsub' ? 'danger' : 'primary',
          onConfirm: () => {
            setPendingConfirm(null);
            run();
          },
        });
        return;
      }

      run();
    },
    [activeEmails, selectedIds, sourceMode, syncGmailActions, executeBatchAction]
  );

  const triggerButtonSwipe = useCallback(
    (action: Exclude<TriageAction, 'replied'>) => {
      const top = stackCards[0];
      if (!top || pendingExit) return;
      setPendingExit({ emailId: top.id, direction: action });
    },
    [stackCards, pendingExit]
  );

  const handleUndo = useCallback(async () => {
    const lastBatch = history[0];
    if (!lastBatch || pendingExit) return;
    const restoredIds = new Set(lastBatch.emails.map((e) => e.id));

    // If archived/unsubbed in live Gmail, re-add INBOX label first
    if (
      lastBatch.syncedToGmail &&
      (lastBatch.action === 'done' || lastBatch.action === 'unsub')
    ) {
      const token = getInMemoryToken();
      if (!token) {
        setGmailError('Your Gmail session expired. Please reconnect to undo.');
        setShowPrivacyModal(true);
        return;
      }
      try {
        await Promise.all(
          lastBatch.emails
            .filter((e) => e.gmailId)
            .map((e) => unarchiveGmailMessage(token, e.gmailId!))
        );
      } catch (err) {
        const msg =
          err instanceof Error ? err.message : 'Failed to move message back to Gmail inbox.';
        showToast(msg, 'unsub');
        return;
      }
    }

    setHistory((prev) => prev.slice(1));
    setArchivedEmails((prev) => prev.filter((i) => !restoredIds.has(i.id)));
    setSavedForLater((prev) => prev.filter((i) => !restoredIds.has(i.id)));
    setUnsubEmails((prev) => prev.filter((i) => !restoredIds.has(i.id)));

    if (lastBatch.addedMutedSenders && lastBatch.addedMutedSenders.length > 0) {
      const undoMutedSet = new Set(lastBatch.addedMutedSenders);
      setMutedSenders((prev) => prev.filter((addr) => !undoMutedSet.has(addr)));
    }

    if (lastBatch.fromSaved) {
      setSavedForLater((prev) => [
        ...lastBatch.emails,
        ...prev.filter((i) => !restoredIds.has(i.id)),
      ]);
      showToast(
        `Restored to Later · ${lastBatch.emails[0].senderName}${
          lastBatch.syncedToGmail ? ' (INBOX)' : ''
        }`,
        'neutral'
      );
      return;
    }

    setActiveEmails((prev) =>
      sortScoredByTierAndTime([
        ...lastBatch.emails,
        ...prev.filter((i) => !restoredIds.has(i.id)),
      ])
    );

    if (lastBatch.emails.length === 1) {
      setFocusedEmailId(lastBatch.emails[0].id);
      showToast(
        `Restored · ${lastBatch.emails[0].senderName}${
          lastBatch.syncedToGmail ? ' to INBOX' : ''
        }`,
        'neutral'
      );
    } else {
      setFocusedEmailId(null);
      showToast(
        `Restored ${lastBatch.emails.length} emails${
          lastBatch.syncedToGmail ? ' to INBOX' : ''
        }`,
        'neutral'
      );
    }
  }, [history, pendingExit, showToast]);

  const performSendReply = useCallback(
    async (email: ScoredEmail, draft: string) => {
      const isLiveSend =
        sourceMode === 'gmail' && syncGmailActions && Boolean(email.gmailId);

      if (isLiveSend) {
        const token = getInMemoryToken();
        if (!token) {
          setGmailError('Your Gmail session expired. Please reconnect.');
          setShowPrivacyModal(true);
          return;
        }
        try {
          await sendGmailReplyMessage(token, {
            to: email.senderEmail,
            subject: email.subject,
            body: draft,
            threadId: email.threadId,
          });
          await archiveGmailMessage(token, email.gmailId!);
        } catch (err) {
          const msg =
            err instanceof Error ? err.message : 'Failed to send reply via Gmail.';
          showToast(msg, 'unsub');
          return;
        }
      }

      setReplyState(null);
      setActiveEmails((prev) => prev.filter((item) => item.id !== email.id));
      setFocusedEmailId((curr) => (curr === email.id ? null : curr));
      setArchivedEmails((prev) => [email, ...prev.filter((i) => i.id !== email.id)]);
      setHistory((prev) => [
        {
          id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          emails: [email],
          action: 'replied',
          timestamp: Date.now(),
          replyPreview: draft,
          syncedToGmail: isLiveSend,
        },
        ...prev,
      ]);
      showToast(
        isLiveSend
          ? `Sent via Gmail to ${email.senderName}`
          : `Reply sent to ${email.senderName}`,
        'done',
        { canUndo: !isLiveSend }
      );
    },
    [sourceMode, syncGmailActions, showToast]
  );

  const handleSendReply = useCallback(
    (email: ScoredEmail, draft: string) => {
      const isLiveSend =
        sourceMode === 'gmail' && syncGmailActions && Boolean(email.gmailId);

      if (isLiveSend) {
        setPendingConfirm({
          title: `Send reply to ${email.senderName}?`,
          description: `Siftor will send this email through your Gmail account (${email.senderEmail}) and archive the original message.`,
          confirmLabel: 'Send Reply',
          tone: 'primary',
          onConfirm: () => {
            setPendingConfirm(null);
            void performSendReply(email, draft);
          },
        });
        return;
      }

      void performSendReply(email, draft);
    },
    [sourceMode, syncGmailActions, performSendReply]
  );

  const handleMoveSavedToStack = useCallback(
    (email: ScoredEmail) => {
      setSavedForLater((prev) => prev.filter((i) => i.id !== email.id));
      setActiveEmails((prev) =>
        sortScoredByTierAndTime([email, ...prev.filter((i) => i.id !== email.id)])
      );
      setFocusedEmailId(email.id);
      setViewMode('stack');
      showToast(`Moved to Stack · ${email.senderName}`, 'neutral');
    },
    [showToast]
  );

  const handleArchiveSaved = useCallback(
    async (email: ScoredEmail) => {
      const shouldSyncGmail =
        sourceMode === 'gmail' && syncGmailActions && Boolean(email.gmailId);

      if (shouldSyncGmail) {
        const token = getInMemoryToken();
        if (!token) {
          setGmailError('Your Gmail session expired. Please reconnect.');
          setShowPrivacyModal(true);
          return;
        }
        try {
          await archiveGmailMessage(token, email.gmailId!);
        } catch (err) {
          const msg =
            err instanceof Error ? err.message : 'Failed to archive message in Gmail.';
          showToast(msg, 'unsub');
          return;
        }
      }

      setSavedForLater((prev) => prev.filter((i) => i.id !== email.id));
      setArchivedEmails((prev) => [email, ...prev.filter((i) => i.id !== email.id)]);
      setHistory((prev) => [
        {
          id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          emails: [email],
          action: 'done',
          timestamp: Date.now(),
          syncedToGmail: shouldSyncGmail,
          fromSaved: true,
        },
        ...prev,
      ]);
      showToast(
        `Archived · ${email.senderName}${shouldSyncGmail ? ' (Gmail)' : ''}`,
        'done',
        { canUndo: true }
      );
    },
    [sourceMode, syncGmailActions, showToast]
  );

  const handleOpenInStack = useCallback((email: ScoredEmail) => {
    setSelectedIds([]);
    setFocusedEmailId(email.id);
    setViewMode('stack');
  }, []);

  const handleToggleSelect = useCallback((id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  }, []);

  const handleSetSelectedIds = useCallback((ids: string[]) => {
    setSelectedIds(ids);
  }, []);

  const switchView = useCallback((next: ViewMode) => {
    haptics.tap();
    if (next !== 'list') {
      setSelectedIds([]);
    }
    setViewMode(next);
  }, []);

  // Desktop keyboard triage shortcuts (ignored inside inputs or overlays)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (showPrivacyModal || replyState || pendingConfirm) return;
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
          void handleUndo();
        }
        return;
      }

      if (viewMode !== 'stack' || stackCards.length === 0) return;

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
        setReplyState({ email: stackCards[0], autoRecord: false });
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    showPrivacyModal,
    replyState,
    pendingConfirm,
    viewMode,
    stackCards,
    history.length,
    handleUndo,
    triggerButtonSwipe,
  ]);

  const activeEmail = stackCards[0] ?? null;
  const totalEmails =
    sourceMode === 'gmail' ? Math.max(gmailTotalCount, activeEmails.length) : freshSortedDemo.length;
  const emailsCleared = archivedEmails.length + unsubEmails.length;
  const newslettersMuted = unsubEmails.length;
  const estimatedMinutesSaved =
    emailsCleared === 0
      ? 0
      : Math.max(1, Math.round((emailsCleared * 28 + newslettersMuted * 45) / 60));
  const progressPct =
    totalEmails === 0
      ? 100
      : Math.round(((totalEmails - activeEmails.length) / totalEmails) * 100);

  const tierCounts = useMemo(
    () => ({
      t1: activeEmails.filter((e) => e.priority.tier === 1).length,
      t2: activeEmails.filter((e) => e.priority.tier === 2).length,
      t3: activeEmails.filter((e) => e.priority.tier === 3).length,
    }),
    [activeEmails]
  );

  const showBulkBar = viewMode === 'list' && selectedIds.length > 0;

  return (
    <div className="flex min-h-dvh flex-col bg-[#F3F0E8] text-[#181715] transition-colors duration-200 dark:bg-[#1C1A17] dark:text-[#F3F0E8]">
      {/* Architectural Editorial Top App Bar */}
      <header className="sticky top-0 z-30 border-b border-[#DCD7CB] bg-[#F3F0E8]/92 backdrop-blur-md dark:border-[#38332D] dark:bg-[#1C1A17]/92">
        <div className="mx-auto max-w-6xl px-3 sm:px-6">
          {/* Primary bar row (single row on sm+, top row on narrow mobile) */}
          <div className="flex h-13 items-center justify-between gap-4 sm:h-14">
            {/* Editorial Serif Wordmark + Uppercase Monospace Counter */}
            <div className="flex min-w-0 items-baseline gap-2.5">
              <h1 className="font-serif text-[26px] leading-none tracking-[-0.01em] text-[#181715] whitespace-nowrap shrink-0 dark:text-[#F3F0E8]">
                Siftor
              </h1>
              <span className="font-mono text-[11px] font-medium uppercase tracking-[0.08em] tabular-nums text-[#6B6860] whitespace-nowrap shrink-0 dark:text-[#9C968B]">
                {isLoadingGmail ? '...' : `${activeEmails.length} left`}
              </span>
            </div>

            {/* Segmented Stack / List toggle — inline on sm+ */}
            <div
              role="tablist"
              aria-label="Inbox view mode"
              className="hidden items-center rounded-lg border border-[#DCD7CB] bg-[#FAF8F3] p-0.5 sm:flex dark:border-[#38332D] dark:bg-[#25221E]"
            >
              <button
                type="button"
                role="tab"
                aria-selected={viewMode === 'stack'}
                onClick={() => switchView('stack')}
                className={`inline-flex h-7.5 items-center gap-1.5 rounded-md px-3 font-mono text-[10.5px] font-semibold uppercase tracking-[0.08em] whitespace-nowrap shrink-0 transition-colors ${
                  viewMode === 'stack'
                    ? 'bg-[#E05A2B] text-[#FAF8F3]'
                    : 'text-[#6B6860] hover:text-[#181715] dark:text-[#9C968B] dark:hover:text-[#F3F0E8]'
                }`}
              >
                <Layers className="h-3 w-3" />
                <span>Stack</span>
              </button>

              <button
                type="button"
                role="tab"
                aria-selected={viewMode === 'list'}
                onClick={() => switchView('list')}
                className={`inline-flex h-7.5 items-center gap-1.5 rounded-md px-3 font-mono text-[10.5px] font-semibold uppercase tracking-[0.08em] whitespace-nowrap shrink-0 transition-colors ${
                  viewMode === 'list'
                    ? 'bg-[#E05A2B] text-[#FAF8F3]'
                    : 'text-[#6B6860] hover:text-[#181715] dark:text-[#9C968B] dark:hover:text-[#F3F0E8]'
                }`}
              >
                <List className="h-3 w-3" />
                <span>List</span>
              </button>
            </div>

            {/* Secondary actions: Later, Gmail (sm+), Theme, Privacy */}
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => switchView(viewMode === 'saved' ? 'stack' : 'saved')}
                aria-label={`Saved for Later (${savedForLater.length})`}
                title="Saved for Later"
                className={`inline-flex h-9 items-center gap-1.5 rounded-lg border px-2.5 font-mono text-[10.5px] font-semibold uppercase tracking-[0.08em] whitespace-nowrap shrink-0 transition-colors ${
                  viewMode === 'saved'
                    ? 'border-[#A46D1B]/45 bg-[#A46D1B]/12 text-[#865812] dark:border-[#DCA852]/45 dark:bg-[#DCA852]/14 dark:text-[#DCA852]'
                    : 'border-[#DCD7CB] bg-[#FAF8F3] text-[#6B6860] hover:border-[#181715]/40 hover:text-[#181715] dark:border-[#38332D] dark:bg-[#25221E] dark:text-[#9C968B] dark:hover:border-[#9C968B]/60 dark:hover:text-[#F3F0E8]'
                }`}
              >
                <Clock className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Later</span>
                {savedForLater.length > 0 && (
                  <span className="tabular-nums text-[#A46D1B] dark:text-[#DCA852]">
                    {savedForLater.length}
                  </span>
                )}
              </button>

              <button
                type="button"
                onClick={() => {
                  haptics.tap();
                  setShowPrivacyModal(true);
                }}
                className={`hidden h-9 items-center gap-1.5 rounded-lg border px-2.5 font-mono text-[10.5px] font-semibold uppercase tracking-[0.08em] whitespace-nowrap shrink-0 transition-colors md:inline-flex ${
                  sourceMode === 'gmail'
                    ? 'border-[#2E6F4E]/40 bg-[#2E6F4E]/10 text-[#245A3F] hover:bg-[#2E6F4E]/16 dark:border-[#78C097]/35 dark:bg-[#78C097]/12 dark:text-[#8FD1AA]'
                    : 'border-[#DCD7CB] bg-[#FAF8F3] text-[#181715] hover:border-[#E05A2B] hover:text-[#E05A2B] dark:border-[#38332D] dark:bg-[#25221E] dark:text-[#F3F0E8] dark:hover:border-[#E05A2B] dark:hover:text-[#E05A2B]'
                }`}
              >
                <Mail className="h-3.5 w-3.5" />
                <span>{sourceMode === 'gmail' ? 'Gmail' : 'Connect Gmail'}</span>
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
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[#DCD7CB] bg-[#FAF8F3] text-[#6B6860] transition-colors hover:border-[#181715]/40 hover:text-[#181715] dark:border-[#38332D] dark:bg-[#25221E] dark:text-[#9C968B] dark:hover:border-[#9C968B]/60 dark:hover:text-[#F3F0E8]"
              >
                {theme === 'dark' ? (
                  <Sun className="h-4 w-4" />
                ) : (
                  <Moon className="h-4 w-4" />
                )}
              </button>

              <button
                type="button"
                onClick={() => {
                  haptics.tap();
                  setShowPrivacyModal(true);
                }}
                aria-label="Open Zero-Server Privacy and Gmail settings"
                title="Privacy & Gmail"
                className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border transition-colors ${
                  sourceMode === 'gmail'
                    ? 'border-[#2E6F4E]/45 bg-[#2E6F4E]/10 text-[#245A3F] dark:border-[#78C097]/40 dark:bg-[#78C097]/12 dark:text-[#8FD1AA]'
                    : 'border-[#DCD7CB] bg-[#FAF8F3] text-[#6B6860] hover:border-[#E05A2B] hover:text-[#E05A2B] dark:border-[#38332D] dark:bg-[#25221E] dark:text-[#9C968B] dark:hover:border-[#E05A2B] dark:hover:text-[#E05A2B]'
                }`}
              >
                <ShieldCheck className="h-4 w-4" />
              </button>
            </div>
          </div>

          {/* Mobile-only second row: uncrowded full-width Stack | List toggle */}
          <div className="flex border-t border-[#DCD7CB]/70 py-2 sm:hidden dark:border-[#38332D]/70">
            <div
              role="tablist"
              aria-label="Inbox view mode"
              className="grid w-full grid-cols-2 rounded-lg border border-[#DCD7CB] bg-[#FAF8F3] p-0.5 dark:border-[#38332D] dark:bg-[#25221E]"
            >
              <button
                type="button"
                role="tab"
                aria-selected={viewMode === 'stack'}
                onClick={() => switchView('stack')}
                className={`inline-flex h-8 items-center justify-center gap-1.5 rounded-md px-3 font-mono text-[10.5px] font-semibold uppercase tracking-[0.08em] whitespace-nowrap transition-colors ${
                  viewMode === 'stack'
                    ? 'bg-[#E05A2B] text-[#FAF8F3]'
                    : 'text-[#6B6860] hover:text-[#181715] dark:text-[#9C968B] dark:hover:text-[#F3F0E8]'
                }`}
              >
                <Layers className="h-3 w-3" />
                <span>Stack</span>
              </button>

              <button
                type="button"
                role="tab"
                aria-selected={viewMode === 'list'}
                onClick={() => switchView('list')}
                className={`inline-flex h-8 items-center justify-center gap-1.5 rounded-md px-3 font-mono text-[10.5px] font-semibold uppercase tracking-[0.08em] whitespace-nowrap transition-colors ${
                  viewMode === 'list'
                    ? 'bg-[#E05A2B] text-[#FAF8F3]'
                    : 'text-[#6B6860] hover:text-[#181715] dark:text-[#9C968B] dark:hover:text-[#F3F0E8]'
                }`}
              >
                <List className="h-3 w-3" />
                <span>List</span>
              </button>
            </div>
          </div>
        </div>
      </header>

      {/* Main Responsive Stage */}
      <main
        className={`mx-auto flex w-full max-w-6xl flex-1 flex-col px-4 py-5 pb-safe sm:px-6 lg:grid lg:gap-8 lg:py-8 ${
          viewMode === 'list'
            ? 'justify-start lg:grid-cols-[minmax(0,260px)_minmax(0,1fr)_minmax(0,240px)] lg:items-start'
            : 'justify-center lg:grid-cols-[minmax(0,1fr)_440px_minmax(0,1fr)] lg:items-center'
        }`}
      >
        {/* Left Rail (Desktop only): 3-Tier On-Device Sorting Overview */}
        <aside className="hidden lg:sticky lg:top-22 lg:flex lg:flex-col lg:gap-5">
          <div className="rounded-xl border border-[#DCD7CB] bg-[#FAF8F3] p-5 dark:border-[#38332D] dark:bg-[#25221E]">
            <h2 className="font-mono text-[11px] font-semibold uppercase tracking-[0.08em] text-[#181715] dark:text-[#F3F0E8]">
              3-Tier Priority Sort
            </h2>
            <p className="mt-1.5 font-sans text-xs leading-relaxed text-[#6B6860] dark:text-[#9C968B]">
              {sourceMode === 'gmail'
                ? syncGmailActions
                  ? `Connected to ${gmailEmail ?? 'Gmail'} · live sync on.`
                  : `Connected to ${gmailEmail ?? 'Gmail'} · safe dry-run.`
                : 'Demo Mode · scored locally with zero network calls.'}
            </p>

            <dl className="mt-4 space-y-2.5 border-t border-[#DCD7CB] pt-3.5 font-mono text-[11px] uppercase tracking-[0.06em] dark:border-[#38332D]">
              <div className="flex items-center justify-between gap-2">
                <dt className="truncate text-[#181715] dark:text-[#F3F0E8]">
                  01 · Priority
                </dt>
                <dd className="font-semibold tabular-nums text-[#2E6F4E] dark:text-[#78C097]">
                  {tierCounts.t1}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-2">
                <dt className="truncate text-[#181715] dark:text-[#F3F0E8]">
                  02 · General
                </dt>
                <dd className="font-semibold tabular-nums text-[#6B6860] dark:text-[#B5AFA4]">
                  {tierCounts.t2}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-2">
                <dt className="truncate text-[#181715] dark:text-[#F3F0E8]">
                  03 · Low Priority
                </dt>
                <dd className="font-semibold tabular-nums text-[#6B6860] dark:text-[#9C968B]">
                  {tierCounts.t3}
                </dd>
              </div>
            </dl>

            {viewMode === 'stack' && activeEmail && (
              <div className="mt-4 border-t border-[#DCD7CB] pt-3.5 dark:border-[#38332D]">
                <div className="flex items-center justify-between font-mono text-[10.5px] uppercase tracking-[0.08em]">
                  <span className="text-[#6B6860] dark:text-[#9C968B]">
                    Current card
                  </span>
                  <span className="font-semibold tabular-nums text-[#E05A2B]">
                    Tier {activeEmail.priority.tier}
                  </span>
                </div>
                <ul className="mt-2 space-y-1.5 font-sans text-xs text-[#6B6860] dark:text-[#9C968B]">
                  {activeEmail.priority.reasons.map((reason, idx) => (
                    <li key={idx} className="truncate">
                      — {reason}
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {viewMode === 'stack' && stackCards.length > 1 && (
              <div className="mt-4 border-t border-[#DCD7CB] pt-3.5 dark:border-[#38332D]">
                <p className="mb-2.5 font-mono text-[10.5px] font-medium uppercase tracking-[0.08em] text-[#6B6860] dark:text-[#9C968B]">
                  Up next
                </p>
                <ul className="space-y-2">
                  {stackCards.slice(1, 5).map((item) => (
                    <li key={item.id}>
                      <button
                        type="button"
                        onClick={() => handleOpenInStack(item)}
                        className="flex w-full items-center gap-2.5 rounded-lg p-1 -m-1 text-left transition-colors hover:bg-[#F3F0E8] dark:hover:bg-[#1C1A17]"
                      >
                        <span
                          className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md border border-black/10 font-mono text-[10px] font-semibold text-[#FAF8F3] dark:border-white/10"
                          style={{ backgroundColor: item.avatarColor }}
                        >
                          {item.avatarInitials}
                        </span>
                        <div className="min-w-0 flex-1">
                          <p className="truncate font-sans text-xs font-semibold text-[#181715] dark:text-[#F3F0E8]">
                            {item.senderName}
                          </p>
                          <p className="truncate font-mono text-[10px] uppercase tracking-[0.06em] text-[#6B6860] dark:text-[#9C968B]">
                            T{item.priority.tier} · {item.priority.label}
                          </p>
                        </div>
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        </aside>

        {/* Center Focal Anchor: Loading / Card Stack / List View / Saved / Inbox Zero */}
        <section className="flex w-full flex-col items-center justify-center">
          {isLoadingGmail ? (
            <div className="mx-auto flex w-full max-w-[440px] flex-col items-center justify-center rounded-xl border border-[#DCD7CB] bg-[#FAF8F3] px-6 py-16 text-center dark:border-[#38332D] dark:bg-[#25221E]">
              <Loader2 className="h-7 w-7 animate-spin text-[#E05A2B]" />
              <p className="mt-4 font-serif text-2xl text-[#181715] dark:text-[#F3F0E8]">
                Loading your Gmail inbox...
              </p>
              <p className="mt-1 font-sans text-xs text-[#6B6860] dark:text-[#9C968B]">
                Fetching the latest 25 messages and sorting locally on your device.
              </p>
            </div>
          ) : viewMode === 'saved' ? (
            <SavedLaterView
              items={savedForLater}
              onMoveToStack={handleMoveSavedToStack}
              onArchive={handleArchiveSaved}
              onBackToStack={() => switchView('stack')}
            />
          ) : activeEmails.length === 0 ? (
            <InboxZeroView
              sourceMode={sourceMode}
              emailsCleared={emailsCleared}
              newslettersMuted={newslettersMuted}
              estimatedMinutesSaved={estimatedMinutesSaved}
              savedCount={savedForLater.length}
              onReloadDemo={reloadDemoInbox}
              onRefreshGmail={handleRefreshGmail}
              onOpenSaved={() => switchView('saved')}
            />
          ) : viewMode === 'list' ? (
            <ListView
              emails={activeEmails}
              searchQuery={listSearchQuery}
              onSearchQueryChange={setListSearchQuery}
              selectedIds={selectedIds}
              onToggleSelect={handleToggleSelect}
              onSetSelectedIds={handleSetSelectedIds}
              onClearSelection={() => setSelectedIds([])}
              onOpenInStack={handleOpenInStack}
              onBulkAction={handleBulkAction}
            />
          ) : (
            <>
              <SwipeCardDeck
                cards={stackCards}
                pendingExit={pendingExit}
                onSwipeCommit={commitSwipe}
                onClearPendingExit={() => setPendingExit(null)}
              />

              <BottomActionBar
                canUndo={history.length > 0 && !pendingExit}
                hasActiveCard={Boolean(activeEmail)}
                onUndo={() => {
                  void handleUndo();
                }}
                onAction={triggerButtonSwipe}
                onOpenVoiceReply={(autoRecord) => {
                  if (!activeEmail) return;
                  setReplyState({ email: activeEmail, autoRecord });
                }}
              />
            </>
          )}
        </section>

        {/* Right Rail (Desktop only): Triage progress & keyboard shortcuts */}
        <aside className="hidden lg:sticky lg:top-22 lg:flex lg:flex-col lg:gap-5">
          <div className="rounded-xl border border-[#DCD7CB] bg-[#FAF8F3] p-5 dark:border-[#38332D] dark:bg-[#25221E]">
            <div className="flex items-baseline justify-between">
              <h2 className="font-mono text-[11px] font-semibold uppercase tracking-[0.08em] text-[#181715] dark:text-[#F3F0E8]">
                Session Progress
              </h2>
              <span className="font-mono text-[11px] font-semibold tabular-nums text-[#E05A2B]">
                {progressPct}%
              </span>
            </div>

            <div className="mt-2.5 h-1 w-full overflow-hidden bg-[#DCD7CB] dark:bg-[#38332D]">
              <div
                className="h-full bg-[#E05A2B] transition-all duration-300"
                style={{ width: `${progressPct}%` }}
              />
            </div>

            <dl className="mt-4 grid grid-cols-3 divide-x divide-[#DCD7CB] border-t border-[#DCD7CB] pt-3.5 text-center dark:divide-[#38332D] dark:border-[#38332D]">
              <div>
                <dd className="font-serif text-2xl leading-none tabular-nums text-[#2E6F4E] dark:text-[#78C097]">
                  {archivedEmails.length}
                </dd>
                <dt className="mt-1.5 font-mono text-[10px] uppercase tracking-[0.08em] text-[#6B6860] dark:text-[#9C968B]">
                  Done
                </dt>
              </div>
              <div>
                <dd className="font-serif text-2xl leading-none tabular-nums text-[#9C6A1A] dark:text-[#DCA852]">
                  {savedForLater.length}
                </dd>
                <dt className="mt-1.5 font-mono text-[10px] uppercase tracking-[0.08em] text-[#6B6860] dark:text-[#9C968B]">
                  Later
                </dt>
              </div>
              <div>
                <dd className="font-serif text-2xl leading-none tabular-nums text-[#9E3424] dark:text-[#E07868]">
                  {unsubEmails.length}
                </dd>
                <dt className="mt-1.5 font-mono text-[10px] uppercase tracking-[0.08em] text-[#6B6860] dark:text-[#9C968B]">
                  Muted
                </dt>
              </div>
            </dl>
          </div>

          <div className="rounded-xl border border-[#DCD7CB] bg-[#FAF8F3] p-5 dark:border-[#38332D] dark:bg-[#25221E]">
            <h2 className="font-mono text-[11px] font-semibold uppercase tracking-[0.08em] text-[#181715] dark:text-[#F3F0E8]">
              Quick Keys
            </h2>
            <ul className="mt-3 space-y-2.5 font-sans text-xs text-[#6B6860] dark:text-[#9C968B]">
              <li className="flex items-center justify-between">
                <span className="inline-flex items-center gap-2">
                  <Check className="h-3.5 w-3.5 text-[#2E6F4E] dark:text-[#78C097]" />
                  Archive (Done)
                </span>
                <kbd className="rounded border border-[#DCD7CB] bg-[#F3F0E8] px-1.5 py-0.5 font-mono text-[10px] text-[#181715] dark:border-[#38332D] dark:bg-[#1C1A17] dark:text-[#F3F0E8]">
                  →
                </kbd>
              </li>
              <li className="flex items-center justify-between">
                <span className="inline-flex items-center gap-2">
                  <Clock className="h-3.5 w-3.5 text-[#9C6A1A] dark:text-[#DCA852]" />
                  Save for Later
                </span>
                <kbd className="rounded border border-[#DCD7CB] bg-[#F3F0E8] px-1.5 py-0.5 font-mono text-[10px] text-[#181715] dark:border-[#38332D] dark:bg-[#1C1A17] dark:text-[#F3F0E8]">
                  ←
                </kbd>
              </li>
              <li className="flex items-center justify-between">
                <span className="inline-flex items-center gap-2">
                  <Ban className="h-3.5 w-3.5 text-[#9E3424] dark:text-[#E07868]" />
                  Unsubscribe
                </span>
                <kbd className="rounded border border-[#DCD7CB] bg-[#F3F0E8] px-1.5 py-0.5 font-mono text-[10px] text-[#181715] dark:border-[#38332D] dark:bg-[#1C1A17] dark:text-[#F3F0E8]">
                  ↓
                </kbd>
              </li>
              <li className="flex items-center justify-between">
                <span className="inline-flex items-center gap-2">
                  <Mic className="h-3.5 w-3.5 text-[#E05A2B]" />
                  Voice Reply
                </span>
                <kbd className="rounded border border-[#DCD7CB] bg-[#F3F0E8] px-1.5 py-0.5 font-mono text-[10px] text-[#181715] dark:border-[#38332D] dark:bg-[#1C1A17] dark:text-[#F3F0E8]">
                  R
                </kbd>
              </li>
              <li className="flex items-center justify-between">
                <span className="inline-flex items-center gap-2">
                  <RotateCcw className="h-3.5 w-3.5 text-[#6B6860] dark:text-[#9C968B]" />
                  Undo
                </span>
                <kbd className="rounded border border-[#DCD7CB] bg-[#F3F0E8] px-1.5 py-0.5 font-mono text-[10px] text-[#181715] dark:border-[#38332D] dark:bg-[#1C1A17] dark:text-[#F3F0E8]">
                  Z
                </kbd>
              </li>
            </ul>
          </div>
        </aside>
      </main>

      {/* Non-blocking Toast (with Undo and optional safe List-Unsubscribe link) */}
      <Toast
        toast={toast}
        elevated={showBulkBar}
        onUndo={
          history.length > 0
            ? () => {
                void handleUndo();
              }
            : undefined
        }
      />

      {/* First-Launch / Settings Zero-Server Privacy + Gmail Connect Card */}
      {showPrivacyModal && (
        <PrivacyTrustCard
          isFirstLaunch={!hasSeenPrivacy}
          sourceMode={sourceMode}
          gmailEmail={gmailEmail}
          gmailError={gmailError}
          isConnectingGmail={isConnectingGmail}
          isLoadingGmail={isLoadingGmail}
          syncGmailActions={syncGmailActions}
          mutedCount={mutedSenders.length}
          onToggleSyncGmailActions={() => setSyncGmailActions((prev) => !prev)}
          onConnectGmail={() => {
            void handleConnectGmail();
          }}
          onDisconnectGmail={handleDisconnectGmail}
          onRefreshGmail={() => {
            void handleRefreshGmail();
          }}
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

      {/* Confirmation dialog for live Gmail bulk actions and live sends */}
      {pendingConfirm && (
        <ConfirmDialog
          title={pendingConfirm.title}
          description={pendingConfirm.description}
          confirmLabel={pendingConfirm.confirmLabel}
          tone={pendingConfirm.tone}
          onConfirm={pendingConfirm.onConfirm}
          onCancel={() => setPendingConfirm(null)}
        />
      )}
    </div>
  );
}
