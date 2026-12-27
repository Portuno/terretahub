/** Contrato slopornot.v4: curaduría 1–12 en 4 bandas, tags, comentario y acción. */

export const SLOPORNOT_CONTRACT = 'slopornot.v4' as const;

export const SLOPORNOT_BANDS = [
  { banda: 1, min: 1, max: 3, clave: 'descartar', etiqueta: 'Descartar' },
  { banda: 2, min: 4, max: 6, clave: 'revisar', etiqueta: 'Revisar' },
  { banda: 3, min: 7, max: 9, clave: 'apto', etiqueta: 'Apto' },
  { banda: 4, min: 10, max: 12, clave: 'destacar', etiqueta: 'Destacar' },
] as const;

export type SlopBand = (typeof SLOPORNOT_BANDS)[number]['banda'];
export type SlopBandKey = (typeof SLOPORNOT_BANDS)[number]['clave'];

export const SLOPORNOT_ACTIONS = ['descartar', 'revisar', 'publicar', 'destacar', 'vincular'] as const;
export type SlopAction = (typeof SLOPORNOT_ACTIONS)[number];

export const SLOPORNOT_TARGETS = [
  'agora_post',
  'directory_entity',
  'directory_event',
  'profile',
  'external',
] as const;
export type SlopTargetType = (typeof SLOPORNOT_TARGETS)[number];

export interface SlopOrNotItem {
  contrato: typeof SLOPORNOT_CONTRACT;
  id: string;
  score: number;
  banda: SlopBand;
  accion: SlopAction;
  comentario: string;
  tags: string[];
  fuente: string;
  target_type: SlopTargetType;
  target_id: string | null;
  titulo: string | null;
  url: string | null;
}

export const bandaFromScore = (score: number): SlopBand | null => {
  if (!Number.isInteger(score) || score < 1 || score > 12) return null;
  if (score <= 3) return 1;
  if (score <= 6) return 2;
  if (score <= 9) return 3;
  return 4;
};

export const bandMeta = (banda: SlopBand) => SLOPORNOT_BANDS.find((item) => item.banda === banda) || null;

const isAction = (value: string): value is SlopAction =>
  (SLOPORNOT_ACTIONS as readonly string[]).includes(value);

const isTarget = (value: string): value is SlopTargetType =>
  (SLOPORNOT_TARGETS as readonly string[]).includes(value);

export const parseSlopOrNotItem = (
  input: Record<string, unknown>
): { item: SlopOrNotItem | null; error: string | null } => {
  const id = typeof input.id === 'string' ? input.id.trim() : '';
  const score = Number(input.score);
  const banda = bandaFromScore(score);
  const accionRaw = typeof input.accion === 'string' ? input.accion.trim() : '';
  const comentario = typeof input.comentario === 'string' ? input.comentario.trim() : '';
  const fuente = typeof input.fuente === 'string' ? input.fuente.trim() : '';
  const targetTypeRaw = typeof input.target_type === 'string' ? input.target_type.trim() : 'external';
  const targetId = typeof input.target_id === 'string' && input.target_id.trim() ? input.target_id.trim() : null;
  const tags = Array.isArray(input.tags)
    ? input.tags.map((tag) => String(tag).trim()).filter(Boolean).slice(0, 16)
    : [];

  if (!id) return { item: null, error: 'Falta el id del ítem curado.' };
  if (!banda) return { item: null, error: 'El score tiene que ser un entero entre 1 y 12.' };
  if (input.banda !== undefined && Number(input.banda) !== banda) {
    return { item: null, error: 'La banda no coincide con el score.' };
  }
  if (!isAction(accionRaw)) return { item: null, error: 'La acción no pertenece al contrato slopornot.v4.' };
  if (!fuente) return { item: null, error: 'Falta la fuente del ítem curado.' };
  if (!isTarget(targetTypeRaw)) return { item: null, error: 'El destino no es válido.' };
  if (targetTypeRaw !== 'external' && !targetId) {
    return { item: null, error: 'Hace falta target_id para vincular el ítem al Hub.' };
  }

  return {
    item: {
      contrato: SLOPORNOT_CONTRACT,
      id,
      score,
      banda,
      accion: accionRaw,
      comentario,
      tags,
      fuente,
      target_type: targetTypeRaw,
      target_id: targetId,
      titulo: typeof input.titulo === 'string' ? input.titulo.trim() || null : null,
      url: typeof input.url === 'string' ? input.url.trim() || null : null,
    },
    error: null,
  };
};
