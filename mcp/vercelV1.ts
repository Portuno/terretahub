import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import type { VercelRequest, VercelResponse } from '@vercel/node';
import { applyCors, bearerToken, matchesEcosystemKey, readEcosystemCredential } from './http.js';
import { handleV1 } from './rest.js';

const queryOf = (req: VercelRequest): Record<string, unknown> => {
  const query: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(req.query || {})) {
    if (key === 'path') continue;
    query[key] = Array.isArray(value) ? value[0] : value;
  }
  return query;
};

const pathOf = (req: VercelRequest): string => {
  const raw = req.query?.path;
  if (Array.isArray(raw)) return `/api/v1/${raw.join('/')}`;
  if (typeof raw === 'string' && raw) return `/api/v1/${raw}`;
  const url = typeof req.url === 'string' ? req.url.split('?')[0] : '/api/v1';
  return url || '/api/v1';
};

export default async function handler(req: VercelRequest, res: VercelResponse): Promise<void> {
  applyCors(res);
  if (req.method === 'OPTIONS') {
    res.status(204).end();
    return;
  }

  try {
    const url = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || '';
    const key = process.env.SUPABASE_ANON_KEY || process.env.VITE_SUPABASE_ANON_KEY || '';
    if (!url || !key) {
      res.status(500).json({ error: 'Falta la configuración de Supabase.' });
      return;
    }

    const headers = req.headers as Record<string, unknown>;
    const ecosystemCredential = readEcosystemCredential(headers);
    const ecosystem = matchesEcosystemKey(ecosystemCredential);
    const token = ecosystem ? '' : bearerToken(req.headers.authorization);
    const db: SupabaseClient = createClient(url, key, {
      global: { headers: token ? { Authorization: `Bearer ${token}` } : {} },
      auth: { persistSession: false, autoRefreshToken: false },
    });

    let userId: string | null = null;
    if (token) {
      const { data, error } = await db.auth.getUser(token);
      if (error || !data.user) {
        res.status(401).json({ error: 'La sesión no es válida.' });
        return;
      }
      userId = data.user.id;
    }

    const service = process.env.SUPABASE_SERVICE_ROLE_KEY || '';
    const ingestDb =
      ecosystem && service
        ? createClient(url, service, { auth: { persistSession: false, autoRefreshToken: false } })
        : null;

    const body = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : req.body || {};
    const result = await handleV1(db, {
      method: req.method || 'GET',
      path: pathOf(req),
      query: queryOf(req),
      body: body && typeof body === 'object' ? (body as Record<string, unknown>) : {},
      userId,
      options: { ecosystem, ingestDb },
    });
    res.status(result.status).json(result.body);
  } catch (error) {
    res.status(500).json({ error: error instanceof Error ? error.message : 'No se pudo completar la acción.' });
  }
}
