/** Lee el JSON que exporta Slop or Not. Un archivo roto no lanza: devuelve error y lista vacía. */

export interface SlopJsonItem {
  id: string;
  texto: string;
  autor: string;
  url: string | null;
  creado_en: string | null;
  peso: number | null;
  tags: string[];
}

export interface SlopJsonParse {
  items: SlopJsonItem[];
  error: string | null;
}

const MAX_ITEMS = 240;
const EXCERPT = 240;

const asRecord = (value: unknown): Record<string, unknown> | null =>
  value && typeof value === 'object' && !Array.isArray(value) ? (value as Record<string, unknown>) : null;

const asText = (value: unknown): string => (typeof value === 'string' ? value.trim() : '');

const excerptOf = (value: string): string => value.replace(/\s+/g, ' ').trim().slice(0, EXCERPT);

const scoreOf = (value: unknown): number | null => {
  const parsed = Number(value);
  if (!Number.isInteger(parsed) || parsed < 1 || parsed > 12) return null;
  return parsed;
};

const tagsOf = (value: unknown): string[] => {
  if (!Array.isArray(value)) return [];
  return value
    .map((tag) => {
      if (typeof tag === 'string') return tag.trim();
      const row = asRecord(tag);
      return row ? asText(row.entity_name) || asText(row.nombre) || asText(row.name) : '';
    })
    .filter(Boolean)
    .slice(0, 8);
};

const pushItem = (out: SlopJsonItem[], item: SlopJsonItem) => {
  if (!item.texto && !item.url) return;
  if (out.length >= MAX_ITEMS) return;
  if (out.some((row) => row.id === item.id)) return;
  out.push(item);
};

const visit = (node: unknown, out: SlopJsonItem[], depth: number) => {
  if (!node || depth > 8 || out.length >= MAX_ITEMS) return;
  if (Array.isArray(node)) {
    node.forEach((child) => visit(child, out, depth + 1));
    return;
  }
  const row = asRecord(node);
  if (!row) return;

  const vote = asText(row.vote);
  if (asText(row.text) && row.id && (vote === 'slop' || vote === 'not')) {
    const stamp = Number(row.timestamp);
    const created = Number.isFinite(stamp) ? new Date(stamp).toISOString() : asText(row.createdAt) || null;
    pushItem(out, {
      id: String(row.id),
      texto: excerptOf(asText(row.text)),
      autor: asText(row.author) || asText(row.authorName) || 'Autor',
      url: asText(row.url) || asText(row.link) || null,
      creado_en: created,
      peso: vote === 'slop' ? 2 : 8,
      tags: tagsOf(row.tags),
    });
    return;
  }

  if (asText(row.title) && row.id && row.feedLabel) {
    pushItem(out, {
      id: String(row.id),
      texto: excerptOf([asText(row.title), asText(row.text)].filter(Boolean).join(' ')),
      autor: asText(row.author) || 'Autor',
      url: asText(row.url) || null,
      creado_en: asText(row.createdAt) || null,
      peso: scoreOf(row.weight) || scoreOf(row.score),
      tags: tagsOf(row.tags),
    });
    return;
  }

  if (asText(row.text) && (row.link || row.id || row.url)) {
    pushItem(out, {
      id: String(row.id || row.link || row.url),
      texto: excerptOf(asText(row.text)),
      autor: asText(row.authorName) || asText(row.author) || asText(row.authorUsername) || 'Autor',
      url: asText(row.link) || asText(row.url) || null,
      creado_en: asText(row.createdAt) || asText(row.created_at) || null,
      peso: scoreOf(row.weight) || scoreOf(row.score),
      tags: tagsOf(row.tags),
    });
    return;
  }

  for (const value of Object.values(row)) visit(value, out, depth + 1);
};

export const parseSlopOrNotExport = (raw: string): SlopJsonParse => {
  const text = String(raw || '').replace(/^\ufeff/, '').trim();
  if (!text) return { items: [], error: 'El archivo está vacío.' };
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    return { items: [], error: 'Ese JSON no se puede leer.' };
  }
  const items: SlopJsonItem[] = [];
  try {
    visit(parsed, items, 0);
  } catch {
    return { items: [], error: 'Ese JSON no se puede leer.' };
  }
  if (!items.length) return { items: [], error: 'No encontré publicaciones de Slop or Not en ese JSON.' };
  return { items, error: null };
};
