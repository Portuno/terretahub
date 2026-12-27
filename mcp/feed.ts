import type { ActivityItem, AgoraFeedCard } from '../contracts/feed.js';
import { many, missingRelation } from './query.js';
import { asNumber, fail, limitOf, ok, text, type McpDb, type ToolOutcome } from './types.js';

const POST_COLUMNS =
  'id, author_id, content, created_at, image_urls, video_url, link_url, tags, likes_count, dislikes_count';
const POST_COLUMNS_SAFE = 'id, author_id, content, created_at, image_urls';

const countByPost = (rows: any[], postId: string, type: 'like' | 'dislike'): number =>
  rows.filter((row) => String(row.post_id) === postId && String(row.type) === type).length;

const loadAuthorZones = async (db: McpDb, authorIds: string[]) => {
  if (!authorIds.length) return new Map<string, { id: number; nombre: string }>();
  const prefs = await many(db.from('public_author_zones').select('user_id, zone_id').in('user_id', authorIds).limit(200));
  const source = prefs.error && missingRelation(prefs.error)
    ? await many(db.from('user_directory_prefs').select('user_id, zone_id').in('user_id', authorIds).limit(200))
    : prefs;
  if (source.error) return new Map<string, { id: number; nombre: string }>();
  const zoneIds = [...new Set(source.rows.map((row) => asNumber(row.zone_id)).filter((id): id is number => id !== null))];
  const zones = zoneIds.length
    ? await many(db.from('directory_zones').select('id, name').in('id', zoneIds).limit(20))
    : { rows: [], error: null, count: 0 };
  const names = new Map(zones.rows.map((row) => [Number(row.id), String(row.name || '')]));
  const mapped = new Map<string, { id: number; nombre: string }>();
  for (const row of source.rows) {
    const zoneId = asNumber(row.zone_id);
    if (zoneId === null) continue;
    mapped.set(String(row.user_id), { id: zoneId, nombre: names.get(zoneId) || '' });
  }
  return mapped;
};

export const readAgoraFeed = async (db: McpDb, args: Record<string, unknown>): Promise<ToolOutcome> => {
  const limite = limitOf(args.limite);
  let query = db.from('agora_posts').select(POST_COLUMNS).order('created_at', { ascending: false }).limit(limite);
  if (text(args.desde)) query = query.gte('created_at', text(args.desde));
  if (text(args.texto)) query = query.ilike('content', `%${text(args.texto)}%`);
  if (text(args.tag)) query = query.contains('tags', [text(args.tag)]);
  let posts = await many(query);
  if (posts.error) {
    let fallback = db.from('agora_posts').select(POST_COLUMNS_SAFE).order('created_at', { ascending: false }).limit(limite);
    if (text(args.desde)) fallback = fallback.gte('created_at', text(args.desde));
    if (text(args.texto)) fallback = fallback.ilike('content', `%${text(args.texto)}%`);
    posts = await many(fallback);
  }
  if (posts.error) return fail(posts.error);

  const authorIds = [...new Set(posts.rows.map((row) => String(row.author_id)))];
  const postIds = posts.rows.map((row) => String(row.id));
  const [profiles, comments, likes, zones] = await Promise.all([
    authorIds.length
      ? many(db.from('profiles').select('id, name, username, avatar, show_in_community').in('id', authorIds).limit(50))
      : Promise.resolve({ rows: [], error: null, count: 0 }),
    postIds.length
      ? many(db.from('agora_comments').select('id, post_id').in('post_id', postIds).limit(500))
      : Promise.resolve({ rows: [], error: null, count: 0 }),
    postIds.length
      ? many(db.from('agora_post_likes').select('post_id, type').in('post_id', postIds).limit(1000))
      : Promise.resolve({ rows: [], error: null, count: 0 }),
    loadAuthorZones(db, authorIds),
  ]);

  const authors = new Map(profiles.rows.map((row) => [String(row.id), row]));
  const commentCount = new Map<string, number>();
  for (const row of comments.error ? [] : comments.rows) {
    const id = String(row.post_id);
    commentCount.set(id, (commentCount.get(id) || 0) + 1);
  }

  let items: AgoraFeedCard[] = posts.rows.map((row) => {
    const author = authors.get(String(row.author_id));
    const visible = author ? author.show_in_community !== false : true;
    const tags = Array.isArray(row.tags) ? row.tags.map((tag: unknown) => String(tag)) : [];
    const likesCount =
      typeof row.likes_count === 'number' ? row.likes_count : countByPost(likes.error ? [] : likes.rows, String(row.id), 'like');
    const dislikesCount =
      typeof row.dislikes_count === 'number'
        ? row.dislikes_count
        : countByPost(likes.error ? [] : likes.rows, String(row.id), 'dislike');
    return {
      id: String(row.id),
      tipo: 'agora_post',
      contenido: String(row.content || ''),
      creado_en: String(row.created_at || ''),
      autor: {
        id: String(row.author_id),
        nombre: visible ? String(author?.name || 'Miembro') : 'Miembro',
        usuario: visible && author?.username ? String(author.username) : null,
        avatar: visible && author?.avatar ? String(author.avatar) : null,
      },
      zona: zones.get(String(row.author_id)) || null,
      categoria: tags[0] || null,
      tags,
      imagenes: Array.isArray(row.image_urls) ? row.image_urls.map((url: unknown) => String(url)).slice(0, 4) : [],
      video: row.video_url ? String(row.video_url) : null,
      enlace: row.link_url ? String(row.link_url) : null,
      likes: likesCount,
      dislikes: dislikesCount,
      comentarios: commentCount.get(String(row.id)) || 0,
      ruta: `/agora/post/${row.id}`,
    };
  });

  const zonaFiltro = text(args.zona);
  const zonaId = asNumber(args.zona_id);
  if (zonaFiltro || zonaId !== null) {
    items = items.filter((item) => {
      if (!item.zona) return false;
      if (zonaId !== null) return item.zona.id === zonaId;
      return item.zona.nombre.toLowerCase() === zonaFiltro.toLowerCase();
    });
  }

  return ok({ formato: 'feed.v1', items });
};

