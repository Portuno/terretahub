import type {
  PublicDirectoryEvent,
  PublicEntityCard,
  PublicEntityDetail,
  PublicSubzone,
  PublicZone,
} from '../contracts/directory.js';
import { fold, many, one } from './query.js';

const DIRECTORY_CATEGORIES = [
  'emprendimiento',
  'tecnologia',
  'salud',
  'arte',
  'entretenimiento',
  'publico',
] as const;
import { asNumber, fail, limitOf, ok, text, type McpDb, type ToolOutcome } from './types.js';

const ENTITY_LIST =
  'id, name, tipo, ambito, cats, description, url, tags, zone_id, subzone_id, visibility';
const ENTITY_DETAIL =
  'id, name, tipo, ambito, cats, rol, org, description, url, tags, datos, soc, rel, dir, geo_precision, zone_id, subzone_id, lat, lon, conf, fuentes, visibility';
const EVENT_LIST =
  'id, name, cats, description, url, ini, fin, lugar, zone_id, subzone_id, recurrente, visibility';

const asStringArray = (value: unknown): string[] =>
  Array.isArray(value) ? value.map((item) => String(item)).filter(Boolean) : [];

const asPairs = (value: unknown, left: string, right: string): Array<Record<string, string>> => {
  if (!Array.isArray(value)) return [];
  return value
    .filter((item) => item && typeof item === 'object')
    .map((item) => {
      const row = item as Record<string, unknown>;
      return { [left]: String(row[left] || ''), [right]: String(row[right] || '') };
    })
    .filter((item) => item[left] && item[right]);
};

const loadAtlas = async (db: McpDb) => {
  const [zones, subzones] = await Promise.all([
    many(db.from('directory_zones').select('id, name, centroid_lat, centroid_lon').order('id', { ascending: true }).limit(20)),
    many(
      db
        .from('directory_subzones')
        .select('zone_id, idx, name, centroid_lat, centroid_lon')
        .order('zone_id', { ascending: true })
        .limit(80)
    ),
  ]);
  return { zones, subzones };
};

const zoneName = (zones: any[], id: number | null): string | null => {
  if (id === null) return null;
  const match = zones.find((row) => Number(row.id) === id);
  return match ? String(match.name) : null;
};

const subzoneName = (subzones: any[], zoneId: number | null, idx: number | null): string | null => {
  if (zoneId === null || idx === null) return null;
  const match = subzones.find((row) => Number(row.zone_id) === zoneId && Number(row.idx) === idx);
  return match ? String(match.name) : null;
};

export const listPublicZones = async (db: McpDb): Promise<ToolOutcome> => {
  const atlas = await loadAtlas(db);
  if (atlas.zones.error) return fail(atlas.zones.error);
  const zonas: PublicZone[] = atlas.zones.rows.map((row) => {
    const id = Number(row.id);
    const subzonas: PublicSubzone[] = atlas.subzones.error
      ? []
      : atlas.subzones.rows
          .filter((sub) => Number(sub.zone_id) === id)
          .map((sub) => ({
            zona_id: id,
            idx: Number(sub.idx),
            nombre: String(sub.name || ''),
            centroide: {
              lat: asNumber(sub.centroid_lat),
              lon: asNumber(sub.centroid_lon),
            },
          }));
    return {
      id,
      nombre: String(row.name || ''),
      centroide: { lat: asNumber(row.centroid_lat), lon: asNumber(row.centroid_lon) },
      subzonas,
    };
  });
  return ok({ rejilla: '6x6', zonas });
};

const isLookupError = (value: number | null | { error: string }): value is { error: string } =>
  Boolean(value && typeof value === 'object' && 'error' in value);

const resolveZoneId = async (db: McpDb, args: Record<string, unknown>): Promise<number | null | { error: string }> => {
  const byId = asNumber(args.zona_id ?? args.zone_id);
  if (byId !== null) return byId;
  const name = text(args.zona) || text(args.zone);
  if (!name) return null;
  const zones = await many(db.from('directory_zones').select('id, name').limit(20));
  if (zones.error) return { error: zones.error };
  const wanted = fold(name);
  const match = zones.rows.find((row) => fold(String(row.name || '')) === wanted);
  if (!match) return { error: 'No existe esa zona.' };
  return Number(match.id);
};

