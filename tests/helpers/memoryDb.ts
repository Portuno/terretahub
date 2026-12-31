import type { McpDb } from '../../mcp/types';

class Query {
  action: 'select' | 'insert' | 'update' | 'delete' = 'select';
  payload: Record<string, unknown> | null = null;
  filters: Array<{ op: string; column: string; value: unknown }> = [];
  head = false;
  limitN: number | null = null;
  orderCol: string | null = null;
  ascending = true;
  mode: 'many' | 'one' | 'maybe' = 'many';

  constructor(
    private readonly db: MemoryDb,
    private readonly table: string
  ) {}

  select(_columns?: string, options?: { count?: string; head?: boolean }) {
    this.head = Boolean(options?.head);
    return this;
  }

  insert(payload: Record<string, unknown>) {
    this.action = 'insert';
    this.payload = payload;
    return this;
  }

  update(payload: Record<string, unknown>) {
    this.action = 'update';
    this.payload = payload;
    return this;
  }

  delete() {
    this.action = 'delete';
    return this;
  }

  eq(column: string, value: unknown) {
    this.filters.push({ op: 'eq', column, value });
    return this;
  }

  in(column: string, value: unknown[]) {
    this.filters.push({ op: 'in', column, value });
    return this;
  }

  ilike(column: string, value: string) {
    this.filters.push({ op: 'ilike', column, value });
    return this;
  }

  gte(column: string, value: unknown) {
    this.filters.push({ op: 'gte', column, value });
    return this;
  }

  lte(column: string, value: unknown) {
    this.filters.push({ op: 'lte', column, value });
    return this;
  }

  overlaps(column: string, value: unknown[]) {
    this.filters.push({ op: 'overlaps', column, value });
    return this;
  }

  contains(column: string, value: unknown[]) {
    this.filters.push({ op: 'contains', column, value });
    return this;
  }

  order(column: string, options?: { ascending?: boolean }) {
    this.orderCol = column;
    this.ascending = options?.ascending !== false;
    return this;
  }

  limit(value: number) {
    this.limitN = value;
    return this;
  }

  maybeSingle() {
    this.mode = 'maybe';
    return this.run();
  }

  single() {
    this.mode = 'one';
    return this.run();
  }

  then<T>(
    resolve: (value: { data: unknown; error: { message: string } | null; count: number | null }) => T,
    reject?: (reason: unknown) => T
  ) {
    return this.run().then(resolve, reject);
  }

  private matches(row: Record<string, unknown>): boolean {
    return this.filters.every((filter) => {
      const current = row[filter.column];
      if (filter.op === 'eq') return String(current) === String(filter.value);
      if (filter.op === 'in') return (filter.value as unknown[]).map(String).includes(String(current));
      if (filter.op === 'ilike') {
        const needle = String(filter.value).replace(/%/g, '').toLowerCase();
        return String(current || '').toLowerCase().includes(needle);
      }
      if (filter.op === 'gte') return String(current) >= String(filter.value);
      if (filter.op === 'lte') return String(current) <= String(filter.value);
      if (filter.op === 'overlaps' || filter.op === 'contains') {
        const haystack = Array.isArray(current) ? current.map(String) : [];
        const needles = (filter.value as unknown[]).map(String);
        return filter.op === 'contains'
          ? needles.every((item) => haystack.includes(item))
          : needles.some((item) => haystack.includes(item));
      }
      return true;
    });
  }

  private rows(): Record<string, unknown>[] {
    if (!this.db.tables[this.table]) this.db.tables[this.table] = [];
    let rows = this.db.tables[this.table].filter((row) => this.matches(row));
    if (this.orderCol) {
      const column = this.orderCol;
      rows = [...rows].sort((left, right) => {
        const compared = String(left[column] ?? '').localeCompare(String(right[column] ?? ''));
        return this.ascending ? compared : -compared;
      });
    }
    if (this.limitN !== null) rows = rows.slice(0, this.limitN);
    return rows;
  }

  private async run() {
    if (this.db.missing.has(this.table)) {
      return { data: null, error: { message: `relation ${this.table} does not exist` }, count: null };
    }
    if (!this.db.tables[this.table]) this.db.tables[this.table] = [];
    if (this.action === 'insert') {
      const row = { id: this.payload?.id || `id-${this.db.tables[this.table].length + 1}`, ...(this.payload || {}) };
      this.db.tables[this.table].push(row);
      if (this.mode === 'many') return { data: null, error: null, count: null };
      return { data: row, error: null, count: null };
    }
    if (this.action === 'update') {
      this.rows().forEach((row) => Object.assign(row, this.payload));
      return { data: null, error: null, count: null };
    }
    if (this.action === 'delete') {
      const matched = new Set(this.rows());
      this.db.tables[this.table] = this.db.tables[this.table].filter((row) => !matched.has(row));
      return { data: null, error: null, count: null };
    }
    const rows = this.rows();
    if (this.head) return { data: null, error: null, count: rows.length };
    if (this.mode === 'one') {
      return rows[0]
        ? { data: rows[0], error: null, count: rows.length }
        : { data: null, error: { message: 'sin fila' }, count: 0 };
    }
    if (this.mode === 'maybe') return { data: rows[0] || null, error: null, count: rows.length };
    return { data: rows, error: null, count: rows.length };
  }
}

