import type {
  EmailItem,
  PriorityLabel,
  PriorityResult,
  PriorityTier,
  PriorityTierName,
  PriorityTone,
  ScoredEmail,
} from '../types';

const URGENT_KEYWORDS = [
  'otp',
  'verification code',
  'login code',
  'one-time code',
  'password reset',
  'bank alert',
  'security alert',
  'delayed',
  'urgent',
] as const;

const IMPORTANT_TRANSACTIONAL_KEYWORDS = [
  'flight',
  'boarding pass',
  'confirmation',
  'receipt',
  'appointment',
  'invoice',
  'check-in',
  'itinerary',
] as const;

const LOW_PRIORITY_SENDER_TOKENS = [
  'noreply',
  'no-reply',
  'updates',
  'notifications',
  'newsletter',
  'marketing',
  'promo',
  'promotions',
  'deals',
  'offers',
  'digest',
  'shop',
] as const;

const PROMO_CONTENT_KEYWORDS = [
  'sale',
  '% off',
  'deal',
  'unsubscribe',
  'opt out',
  'promo code',
  'limited time',
  'final hours',
] as const;

function matchesKeyword(text: string, keyword: string): boolean {
  if (!text) return false;
  // Short alphanumeric tokens need word boundaries to avoid false positives (e.g. "otp" in "hotspot", "deal" in "ideal")
  if (/^[a-z]+$/i.test(keyword) && keyword.length <= 5) {
    return new RegExp(`\\b${keyword}\\b`, 'i').test(text);
  }
  return text.includes(keyword);
}

/**
 * Pure on-device 3-tier Human-First priority scorer.
 * Zero network calls.
 *
 * Tier 1: Priority (Real Humans + Important Transactional Automated)
 * Tier 2: General (Regular updates / unknown non-promotional senders)
 * Tier 3: Low Priority (Newsletters, bulk mail, noreply/updates/notifications, and promotions)
 */
export class EmailPriorityScorer {
  public score(email: EmailItem): PriorityResult {
    const reasons: string[] = [];
    const sender = (email.senderEmail ?? '').toLowerCase();
    const subject = (email.subject ?? '').toLowerCase();
    const body = (email.body ?? '').toLowerCase();
    const combinedText = `${subject}\n${body}`;

    const matchedUrgentKeyword = URGENT_KEYWORDS.find((kw) =>
      matchesKeyword(combinedText, kw)
    );
    const matchedImportantKeyword = IMPORTANT_TRANSACTIONAL_KEYWORDS.find((kw) =>
      matchesKeyword(combinedText, kw)
    );
    const matchedLowPrioritySender = LOW_PRIORITY_SENDER_TOKENS.find((token) =>
      matchesKeyword(sender, token)
    );
    const matchedPromoKeyword = PROMO_CONTENT_KEYWORDS.find((kw) =>
      matchesKeyword(combinedText, kw)
    );

    const isHuman = Boolean(email.isKnownContact || email.hasRepliedBefore);
    const isTransactionalAlert =
      !email.hasUnsubscribeHeader &&
      (Boolean(matchedUrgentKeyword) ||
        Boolean(matchedImportantKeyword) ||
        Boolean(email.isTimeSensitive));

    const isBulkNoise =
      Boolean(email.hasUnsubscribeHeader) ||
      Boolean(email.hasBulkHeader) ||
      Boolean(matchedLowPrioritySender) ||
      Boolean(matchedPromoKeyword);

    let tier: PriorityTier;
    let tierName: PriorityTierName;
    let label: PriorityLabel;
    let tone: PriorityTone;
    let score: number;

    // Tier 1: Real Humans
    if (isHuman) {
      tier = 1;
      tierName = 'Priority';
      if (email.hasRepliedBefore) {
        label = 'Replied Before';
        tone = 'replied';
        score = 96;
        reasons.push('Previous reply thread');
      } else {
        label = 'Direct Message';
        tone = 'human';
        score = 92;
        reasons.push('Known human contact');
      }
      if (email.isKnownContact && email.hasRepliedBefore) {
        score = 99;
        reasons.push('Known contact');
      }
      if (matchedUrgentKeyword || matchedImportantKeyword || email.isTimeSensitive) {
        reasons.push('Time-sensitive details');
      }
      return { tier, tierName, score, label, tone, reasons };
    }

    // Tier 1: Important Automated / Transactional (protected even from noreply@/notifications@)
    if (isTransactionalAlert) {
      tier = 1;
      tierName = 'Priority';
      if (matchedUrgentKeyword) {
        label = 'Urgent';
        tone = 'urgent';
        score = 90;
        reasons.push(`Urgent keyword: "${matchedUrgentKeyword}"`);
      } else {
        label = 'Important';
        tone = 'important';
        score = 84;
        reasons.push(
          matchedImportantKeyword
            ? `Transactional keyword: "${matchedImportantKeyword}"`
            : 'Time-sensitive alert'
        );
      }
      reasons.push('No unsubscribe header (transactional)');
      return { tier, tierName, score, label, tone, reasons };
    }

    // Tier 3: Low Priority / Noise (Newsletters, bulk mail, noreply/updates/notifications, promos)
    if (isBulkNoise) {
      tier = 3;
      tierName = 'Low Priority';
      const looksLikeNewsletter =
        sender.includes('newsletter') ||
        sender.includes('digest') ||
        subject.includes('issue #') ||
        subject.includes('weekly') ||
        subject.includes('dispatch');

      const looksLikePromo =
        sender.includes('promo') ||
        sender.includes('marketing') ||
        matchesKeyword(sender, 'shop') ||
        subject.includes('% off') ||
        matchesKeyword(subject, 'sale') ||
        matchesKeyword(subject, 'deal') ||
        matchesKeyword(subject, 'free');

      if (looksLikePromo || (matchedPromoKeyword && !looksLikeNewsletter)) {
        label = 'Promo';
        tone = 'promo';
        score = 18;
      } else {
        label = 'Newsletter';
        tone = 'newsletter';
        score = 24;
      }

      if (email.hasUnsubscribeHeader) {
        reasons.push('Unsubscribe header detected');
      }
      if (email.hasBulkHeader) {
        reasons.push('Bulk mail header detected');
      }
      if (matchedLowPrioritySender) {
        reasons.push(`Sender matches "${matchedLowPrioritySender}"`);
      }
      if (matchedPromoKeyword) {
        reasons.push(`Promo signal: "${matchedPromoKeyword}"`);
      }
      return { tier, tierName, score, label, tone, reasons };
    }

    // Tier 2: General (Regular updates / unknown non-promotional senders)
    tier = 2;
    tierName = 'General';
    label = 'General';
    tone = 'general';
    score = 55;
    reasons.push('Regular update from unknown sender');
    return { tier, tierName, score, label, tone, reasons };
  }

  /**
   * Strict 3-tier sort: Tier 1 -> Tier 2 -> Tier 3, then newest timestamp first.
   */
  public sortInbox(emails: EmailItem[]): ScoredEmail[] {
    return emails
      .map((email) => ({
        ...email,
        priority: this.score(email),
      }))
      .sort((a, b) => {
        if (a.priority.tier !== b.priority.tier) {
          return a.priority.tier - b.priority.tier;
        }
        const aTime = Number.isFinite(a.receivedAt) ? a.receivedAt : 0;
        const bTime = Number.isFinite(b.receivedAt) ? b.receivedAt : 0;
        return bTime - aTime;
      });
  }
}

export const defaultPriorityScorer = new EmailPriorityScorer();