const resolveSubzoneIdx = async (
  db: McpDb,
  zoneId: number | null,
  args: Record<string, unknown>
): Promise<number | null | { error: string }> => {
  const byId = asNumber(args.subzona_id ?? args.subzone_id ?? args.subzona);
  if (byId !== null) return byId;
  const name = text(args.subzona_nombre);
  if (!name) return null;
  if (zoneId === null) return { error: 'Para filtrar por nombre de subzona hace falta la zona.' };
  const subzones = await many(db.from('directory_subzones').select('zone_id, idx, name').eq('zone_id', zoneId).limit(12));
  if (subzones.error) return { error: subzones.error };
  const wanted = fold(name);
  const match = subzones.rows.find((row) => fold(String(row.name || '')) === wanted);
  if (!match) return { error: 'No existe esa subzona.' };
  return Number(match.idx);
};

const categoryOf = (args: Record<string, unknown>): string | null => {
  const raw = text(args.categoria) || text(args.category);
  if (!raw) return null;
  return (DIRECTORY_CATEGORIES as readonly string[]).includes(raw) ? raw : '';
};

const mapEntityCard = (row: any, zones: any[], subzones: any[]): PublicEntityCard => {
  const zoneId = asNumber(row.zone_id);
  const subzoneId = asNumber(row.subzone_id);
  return {
    id: String(row.id),
    nombre: String(row.name || ''),
    tipo: String(row.tipo || ''),
    ambito: String(row.ambito || ''),
    categorias: asStringArray(row.cats),
    descripcion: row.description ? String(row.description) : null,
    url: row.url ? String(row.url) : null,
    tags: asStringArray(row.tags),
    zona_id: zoneId,
    subzona_id: subzoneId,
    zona: zoneName(zones, zoneId),
    subzona: subzoneName(subzones, zoneId, subzoneId),
    ruta: `/directorio/${row.id}`,
  };
};

export const searchEntities = async (db: McpDb, args: Record<string, unknown>): Promise<ToolOutcome> => {
  const categoria = categoryOf(args);
  if (categoria === '') return fail('La categoría no pertenece al directorio.');
  const zoneLookup = await resolveZoneId(db, args);
  if (isLookupError(zoneLookup)) return fail(zoneLookup.error);
  const zoneId = zoneLookup;
  const subzoneLookup = await resolveSubzoneIdx(db, zoneId, args);
  if (isLookupError(subzoneLookup)) return fail(subzoneLookup.error);
  const subzoneId = subzoneLookup;

  let query = db
    .from('directory_entities')
    .select(ENTITY_LIST)
    .eq('visibility', 'published')
    .order('name', { ascending: true })
    .limit(limitOf(args.limite));
  if (text(args.tipo)) query = query.eq('tipo', text(args.tipo));
  if (zoneId !== null) query = query.eq('zone_id', zoneId);
  if (subzoneId !== null) query = query.eq('subzone_id', subzoneId);
  if (categoria) query = query.overlaps('cats', [categoria]);
  if (text(args.texto)) query = query.ilike('name', `%${text(args.texto)}%`);

  const result = await many(query);
  if (result.error) return fail(result.error);
  const atlas = await loadAtlas(db);
  const published = result.rows.filter((row) => row.visibility !== 'hidden');
  return ok({
    entidades: published.map((row) => mapEntityCard(row, atlas.zones.rows, atlas.subzones.rows)),
  });
};

export const getEntity = async (db: McpDb, args: Record<string, unknown>): Promise<ToolOutcome> => {
  const id = text(args.id);
  if (!id) return ok({ faltantes: ['id'] });
  const found = await one(
    db.from('directory_entities').select(ENTITY_DETAIL).eq('id', id).eq('visibility', 'published').maybeSingle()
  );
  if (found.error) return fail(found.error);
  if (!found.row || found.row.visibility === 'hidden') return fail('No encontré esa ficha publicada.');
  const atlas = await loadAtlas(db);
  const card = mapEntityCard(found.row, atlas.zones.rows, atlas.subzones.rows);
  const entidad: PublicEntityDetail = {
    ...card,
    rol: found.row.rol ? String(found.row.rol) : null,
    org: found.row.org ? String(found.row.org) : null,
    datos: asPairs(found.row.datos, 'k', 'v') as Array<{ k: string; v: string }>,
    redes: asPairs(found.row.soc, 'k', 'u') as Array<{ k: string; u: string }>,
    relaciones: asStringArray(found.row.rel),
    direccion: found.row.dir ? String(found.row.dir) : null,
    precision_geo: found.row.geo_precision ? String(found.row.geo_precision) : null,
    lat: asNumber(found.row.lat),
    lon: asNumber(found.row.lon),
    confianza: String(found.row.conf || ''),
    fuentes: asStringArray(found.row.fuentes),
  };
  return ok({ entidad });
};

