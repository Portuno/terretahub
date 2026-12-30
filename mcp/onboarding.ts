import { randomUUID } from 'node:crypto';
import { guideFor, ONBOARDING_GUIDES, type OnboardingKind } from '../contracts/agentOnboarding.js';
import { AGENT_POLICY, claimLinkFor, DIRECTORY_CATEGORY_SLUGS, SITE_ORIGIN } from '../contracts/agentPolicy.js';
import { missingRelation, many, one } from './query.js';
import { fail, ok, text, type ExecuteOptions, type McpDb, type ToolOutcome } from './types.js';

const TABLE = 'agent_onboarding_drafts';
const CATS = new Set<string>(DIRECTORY_CATEGORY_SLUGS);

const asCats = (value: unknown): string[] => {
  const raw = Array.isArray(value) ? value : typeof value === 'string' ? value.split(',') : [];
  return [...new Set(raw.map((item) => String(item).trim().toLowerCase()).filter(Boolean))];
};

const slugify = (value: string): string =>
  value
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');

const writerOf = (db: McpDb, options: ExecuteOptions): McpDb | null => options.ingestDb || (options.ecosystem ? db : null);

export const listOnboardingGuides = (): ToolOutcome =>
  ok({
    politica: AGENT_POLICY,
    modelos: Object.values(ONBOARDING_GUIDES),
  });

export const getOnboardingGuide = (args: Record<string, unknown>): ToolOutcome => {
  const guide = guideFor(text(args.modelo) || text(args.kind));
  if (!guide) return fail('Indica modelo: evento, proyecto o entidad.');
  return ok({ guia: guide, politica: AGENT_POLICY });
};

export const eventDraftFaltantes = (args: Record<string, unknown>): string[] => {
  const missing: string[] = [];
  if (text(args.name).length < 3) missing.push('name');
  if (text(args.description).length < 20) missing.push('description');
  const cats = asCats(args.cats);
  if (!cats.length || cats.some((cat) => !CATS.has(cat))) missing.push('cats');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(text(args.ini))) missing.push('ini');
  if (text(args.fin) && !/^\d{4}-\d{2}-\d{2}$/.test(text(args.fin))) missing.push('fin');
  if (text(args.fin) && text(args.ini) && text(args.fin) < text(args.ini)) missing.push('fin');
  return missing;
};

export const projectDraftFaltantes = (args: Record<string, unknown>): string[] => {
  const missing: string[] = [];
  if (text(args.name).length < 2) missing.push('name');
  if (text(args.slogan).length < 8) missing.push('slogan');
  if (text(args.description).length < 40) missing.push('description');
  if (text(args.need_summary).length > 120) missing.push('need_summary');
  return missing;
};

export const entityDraftFaltantes = (args: Record<string, unknown>): string[] => {
  const missing: string[] = [];
  if (text(args.name).length < 2) missing.push('name');
  if (text(args.tipo) && text(args.tipo) !== 'juridica') missing.push('tipo');
  if (!text(args.tipo)) missing.push('tipo');
  const cats = asCats(args.cats);
  if (!cats.length || cats.some((cat) => !CATS.has(cat))) missing.push('cats');
  if (text(args.description).length < 20) missing.push('description');
  if (text(args.ambito) && text(args.ambito) !== 'ciudad' && text(args.ambito) !== 'producto') missing.push('ambito');
  return missing;
};

const faltantesOf = (kind: OnboardingKind, args: Record<string, unknown>): string[] => {
  if (kind === 'evento') return eventDraftFaltantes(args);
  if (kind === 'proyecto') return projectDraftFaltantes(args);
  return entityDraftFaltantes(args);
};

const draftOf = (kind: OnboardingKind, args: Record<string, unknown>): Record<string, unknown> => {
  if (kind === 'evento') {
    return {
      name: text(args.name),
      description: text(args.description),
      cats: asCats(args.cats),
      ini: text(args.ini),
      fin: text(args.fin) || null,
      lugar: text(args.lugar) || null,
      zona: text(args.zona) || null,
      url: text(args.url) || null,
    };
  }
  if (kind === 'proyecto') {
    return {
      name: text(args.name),
      slogan: text(args.slogan),
      description: text(args.description),
      need_summary: text(args.need_summary) || null,
    };
  }
  return {
    name: text(args.name),
    tipo: 'juridica',
    cats: asCats(args.cats),
    description: text(args.description),
    ambito: text(args.ambito) || 'ciudad',
    url: text(args.url) || null,
    dir: text(args.dir) || null,
    zona: text(args.zona) || null,
  };
};

