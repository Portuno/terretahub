import { many, one } from './query.js';
import { fail, limitOf, ok, text, type McpDb, type ToolOutcome } from './types.js';

const LIST = 'id, author_id, title, slug, excerpt, primary_tag, tags, status, created_at';
const DETAIL = 'id, author_id, title, slug, excerpt, content, primary_tag, tags, status, created_at, updated_at';

const authorMap = async (db: McpDb, ids: string[]) => {
  if (!ids.length) return new Map<string, { nombre: string; usuario: string }>();
  const profiles = await many(db.from('profiles').select('id, name, username').in('id', ids).limit(50));
  return new Map(
    profiles.rows.map((row) => [String(row.id), { nombre: String(row.name || ''), usuario: String(row.username || '') }])
  );
};

const cardOf = (row: any, authors: Map<string, { nombre: string; usuario: string }>) => {
  const author = authors.get(String(row.author_id)) || { nombre: '', usuario: '' };
  const usuario = author.usuario;
  return {
    id: String(row.id),
    titulo: String(row.title || ''),
    slug: String(row.slug || ''),
    extracto: row.excerpt ? String(row.excerpt) : null,
    etiqueta: row.primary_tag ? String(row.primary_tag) : null,
    tags: Array.isArray(row.tags) ? row.tags.map(String) : [],
    creado_en: row.created_at ? String(row.created_at) : null,
    autor: { nombre: author.nombre || null, usuario: usuario || null },
    ruta: usuario && row.slug ? `/blog/${usuario}/${row.slug}` : '/blogs',
  };
};

export const listPublicBlogs = async (db: McpDb, args: Record<string, unknown>): Promise<ToolOutcome> => {
  let query = db.from('blogs').select(LIST).eq('status', 'published').order('created_at', { ascending: false }).limit(limitOf(args.limite));
  if (text(args.texto)) query = query.ilike('title', `%${text(args.texto)}%`);
  const result = await many(query);
  if (result.error) return fail(result.error);
  const authors = await authorMap(db, [...new Set(result.rows.map((row) => String(row.author_id)))]);
  return ok({ articulos: result.rows.filter((row) => row.status === 'published').map((row) => cardOf(row, authors)) });
};

export const getPublicBlog = async (db: McpDb, args: Record<string, unknown>): Promise<ToolOutcome> => {
  if (!text(args.id) && !text(args.slug)) return ok({ faltantes: ['id'] });
  let query = db.from('blogs').select(DETAIL).eq('status', 'published').limit(1);
  query = text(args.id) ? query.eq('id', text(args.id)) : query.eq('slug', text(args.slug));
  const found = await one(query.maybeSingle());
  if (found.error) return fail(found.error);
  if (!found.row || found.row.status !== 'published') return fail('No encontré ese artículo publicado.');
  const authors = await authorMap(db, [String(found.row.author_id)]);
  return ok({
    articulo: {
      ...cardOf(found.row, authors),
      contenido: found.row.content ? String(found.row.content) : '',
    },
  });
};
