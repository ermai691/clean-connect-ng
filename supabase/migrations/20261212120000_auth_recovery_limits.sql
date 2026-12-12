-- Review only. Do not apply until approved.
-- Counts password-recovery requests without storing the email address.
-- No policies are created, so anon and authenticated clients cannot read or write it.
-- The server uses the service role, which bypasses row level security.

create table if not exists public.auth_recovery_limits (
  id uuid primary key default gen_random_uuid(),
  subject_hash text not null,
  created_at timestamptz not null default now()
);

comment on table public.auth_recovery_limits is
  'Hashed recovery-request counters. Does not store emails, passwords, or reset tokens.';

create index if not exists auth_recovery_limits_subject_created_idx
  on public.auth_recovery_limits (subject_hash, created_at desc);

alter table public.auth_recovery_limits enable row level security;

revoke all on table public.auth_recovery_limits from public, anon, authenticated;
grant all on table public.auth_recovery_limits to service_role;
