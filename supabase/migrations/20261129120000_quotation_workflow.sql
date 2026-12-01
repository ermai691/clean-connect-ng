-- Quotation workflow: inspections, draft quotes, staff-only notes,
-- secure accept-to-booking, and role checks via private.has_role.
-- Does not assign a provider and does not mark a payment as successful.
-- New enum values are added here and are not used in this same file.

alter type public.quotation_status add value if not exists 'info_requested';
alter type public.quotation_status add value if not exists 'inspection_requested';
alter type public.quotation_status add value if not exists 'inspection_scheduled';
alter type public.quotation_status add value if not exists 'quotation_preparing';

alter table public.quotation_requests
  add column if not exists inspection_status text not null default 'not_required';

alter table public.quotation_requests
  drop constraint if exists quotation_requests_inspection_status_check;

alter table public.quotation_requests
  add constraint quotation_requests_inspection_status_check
  check (inspection_status in ('not_required', 'requested', 'scheduled', 'completed'));

alter table public.quotation_requests
  add column if not exists inspection_at timestamptz;

alter table public.quotations
  add column if not exists is_draft boolean not null default false;

alter table public.quotations
  add column if not exists terms text;

alter table public.quotations
  add column if not exists estimated_duration text;

create table if not exists public.quotation_staff_notes (
  id uuid primary key default gen_random_uuid(),
  request_id uuid not null references public.quotation_requests(id) on delete cascade,
  author_id uuid references auth.users(id) on delete set null,
  body text not null,
  created_at timestamptz not null default now()
);

alter table public.quotation_staff_notes enable row level security;

drop policy if exists "Admins manage quotation staff notes" on public.quotation_staff_notes;
create policy "Admins manage quotation staff notes"
  on public.quotation_staff_notes
  for all
  to authenticated
  using (private.has_role(auth.uid(), 'admin'))
  with check (private.has_role(auth.uid(), 'admin'));

grant select, insert, update, delete on public.quotation_staff_notes to authenticated;

-- Customers must not change a request status or internal fields themselves.
drop policy if exists "Customers update own pending requests" on public.quotation_requests;

drop policy if exists "Admins manage all quotation requests" on public.quotation_requests;
create policy "Admins manage all quotation requests"
  on public.quotation_requests
  for all
  to authenticated
  using (private.has_role(auth.uid(), 'admin'))
  with check (private.has_role(auth.uid(), 'admin'));

drop policy if exists "Customers read own quotation requests" on public.quotation_requests;
create policy "Customers read own quotation requests"
  on public.quotation_requests
  for select
  to authenticated
  using (auth.uid() = customer_id or private.has_role(auth.uid(), 'admin'));

drop policy if exists "Customers read quotations for own requests" on public.quotations;
create policy "Customers read issued quotations"
  on public.quotations
  for select
  to authenticated
  using (
    private.has_role(auth.uid(), 'admin')
    or (
      is_draft = false
      and exists (
        select 1
        from public.quotation_requests r
        where r.id = request_id
          and r.customer_id = auth.uid()
      )
    )
  );

drop policy if exists "Admins create and update quotations" on public.quotations;
create policy "Admins create and update quotations"
  on public.quotations
  for all
  to authenticated
  using (private.has_role(auth.uid(), 'admin'))
  with check (private.has_role(auth.uid(), 'admin'));

drop policy if exists "Admins read quote photos" on storage.objects;
create policy "Admins read quote photos"
  on storage.objects
  for select
  to authenticated
  using (
    bucket_id = 'quotation-attachments'
    and private.has_role(auth.uid(), 'admin')
  );

