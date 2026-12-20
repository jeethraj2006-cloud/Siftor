import type { EmailItem } from '../types';
import { sanitizeEmailHtml } from './sanitizeEmailHtml';

export const GOOGLE_CLIENT_ID =
  '79095260317-phpb1jdqupo7s1e1tro4p09hvt85698q.apps.googleusercontent.com';

export const GMAIL_SCOPE = 'https://www.googleapis.com/auth/gmail.modify';

const GIS_SCRIPT_URL = 'https://accounts.google.com/gsi/client';
const GMAIL_API_BASE = 'https://gmail.googleapis.com/gmail/v1/users/me';

const AVATAR_PALETTE = [
  '#2E6F4E', // sage green
  '#3F5E7A', // muted slate blue
  '#8C5A3C', // warm walnut
  '#5A6B5D', // olive slate
  '#9C6A1A', // ochre
  '#7D4B3A', // sienna
  '#4A5866', // iron blue
  '#6B6860', // warm stone
  '#9E3424', // brick red
  '#3B423D', // deep moss
];

interface GoogleTokenResponse {
  access_token?: string;
  expires_in?: number;
  error?: string;
  error_description?: string;
}

interface GoogleTokenClient {
  requestAccessToken: (overrideConfig?: { prompt?: string }) => void;
}

interface GoogleAccountsOAuth2 {
  initTokenClient: (config: {
    client_id: string;
    scope: string;
    callback: (response: GoogleTokenResponse) => void;
    error_callback?: (error: { type?: string; message?: string }) => void;
  }) => GoogleTokenClient;
  revoke: (token: string, done?: () => void) => void;
}

declare global {
  interface Window {
    google?: {
      accounts?: {
        oauth2?: GoogleAccountsOAuth2;
      };
    };
  }
}

interface GmailHeader {
  name: string;
  value: string;
}

interface GmailMessagePart {
  mimeType?: string;
  headers?: GmailHeader[];
  body?: {
    data?: string;
    size?: number;
    attachmentId?: string;
  };
  parts?: GmailMessagePart[];
}

interface GmailMessageResponse {
  id: string;
  threadId?: string;
  snippet?: string;
  internalDate?: string;
  labelIds?: string[];
  payload?: GmailMessagePart;
}

// Strict in-memory access token cache (never stored in localStorage or sent to any server)
let inMemoryToken: string | null = null;
let tokenExpiresAt = 0;
let gisLoadPromise: Promise<void> | null = null;

export class GmailAuthError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.name = 'GmailAuthError';
    this.status = status;
  }
}

export function getInMemoryToken(): string | null {
  if (!inMemoryToken) return null;
  if (tokenExpiresAt > 0 && Date.now() >= tokenExpiresAt) {
    inMemoryToken = null;
    tokenExpiresAt = 0;
    return null;
  }
  return inMemoryToken;
}

export function clearInMemoryToken(): void {
  inMemoryToken = null;
  tokenExpiresAt = 0;
}

export function revokeAndClearToken(): void {
  const token = inMemoryToken;
  clearInMemoryToken();
  try {
    if (token && window.google?.accounts?.oauth2) {
      window.google.accounts.oauth2.revoke(token, () => {
        // Revoked silently
      });
    }
  } catch {
    // Ignore revoke errors
  }
}

function loadGisScript(): Promise<void> {
  if (window.google?.accounts?.oauth2) {
    return Promise.resolve();
  }
  if (gisLoadPromise) return gisLoadPromise;

  gisLoadPromise = new Promise<void>((resolve, reject) => {
    const existing = document.querySelector<HTMLScriptElement>(
      `script[src="${GIS_SCRIPT_URL}"]`
    );
    if (existing) {
      existing.addEventListener('load', () => resolve(), { once: true });
      existing.addEventListener(
        'error',
        () => {
          gisLoadPromise = null;
          reject(new Error('Could not load Google Sign-In script.'));
        },
        { once: true }
      );
      return;
    }

    const script = document.createElement('script');
    script.src = GIS_SCRIPT_URL;
    script.async = true;
    script.defer = true;
    script.onload = () => resolve();
    script.onerror = () => {
      gisLoadPromise = null;
      reject(
        new Error(
          'Could not load Google Identity Services. Check your connection or ad blocker.'
        )
      );
    };
    document.head.appendChild(script);
  });

  return gisLoadPromise;
}

