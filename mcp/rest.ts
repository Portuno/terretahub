import { AGENT_POLICY } from '../contracts/agentPolicy.js';
import { rejectAgoraWritePath } from './agoraGuard.js';
import { getPublicBlog, listPublicBlogs } from './blogs.js';
import {
  getCuratedItem,
  ingestCuratedItem,
  listCuratedItems,
  slopContract,
} from './ecosystem.js';
import { listCorrientes } from './corrientes.js';
import {
  getDirectoryEvent,
  getEntity,
  listPublicZones,
  searchDirectoryEvents,
  searchEntities,
} from './directory.js';
import { readAgoraFeed, readRecentActivity } from './feed.js';
import {
  claimOnboardingDraft,
  getOnboardingGuide,
  listOnboardingGuides,
  readOnboardingDraft,
  submitOnboardingDraft,
} from './onboarding.js';
import { getPublicProfile, listCommunityNodes, readTerritorialProgress } from './profiles.js';
import type { ExecuteOptions, McpDb, ToolOutcome } from './types.js';
import { segmentsOf } from './v1Path.js';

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

const writeStatus = (outcome: ToolOutcome) => {
  const message = String(outcome.body.error || '');
  if (message.includes('solo lectura') || message.includes('no puede reclamar')) return 403;
  if (message.includes('sesión')) return 401;
  if (message.includes('clave')) return 401;
  return outcome.isError ? 400 : 200;
};

export const handleV1 = async (db: McpDb, req: RestRequest): Promise<{ status: number; body: Record<string, unknown> }> => {
  const method = req.method.toUpperCase();
  const parts = segmentsOf(req.path);
  const query = { ...req.query, ...req.body };
  const agoraBlock = rejectAgoraWritePath(method, parts);
  if (agoraBlock) return agoraBlock;

  if (method === 'GET' && parts.length === 0) {
    return {
      status: 200,
      body: {
        nombre: 'Terreta Hub API v1',
        pilares: ['web', 'mobile', 'mcp'],
        mcp: '/api/mcp',
        politica_agentes: AGENT_POLICY,
        rutas: [
          'GET /api/v1/feed',
          'GET /api/v1/actividad',
          'GET /api/v1/blog',
          'GET /api/v1/blog/:slug',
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
          'GET /api/v1/ecosistema/corrientes',
          'GET /api/v1/onboarding/guias',
          'GET /api/v1/onboarding/guias/:modelo',
          'POST /api/v1/onboarding/evento',
          'POST /api/v1/onboarding/proyecto',
          'POST /api/v1/onboarding/entidad',
          'GET /api/v1/onboarding/borrador/:token',
          'POST /api/v1/onboarding/reclamar',
        ],
      },
    };
  }

  if (method === 'GET' && parts[0] === 'feed') return jsonOf(await readAgoraFeed(db, query));
  if (method === 'GET' && parts[0] === 'actividad') return jsonOf(await readRecentActivity(db, query));
  if (method === 'GET' && parts[0] === 'nodos') return jsonOf(await listCommunityNodes(db, query));
  if (method === 'GET' && parts[0] === 'blog' && parts[1]) return jsonOf(await getPublicBlog(db, { slug: parts[1], id: query.id }));
  if (method === 'GET' && parts[0] === 'blog') return jsonOf(await listPublicBlogs(db, query));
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
  if (method === 'GET' && parts[0] === 'ecosistema' && parts[1] === 'corrientes') {
    const outcome = await listCorrientes(db);
    return { status: 200, body: outcome.body };
  }
  if (method === 'POST' && parts[0] === 'ecosistema' && parts[1] === 'curados') {
    const outcome = await ingestCuratedItem(db, req.body, req.options);
    const unauthorized = String(outcome.body.error || '').includes('clave de ecosistema');
    return { status: outcome.isError ? (unauthorized ? 401 : 400) : 200, body: outcome.body };
  }

  if (method === 'GET' && parts[0] === 'onboarding' && parts[1] === 'guias' && parts[2]) {
    return jsonOf(getOnboardingGuide({ modelo: parts[2] }));
  }
  if (method === 'GET' && parts[0] === 'onboarding' && parts[1] === 'guias') {
    return jsonOf(listOnboardingGuides());
  }
  if (method === 'GET' && parts[0] === 'onboarding' && parts[1] === 'borrador' && parts[2]) {
    return jsonOf(await readOnboardingDraft(db, { token: parts[2] }, req.options));
  }
  if (method === 'POST' && parts[0] === 'onboarding' && (parts[1] === 'evento' || parts[1] === 'proyecto' || parts[1] === 'entidad')) {
    const outcome = await submitOnboardingDraft(db, parts[1], req.body, req.options);
    return { status: writeStatus(outcome), body: outcome.body };
  }
  if (method === 'POST' && parts[0] === 'onboarding' && parts[1] === 'reclamar') {
    const outcome = await claimOnboardingDraft(db, req.userId, { ...req.body, ...req.query }, req.options);
    return { status: writeStatus(outcome), body: outcome.body };
  }

  return { status: 404, body: { error: 'Esa ruta no existe.' } };
};