create or replace function private.notify_quotation_change()
returns trigger
language plpgsql
security definer
set search_path = public, pg_catalog
as $$
begin
  if tg_op = 'INSERT' then
    insert into public.notifications (user_id, type, title, body)
    select ur.user_id, 'quotation', 'New quotation request',
      new.reference || ' · ' || new.service_name || ' from ' || new.customer_name
    from public.user_roles ur
    where ur.role = 'admin';
    return new;
  end if;

  if tg_op = 'UPDATE' and new.status is distinct from old.status then
    insert into public.notifications (user_id, type, title, body)
    values (
      new.customer_id,
      'quotation',
      'Quotation update',
      new.reference || ' is now ' || replace(new.status::text, '_', ' ') || '.'
    );

    if new.status in ('accepted', 'declined', 'converted') then
      insert into public.notifications (user_id, type, title, body)
      select ur.user_id, 'quotation', 'Customer responded to a quotation',
        new.reference || ' is now ' || replace(new.status::text, '_', ' ') || '.'
      from public.user_roles ur
      where ur.role = 'admin';
    end if;
  end if;

  return new;
end;
$$;

drop trigger if exists trg_quotation_notify on public.quotation_requests;
create trigger trg_quotation_notify
  after insert or update of status on public.quotation_requests
  for each row
  execute function private.notify_quotation_change();

create or replace function public.accept_quotation(p_request_id uuid)
returns uuid
language plpgsql
security definer
set search_path = public, pg_catalog
as $$
declare
  v_uid uuid := auth.uid();
  v_req public.quotation_requests%rowtype;
  v_quote public.quotations%rowtype;
  v_booking uuid;
  v_when timestamptz;
begin
  if v_uid is null then
    raise exception 'Not signed in';
  end if;

  select * into v_req
  from public.quotation_requests
  where id = p_request_id
  for update;

  if not found then
    raise exception 'Quotation request not found';
  end if;
  if v_req.customer_id <> v_uid then
    raise exception 'You cannot accept this quotation';
  end if;

  select * into v_quote
  from public.quotations
  where request_id = p_request_id
  for update;

  if not found then
    raise exception 'No quotation has been issued';
  end if;
  if v_quote.booking_id is not null then
    return v_quote.booking_id;
  end if;
  if v_req.status <> 'quotation_sent' or v_quote.is_draft then
    raise exception 'This quotation cannot be accepted';
  end if;
  if v_quote.valid_until is not null and v_quote.valid_until < current_date then
    raise exception 'This quotation has expired';
  end if;

  v_when := coalesce(
    (v_req.preferred_date::timestamp at time zone 'Africa/Lagos'),
    now() + interval '1 day'
  );

  insert into public.bookings (
    customer_id, provider_id, service, category, amount, scheduled_for, address, notes, status
  ) values (
    v_uid,
    null,
    v_req.service_name,
    'Quotation',
    v_quote.amount,
    v_when,
    coalesce(v_req.full_address, ''),
    left(coalesce(v_req.description, ''), 500),
    'pending'
  )
  returning id into v_booking;

  insert into public.payments (booking_id, customer_id, amount, method, status)
  values (v_booking, v_uid, v_quote.amount, 'card', 'pending');

  update public.quotations set booking_id = v_booking where id = v_quote.id;
  update public.quotation_requests set status = 'converted' where id = p_request_id;

  return v_booking;
end;
$$;

revoke all on function public.accept_quotation(uuid) from public, anon;
grant execute on function public.accept_quotation(uuid) to authenticated;

create or replace function public.decline_quotation(p_request_id uuid)
returns void
language plpgsql
security definer
set search_path = public, pg_catalog
as $$
declare
  v_uid uuid := auth.uid();
  v_req public.quotation_requests%rowtype;
begin
  if v_uid is null then
    raise exception 'Not signed in';
  end if;

  select * into v_req
  from public.quotation_requests
  where id = p_request_id
  for update;

  if not found or v_req.customer_id <> v_uid then
    raise exception 'You cannot decline this quotation';
  end if;
  if v_req.status <> 'quotation_sent' then
    raise exception 'This quotation cannot be declined';
  end if;

  update public.quotation_requests set status = 'declined' where id = p_request_id;
end;
$$;

revoke all on function public.decline_quotation(uuid) from public, anon;
grant execute on function public.decline_quotation(uuid) to authenticated;
