export type PriorityLabel =
  | 'Direct Message'
  | 'Replied Before'
  | 'Urgent'
  | 'Newsletter'
  | 'Automated';

export type PriorityTone = 'human' | 'replied' | 'urgent' | 'newsletter' | 'automated';

export type TriageAction = 'done' | 'later' | 'unsub' | 'replied';

export type ViewMode = 'stack' | 'saved';

export interface EmailItem {
  id: string;
  senderName: string;
  senderEmail: string;
  avatarInitials: string;
  avatarColor: string;
  timestamp: string;
  subject: string;
  body: string;
  isKnownContact: boolean;
  hasRepliedBefore: boolean;
  hasUnsubscribeHeader: boolean;
  isTimeSensitive?: boolean;
  suggestedVoiceNote: string;
}

export interface PriorityResult {
  score: number;
  label: PriorityLabel;
  tone: PriorityTone;
  reasons: string[];
}

export interface ScoredEmail extends EmailItem {
  priority: PriorityResult;
}

export interface HistoryEntry {
  email: ScoredEmail;
  action: TriageAction;
  previousIndex: number;
  timestamp: number;
  replyPreview?: string;
}

export interface ToastMessage {
  id: string;
  text: string;
  tone: 'neutral' | 'done' | 'later' | 'unsub';
  canUndo?: boolean;
}