/**
 * Triggers client-side Google OAuth 2.0 Token Client popup via GIS.
 */
export async function requestGmailAccessToken(): Promise<string> {
  await loadGisScript();

  const oauth2 = window.google?.accounts?.oauth2;
  if (!oauth2) {
    throw new Error('Google OAuth client failed to initialize.');
  }

  return new Promise<string>((resolve, reject) => {
    let settled = false;

    const client = oauth2.initTokenClient({
      client_id: GOOGLE_CLIENT_ID,
      scope: GMAIL_SCOPE,
      callback: (response) => {
        if (settled) return;
        settled = true;

        if (response.error || !response.access_token) {
          reject(
            new Error(
              response.error_description ||
                response.error ||
                'Google sign-in was cancelled or denied.'
            )
          );
          return;
        }

        inMemoryToken = response.access_token;
        const ttlSec = response.expires_in ? Math.max(60, response.expires_in - 30) : 3500;
        tokenExpiresAt = Date.now() + ttlSec * 1000;
        resolve(response.access_token);
      },
      error_callback: (err) => {
        if (settled) return;
        settled = true;
        const reason =
          err?.type === 'popup_closed'
            ? 'Sign-in popup was closed before completing.'
            : err?.type === 'popup_failed_to_open'
              ? 'Pop-up was blocked by your browser. Please allow pop-ups and try again.'
              : err?.message || 'Google sign-in failed.';
        reject(new Error(reason));
      },
    });

    client.requestAccessToken({ prompt: 'consent' });
  });
}

async function gmailFetch<T>(
  accessToken: string,
  path: string,
  init?: RequestInit
): Promise<T> {
  const res = await fetch(`${GMAIL_API_BASE}${path}`, {
    ...init,
    headers: {
      Authorization: `Bearer ${accessToken}`,
      ...(init?.body ? { 'Content-Type': 'application/json' } : {}),
      ...(init?.headers ?? {}),
    },
  });

  if (res.status === 401) {
    clearInMemoryToken();
    throw new GmailAuthError('Your Gmail session expired. Please reconnect.', 401);
  }

  if (!res.ok) {
    let detail = `Gmail API error (${res.status})`;
    try {
      const json = (await res.json()) as { error?: { message?: string } };
      if (json?.error?.message) {
        detail = json.error.message;
      }
    } catch {
      // Keep generic message
    }
    throw new GmailAuthError(detail, res.status);
  }

  return (await res.json()) as T;
}

export async function fetchGmailProfileEmail(accessToken: string): Promise<string> {
  const profile = await gmailFetch<{ emailAddress?: string }>(
    accessToken,
    '/profile'
  );
  return profile.emailAddress ?? 'Connected Gmail';
}

function getHeader(headers: GmailHeader[] | undefined, name: string): string {
  if (!headers) return '';
  const target = name.toLowerCase();
  return headers.find((h) => h.name.toLowerCase() === target)?.value?.trim() ?? '';
}

function parseSender(rawFrom: string): { name: string; email: string } {
  const cleaned = rawFrom.trim();
  const angleMatch = cleaned.match(/^(.*?)<([^>]+)>$/);
  if (angleMatch) {
    const email = angleMatch[2].trim();
    const rawName = angleMatch[1].trim().replace(/^["']|["']$/g, '');
    return {
      name: rawName || email.split('@')[0] || 'Unknown Sender',
      email,
    };
  }
  if (cleaned.includes('@')) {
    return {
      name: cleaned.split('@')[0],
      email: cleaned,
    };
  }
  return {
    name: cleaned || 'Unknown Sender',
    email: cleaned || 'unknown@sender',
  };
}

function buildInitials(name: string): string {
  const parts = name
    .replace(/[^a-zA-Z0-9\s]/g, ' ')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) return '??';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

function pickAvatarColor(seed: string): string {
  let hash = 0;
  for (let i = 0; i < seed.length; i += 1) {
    hash = (hash * 31 + seed.charCodeAt(i)) >>> 0;
  }
  return AVATAR_PALETTE[hash % AVATAR_PALETTE.length];
}

function formatReadableTimestamp(epochMs: number): string {
  if (!Number.isFinite(epochMs) || epochMs <= 0) return 'Recent';
  const date = new Date(epochMs);
  const now = new Date();

  const isSameDay =
    date.getFullYear() === now.getFullYear() &&
    date.getMonth() === now.getMonth() &&
    date.getDate() === now.getDate();

  if (isSameDay) {
    return date.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
  }

  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);
  const isYesterday =
    date.getFullYear() === yesterday.getFullYear() &&
    date.getMonth() === yesterday.getMonth() &&
    date.getDate() === yesterday.getDate();

  if (isYesterday) return 'Yesterday';

  return date.toLocaleDateString([], { month: 'short', day: 'numeric' });
}

function decodeBase64Url(encoded: string): string {
  try {
    const normalized = encoded.replace(/-/g, '+').replace(/_/g, '/');
    const padded = normalized.padEnd(Math.ceil(normalized.length / 4) * 4, '=');
    const binary = window.atob(padded);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i += 1) {
      bytes[i] = binary.charCodeAt(i);
    }
    return new TextDecoder('utf-8', { fatal: false }).decode(bytes);
  } catch {
    return '';
  }
}

