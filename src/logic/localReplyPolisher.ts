import type { EmailItem } from '../types';

function extractFirstName(fullName?: string): string {
  const safeName = (fullName ?? '').trim();
  if (!safeName) return 'there';
  if (/^dr\.?\s+/i.test(safeName)) {
    const parts = safeName.split(/\s+/);
    return parts.slice(0, 2).join(' ');
  }
  const first = safeName.split(/\s+/)[0] ?? '';
  if (!first || first.length < 2) return 'there';
  // Avoid greeting company names like "Meridian Bank" as "Meridian"
  if (/team|alerts|desk|support|club|air|shop|studio|bank|weekly|digest|cloud/i.test(safeName)) {
    return 'there';
  }
  return first;
}

function capitalizeSentence(text: string): string {
  const trimmed = text.trim();
  if (!trimmed) return '';
  return trimmed.charAt(0).toUpperCase() + trimmed.slice(1);
}

function ensurePunctuation(text: string): string {
  const trimmed = text.trim();
  if (!trimmed) return '';
  if (/[.!?]$/.test(trimmed)) return trimmed;
  return `${trimmed}.`;
}

/**
 * Transforms a rough spoken/typed note into a polite, clear email reply.
 * Runs 100% on-device with deterministic grammar and tone rules.
 */
export function polishNoteIntoEmail(rawNote: string, email: EmailItem): string {
  const cleaned = rawNote.trim().replace(/\s+/g, ' ');
  if (!cleaned) {
    return '';
  }

  const greetingName = extractFirstName(email.senderName);
  let body = cleaned;

  // Strip common third-person voice prefixes like "tell her", "let him know", "say that"
  body = body.replace(
    /^(please\s+)?(tell|let|ask|reply to|message)\s+(her|him|them|him\/her|everyone)\s+(that\s+|know\s+that\s+|know\s+)?/i,
    ''
  );
  body = body.replace(/^(say|write)\s+(that\s+)?/i, '');
  body = body.replace(/^(just\s+)/i, '');

  // Expand casual contractions and lowercase pronouns
  body = body
    .replace(/\bi\b/g, 'I')
    .replace(/\bi'm\b/gi, "I'm")
    .replace(/\bi'll\b/gi, "I'll")
    .replace(/\bi've\b/gi, "I've")
    .replace(/\bim\b/gi, "I'm")
    .replace(/\bdont\b/gi, "don't")
    .replace(/\bcant\b/gi, "can't")
    .replace(/\bwont\b/gi, "won't")
    .replace(/\bthx\b/gi, 'thanks')
    .replace(/\bpls\b/gi, 'please')
    .replace(/\bprob\b/gi, 'probably')
    .replace(/\btmrw\b/gi, 'tomorrow')
    .replace(/\bmin\b/gi, 'minutes')
    .replace(/\bmins\b/gi, 'minutes')
    .replace(/\bwk\b/gi, 'week')
    .replace(/\bw\/\b/gi, 'with')
    .replace(/\b(\d{1,2})\s*(am|pm)\b/gi, (_, h: string, mer: string) => `${h}:00 ${mer.toUpperCase()}`)
    .replace(/(\d{1,2}:\d{2})\s*(am|pm)\b/gi, (_, time: string, mer: string) => `${time} ${mer.toUpperCase()}`);

  const lower = body.toLowerCase();
  const segments: string[] = [];

  // Build empathetic opening line based on rough intent
  if (/^(thanks|thank you|appreciate)/i.test(lower)) {
    segments.push('Thanks so much for reaching out.');
  } else if (/^(sorry|apologies|can't make|cannot make|won't be able)/i.test(lower)) {
    segments.push('Thanks for checking in, and apologies for the change of plans.');
  } else if (/^(yes|yeah|yep|sure|sounds good|works for me|count me in)/i.test(lower)) {
    segments.push('That sounds great—thanks for organizing this.');
  } else if (/free|available|works|meet|tuesday|wednesday|thursday|friday|monday|saturday|sunday|tomorrow/i.test(lower)) {
    segments.push('Thanks for reaching out.');
  } else {
    segments.push('Thanks for the note.');
  }

  // Smooth specific common phrases
  let polishedCore = body
    .replace(/^yeah[,]?\s*/i, '')
    .replace(/^yep[,]?\s*/i, '')
    .replace(/^sure[,]?\s*/i, 'Sure, ')
    .replace(/^sounds good[,]?\s*/i, 'That sounds good—')
    .replace(/^free\s+/i, "I'm free ")
    .replace(/\btell\s+(her|him|them)\b/gi, 'let you know')
    .replace(/\bwill send\b/gi, "I'll send")
    .replace(/\bneed to reschedule\b/gi, 'I need to reschedule');

  polishedCore = ensurePunctuation(capitalizeSentence(polishedCore));

  // Avoid duplicating "Thanks..." if core already opens with thanks
  if (/^(thanks|thank you)/i.test(polishedCore) && segments.length > 0) {
    segments[0] = polishedCore;
  } else {
    segments.push(polishedCore);
  }

  // Add courteous closing question based on topic
  if (/free|available|meet|dinner|lunch|coffee|call|time|slot|reschedule|tuesday|wednesday|thursday|friday|monday|saturday|sunday|tomorrow/i.test(lower)) {
    segments.push('Does that work on your end?');
  } else if (/deck|slides|doc|draft|review|send|update|project|launch|report/i.test(lower)) {
    segments.push('Let me know if you need anything else before then.');
  } else {
    segments.push('Looking forward to hearing from you.');
  }

  const greeting = `Hi ${greetingName},`;
  const paragraph = segments.join(' ');
  const signOff = 'Best,\nAlex';

  return `${greeting}\n\n${paragraph}\n\n${signOff}`;
}
