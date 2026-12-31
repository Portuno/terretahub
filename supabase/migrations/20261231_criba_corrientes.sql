-- Criba personal y corrientes anónimas. Aplicar a mano. Aditivo.
-- Este repositorio no escribe en producción.
-- Orden: después de 20261227_ecosystem_mcp.sql y 20261230_agent_onboarding.sql.

create table if not exists public.criba_prefs (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  sumar_a_corrientes boolean not null default false,
  updated_at timestamptz not null default now()
);

create table if not exists public.criba_votes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  source text not null check (source in ('agora', 'enlace', 'slopornot')),
  item_key text not null,
  target_id text,
  url text,
  author_label text,
  excerpt text,
  tema text not null,
  score smallint not null check (score >= 1 and score <= 12),
  banda smallint not null check (banda >= 1 and banda <= 4),
  comentario text,
  project_id uuid references public.projects(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint criba_votes_banda_score check (
    (banda = 1 and score between 1 and 3)
    or (banda = 2 and score between 4 and 6)
    or (banda = 3 and score between 7 and 9)
    or (banda = 4 and score between 10 and 12)
  ),
  constraint criba_votes_excerpt_len check (excerpt is null or char_length(excerpt) <= 240),
  constraint criba_votes_author_len check (author_label is null or char_length(author_label) <= 80),
  constraint criba_votes_external check (
    source = 'agora'
    or target_id is null
  ),
  unique (user_id, item_key)
);

create index if not exists criba_votes_user_created_idx
  on public.criba_votes (user_id, created_at desc);

create index if not exists criba_votes_tema_created_idx
  on public.criba_votes (tema, created_at desc);

create table if not exists public.criba_mutes (
  user_id uuid not null references public.profiles(id) on delete cascade,
  source text not null check (source in ('agora', 'enlace', 'slopornot')),
  author_key text not null,
  created_at timestamptz not null default now(),
  primary key (user_id, source, author_key)
);

alter table public.criba_prefs enable row level security;
alter table public.criba_votes enable row level security;
alter table public.criba_mutes enable row level security;

drop policy if exists criba_prefs_own on public.criba_prefs;
create policy criba_prefs_own
  on public.criba_prefs for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists criba_votes_select_own on public.criba_votes;
create policy criba_votes_select_own
  on public.criba_votes for select
  using (auth.uid() = user_id);

drop policy if exists criba_votes_insert_own on public.criba_votes;
create policy criba_votes_insert_own
  on public.criba_votes for insert
  with check (auth.uid() = user_id);

drop policy if exists criba_votes_update_own on public.criba_votes;
create policy criba_votes_update_own
  on public.criba_votes for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists criba_votes_delete_own on public.criba_votes;
create policy criba_votes_delete_own
  on public.criba_votes for delete
  using (auth.uid() = user_id);

drop policy if exists criba_mutes_own on public.criba_mutes;
create policy criba_mutes_own
  on public.criba_mutes for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

revoke all on public.criba_prefs from anon, authenticated;
revoke all on public.criba_votes from anon, authenticated;
revoke all on public.criba_mutes from anon, authenticated;

grant select, insert, update, delete on public.criba_prefs to authenticated;
grant select, insert, update, delete on public.criba_votes to authenticated;
grant select, insert, update, delete on public.criba_mutes to authenticated;

-- Lectura pública agregada: sin usuarios, textos ni enlaces.
create or replace function public.corrientes_v1()
returns table (
  nombre text,
  peso smallint,
  tendencia text,
  personas integer
)
language sql
stable
security definer
set search_path = public
as $$
  with opted as (
    select user_id
    from public.criba_prefs
    where sumar_a_corrientes = true
  ),
  current_votes as (
    select v.tema, v.user_id, v.score
    from public.criba_votes v
    join opted o on o.user_id = v.user_id
    where v.created_at >= now() - interval '7 days'
      and length(trim(v.tema)) > 0
  ),
  previous_votes as (
    select v.tema, v.score
    from public.criba_votes v
    join opted o on o.user_id = v.user_id
    where v.created_at >= now() - interval '14 days'
      and v.created_at < now() - interval '7 days'
      and length(trim(v.tema)) > 0
  ),
  current_agg as (
    select
      trim(tema) as nombre,
      greatest(1, least(12, round(avg(score))::int)) as peso,
      count(distinct user_id)::int as personas
    from current_votes
    group by trim(tema)
    having count(distinct user_id) >= 5
  ),
  previous_agg as (
    select
      trim(tema) as nombre,
      greatest(1, least(12, round(avg(score))::int)) as peso
    from previous_votes
    group by trim(tema)
  )
  select
    c.nombre,
    c.peso::smallint,
    case when c.peso >= coalesce(p.peso, 0) then 'sube' else 'baja' end as tendencia,
    c.personas
  from current_agg c
  left join previous_agg p on p.nombre = c.nombre
  order by c.peso desc, c.personas desc, c.nombre asc;
$$;

revoke all on function public.corrientes_v1() from public;
grant execute on function public.corrientes_v1() to anon, authenticated;
