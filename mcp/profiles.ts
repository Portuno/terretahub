import type { CommunityNode, PublicProfile, TerritorialProgress } from '../contracts/profile.js';
import { many, missingRelation, one } from './query.js';
import { asNumber, fail, limitOf, ok, text, type McpDb, type ToolOutcome } from './types.js';

const slugify = (value: string): string =>
  value
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');

const projectSlug = (name: string, id: string): string => slugify(name) || `id-${id}`;

const publicZoneOf = async (db: McpDb, userId: string) => {
  const prefs = await one(db.from('public_author_zones').select('user_id, zone_id').eq('user_id', userId).maybeSingle());
  const row =
    prefs.error && missingRelation(prefs.error)
      ? (await one(db.from('user_directory_prefs').select('user_id, zone_id').eq('user_id', userId).maybeSingle())).row
      : prefs.row;
  const zoneId = asNumber(row?.zone_id);
  if (zoneId === null) return null;
  const zone = await one(db.from('directory_zones').select('id, name').eq('id', zoneId).maybeSingle());
  return { id: zoneId, nombre: String(zone.row?.name || '') };
};

export const getPublicProfile = async (db: McpDb, args: Record<string, unknown>): Promise<ToolOutcome> => {
  const username = text(args.usuario) || text(args.username);
  const id = text(args.id);
  if (!username && !id) return ok({ faltantes: ['usuario'] });

  let query = db.from('profiles').select('id, name, username, avatar, role, show_in_community').limit(1);
  query = id ? query.eq('id', id) : query.eq('username', username);
  const found = await one(query.maybeSingle());
  if (found.error) return fail(found.error);
  if (!found.row) return fail('No encontré ese perfil público.');

  const bio = await one(
    db
      .from('link_bio_profiles')
      .select('username, custom_slug, is_published')
      .eq('user_id', found.row.id)
      .eq('is_published', true)
      .maybeSingle()
  );
  const visible = found.row.show_in_community !== false;
  if (!visible && !bio.row) return fail('Ese perfil no es público.');

  const [posts, projects, zona] = await Promise.all([
    many(
      db
        .from('agora_posts')
        .select('id, content, created_at')
        .eq('author_id', found.row.id)
        .order('created_at', { ascending: false })
        .limit(8)
    ),
    many(
      db
        .from('projects')
        .select('id, name, slogan, status')
        .eq('author_id', found.row.id)
        .eq('status', 'published')
        .limit(8)
    ),
    publicZoneOf(db, String(found.row.id)),
  ]);

  const perfil: PublicProfile = {
    id: String(found.row.id),
    nombre: visible ? String(found.row.name || '') : String(bio.row?.username || found.row.username || ''),
    usuario: String(found.row.username || ''),
    avatar: found.row.avatar ? String(found.row.avatar) : null,
    rol: found.row.role ? String(found.row.role) : null,
    visible_en_comunidad: visible,
    link_bio: bio.row
      ? { ruta: `/p/${bio.row.custom_slug || bio.row.username}`, publicado: true }
      : null,
    zona,
    actividad: {
      posts: (posts.error ? [] : posts.rows).map((row) => ({
        id: String(row.id),
        contenido: String(row.content || ''),
        creado_en: String(row.created_at || ''),
        ruta: `/agora/post/${row.id}`,
      })),
      proyectos: (projects.error ? [] : projects.rows).map((row) => ({
        id: String(row.id),
        nombre: String(row.name || ''),
        frase: row.slogan ? String(row.slogan) : null,
        ruta: `/proyecto/${projectSlug(String(row.name || ''), String(row.id))}`,
      })),
    },
  };
  return ok({ perfil });
};

export const listCommunityNodes = async (db: McpDb, args: Record<string, unknown>): Promise<ToolOutcome> => {
  const limite = limitOf(args.limite);
  const [people, entities] = await Promise.all([
    many(
      db
        .from('profiles')
        .select('id, name, username, show_in_community')
        .eq('show_in_community', true)
        .limit(limite)
    ),
    many(
      db
        .from('directory_entities')
        .select('id, name, zone_id, visibility')
        .eq('visibility', 'published')
        .limit(limite)
    ),
  ]);
  if (people.error) return fail(people.error);
  const nodos: CommunityNode[] = [
    ...people.rows.map((row) => ({
      id: String(row.id),
      clase: 'perfil' as const,
      nombre: String(row.name || ''),
      usuario: row.username ? String(row.username) : null,
      zona_id: null,
      ruta: row.username ? `/p/${row.username}` : '/miembros',
    })),
    ...(entities.error ? [] : entities.rows)
      .filter((row) => row.visibility !== 'hidden')
      .map((row) => ({
        id: String(row.id),
        clase: 'entidad' as const,
        nombre: String(row.name || ''),
        usuario: null,
        zona_id: asNumber(row.zone_id),
        ruta: `/directorio/${row.id}`,
      })),
  ].slice(0, limite);
  return ok({ nodos });
};

export const readTerritorialProgress = async (db: McpDb, userId: string | null): Promise<ToolOutcome> => {
  if (!userId) return fail('Hace falta una sesión.');
  const [prefs, flags, wallet, topics] = await Promise.all([
    one(
      db
        .from('user_directory_prefs')
        .select('zone_id, focus_mode, interest_tags, seeking')
        .eq('user_id', userId)
        .maybeSingle()
    ),
    many(db.from('user_directory_flags').select('id').eq('user_id', userId).limit(200)),
    one(db.from('user_totes_wallet').select('balance, total_earned').eq('user_id', userId).maybeSingle()),
    many(db.from('user_totes_topic_completions').select('topic_key').eq('user_id', userId).limit(20)),
  ]);

  const zoneId = asNumber(prefs.row?.zone_id);
  const zone =
    zoneId === null ? null : await one(db.from('directory_zones').select('id, name').eq('id', zoneId).maybeSingle());
  const walletMissing = Boolean(wallet.error && missingRelation(wallet.error));
  const progreso: TerritorialProgress = {
    usuario_id: userId,
    zona_id: zoneId,
    zona: zone?.row?.name ? String(zone.row.name) : null,
    modo: prefs.row?.focus_mode ? String(prefs.row.focus_mode) : null,
    intereses: Array.isArray(prefs.row?.interest_tags) ? prefs.row.interest_tags.map(String) : [],
    busca: Array.isArray(prefs.row?.seeking) ? prefs.row.seeking.map(String) : [],
    guardados: flags.error ? 0 : flags.rows.length,
    terris: {
      disponible: !walletMissing && !wallet.error,
      saldo: wallet.row ? Number(wallet.row.balance) || 0 : walletMissing ? null : 0,
      total_ganado: wallet.row ? Number(wallet.row.total_earned) || 0 : walletMissing ? null : 0,
      temas_completados: topics.error ? [] : topics.rows.map((row) => String(row.topic_key)),
    },
  };
  return ok({ progreso });
};