export const searchDirectoryEvents = async (db: McpDb, args: Record<string, unknown>): Promise<ToolOutcome> => {
  const categoria = categoryOf(args);
  if (categoria === '') return fail('La categoría no pertenece al directorio.');
  const zoneLookup = await resolveZoneId(db, args);
  if (isLookupError(zoneLookup)) return fail(zoneLookup.error);
  const zoneId = zoneLookup;
  const subzoneLookup = await resolveSubzoneIdx(db, zoneId, args);
  if (isLookupError(subzoneLookup)) return fail(subzoneLookup.error);
  const subzoneId = subzoneLookup;

  let query = db
    .from('directory_events')
    .select(EVENT_LIST)
    .eq('visibility', 'published')
    .order('ini', { ascending: true })
    .limit(limitOf(args.limite));
  if (zoneId !== null) query = query.eq('zone_id', zoneId);
  if (subzoneId !== null) query = query.eq('subzone_id', subzoneId);
  if (categoria) query = query.overlaps('cats', [categoria]);
  if (text(args.texto)) query = query.ilike('name', `%${text(args.texto)}%`);
  if (text(args.desde)) query = query.gte('ini', text(args.desde).slice(0, 10));
  if (text(args.hasta)) query = query.lte('ini', text(args.hasta).slice(0, 10));

  const result = await many(query);
  if (result.error) return fail(result.error);
  const atlas = await loadAtlas(db);
  const eventos: PublicDirectoryEvent[] = result.rows
    .filter((row) => row.visibility !== 'hidden')
    .map((row) => {
      const zone = asNumber(row.zone_id);
      const sub = asNumber(row.subzone_id);
      return {
        id: String(row.id),
        nombre: String(row.name || ''),
        categorias: asStringArray(row.cats),
        descripcion: row.description ? String(row.description) : null,
        url: row.url ? String(row.url) : null,
        inicio: row.ini ? String(row.ini) : null,
        fin: row.fin ? String(row.fin) : null,
        lugar: row.lugar ? String(row.lugar) : null,
        zona_id: zone,
        subzona_id: sub,
        zona: zoneName(atlas.zones.rows, zone),
        subzona: subzoneName(atlas.subzones.rows, zone, sub),
        recurrente: Boolean(row.recurrente),
        ruta: `/directorio/evento/${row.id}`,
        inscripcion: false as const,
      };
    });
  return ok({ eventos });
};

export const getDirectoryEvent = async (db: McpDb, args: Record<string, unknown>): Promise<ToolOutcome> => {
  const id = text(args.id);
  if (!id) return ok({ faltantes: ['id'] });
  const listed = await searchDirectoryEvents(db, { limite: 50 });
  if (listed.isError) return listed;
  const found = await one(
    db.from('directory_events').select(EVENT_LIST).eq('id', id).eq('visibility', 'published').maybeSingle()
  );
  if (found.error) return fail(found.error);
  if (!found.row || found.row.visibility === 'hidden') return fail('No encontré esa cita publicada.');
  const atlas = await loadAtlas(db);
  const zone = asNumber(found.row.zone_id);
  const sub = asNumber(found.row.subzone_id);
  const evento: PublicDirectoryEvent = {
    id: String(found.row.id),
    nombre: String(found.row.name || ''),
    categorias: asStringArray(found.row.cats),
    descripcion: found.row.description ? String(found.row.description) : null,
    url: found.row.url ? String(found.row.url) : null,
    inicio: found.row.ini ? String(found.row.ini) : null,
    fin: found.row.fin ? String(found.row.fin) : null,
    lugar: found.row.lugar ? String(found.row.lugar) : null,
    zona_id: zone,
    subzona_id: sub,
    zona: zoneName(atlas.zones.rows, zone),
    subzona: subzoneName(atlas.subzones.rows, zone, sub),
    recurrente: Boolean(found.row.recurrente),
    ruta: `/directorio/evento/${found.row.id}`,
    inscripcion: false,
  };
  return ok({ evento });
};
