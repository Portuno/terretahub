export type McpDb = {
  from: (table: string) => any;
  rpc?: (fn: string, args?: Record<string, unknown>) => PromiseLike<{ data: unknown; error: { message?: string } | null }>;
};

export interface ToolOutcome {
  body: Record<string, unknown>;
  isError: boolean;
}

export interface ExecuteOptions {
  ecosystem?: boolean;
  ingestDb?: McpDb | null;
  agentic?: boolean;
}

export const text = (value: unknown): string => (typeof value === 'string' ? value.trim() : '');

export const clean = (message?: string): string =>
  (message || 'No se pudo completar la acción.').replace(/\s+/g, ' ').slice(0, 240);

export const ok = (body: Record<string, unknown>): ToolOutcome => ({ body, isError: false });
export const fail = (message: string): ToolOutcome => ({ body: { error: message }, isError: true });

export const limitOf = (value: unknown, fallback = 20): number => {
  const parsed = Number(value);
  if (!Number.isFinite(parsed)) return fallback;
  return Math.max(1, Math.min(50, Math.floor(parsed)));
};

export const asNumber = (value: unknown): number | null => {
  if (value === null || value === undefined || value === '') return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
};
