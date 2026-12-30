-- Alta agéntica guiada: borradores ocultos + Claim Link manual.
-- Aplicar a mano. Aditivo y no destructivo. Este repositorio no escribe en producción.

create table if not exists public.agent_onboarding_drafts (
  id uuid primary key default gen_random_uuid(),
  kind text not null check (kind in ('evento', 'proyecto', 'entidad')),
  draft jsonb not null,
  claim_token text not null unique,
  status text not null default 'pending_claim' check (status in ('pending_claim', 'claimed', 'cancelled')),
  visibility text not null default 'hidden' check (visibility in ('hidden', 'published')),
  claimed_by uuid references public.profiles(id),
  claimed_at timestamptz,
  result_path text,
  created_at timestamptz not null default now()
);

create index if not exists agent_onboarding_drafts_token_idx
  on public.agent_onboarding_drafts (claim_token);

create index if not exists agent_onboarding_drafts_status_idx
  on public.agent_onboarding_drafts (status, created_at desc);

alter table public.agent_onboarding_drafts enable row level security;

drop policy if exists agent_onboarding_drafts_admin_read on public.agent_onboarding_drafts;
create policy agent_onboarding_drafts_admin_read
  on public.agent_onboarding_drafts for select
  using (public.is_admin(auth.uid()));

revoke all on public.agent_onboarding_drafts from anon, authenticated;
grant select on public.agent_onboarding_drafts to authenticated;