export const readRecentActivity = async (db: McpDb, args: Record<string, unknown>): Promise<ToolOutcome> => {
  const limite = limitOf(args.limite, 12);
  const [posts, quedadas, citas, entidades] = await Promise.all([
    many(db.from('agora_posts').select('id, content, created_at').order('created_at', { ascending: false }).limit(limite)),
    many(
      db
        .from('events')
        .select('id, title, slug, start_date, status')
        .eq('status', 'published')
        .order('start_date', { ascending: false })
        .limit(limite)
    ),
    many(
      db
        .from('directory_events')
        .select('id, name, ini, visibility')
        .eq('visibility', 'published')
        .order('ini', { ascending: false })
        .limit(limite)
    ),
    many(
      db
        .from('directory_entities')
        .select('id, name, updated_at, visibility')
        .eq('visibility', 'published')
        .order('updated_at', { ascending: false })
        .limit(limite)
    ),
  ]);

  const items: ActivityItem[] = [
    ...(posts.error ? [] : posts.rows).map((row) => ({
      id: String(row.id),
      tipo: 'agora_post' as const,
      titulo: String(row.content || '').slice(0, 140),
      creado_en: row.created_at ? String(row.created_at) : null,
      ruta: `/agora/post/${row.id}`,
    })),
    ...(quedadas.error ? [] : quedadas.rows).map((row) => ({
      id: String(row.id),
      tipo: 'quedada' as const,
      titulo: String(row.title || ''),
      creado_en: row.start_date ? String(row.start_date) : null,
      ruta: row.slug ? `/evento/${row.slug}` : '/eventos',
    })),
    ...(citas.error ? [] : citas.rows)
      .filter((row) => row.visibility !== 'hidden')
      .map((row) => ({
        id: String(row.id),
        tipo: 'cita_directorio' as const,
        titulo: String(row.name || ''),
        creado_en: row.ini ? String(row.ini) : null,
        ruta: `/directorio/evento/${row.id}`,
      })),
    ...(entidades.error ? [] : entidades.rows)
      .filter((row) => row.visibility !== 'hidden')
      .map((row) => ({
        id: String(row.id),
        tipo: 'entidad' as const,
        titulo: String(row.name || ''),
        creado_en: row.updated_at ? String(row.updated_at) : null,
        ruta: `/directorio/${row.id}`,
      })),
  ]
    .sort((left, right) => String(right.creado_en || '').localeCompare(String(left.creado_en || '')))
    .slice(0, limite);

  return ok({ items });
};