const pendingMigration = (message: string | null): boolean => missingRelation(message);

export const submitOnboardingDraft = async (
  db: McpDb,
  kind: OnboardingKind,
  args: Record<string, unknown>,
  options: ExecuteOptions
): Promise<ToolOutcome> => {
  if (!options.ecosystem) return fail('Hace falta la clave de agente o de ecosistema.');
  const writer = writerOf(db, options);
  if (!writer) return fail('Falta SUPABASE_SERVICE_ROLE_KEY para guardar el borrador oculto.');
  if (kind === 'entidad' && text(args.tipo) === 'fisica') {
    return fail('Este flujo solo admite personas jurídicas: empresas, organizaciones o espacios.');
  }
  const faltantes = faltantesOf(kind, args);
  if (faltantes.length) {
    return ok({
      faltantes,
      guia: ONBOARDING_GUIDES[kind],
      proposal_id: null,
      claim_link: null,
    });
  }
  const token = randomUUID();
  const draft = draftOf(kind, args);
  const inserted = await one(
    writer
      .from(TABLE)
      .insert({
        kind,
        draft,
        claim_token: token,
        status: 'pending_claim',
        visibility: 'hidden',
      })
      .select('id, claim_token')
      .single()
  );
  if (inserted.error && pendingMigration(inserted.error)) {
    return fail('Falta aplicar la migración supabase/migrations/20261230_agent_onboarding.sql.');
  }
  if (inserted.error || !inserted.row) return fail(inserted.error || 'No pude guardar el borrador.');
  const claim = claimLinkFor('borrador', token);
  return ok({
    id: inserted.row.id,
    modelo: kind,
    estado: 'pending_claim',
    visibility: 'hidden',
    borrador: draft,
    claim_link: claim,
    claim_path: `/reclamar/${token}`,
    nota:
      'Borrador oculto. El agente no reclama nada. La persona humana abre el Claim Link, inicia sesión y completa el alta a mano.',
    politica: AGENT_POLICY.claim,
  });
};

export const readOnboardingDraft = async (db: McpDb, args: Record<string, unknown>, options: ExecuteOptions): Promise<ToolOutcome> => {
  const token = text(args.token) || text(args.claim_token);
  if (!token) return ok({ faltantes: ['token'] });
  const reader = options.ingestDb || db;
  const found = await one(
    reader.from(TABLE).select('id, kind, draft, claim_token, status, visibility, claimed_by, created_at').eq('claim_token', token).maybeSingle()
  );
  if (found.error && pendingMigration(found.error)) {
    return fail('Falta aplicar la migración de alta agéntica.');
  }
  if (found.error) return fail(found.error);
  if (!found.row) return fail('No encontré ese borrador.');
  return ok({
    modelo: found.row.kind,
    estado: found.row.status,
    visibility: found.row.visibility,
    borrador: found.row.draft,
    claim_link: claimLinkFor('borrador', token),
    reclamado: found.row.status === 'claimed',
    nota: 'Esta vista es para que la persona revise el borrador. El agente no puede reclamarlo.',
  });
};

const findZoneId = async (db: McpDb, zone: string): Promise<number | null> => {
  if (!zone) return null;
  if (/^\d+$/.test(zone)) return Number(zone);
  const zones = await many(db.from('directory_zones').select('id, name').limit(20));
  const wanted = zone.toLowerCase();
  const match = zones.rows.find((row) => String(row.name || '').toLowerCase() === wanted);
  return match ? Number(match.id) : null;
};

