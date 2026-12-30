import { timingSafeEqual } from 'node:crypto';

export const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET,POST,OPTIONS',
  'Access-Control-Allow-Headers': 'Authorization, Content-Type, Accept, X-Terreta-Ecosystem-Key, X-Terreta-Agent-Key',
};

export const applyCors = (res: { setHeader: (key: string, value: string) => void }): void => {
  for (const [key, value] of Object.entries(corsHeaders)) res.setHeader(key, value);
};

export const bearerToken = (header: unknown): string =>
  typeof header === 'string' && /^Bearer\s+/i.test(header) ? header.replace(/^Bearer\s+/i, '').trim() : '';

export const ecosystemKeyFromEnv = (): string => process.env.TERRETA_ECOSYSTEM_API_KEY || '';
export const agentKeyFromEnv = (): string => process.env.TERRETA_AGENT_API_KEY || '';

const matchesSecret = (provided: string, expected: string): boolean => {
  if (!expected || !provided) return false;
  const left = Buffer.from(provided);
  const right = Buffer.from(expected);
  if (left.length !== right.length) return false;
  return timingSafeEqual(left, right);
};

export const matchesEcosystemKey = (provided: string): boolean =>
  matchesSecret(provided, ecosystemKeyFromEnv()) || matchesSecret(provided, agentKeyFromEnv());

export const readEcosystemCredential = (headers: Record<string, unknown> | undefined): string => {
  const agent = headers?.['x-terreta-agent-key'];
  if (typeof agent === 'string' && agent.trim()) return agent.trim();
  const dedicated = headers?.['x-terreta-ecosystem-key'];
  if (typeof dedicated === 'string' && dedicated.trim()) return dedicated.trim();
  return bearerToken(headers?.authorization);
};
