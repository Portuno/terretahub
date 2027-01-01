import {
  aggregateCorrientes,
  CORRIENTES_CONTRACT,
  emptyCorrientes,
  sanitizeCorrientesPayload,
  type CribaPrefForCorriente,
  type CribaVoteForCorriente,
} from '../contracts/corrientes.js';
import { many, missingRelation } from './query.js';
import { ok, type McpDb, type ToolOutcome } from './types.js';

const publicBody = (temas: unknown): ToolOutcome => ok({ ...sanitizeCorrientesPayload(temas) });

const fromTables = async (db: McpDb): Promise<ToolOutcome> => {
  const [votes, prefs] = await Promise.all([
    many(db.from('criba_votes').select('user_id, tema, score, created_at').limit(5000)),
    many(db.from('criba_prefs').select('user_id, sumar_a_corrientes').limit(5000)),
  ]);
  if ((votes.error && missingRelation(votes.error)) || (prefs.error && missingRelation(prefs.error))) {
    return ok({ ...emptyCorrientes() });
  }
  if (votes.error || prefs.error) return ok({ ...emptyCorrientes() });
  const payload = aggregateCorrientes(
    votes.rows as CribaVoteForCorriente[],
    prefs.rows as CribaPrefForCorriente[]
  );
  return ok({ ...payload });
};

export const listCorrientes = async (db: McpDb): Promise<ToolOutcome> => {
  if (db.rpc) {
    try {
      const { data, error } = await db.rpc('corrientes_v1');
      if (!error) {
        const rows = Array.isArray(data) ? data : [];
        return publicBody(rows);
      }
      if (error && missingRelation(error.message || '')) {
        return fromTables(db);
      }
    } catch {
      /* seguir con las tablas o lista vacía */
    }
  }
  try {
    return await fromTables(db);
  } catch {
    return ok({ contrato: CORRIENTES_CONTRACT, temas: [] });
  }
};
