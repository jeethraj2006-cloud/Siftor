export interface StudioAppPromo {
  id: string;
  name: string;
  tagline: string;
  url: string;
  badge?: string;
}

/**
 * Single master switch for all "More from the Studio" cross-promotion slots.
 * When false (default), nothing renders in the UI—zero clutter, zero empty boxes.
 */
export const STUDIO_PROMOS_ENABLED: boolean = false;

/**
 * Destination for the subtle "Built by Siftor Studio →" footer link
 * when STUDIO_PROMOS_ENABLED is true and no studio app URL takes precedence.
 */
export const STUDIO_HOME_URL = 'https://siftor.app';

/**
 * Future studio apps showcased across the reserved editorial slots.
 * Example object:
 * {
 *   id: 'ledger',
 *   name: 'Ledger',
 *   tagline: 'Calm offline receipt tracking with zero cloud sync.',
 *   url: 'https://example.com/ledger',
 *   badge: 'New',
 * }
 */
export const STUDIO_APPS: StudioAppPromo[] = [];

export function getSafePromoUrl(rawUrl: string): string | null {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
    return null;
  } catch {
    return null;
  }
}

export function getVisibleStudioApps(): Array<StudioAppPromo & { safeUrl: string }> {
  if (!STUDIO_PROMOS_ENABLED) return [];
  const results: Array<StudioAppPromo & { safeUrl: string }> = [];
  for (const app of STUDIO_APPS) {
    const safeUrl = getSafePromoUrl(app.url);
    if (safeUrl) {
      results.push({ ...app, safeUrl });
    }
  }
  return results;
}

export function getStudioFooterUrl(): string | null {
  if (!STUDIO_PROMOS_ENABLED) return null;
  const firstApp = getVisibleStudioApps()[0];
  return firstApp ? firstApp.safeUrl : getSafePromoUrl(STUDIO_HOME_URL);
}
