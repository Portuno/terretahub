/** Contrato corrientes.v1: temas anónimos de la criba, peso 1–12 de slopornot.v4. */

import { bandaFromScore } from './slopornot.js';

export const CORRIENTES_CONTRACT = 'corrientes.v1' as const;

export const CORRIENTES_WINDOW_DAYS = 7;
export const CORRIENTES_MIN_PERSONAS = 5;

export const CORRIENTES_TENDENCIAS = ['sube', 'baja'] as const;
export type CorrienteTendencia = (typeof CORRIENTES_TENDENCIAS)[number];

export interface CorrienteTema {
  nombre: string;
  peso: number;
  tendencia: CorrienteTendencia;
  personas: number;
}

export interface CorrientesPayload {
  contrato: typeof CORRIENTES_CONTRACT;
  temas: CorrienteTema[];
}

export interface CribaVoteForCorriente {
  user_id: string;
  tema: string;
  score: number;
  created_at: string;
}

export interface CribaPrefForCorriente {
  user_id: string;
  sumar_a_corrientes: boolean;
}

const DAY_MS = 24 * 60 * 60 * 1000;

const clampPeso = (value: number): number => Math.max(1, Math.min(12, Math.round(value)));

const normalizeTema = (value: string): string => value.trim().replace(/\s+/g, ' ').slice(0, 48);

export const emptyCorrientes = (): CorrientesPayload => ({
  contrato: CORRIENTES_CONTRACT,
  temas: [],
});

export const sanitizeCorrienteTema = (input: Record<string, unknown>): CorrienteTema | null => {
  const nombre = normalizeTema(typeof input.nombre === 'string' ? input.nombre : '');
  const peso = Number(input.peso);
  const personas = Number(input.personas);
  const tendenciaRaw = typeof input.tendencia === 'string' ? input.tendencia.trim() : '';
  if (!nombre) return null;
  if (!bandaFromScore(peso)) return null;
  if (!Number.isInteger(personas) || personas < CORRIENTES_MIN_PERSONAS) return null;
  if (tendenciaRaw !== 'sube' && tendenciaRaw !== 'baja') return null;
  return { nombre, peso, tendencia: tendenciaRaw, personas };
};

export const sanitizeCorrientesPayload = (temas: unknown): CorrientesPayload => {
  const rows = Array.isArray(temas) ? temas : [];
  return {
    contrato: CORRIENTES_CONTRACT,
    temas: rows
      .map((row) => (row && typeof row === 'object' ? sanitizeCorrienteTema(row as Record<string, unknown>) : null))
      .filter((row): row is CorrienteTema => Boolean(row)),
  };
};

const average = (scores: number[]): number =>
  scores.length ? scores.reduce((sum, score) => sum + score, 0) / scores.length : 0;

/**
 * Agrega votos de quienes aceptaron. Un tema sale con 5 personas distintas.
 * No incluye usuarios, textos ni enlaces.
 */
export const aggregateCorrientes = (
  votes: CribaVoteForCorriente[],
  prefs: CribaPrefForCorriente[],
  now = new Date()
): CorrientesPayload => {
  const opted = new Set(
    prefs.filter((pref) => pref.sumar_a_corrientes).map((pref) => String(pref.user_id))
  );
  const currentStart = new Date(now.getTime() - CORRIENTES_WINDOW_DAYS * DAY_MS).toISOString();
  const previousStart = new Date(now.getTime() - CORRIENTES_WINDOW_DAYS * 2 * DAY_MS).toISOString();

  const current = new Map<string, { scores: number[]; people: Set<string> }>();
  const previous = new Map<string, number[]>();

  for (const vote of votes) {
    if (!opted.has(String(vote.user_id))) continue;
    if (!bandaFromScore(Number(vote.score))) continue;
    const nombre = normalizeTema(String(vote.tema || ''));
    if (!nombre) continue;
    const created = String(vote.created_at || '');
    if (created >= currentStart) {
      const bucket = current.get(nombre) || { scores: [], people: new Set<string>() };
      bucket.scores.push(Number(vote.score));
      bucket.people.add(String(vote.user_id));
      current.set(nombre, bucket);
    } else if (created >= previousStart) {
      const scores = previous.get(nombre) || [];
      scores.push(Number(vote.score));
      previous.set(nombre, scores);
    }
  }

  const temas: CorrienteTema[] = [];
  for (const [nombre, bucket] of current) {
    if (bucket.people.size < CORRIENTES_MIN_PERSONAS) continue;
    const peso = clampPeso(average(bucket.scores));
    const previousScores = previous.get(nombre) || [];
    const previousPeso = previousScores.length ? clampPeso(average(previousScores)) : 0;
    temas.push({
      nombre,
      peso,
      tendencia: peso >= previousPeso ? 'sube' : 'baja',
      personas: bucket.people.size,
    });
  }

  temas.sort((left, right) => right.peso - left.peso || right.personas - left.personas || left.nombre.localeCompare(right.nombre, 'es'));
  return { contrato: CORRIENTES_CONTRACT, temas };
};
