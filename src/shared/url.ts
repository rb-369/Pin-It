const TRACKING_PARAM_PREFIXES = ['utm_'];
const TRACKING_PARAMS = new Set([
  'fbclid',
  'gclid',
  'dclid',
  'msclkid',
  'mc_cid',
  'mc_eid',
  'ref',
  'source',
  'igshid',
]);

function isTrackingParam(key: string): boolean {
  const lower = key.toLowerCase();
  if (TRACKING_PARAMS.has(lower)) return true;
  return TRACKING_PARAM_PREFIXES.some((prefix) => lower.startsWith(prefix));
}

export function normalizeUrl(rawUrl: string): string {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return rawUrl;
    }

    // Keep meaningful query parameters sorted deterministically
    const entries: Array<[string, string]> = [];
    parsed.searchParams.forEach((value, key) => {
      if (!isTrackingParam(key)) {
        entries.push([key, value]);
      }
    });
    entries.sort(([aKey, aVal], [bKey, bVal]) => {
      const kCmp = aKey.localeCompare(bKey);
      return kCmp !== 0 ? kCmp : aVal.localeCompare(bVal);
    });

    const search = entries.length
      ? `?${new URLSearchParams(entries).toString()}`
      : '';

    // Strip trailing slash on non-root paths
    let pathname = parsed.pathname;
    if (pathname.length > 1 && pathname.endsWith('/')) {
      pathname = pathname.slice(0, -1);
    }

    // Preserve SPA hash routes (#/ or #!/)
    const hash =
      parsed.hash.startsWith('#/') || parsed.hash.startsWith('#!/')
        ? parsed.hash
        : '';

    return `${parsed.origin}${pathname}${search}${hash}`;
  } catch {
    return rawUrl;
  }
}

export function getHostname(rawUrl: string): string {
  try {
    return new URL(rawUrl).hostname.replace(/^www\./, '');
  } catch {
    return rawUrl;
  }
}