function decodeHtmlEntities(input: string): string {
  const parser = new DOMParser();
  const doc = parser.parseFromString(input, 'text/html');
  return doc.documentElement.textContent ?? input;
}

function stripHtmlToPlainText(html: string): string {
  const parser = new DOMParser();
  const doc = parser.parseFromString(html, 'text/html');
  doc
    .querySelectorAll('script, style, head, noscript')
    .forEach((node) => node.remove());

  const text = doc.body?.innerText ?? doc.body?.textContent ?? '';
  return text
    .replace(/\r\n/g, '\n')
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

const ALLOWED_INLINE_IMAGE_MIME = /^image\/(png|jpeg|jpg|gif|webp)$/i;
const MAX_INLINE_IMAGE_BASE64_LEN = 2_000_000;
const MAX_INLINE_ATTACHMENTS_PER_MSG = 4;

function base64UrlToStandardBase64(encoded: string): string {
  const normalized = encoded.replace(/-/g, '+').replace(/_/g, '/');
  return normalized.padEnd(Math.ceil(normalized.length / 4) * 4, '=');
}

interface InlineCidPart {
  cid: string;
  mimeType: string;
  data?: string;
  attachmentId?: string;
}

function collectInlineCidParts(
  part: GmailMessagePart | undefined,
  acc: InlineCidPart[] = []
): InlineCidPart[] {
  if (!part) return acc;
  const mime = (part.mimeType ?? '').toLowerCase();
  const contentId = getHeader(part.headers, 'Content-ID')
    .replace(/^<|>$/g, '')
    .trim()
    .toLowerCase();

  if (contentId && ALLOWED_INLINE_IMAGE_MIME.test(mime)) {
    if (part.body?.data || part.body?.attachmentId) {
      acc.push({
        cid: contentId,
        mimeType: mime,
        data: part.body.data,
        attachmentId: part.body.attachmentId,
      });
    }
  }

  if (part.parts) {
    for (const child of part.parts) {
      collectInlineCidParts(child, acc);
    }
  }
  return acc;
}

async function resolveInlineCidMap(
  accessToken: string,
  msg: GmailMessageResponse,
  rawHtml: string
): Promise<Record<string, string>> {
  const map: Record<string, string> = {};
  if (!/cid:/i.test(rawHtml)) return map;

  const candidates = collectInlineCidParts(msg.payload);
  let fetchedCount = 0;

  for (const part of candidates) {
    if (
      !rawHtml.toLowerCase().includes(`cid:${part.cid}`) &&
      !rawHtml.toLowerCase().includes(`cid:<${part.cid}>`)
    ) {
      continue;
    }

    let encoded = part.data;
    if (!encoded && part.attachmentId && fetchedCount < MAX_INLINE_ATTACHMENTS_PER_MSG) {
      fetchedCount += 1;
      try {
        const attachment = await gmailFetch<{ data?: string }>(
          accessToken,
          `/messages/${encodeURIComponent(msg.id)}/attachments/${encodeURIComponent(part.attachmentId)}`
        );
        encoded = attachment.data;
      } catch {
        continue;
      }
    }

    if (!encoded || encoded.length > MAX_INLINE_IMAGE_BASE64_LEN) continue;
    const stdBase64 = base64UrlToStandardBase64(encoded);
    if (!/^[A-Za-z0-9+/=]+$/.test(stdBase64)) continue;
    map[part.cid] = `data:${part.mimeType};base64,${stdBase64}`;
  }

  return map;
}

function findPartBody(
  part: GmailMessagePart | undefined,
  mimeType: string
): string | null {
  if (!part) return null;
  const partMime = (part.mimeType ?? '').toLowerCase();
  if (partMime === mimeType.toLowerCase() && part.body?.data) {
    const decoded = decodeBase64Url(part.body.data);
    if (decoded.trim().length > 0) return decoded;
  }
  if (part.parts) {
    for (const child of part.parts) {
      const found = findPartBody(child, mimeType);
      if (found) return found;
    }
  }
  return null;
}

function extractReadableBody(
  message: GmailMessageResponse,
  rawHtml: string | null
): string {
  const plain = findPartBody(message.payload, 'text/plain');
  if (plain && plain.trim().length > 0) {
    return plain
      .replace(/\r\n/g, '\n')
      .replace(/\n{3,}/g, '\n\n')
      .trim()
      .slice(0, 3500);
  }

  if (rawHtml && rawHtml.trim().length > 0) {
    const stripped = stripHtmlToPlainText(rawHtml);
    if (stripped.length > 0) return stripped.slice(0, 3500);
  }

  if (message.snippet) {
    return decodeHtmlEntities(message.snippet).trim();
  }

  return '(No preview available)';
}

function extractSafeUnsubscribeUrl(headerValue: string): string | undefined {
  if (!headerValue) return undefined;
  const matches = headerValue.match(/<([^>]+)>/g) ?? [];
  const candidates = matches.map((m) => m.slice(1, -1).trim());
  if (candidates.length === 0) {
    candidates.push(headerValue.trim());
  }

  // Prefer safe https URLs first, then mailto
  const httpsUrl = candidates.find((c) => /^https:\/\//i.test(c));
  if (httpsUrl) return httpsUrl;
  const mailtoUrl = candidates.find((c) => /^mailto:/i.test(c));
  if (mailtoUrl) return mailtoUrl;
  return undefined;
}

async function mapGmailMessageToEmailItem(
  accessToken: string,
  msg: GmailMessageResponse
): Promise<EmailItem> {
  const headers = msg.payload?.headers;
  const fromHeader = getHeader(headers, 'From');
  const subjectHeader = getHeader(headers, 'Subject') || '(No subject)';
  const dateHeader = getHeader(headers, 'Date');
  const unsubscribeHeader = getHeader(headers, 'List-Unsubscribe');
  const listIdHeader = getHeader(headers, 'List-Id');
  const precedenceHeader = getHeader(headers, 'Precedence').toLowerCase();

  const { name, email } = parseSender(fromHeader);
  const parsedDate = msg.internalDate
    ? Number(msg.internalDate)
    : dateHeader
      ? Date.parse(dateHeader)
      : Date.now();
  const receivedAt = Number.isFinite(parsedDate) && parsedDate > 0 ? parsedDate : Date.now();

  const hasUnsubscribeHeader = unsubscribeHeader.length > 0;
  const hasBulkHeader =
    listIdHeader.length > 0 ||
    precedenceHeader === 'bulk' ||
    precedenceHeader === 'list';

  // Prefer recursive text/html MIME part for rich rendering; fall back to text/plain when absent
  const rawHtml = findPartBody(msg.payload, 'text/html');
  let sanitizedHtml: string | undefined;
  if (rawHtml && rawHtml.trim().length > 0) {
    const cidMap = await resolveInlineCidMap(accessToken, msg, rawHtml);
    const cleaned = sanitizeEmailHtml(rawHtml, cidMap);
    if (cleaned.length > 0) {
      sanitizedHtml = cleaned;
    }
  }

  // Keep plain-text body for local priority scoring, List View search, and Voice Reply previews
  const body = extractReadableBody(msg, rawHtml);

  // Conservative local human inference for Testing Mode (no Contacts API requested)
  const lowerEmail = email.toLowerCase();
  const looksAutomatedAddress =
    /no[-_]?reply|donotreply|newsletter|updates|notifications|digest|marketing|promo|deals|alerts|billing|support/i.test(
      lowerEmail
    );
  const labelIds = msg.labelIds ?? [];
  const isPersonalCategory = labelIds.includes('CATEGORY_PERSONAL');
  const isPromoOrSocialCategory =
    labelIds.includes('CATEGORY_PROMOTIONS') || labelIds.includes('CATEGORY_SOCIAL');

  const isKnownContact =
    !hasUnsubscribeHeader &&
    !hasBulkHeader &&
    !looksAutomatedAddress &&
    !isPromoOrSocialCategory &&
    isPersonalCategory;

  return {
    id: `gmail-${msg.id}`,
    gmailId: msg.id,
    threadId: msg.threadId,
    source: 'gmail',
    senderName: name,
    senderEmail: email,
    avatarInitials: buildInitials(name),
    avatarColor: pickAvatarColor(email),
    timestamp: formatReadableTimestamp(receivedAt),
    receivedAt,
    subject: subjectHeader,
    body,
    ...(sanitizedHtml ? { bodyHtml: sanitizedHtml } : {}),
    isKnownContact,
    hasRepliedBefore: false,
    hasUnsubscribeHeader,
    hasBulkHeader: hasBulkHeader || isPromoOrSocialCategory,
    unsubscribeUrl: extractSafeUnsubscribeUrl(unsubscribeHeader),
    suggestedVoiceNote: 'thanks for sending this over, I will follow up shortly',
  };
}

export async function fetchGmailInbox(
  accessToken: string,
  maxResults = 25
): Promise<EmailItem[]> {
  const listData = await gmailFetch<{
    messages?: Array<{ id: string; threadId?: string }>;
  }>(accessToken, `/messages?q=in:inbox&maxResults=${maxResults}`);

  const ids = (listData.messages ?? []).map((m) => m.id);
  if (ids.length === 0) return [];

  // Fetch full details in small parallel chunks to avoid burst throttling
  const results: EmailItem[] = [];
  const chunkSize = 6;
  for (let i = 0; i < ids.length; i += chunkSize) {
    const chunk = ids.slice(i, i + chunkSize);
    const fetched = await Promise.all(
      chunk.map((id) =>
        gmailFetch<GmailMessageResponse>(accessToken, `/messages/${encodeURIComponent(id)}?format=full`)
      )
    );
    for (const msg of fetched) {
      results.push(await mapGmailMessageToEmailItem(accessToken, msg));
    }
  }

  return results;
}

export async function archiveGmailMessage(
  accessToken: string,
  gmailId: string
): Promise<void> {
  await gmailFetch(accessToken, `/messages/${encodeURIComponent(gmailId)}/modify`, {
    method: 'POST',
    body: JSON.stringify({
      removeLabelIds: ['INBOX'],
    }),
  });
}

export async function unarchiveGmailMessage(
  accessToken: string,
  gmailId: string
): Promise<void> {
  await gmailFetch(accessToken, `/messages/${encodeURIComponent(gmailId)}/modify`, {
    method: 'POST',
    body: JSON.stringify({
      addLabelIds: ['INBOX'],
    }),
  });
}

function encodeBase64UrlUtf8(raw: string): string {
  const bytes = new TextEncoder().encode(raw);
  let binary = '';
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  return window.btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

export async function sendGmailReplyMessage(
  accessToken: string,
  params: {
    to: string;
    subject: string;
    body: string;
    threadId?: string;
  }
): Promise<void> {
  const safeTo = params.to.replace(/[\r\n]+/g, ' ').trim();
  const safeSubject = params.subject.replace(/[\r\n]+/g, ' ').trim();
  const replySubject = /^re:/i.test(safeSubject)
    ? safeSubject
    : `Re: ${safeSubject}`;

  const mimeLines = [
    `To: ${safeTo}`,
    `Subject: ${replySubject}`,
    'Content-Type: text/plain; charset="UTF-8"',
    'MIME-Version: 1.0',
    '',
    params.body,
  ];
  const raw = encodeBase64UrlUtf8(mimeLines.join('\r\n'));

  await gmailFetch(accessToken, '/messages/send', {
    method: 'POST',
    body: JSON.stringify({
      raw,
      ...(params.threadId ? { threadId: params.threadId } : {}),
    }),
  });
}
