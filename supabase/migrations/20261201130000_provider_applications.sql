-- Provider applications stay pending until an admin approves them.
-- Applicants cannot change their own status or grant themselves the provider role.

create table if not exists public.provider_applications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique references auth.users (id) on delete cascade,
  full_name text not null,
  email text not null,
  phone text,
  status text not null default 'pending'
    check (status in ('pending', 'under_review', 'approved', 'rejected')),
  details jsonb not null default '{}'::jsonb,
  document_paths jsonb not null default '{}'::jsonb,
  review_note text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.provider_applications enable row level security;

drop policy if exists "Applicants read own provider application" on public.provider_applications;
create policy "Applicants read own provider application"
  on public.provider_applications
  for select
  to authenticated
  using (user_id = auth.uid());

revoke insert, update, delete on public.provider_applications from anon, authenticated;
grant select on public.provider_applications to authenticated;
grant all on public.provider_applications to service_role;

insert into storage.buckets (id, name, public)
values ('provider-documents', 'provider-documents', false)
on conflict (id) do update set public = false;

-- No client policies. Documents are uploaded and signed only by the server.
drop policy if exists "No public provider documents" on storage.objects;
