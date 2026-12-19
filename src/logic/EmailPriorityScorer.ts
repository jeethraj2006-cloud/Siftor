import type { EmailItem, PriorityLabel, PriorityResult, PriorityTone, ScoredEmail } from '../types';

const AUTOMATED_SENDER_TOKENS = [
  'noreply',
  'no-reply',
  'donotreply',
  'do-not-reply',
  'newsletter',
  'updates',
  'notifications',
  'notification',
  'digest',
  'promo',
  'promotions',
  'deals',
  'offers',
  'alerts',
  'billing',
] as const;

const URGENT_SUBJECT_TOKENS = [
  'urgent',
  'verification code',
  'login code',
  'one-time code',
  'security alert',
  'alert:',
  'expiring',
  'action required',
  'asap',
  'today',
  'reminder',
  'gate',
  'boarding',
  'check-in',
] as const;

/**
 * Pure on-device Human-First priority scorer.
 * Runs 100% locally with zero network calls.
 */
export class EmailPriorityScorer {
  private static readonly BASE_SCORE = 50;

  public score(email: EmailItem): PriorityResult {
    let score = EmailPriorityScorer.BASE_SCORE;
    const reasons: string[] = [];
    const normalizedAddress = email.senderEmail.toLowerCase();
    const normalizedSubject = email.subject.toLowerCase();

    const matchedAutomatedToken = AUTOMATED_SENDER_TOKENS.find((token) =>
      normalizedAddress.includes(token)
    );
    const matchedUrgentToken = URGENT_SUBJECT_TOKENS.find((token) =>
      normalizedSubject.includes(token)
    );

    // Human signals push conversations to the top of the deck.
    if (email.isKnownContact) {
      score += 32;
      reasons.push('Known contact (+32)');
    }

    if (email.hasRepliedBefore) {
      score += 24;
      reasons.push('Previous reply thread (+24)');
    }

    if (email.isTimeSensitive || matchedUrgentToken) {
      score += 20;
      reasons.push('Time-sensitive details (+20)');
    }

    // Automated & bulk marketing signals sink toward the bottom.
    if (email.hasUnsubscribeHeader) {
      score -= 34;
      reasons.push('Unsubscribe header detected (-34)');
    }

    if (matchedAutomatedToken) {
      score -= 26;
      reasons.push(`Sender matches "${matchedAutomatedToken}" (-26)`);
    }

    const clampedScore = Math.max(0, Math.min(100, score));
    const { label, tone } = this.classify(email, matchedAutomatedToken, matchedUrgentToken);

    if (reasons.length === 0) {
      reasons.push('Standard personal inbox message');
    }

    return {
      score: clampedScore,
      label,
      tone,
      reasons,
    };
  }

  public sortInbox(emails: EmailItem[]): ScoredEmail[] {
    return emails
      .map((email) => ({
        ...email,
        priority: this.score(email),
      }))
      .sort((a, b) => b.priority.score - a.priority.score);
  }

  private classify(
    email: EmailItem,
    matchedAutomatedToken: string | undefined,
    matchedUrgentToken: string | undefined
  ): { label: PriorityLabel; tone: PriorityTone } {
    if (email.hasRepliedBefore) {
      return { label: 'Replied Before', tone: 'replied' };
    }

    if (email.isKnownContact) {
      return {
        label: email.isTimeSensitive || matchedUrgentToken ? 'Urgent' : 'Direct Message',
        tone: email.isTimeSensitive || matchedUrgentToken ? 'urgent' : 'human',
      };
    }

    if (email.isTimeSensitive || matchedUrgentToken) {
      return { label: 'Urgent', tone: 'urgent' };
    }

    if (email.hasUnsubscribeHeader) {
      const looksLikeNewsletter =
        email.senderEmail.toLowerCase().includes('newsletter') ||
        email.senderEmail.toLowerCase().includes('digest') ||
        email.subject.toLowerCase().includes('weekly') ||
        email.subject.toLowerCase().includes('issue #') ||
        email.subject.toLowerCase().includes('dispatch');

      return {
        label: looksLikeNewsletter || !matchedAutomatedToken ? 'Newsletter' : 'Automated',
        tone: looksLikeNewsletter || !matchedAutomatedToken ? 'newsletter' : 'automated',
      };
    }

    if (matchedAutomatedToken) {
      return { label: 'Automated', tone: 'automated' };
    }

    return { label: 'Direct Message', tone: 'human' };
  }
}

export const defaultPriorityScorer = new EmailPriorityScorer();
