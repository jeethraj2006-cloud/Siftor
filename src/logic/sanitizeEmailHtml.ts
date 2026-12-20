import DOMPurify from 'dompurify';

const ALLOWED_TAGS = [
  'a',
  'p',
  'br',
  'div',
  'span',
  'h1',
  'h2',
  'h3',
  'h4',
  'h5',
  'h6',
  'ul',
  'ol',
  'li',
  'blockquote',
  'pre',
  'code',
  'strong',
  'b',
  'em',
  'i',
  'u',
  's',
  'del',
  'small',
  'sub',
  'sup',
  'hr',
  'table',
  'thead',
  'tbody',
  'tfoot',
  'tr',
  'th',
  'td',
  'caption',
  'img',
  'figure',
  'figcaption',
];

const FORBID_TAGS = [
  'script',
  'style',
  'iframe',
  'frame',
  'frameset',
  'object',
  'embed',
  'applet',
  'form',
  'input',
  'button',
  'select',
  'textarea',
  'option',
  'link',
  'meta',
  'base',
  'svg',
  'math',
  'noscript',
  'template',
  'head',
  'title',
  'video',
  'audio',
  'source',
  'canvas',
];

const ALLOWED_ATTR = [
  'href',
  'src',
  'alt',
  'title',
  'colspan',
  'rowspan',
  'align',
  'valign',
];

const SAFE_IMAGE_DATA_URL_RE =
  /^data:image\/(png|jpeg|jpg|gif|webp);base64,[A-Za-z0-9+/=]+$/i;

function isSafeLinkHref(rawHref: string): boolean {
  const trimmed = rawHref.trim();
  if (!trimmed) return false;
  if (/^mailto:/i.test(trimmed)) return true;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

function isSafeImageSrc(rawSrc: string): boolean {
  const trimmed = rawSrc.trim();
  if (!trimmed) return false;
  if (SAFE_IMAGE_DATA_URL_RE.test(trimmed)) return true;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

function isTinyTrackingPixel(img: Element): boolean {
  const wAttr = img.getAttribute('width');
  const hAttr = img.getAttribute('height');
  const w = wAttr ? Number.parseInt(wAttr, 10) : NaN;
  const h = hAttr ? Number.parseInt(hAttr, 10) : NaN;
  if ((Number.isFinite(w) && w <= 2) || (Number.isFinite(h) && h <= 2)) {
    return true;
  }
  return false;
}

function resolveCidAttributesInertly(
  rawHtml: string,
  inlineCidMap: Record<string, string>
): string {
  const parser = new DOMParser();
  const doc = parser.parseFromString(rawHtml, 'text/html');
  let changed = false;

  doc.querySelectorAll('img[src]').forEach((img) => {
    const src = (img.getAttribute('src') ?? '').trim();
    if (!/^cid:/i.test(src)) return;
    const cidKey = src.slice(4).replace(/^<|>$/g, '').trim().toLowerCase();
    const resolved = inlineCidMap[cidKey];
    if (resolved && SAFE_IMAGE_DATA_URL_RE.test(resolved)) {
      img.setAttribute('src', resolved);
      changed = true;
    }
  });

  return changed ? doc.body.innerHTML : rawHtml;
}

/**
 * Strictly sanitizes untrusted Gmail HTML before rendering inside the email card.
 * Strips scripts, inline styles, event handlers, forms, embeds, and unsafe URL schemes.
 * Enforces safe external link attributes and responsive, privacy-friendly image handling.
 */
export function sanitizeEmailHtml(
  rawHtml: string,
  inlineCidMap?: Record<string, string>
): string {
  if (!rawHtml || typeof rawHtml !== 'string') return '';

  const preparedHtml =
    inlineCidMap && Object.keys(inlineCidMap).length > 0 && /cid:/i.test(rawHtml)
      ? resolveCidAttributesInertly(rawHtml, inlineCidMap)
      : rawHtml;

  // Parse into an isolated fragment using DOMPurify (no inline scripts/styles survive)
  const fragment = DOMPurify.sanitize(preparedHtml, {
    RETURN_DOM_FRAGMENT: true,
    ALLOWED_TAGS,
    FORBID_TAGS,
    ALLOWED_ATTR: [...ALLOWED_ATTR, 'width', 'height'],
    ALLOW_DATA_ATTR: false,
    ALLOW_UNKNOWN_PROTOCOLS: false,
  });

  if (!fragment) return '';

  // Post-process links safely
  fragment.querySelectorAll('a').forEach((anchor) => {
    const href = anchor.getAttribute('href') ?? '';
    if (!isSafeLinkHref(href)) {
      anchor.removeAttribute('href');
    } else {
      anchor.setAttribute('target', '_blank');
      anchor.setAttribute('rel', 'noopener noreferrer');
    }
  });

  // Post-process images safely (support HTTPS/HTTP and verified inline base64 images)
  fragment.querySelectorAll('img').forEach((img) => {
    if (isTinyTrackingPixel(img)) {
      img.remove();
      return;
    }

    const src = (img.getAttribute('src') ?? '').trim();
    if (!isSafeImageSrc(src)) {
      img.remove();
      return;
    }

    img.setAttribute('src', src);
    img.setAttribute('loading', 'lazy');
    img.setAttribute('decoding', 'async');
    img.setAttribute('referrerpolicy', 'no-referrer');
    // Remove fixed HTML width/height so CSS max-width:100% / height:auto scales cleanly
    img.removeAttribute('width');
    img.removeAttribute('height');
  });

  // Drop empty/layout spacer tables' fixed dimensions if any slipped through
  fragment.querySelectorAll('table, thead, tbody, tr, th, td').forEach((el) => {
    el.removeAttribute('width');
    el.removeAttribute('height');
  });

  const wrapper = document.createElement('div');
  wrapper.appendChild(fragment);
  return wrapper.innerHTML.trim();
}
