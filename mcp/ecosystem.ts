import { AGENT_POLICY } from '../contracts/agentPolicy.js';
import {
  parseSlopOrNotItem,
  SLOPORNOT_ACTIONS,
  SLOPORNOT_BANDS,
  SLOPORNOT_CONTRACT,
  SLOPORNOT_TARGETS,
  type SlopOrNotItem,
} from '../contracts/slopornot.js';
import { many, missingRelation, one } from './query.js';
import { fail, limitOf, ok, text, type ExecuteOptions, type McpDb, type ToolOutcome } from './types.js';

const TABLE = 'ecosystem_curated_items';

const mapRow = (row: any): SlopOrNotItem => ({
  contrato: SLOPORNOT_CONTRACT,
  id: String(row.id),
  score: Number(row.score),
  banda: Number(row.banda) as SlopOrNotItem['banda'],
  accion: row.accion,
  comentario: String(row.comentario || ''),
  tags: Array.isArray(row.tags) ? row.tags.map(String) : [],
  fuente: String(row.fuente || ''),
  target_type: row.target_type,
  target_id: row.target_id ? String(row.target_id) : null,
  titulo: row.titulo ? String(row.titulo) : null,
  url: row.url ? String(row.url) : null,
});

export const slopContract = (): ToolOutcome =>
  ok({
    contrato: SLOPORNOT_CONTRACT,
    score: { min: 1, max: 12 },
    bandas: SLOPORNOT_BANDS,
    acciones: SLOPORNOT_ACTIONS,
    destinos: SLOPORNOT_TARGETS,
    campos: ['id', 'score', 'banda', 'accion', 'comentario', 'tags', 'fuente', 'target_type', 'target_id'],
    politica_agentes: AGENT_POLICY,
  });

export const listCuratedItems = async (db: McpDb, args: Record<string, unknown>): Promise<ToolOutcome> => {
  let query = db
    .from(TABLE)
    .select('id, score, banda, accion, comentario, tags, fuente, target_type, target_id, titulo, url, visibility')
    .eq('visibility', 'published')
    .order('score', { ascending: false })
    .limit(limitOf(args.limite));
  if (text(args.target_type)) query = query.eq('target_type', text(args.target_type));
  if (text(args.target_id)) query = query.eq('target_id', text(args.target_id));
  if (args.banda !== undefined && args.banda !== '') query = query.eq('banda', Number(args.banda));
  const result = await many(query);
  if (result.error && missingRelation(result.error)) {
    return ok({
      contrato: SLOPORNOT_CONTRACT,
      items: [],
      pendiente: 'Falta aplicar la migración supabase/migrations/20261227_ecosystem_mcp.sql.',
    });
  }
  if (result.error) return fail(result.error);
  return ok({
    contrato: SLOPORNOT_CONTRACT,
    items: result.rows.filter((row) => row.visibility !== 'hidden').map(mapRow),
  });
};

export const getCuratedItem = async (db: McpDb, args: Record<string, unknown>): Promise<ToolOutcome> => {
  const id = text(args.id);
  if (!id) return ok({ faltantes: ['id'] });
  const found = await one(
    db
      .from(TABLE)
      .select('id, score, banda, accion, comentario, tags, fuente, target_type, target_id, titulo, url, visibility')
      .eq('id', id)
      .eq('visibility', 'published')
      .maybeSingle()
  );
  if (found.error && missingRelation(found.error)) {
    return fail('Falta aplicar la migración de ecosistema antes de consultar ítems curados.');
  }
  if (found.error) return fail(found.error);
  if (!found.row || found.row.visibility === 'hidden') return fail('No encontré ese ítem curado.');
  return ok({ item: mapRow(found.row) });
};

export const ingestCuratedItem = async (
  db: McpDb,
  args: Record<string, unknown>,
  options: ExecuteOptions
): Promise<ToolOutcome> => {
  if (!options.ecosystem) return fail('Hace falta la clave de ecosistema.');
  if (!options.ingestDb) return fail('Falta SUPABASE_SERVICE_ROLE_KEY para registrar ítems curados.');
  const parsed = parseSlopOrNotItem(args);
  if (!parsed.item) return fail(parsed.error || 'El ítem no cumple slopornot.v4.');
  const writer = options.ingestDb || db;
  const payload = {
    id: parsed.item.id,
    score: parsed.item.score,
    banda: parsed.item.banda,
    accion: parsed.item.accion,
    comentario: parsed.item.comentario,
    tags: parsed.item.tags,
    fuente: parsed.item.fuente,
    target_type: parsed.item.target_type,
    target_id: parsed.item.target_id,
    titulo: parsed.item.titulo,
    url: parsed.item.url,
    visibility: 'published',
  };
  const existing = await one(writer.from(TABLE).select('id').eq('id', parsed.item.id).maybeSingle());
  if (existing.error && missingRelation(existing.error)) {
    return fail('Falta aplicar la migración de ecosistema antes de registrar ítems.');
  }
  if (existing.error) return fail(existing.error);
  if (existing.row) {
    const updated = await writer.from(TABLE).update(payload).eq('id', parsed.item.id);
    if (updated.error) return fail(updated.error.message || 'No pude actualizar el ítem curado.');
    return ok({ item: parsed.item, actualizado: true });
  }
  const inserted = await one(writer.from(TABLE).insert(payload).select('id').single());
  if (inserted.error) return fail(inserted.error);
  return ok({ item: parsed.item, actualizado: false });
};
