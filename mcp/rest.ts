import {
  getCuratedItem,
  ingestCuratedItem,
  listCuratedItems,
  slopContract,
} from './ecosystem.js';
import {
  getDirectoryEvent,
  getEntity,
  listPublicZones,
  searchDirectoryEvents,
  searchEntities,
} from './directory.js';
import { readAgoraFeed, readRecentActivity } from './feed.js';
import { getPublicProfile, listCommunityNodes, readTerritorialProgress } from './profiles.js';
import type { ExecuteOptions, McpDb, ToolOutcome } from './types.js';

export interface RestRequest {
  method: string;
  path: string;
  query: Record<string, unknown>;
  body: Record<string, unknown>;
  userId: string | null;
  options: ExecuteOptions;
}

const jsonOf = (outcome: ToolOutcome, okStatus = 200) => ({
  status: outcome.isError ? (String(outcome.body.error || '').includes('sesión') ? 401 : 400) : okStatus,
  body: outcome.body,
});

const segmentsOf = (path: string): string[] =>
  path
    .replace(/^\/api\/v1\/?/, '')
    .split('/')
    .map((part) => decodeURIComponent(part))
    .filter(Boolean);

export const handleV1 = async (db: McpDb, req: RestRequest): Promise<{ status: number; body: Record<string, unknown> }> => {
  const method = req.method.toUpperCase();
  const parts = segmentsOf(req.path);
  const query = { ...req.query, ...req.body };

  if (method === 'GET' && parts.length === 0) {
    return {
      status: 200,
      body: {
        nombre: 'Terreta Hub API v1',
        pilares: ['web', 'mobile', 'mcp'],
        mcp: '/api/mcp',
        rutas: [
          'GET /api/v1/feed',
          'GET /api/v1/actividad',
          'GET /api/v1/directorio/zonas',
          'GET /api/v1/directorio/entidades',
          'GET /api/v1/directorio/entidades/:id',
          'GET /api/v1/directorio/eventos',
          'GET /api/v1/directorio/eventos/:id',
          'GET /api/v1/perfiles/:usuario',
          'GET /api/v1/nodos',
          'GET /api/v1/yo/progreso',
          'GET /api/v1/ecosistema/contrato',
          'GET /api/v1/ecosistema/curados',
          'POST /api/v1/ecosistema/curados',
        ],
      },
    };
  }

  if (method === 'GET' && parts[0] === 'feed') return jsonOf(await readAgoraFeed(db, query));
  if (method === 'GET' && parts[0] === 'actividad') return jsonOf(await readRecentActivity(db, query));
  if (method === 'GET' && parts[0] === 'nodos') return jsonOf(await listCommunityNodes(db, query));
  if (method === 'GET' && parts[0] === 'directorio' && parts[1] === 'zonas') return jsonOf(await listPublicZones(db));
  if (method === 'GET' && parts[0] === 'directorio' && parts[1] === 'entidades' && parts[2]) {
    return jsonOf(await getEntity(db, { id: parts[2] }));
  }
  if (method === 'GET' && parts[0] === 'directorio' && parts[1] === 'entidades') {
    return jsonOf(await searchEntities(db, query));
  }
  if (method === 'GET' && parts[0] === 'directorio' && parts[1] === 'eventos' && parts[2]) {
    return jsonOf(await getDirectoryEvent(db, { id: parts[2] }));
  }
  if (method === 'GET' && parts[0] === 'directorio' && parts[1] === 'eventos') {
    return jsonOf(await searchDirectoryEvents(db, query));
  }
  if (method === 'GET' && parts[0] === 'perfiles' && parts[1]) {
    return jsonOf(await getPublicProfile(db, { usuario: parts[1] }));
  }
  if (method === 'GET' && parts[0] === 'yo' && parts[1] === 'progreso') {
    return jsonOf(await readTerritorialProgress(db, req.userId));
  }
  if (method === 'GET' && parts[0] === 'ecosistema' && parts[1] === 'contrato') return jsonOf(slopContract());
  if (method === 'GET' && parts[0] === 'ecosistema' && parts[1] === 'curados' && parts[2]) {
    return jsonOf(await getCuratedItem(db, { id: parts[2] }));
  }
  if (method === 'GET' && parts[0] === 'ecosistema' && parts[1] === 'curados') {
    return jsonOf(await listCuratedItems(db, query));
  }
  if (method === 'POST' && parts[0] === 'ecosistema' && parts[1] === 'curados') {
    const outcome = await ingestCuratedItem(db, req.body, req.options);
    const unauthorized = String(outcome.body.error || '').includes('clave de ecosistema');
    return { status: outcome.isError ? (unauthorized ? 401 : 400) : 200, body: outcome.body };
  }

  return { status: 404, body: { error: 'Esa ruta no existe.' } };
};
