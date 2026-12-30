/** Parseo de rutas `/api/v1` para Vercel: query `path`, segmentos dinámicos y `req.url`. */

const V1_PREFIX = '/api/v1';

const firstString = (value: unknown): string => {
  if (Array.isArray(value)) return value.map((item) => String(item ?? '')).filter(Boolean).join('/');
  if (typeof value === 'string') return value;
  if (typeof value === 'number') return String(value);
  return '';
};

const decodePart = (part: string): string => {
  try {
    return decodeURIComponent(part);
  } catch {
    return part;
  }
};

export const splitPath = (value: string): string[] =>
  value
    .split('?')[0]
    .split('#')[0]
    .split('/')
    .map((part) => decodePart(part).trim())
    .filter(Boolean);

const stripV1Prefix = (parts: string[]): string[] => {
  if (parts[0] === 'api' && parts[1] === 'v1') return parts.slice(2);
  if (parts[0] === 'v1') return parts.slice(1);
  return parts;
};

const joinV1 = (parts: string[]): string => (parts.length ? `${V1_PREFIX}/${parts.join('/')}` : V1_PREFIX);

const pathnameOf = (url: string): string => {
  const raw = url.trim();
  if (!raw) return '';
  try {
    if (/^https?:\/\//i.test(raw)) return new URL(raw).pathname;
  } catch {
    /* usar el recorte manual */
  }
  return raw.split('?')[0].split('#')[0];
};

const queryFromUrl = (url: string): URLSearchParams => {
  const raw = url.trim();
  const qIndex = raw.indexOf('?');
  if (qIndex < 0) return new URLSearchParams();
  return new URLSearchParams(raw.slice(qIndex + 1));
};

const nestedDynamicParts = (query: Record<string, unknown>): string[] => {
  const keys = [
    ['seg1', 'seg2', 'seg3', 'seg4'],
    ['first', 'second', 'third'],
    ['a', 'b', 'c'],
  ];
  for (const group of keys) {
    const parts = group.map((key) => firstString(query[key])).filter(Boolean);
    if (parts.length >= 2) return parts.flatMap((part) => splitPath(part));
  }
  return [];
};

export const resolveV1Path = (input: {
  query?: Record<string, unknown> | null;
  url?: string | null;
}): string => {
  const query = input.query || {};
  const fromQueryPath = stripV1Prefix(splitPath(firstString(query.path)));
  if (fromQueryPath.length) return joinV1(fromQueryPath);

  const fromNested = nestedDynamicParts(query);
  if (fromNested.length) return joinV1(stripV1Prefix(fromNested));

  const url = typeof input.url === 'string' ? input.url : '';
  const fromUrlQuery = stripV1Prefix(splitPath(queryFromUrl(url).get('path') || ''));
  if (fromUrlQuery.length) return joinV1(fromUrlQuery);

  const fromUrl = stripV1Prefix(splitPath(pathnameOf(url)));
  if (fromUrl.length) return joinV1(fromUrl);

  const pathname = pathnameOf(url).replace(/\/+$/, '') || V1_PREFIX;
  if (pathname === V1_PREFIX || pathname === '/api/v1/index') return V1_PREFIX;
  return V1_PREFIX;
};

export const queryWithoutPath = (
  query: Record<string, unknown> | null | undefined
): Record<string, unknown> => {
  const next: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(query || {})) {
    if (key === 'path' || key === 'seg1' || key === 'seg2' || key === 'seg3' || key === 'seg4') continue;
    next[key] = Array.isArray(value) ? value[0] : value;
  }
  return next;
};

export const segmentsOf = (path: string): string[] => stripV1Prefix(splitPath(path));
