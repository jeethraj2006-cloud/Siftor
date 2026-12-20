export type PriorityTier = 1 | 2 | 3;

export type PriorityTierName = 'Priority' | 'General' | 'Low Priority';

export type PriorityLabel =
  | 'Direct Message'
  | 'Replied Before'
  | 'Urgent'
  | 'Important'
  | 'General'
  | 'Newsletter'
  | 'Promo';

export type PriorityTone =
  | 'human'
  | 'replied'
  | 'urgent'
  | 'important'
  | 'general'
  | 'newsletter'
  | 'promo';

export type TriageAction = 'done' | 'later' | 'unsub' | 'replied';

export type ViewMode = 'stack' | 'list' | 'saved';

export type DataSourceMode = 'demo' | 'gmail';

export interface EmailItem {
  id: string;
  senderName: string;
  senderEmail: string;
  avatarInitials: string;
  avatarColor: string;
  timestamp: string;
  receivedAt: number; // Epoch ms for newest-first sorting within each tier
  subject: string;
  body: string;
  bodyHtml?: string;
  isKnownContact: boolean;
  hasRepliedBefore: boolean;
  hasUnsubscribeHeader: boolean;
  hasBulkHeader?: boolean;
  isTimeSensitive?: boolean;
  suggestedVoiceNote: string;
  // Optional fields populated for live Gmail messages
  source?: DataSourceMode;
  gmailId?: string;
  threadId?: string;
  unsubscribeUrl?: string;
}

export interface PriorityResult {
  tier: PriorityTier;
  tierName: PriorityTierName;
  score: number;
  label: PriorityLabel;
  tone: PriorityTone;
  reasons: string[];
}

export interface ScoredEmail extends EmailItem {
  priority: PriorityResult;
}

export interface HistoryBatch {
  id: string;
  emails: ScoredEmail[];
  action: TriageAction;
  timestamp: number;
  replyPreview?: string;
  syncedToGmail?: boolean;
  fromSaved?: boolean;
  addedMutedSenders?: string[];
}

export interface ToastMessage {
  id: string;
  text: string;
  tone: 'neutral' | 'done' | 'later' | 'unsub';
  canUndo?: boolean;
  actionLabel?: string;
  actionHref?: string;
}
