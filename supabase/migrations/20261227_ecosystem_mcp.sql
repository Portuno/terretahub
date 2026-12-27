-- Ecosistema MCP: zona pública del autor e ítems curados slopornot.v4.
-- Aplicar a mano. No toca producción desde el repositorio. Aditivo y reversible.

-- Zona territorial visible para el feed, solo si la persona consintió personalización.
-- No expone intereses, búsquedas ni consentimientos de correo.
create or replace view public.public_author_zones
with (security_invoker = false)
as
select user_id, zone_id
from public.user_directory_prefs
where zone_id is not null
  and consent_personalization = true;

grant select on public.public_author_zones to anon, authenticated;

create table if not exists public.ecosystem_curated_items (
  id text primary key,
  score smallint not null check (score >= 1 and score <= 12),
  banda smallint not null check (banda >= 1 and banda <= 4),
  accion text not null check (accion in ('descartar', 'revisar', 'publicar', 'destacar', 'vincular')),
  comentario text not null default '',
  tags text[] not null default '{}',
  fuente text not null,
  target_type text not null check (target_type in ('agora_post', 'directory_entity', 'directory_event', 'profile', 'external')),
  target_id text,
  titulo text,
  url text,
  visibility text not null default 'published' check (visibility in ('published', 'hidden')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint ecosystem_curated_banda_score check (
    (banda = 1 and score between 1 and 3)
    or (banda = 2 and score between 4 and 6)
    or (banda = 3 and score between 7 and 9)
    or (banda = 4 and score between 10 and 12)
  ),
  constraint ecosystem_curated_target check (
    target_type = 'external' or (target_id is not null and length(target_id) > 0)
  )
);

create index if not exists ecosystem_curated_target_idx
  on public.ecosystem_curated_items (target_type, target_id);

create index if not exists ecosystem_curated_banda_idx
  on public.ecosystem_curated_items (banda, score desc);

alter table public.ecosystem_curated_items enable row level security;

drop policy if exists ecosystem_curated_select_published on public.ecosystem_curated_items;
create policy ecosystem_curated_select_published
  on public.ecosystem_curated_items for select
  using (visibility = 'published' or public.is_admin(auth.uid()));

grant select on public.ecosystem_curated_items to anon, authenticated;
revoke insert, update, delete on public.ecosystem_curated_items from anon, authenticated;