export const claimOnboardingDraft = async (
  db: McpDb,
  userId: string | null,
  args: Record<string, unknown>,
  options: ExecuteOptions
): Promise<ToolOutcome> => {
  if (options.ecosystem && !userId) {
    return fail('Un agente no puede reclamar. La persona humana abre el Claim Link e inicia sesión.');
  }
  if (!userId) return fail('Hace falta una sesión humana para reclamar el alta.');
  const token = text(args.token) || text(args.claim_token);
  if (!token) return fail('Falta el token del Claim Link.');
  const writer = options.ingestDb || db;
  const found = await one(
    writer.from(TABLE).select('id, kind, draft, claim_token, status, claimed_by').eq('claim_token', token).maybeSingle()
  );
  if (found.error && pendingMigration(found.error)) return fail('Falta aplicar la migración de alta agéntica.');
  if (found.error) return fail(found.error);
  if (!found.row) return fail('No encontré ese borrador.');
  if (found.row.status === 'claimed') return fail('Este borrador ya se reclamó.');

  const kind = String(found.row.kind) as OnboardingKind;
  const draft = (found.row.draft && typeof found.row.draft === 'object' ? found.row.draft : {}) as Record<string, unknown>;
  const profile = await one(db.from('profiles').select('username').eq('id', userId).maybeSingle());
  const username = slugify(String(profile.row?.username || ''));

  let canonical = '';
  let publicId = '';

  if (kind === 'proyecto') {
    const inserted = await one(
      writer
        .from('projects')
        .insert({
          author_id: userId,
          name: text(draft.name),
          slogan: text(draft.slogan),
          description: text(draft.description),
          need_summary: text(draft.need_summary) || null,
          images: [],
          categories: [],
          technologies: [],
          phase: 'Idea',
          status: 'draft',
        })
        .select('id, name')
        .single()
    );
    if (inserted.error || !inserted.row?.id) return fail(inserted.error || 'No pude crear el proyecto.');
    publicId = slugify(String(inserted.row.name || draft.name)) || `id-${inserted.row.id}`;
    canonical = `/proyecto/${publicId}`;
  } else if (kind === 'evento') {
    publicId = `agent-${slugify(text(draft.name)) || 'evento'}-${String(found.row.id).slice(0, 8)}`;
    const zoneId = await findZoneId(writer, text(draft.zona));
    const inserted = await one(
      writer
        .from('directory_events')
        .insert({
          id: publicId,
          name: text(draft.name),
          ambito: 'ciudad',
          cats: asCats(draft.cats),
          description: text(draft.description),
          url: text(draft.url) || null,
          ini: text(draft.ini) || null,
          fin: text(draft.fin) || null,
          lugar: text(draft.lugar) || null,
          zone_id: zoneId,
          recurrente: false,
          conf: 'A',
          visibility: 'hidden',
        })
        .select('id')
        .single()
    );
    if (inserted.error || !inserted.row?.id) return fail(inserted.error || 'No pude crear la cita oculta.');
    canonical = `/directorio/evento/${inserted.row.id}`;
  } else {
    publicId = `agent-${slugify(text(draft.name)) || 'entidad'}-${String(found.row.id).slice(0, 8)}`;
    const zoneId = await findZoneId(writer, text(draft.zona));
    const inserted = await one(
      writer
        .from('directory_entities')
        .insert({
          id: publicId,
          name: text(draft.name),
          tipo: 'juridica',
          ambito: text(draft.ambito) || 'ciudad',
          cats: asCats(draft.cats),
          description: text(draft.description),
          url: text(draft.url) || null,
          dir: text(draft.dir) || null,
          zone_id: zoneId,
          tags: [],
          datos: [],
          soc: [],
          rel: [],
          fuentes: [],
          conf: 'A',
          visibility: 'hidden',
        })
        .select('id')
        .single()
    );
    if (inserted.error || !inserted.row?.id) return fail(inserted.error || 'No pude crear la ficha oculta.');
    canonical = `/directorio/${inserted.row.id}`;
  }

  const closed = await writer
    .from(TABLE)
    .update({ status: 'claimed', claimed_by: userId, claimed_at: new Date().toISOString(), result_path: canonical })
    .eq('id', found.row.id)
    .eq('status', 'pending_claim');
  if (closed.error) return fail('El alta se creó, pero no pude cerrar el borrador.');

  const perfil = username ? claimLinkFor('perfil', username) : `${SITE_ORIGIN}/perfil`;
  return ok({
    modelo: kind,
    estado: 'claimed',
    visibility: kind === 'proyecto' ? 'draft' : 'hidden',
    ruta: canonical,
    claim_link: `${SITE_ORIGIN}${canonical}`,
    perfil_claim_link: perfil,
    nota: 'Alta reclamada por la persona. Sigue oculta o en borrador hasta moderación. El agente no publicó nada en el Ágora.',
  });
};
