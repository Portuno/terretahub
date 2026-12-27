import { timingSafeEqual } from 'node:crypto';

export const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET,POST,OPTIONS',
  'Access-Control-Allow-Headers': 'Authorization, Content-Type, Accept, X-Terreta-Ecosystem-Key',
};

export const applyCors = (res: { setHeader: (key: string, value: string) => void }): void => {
  for (const [key, value] of Object.entries(corsHeaders)) res.setHeader(key, value);
};

export const bearerToken = (header: unknown): string =>
  typeof header === 'string' && /^Bearer\s+/i.test(header) ? header.replace(/^Bearer\s+/i, '').trim() : '';

export const ecosystemKeyFromEnv = (): string => process.env.TERRETA_ECOSYSTEM_API_KEY || '';

export const matchesEcosystemKey = (provided: string): boolean => {
  const expected = ecosystemKeyFromEnv();
  if (!expected || !provided) return false;
  const left = Buffer.from(provided);
  const right = Buffer.from(expected);
  if (left.length !== right.length) return false;
  return timingSafeEqual(left, right);
};

export const readEcosystemCredential = (headers: Record<string, unknown> | undefined): string => {
  const dedicated = headers?.['x-terreta-ecosystem-key'];
  if (typeof dedicated === 'string' && dedicated.trim()) return dedicated.trim();
  return bearerToken(headers?.authorization);
};