export class MemoryDb implements McpDb {
  missing = new Set<string>();
  tables: Record<string, Record<string, unknown>[]> = {
    directory_zones: [
      { id: 1, name: 'Ciutat de València', centroid_lat: 39.47, centroid_lon: -0.37 },
      { id: 2, name: 'Paterna', centroid_lat: 39.5, centroid_lon: -0.44 },
    ],
    directory_subzones: [
      { zone_id: 1, idx: 1, name: 'Ciutat Vella', centroid_lat: 39.47, centroid_lon: -0.37 },
      { zone_id: 1, idx: 2, name: 'Eixample–Extramurs', centroid_lat: 39.47, centroid_lon: -0.38 },
    ],
    directory_entities: [
      {
        id: 'org-1',
        name: 'Colmena',
        tipo: 'juridica',
        ambito: 'ciudad',
        cats: ['emprendimiento'],
        description: 'Espacio de comunidad',
        url: 'https://example.com',
        tags: ['hub'],
        datos: [{ k: 'Qué es', v: 'Espacio' }],
        soc: [{ k: 'web', u: 'https://example.com' }],
        rel: [],
        dir: 'Carrer de Cavallers',
        geo_precision: 'sede',
        zone_id: 1,
        subzone_id: 1,
        lat: 39.47,
        lon: -0.37,
        conf: 'V',
        fuentes: ['https://example.com'],
        visibility: 'published',
        updated_at: '2026-12-01T10:00:00Z',
      },
      {
        id: 'org-hidden',
        name: 'Oculta',
        tipo: 'juridica',
        ambito: 'ciudad',
        cats: ['emprendimiento'],
        visibility: 'hidden',
        zone_id: 1,
        subzone_id: 1,
      },
    ],
    directory_events: [
      {
        id: 'city-1',
        name: 'Feria',
        cats: ['arte'],
        description: 'Cita cultural',
        ini: '2026-12-18',
        lugar: 'Centro',
        zone_id: 1,
        subzone_id: 1,
        recurrente: false,
        visibility: 'published',
      },
      {
        id: 'city-hidden',
        name: 'Cita oculta',
        cats: ['arte'],
        visibility: 'hidden',
        zone_id: 1,
      },
    ],
    agora_posts: [
      {
        id: 'post-1',
        author_id: 'user-1',
        content: 'Quedada en Ciutat Vella',
        created_at: '2026-12-20T10:00:00Z',
        image_urls: ['https://example.com/foto.jpg'],
        tags: ['comunidad'],
        likes_count: 3,
        dislikes_count: 1,
      },
    ],
    agora_comments: [{ id: 'c-1', post_id: 'post-1', author_id: 'user-2', content: 'Me apunto' }],
    agora_post_likes: [
      { post_id: 'post-1', type: 'like' },
      { post_id: 'post-1', type: 'like' },
      { post_id: 'post-1', type: 'dislike' },
    ],
    profiles: [
      { id: 'user-1', name: 'Ana', username: 'ana', avatar: '', role: 'normal', show_in_community: true },
      { id: 'user-2', name: 'Beto', username: 'beto', avatar: '', role: 'normal', show_in_community: false },
    ],
    link_bio_profiles: [],
    projects: [{ id: 'proj-1', name: 'Huerto', slogan: 'Verde de barrio', author_id: 'user-1', status: 'published' }],
    events: [
      {
        id: 'event-1',
        title: 'Mate',
        slug: 'ana-mate',
        start_date: '2026-12-21T18:00:00Z',
        status: 'published',
      },
    ],
    public_author_zones: [{ user_id: 'user-1', zone_id: 1 }],
    user_directory_prefs: [
      {
        user_id: 'user-1',
        zone_id: 1,
        focus_mode: 'explore',
        interest_tags: ['cultura'],
        seeking: ['eventos'],
        consent_personalization: true,
      },
    ],
    user_directory_flags: [{ id: 'flag-1', user_id: 'user-1', target_type: 'entity', target_id: 'org-1', flag: 'saved' }],
    user_totes_wallet: [{ user_id: 'user-1', balance: 24, total_earned: 36 }],
    user_totes_topic_completions: [{ user_id: 'user-1', topic_key: 'perfil' }],
    ecosystem_curated_items: [],
    blogs: [
      {
        id: 'blog-1',
        author_id: 'user-1',
        title: 'Mapa de Ciutat Vella',
        slug: 'ana-mapa-ciutat-vella',
        excerpt: 'Notas de barrio',
        content: 'Un recorrido por espacios publicados.',
        primary_tag: 'ciudad',
        tags: ['mapa'],
        status: 'published',
        created_at: '2026-12-18T10:00:00Z',
      },
    ],
    agent_onboarding_drafts: [],
    mcp_audit: [],
    mcp_proposals: [],
    criba_votes: [],
    criba_prefs: [],
    criba_mutes: [],
  };

  from(table: string) {
    if (!this.tables[table]) this.tables[table] = [];
    return new Query(this, table);
  }
}
