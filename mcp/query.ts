import { clean, type McpDb } from './types.js';

export const many = async (
  query: any
): Promise<{ rows: any[]; error: string | null; count: number | null }> => {
  try {
    const { data, error, count } = await query;
    if (error) return { rows: [], error: clean(error.message), count: null };
    return { rows: Array.isArray(data) ? data : [], error: null, count: typeof count === 'number' ? count : null };
  } catch (error) {
    return { rows: [], error: clean(error instanceof Error ? error.message : undefined), count: null };
  }
};

export const one = async (query: any): Promise<{ row: any | null; error: string | null }> => {
  try {
    const { data, error } = await query;
    if (error) return { row: null, error: clean(error.message) };
    return { row: data ?? null, error: null };
  } catch (error) {
    return { row: null, error: clean(error instanceof Error ? error.message : undefined) };
  }
};

export const missingRelation = (message: string | null): boolean =>
  Boolean(message && /does not exist|schema cache|could not find|no existe/i.test(message));

export const fold = (value: string): string =>
  value
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');

export type { McpDb };
