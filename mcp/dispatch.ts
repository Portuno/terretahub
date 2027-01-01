import { getPublicBlog, listPublicBlogs } from './blogs.js';
import { listCorrientes } from './corrientes.js';
import { getCuratedItem, ingestCuratedItem, listCuratedItems, slopContract } from './ecosystem.js';
import { getDirectoryEvent, getEntity, listPublicZones, searchDirectoryEvents, searchEntities } from './directory.js';
import { readAgoraFeed, readRecentActivity } from './feed.js';
import {
  getOnboardingGuide,
  readOnboardingDraft,
  submitOnboardingDraft,
} from './onboarding.js';
import { getPublicProfile, listCommunityNodes, readTerritorialProgress } from './profiles.js';
import {
  ECOSYSTEM_AUTH_READ_TOOLS,
  ECOSYSTEM_READ_TOOLS,
  ECOSYSTEM_WRITE_TOOLS,
} from './catalog.js';
import { fail, type ExecuteOptions, type McpDb, type ToolOutcome } from './types.js';

const READ = new Set<string>(ECOSYSTEM_READ_TOOLS);
const AUTH_READ = new Set<string>(ECOSYSTEM_AUTH_READ_TOOLS);
const WRITE = new Set<string>(ECOSYSTEM_WRITE_TOOLS);

export const isEcosystemTool = (name: string): boolean => READ.has(name) || AUTH_READ.has(name) || WRITE.has(name);

export const executeEcosystemTool = async (
  db: McpDb,
  userId: string | null,
  name: string,
  args: Record<string, unknown>,
  options: ExecuteOptions = {}
): Promise<ToolOutcome> => {
  if (name === 'listar_zonas') return listPublicZones(db);
  if (name === 'buscar_entidades') return searchEntities(db, args);
  if (name === 'ver_entidad') return getEntity(db, args);
  if (name === 'buscar_citas_directorio') return searchDirectoryEvents(db, args);
  if (name === 'ver_cita_directorio') return getDirectoryEvent(db, args);
  if (name === 'feed_agora') return readAgoraFeed(db, args);
  if (name === 'actividad_reciente') return readRecentActivity(db, args);
  if (name === 'ver_perfil') return getPublicProfile(db, args);
  if (name === 'listar_nodos') return listCommunityNodes(db, args);
  if (name === 'progreso_territorial') return readTerritorialProgress(db, userId);
  if (name === 'contrato_slopornot') return slopContract();
  if (name === 'listar_items_curados') return listCuratedItems(db, args);
  if (name === 'ver_item_curado') return getCuratedItem(db, args);
  if (name === 'listar_corrientes') return listCorrientes(db);
  if (name === 'listar_articulos') return listPublicBlogs(db, args);
  if (name === 'ver_articulo') return getPublicBlog(db, args);
  if (name === 'guia_alta_evento') return getOnboardingGuide({ modelo: 'evento' });
  if (name === 'guia_alta_proyecto') return getOnboardingGuide({ modelo: 'proyecto' });
  if (name === 'guia_alta_entidad') return getOnboardingGuide({ modelo: 'entidad' });
  if (name === 'ver_borrador_alta') return readOnboardingDraft(db, args, options);
  if (name === 'registrar_item_curado') return ingestCuratedItem(db, args, options);
  if (name === 'enviar_alta_evento') return submitOnboardingDraft(db, 'evento', args, options);
  if (name === 'enviar_alta_proyecto') return submitOnboardingDraft(db, 'proyecto', args, options);
  if (name === 'enviar_alta_entidad') return submitOnboardingDraft(db, 'entidad', args, options);
  return fail('Esa herramienta no existe.');
};

export const readEcosystemResource = async (db: McpDb, uri: string): Promise<ToolOutcome | null> => {
  if (uri === 'terreta://directorio/rejilla') return listPublicZones(db);
  if (uri === 'terreta://agora/feed') return readAgoraFeed(db, { limite: 20 });
  if (uri === 'terreta://actividad/reciente') return readRecentActivity(db, { limite: 20 });
  if (uri === 'terreta://ecosistema/slopornot') return slopContract();
  if (uri === 'terreta://ecosistema/curados') return listCuratedItems(db, { limite: 20 });
  if (uri === 'terreta://ecosistema/corrientes') return listCorrientes(db);
  if (uri === 'terreta://blog/articulos') return listPublicBlogs(db, { limite: 20 });
  if (uri === 'terreta://agentes/politica') return slopContract();
  return null;
};
