-- Review only. Do not apply until approved.
-- Does not mark any existing payment as verified and does not change provider accounts.

alter table public.payments
  add column if not exists provider_reference text,
  add column if not exists verified_at timestamptz;

create unique index if not exists payments_provider_reference_key
  on public.payments (provider_reference)
  where provider_reference is not null;

comment on column public.payments.verified_at is
  'Set only by a future payment-provider webhook using the service role. Never set from the browser.';

drop policy if exists "Customers create own payments" on public.payments;
create policy "Customers create pending payments"
  on public.payments
  for insert
  to authenticated
  with check (
    auth.uid() = customer_id
    and status = 'pending'
    and verified_at is null
    and provider_reference is null
  );

drop policy if exists "Admins update payments" on public.payments;
create policy "Admins cannot verify payments"
  on public.payments
  for update
  to authenticated
  using (private.has_role(auth.uid(), 'admin') and verified_at is null)
  with check (
    private.has_role(auth.uid(), 'admin')
    and status <> 'successful'
    and verified_at is null
    and provider_reference is null
  );

drop policy if exists "Customers update own bookings" on public.bookings;
create policy "Customers cancel own open bookings"
  on public.bookings
  for update
  to authenticated
  using (
    auth.uid() = customer_id
    and status in ('pending', 'confirmed', 'provider_assigned', 'accepted')
  )
  with check (
    auth.uid() = customer_id
    and status = 'cancelled'
  );

create or replace function public.enforce_booking_status_transition()
returns trigger
language plpgsql
set search_path = public
as $$
declare
  payment_verified boolean;
begin
  if new.status is not distinct from old.status and new.provider_id is not distinct from old.provider_id then
    return new;
  end if;

  select exists (
    select 1 from public.payments
    where booking_id = new.id and verified_at is not null
  ) into payment_verified;

  if new.status = old.status then
    return new;
  end if;

  if old.status = 'pending' and new.status in ('cancelled', 'rejected') then
    return new;
  elsif old.status = 'pending' and new.status = 'confirmed' and payment_verified then
    return new;
  elsif old.status = 'confirmed' and new.status = 'cancelled' then
    return new;
  elsif old.status = 'confirmed' and new.status = 'provider_assigned' and new.provider_id is not null then
    return new;
  elsif old.status = 'provider_assigned' and new.status = 'cancelled' then
    return new;
  elsif old.status = 'provider_assigned' and new.status = 'accepted' and new.provider_id is not null then
    return new;
  elsif old.status = 'accepted' and new.status = 'cancelled' then
    return new;
  elsif old.status = 'accepted' and new.status = 'on_the_way' and new.provider_id is not null then
    return new;
  elsif old.status = 'on_the_way' and new.status in ('arrived', 'cancelled') and new.provider_id is not null then
    return new;
  elsif old.status = 'arrived' and new.status in ('in_progress', 'cancelled') and new.provider_id is not null then
    return new;
  elsif old.status = 'in_progress' and new.status = 'cancelled' and new.provider_id is not null then
    return new;
  elsif old.status = 'in_progress' and new.status = 'completed' and new.provider_id is not null and payment_verified then
    return new;
  end if;

  raise exception 'That booking status change is not allowed';
end;
$$;

drop trigger if exists trg_bookings_status_transition on public.bookings;
create trigger trg_bookings_status_transition
  before update on public.bookings
  for each row
  execute function public.enforce_booking_status_transition();

create or replace function public.review_provider_application(
  p_application_id uuid,
  p_status text,
  p_note text,
  p_admin_id uuid
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  application public.provider_applications%rowtype;
begin
  if p_admin_id is null or not private.has_role(p_admin_id, 'admin') then
    raise exception 'Administrator access required';
  end if;
  if p_status not in ('pending', 'under_review', 'approved', 'rejected') then
    raise exception 'That application status is not allowed';
  end if;

  select * into application
  from public.provider_applications
  where id = p_application_id
  for update;

  if not found then
    raise exception 'Application not found';
  end if;
  if application.status = 'approved' and p_status not in ('approved', 'rejected') then
    raise exception 'An approved provider cannot be moved back into review.';
  end if;

  update public.provider_applications
  set status = p_status,
      review_note = case when nullif(btrim(coalesce(p_note, '')), '') is null then review_note else btrim(p_note) end,
      updated_at = now()
  where id = application.id;

  if p_status = 'approved' then
    insert into public.user_roles (user_id, role)
    values (application.user_id, 'provider')
    on conflict (user_id, role) do nothing;
  elsif p_status = 'rejected' then
    delete from public.user_roles
    where user_id = application.user_id and role = 'provider';
  end if;
end;
$$;

revoke all on function public.review_provider_application(uuid, text, text, uuid) from public, anon, authenticated;
grant execute on function public.review_provider_application(uuid, text, text, uuid) to service_role;

create or replace function public.admin_dashboard_snapshot()
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  lagos_year integer := extract(year from timezone('Africa/Lagos', now()))::integer;
  monthly_bookings integer[] := array_fill(0, array[12]);
  monthly_revenue numeric[] := array_fill(0::numeric, array[12]);
  month_number integer;
  month_count integer;
  month_amount numeric;
  booking_total integer;
begin
  for month_number, month_count in
    select extract(month from timezone('Africa/Lagos', created_at))::integer, count(*)::integer
    from public.bookings
    where extract(year from timezone('Africa/Lagos', created_at))::integer = lagos_year
    group by 1
  loop
    monthly_bookings[month_number] := month_count;
  end loop;

  for month_number, month_amount in
    select extract(month from timezone('Africa/Lagos', created_at))::integer, coalesce(sum(amount), 0)
    from public.payments
    where verified_at is not null
      and extract(year from timezone('Africa/Lagos', created_at))::integer = lagos_year
    group by 1
  loop
    monthly_revenue[month_number] := month_amount;
  end loop;

  select count(*) into booking_total from public.bookings;

  return jsonb_build_object(
    'customers', (
      select count(distinct user_id) from public.user_roles customer_role
      where role = 'customer'
        and not exists (
          select 1 from public.user_roles blocked
          where blocked.user_id = customer_role.user_id and blocked.role in ('admin', 'provider')
        )
    ),
    'approvedProviders', (
      select count(*) from public.user_roles provider_role
      where provider_role.role = 'provider'
        and exists (
          select 1 from public.provider_applications application
          where application.user_id = provider_role.user_id and application.status = 'approved'
        )
    ),
    'pendingApplications', (
      select count(*) from public.provider_applications where status in ('pending', 'under_review')
    ),
    'bookings', booking_total,
    'pendingBookings', (select count(*) from public.bookings where status = 'pending'),
    'confirmedBookings', (select count(*) from public.bookings where status = 'confirmed'),
    'inProgressBookings', (select count(*) from public.bookings where status = 'in_progress'),
    'completedBookings', (select count(*) from public.bookings where status = 'completed'),
    'cancelledBookings', (select count(*) from public.bookings where status = 'cancelled'),
    'pendingQuotations', (
      select count(*) from public.quotation_requests
      where status in ('pending_review','under_review','info_requested','inspection_requested','inspection_scheduled','quotation_preparing')
    ),
    'quotationsSent', (select count(*) from public.quotation_requests where status = 'quotation_sent'),
    'acceptedQuotations', (select count(*) from public.quotation_requests where status in ('accepted','converted')),
    'successfulPayments', (select count(*) from public.payments where verified_at is not null),
    'revenue', (select coalesce(sum(amount), 0) from public.payments where verified_at is not null),
    'monthlyBookings', to_jsonb(monthly_bookings),
    'monthlyRevenue', to_jsonb(monthly_revenue),
    'monthLabels', to_jsonb(array['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec']),
    'statusCounts', (
      select jsonb_build_object(
        'pending', count(*) filter (where status = 'pending'),
        'confirmed', count(*) filter (where status = 'confirmed'),
        'provider_assigned', count(*) filter (where status = 'provider_assigned'),
        'accepted', count(*) filter (where status = 'accepted'),
        'on_the_way', count(*) filter (where status = 'on_the_way'),
        'arrived', count(*) filter (where status = 'arrived'),
        'in_progress', count(*) filter (where status = 'in_progress'),
        'completed', count(*) filter (where status = 'completed'),
        'cancelled', count(*) filter (where status = 'cancelled'),
        'rejected', count(*) filter (where status = 'rejected')
      ) from public.bookings
    ),
    'categories', (
      select coalesce(jsonb_agg(jsonb_build_object(
        'category', category, 'count', total,
        'pct', case when booking_total = 0 then 0 else total * 100.0 / booking_total end
      ) order by category), '[]'::jsonb)
      from (
        select coalesce(nullif(category, ''), 'Other') as category, count(*) as total
        from public.bookings group by 1
      ) grouped
    ),
    'recentBookings', (
      select coalesce(jsonb_agg(jsonb_build_object(
        'id', id, 'service', service, 'status', status, 'customerName', customer_name
      ) order by created_at desc), '[]'::jsonb)
      from (
        select booking.id, booking.service, booking.status, booking.created_at,
          coalesce(profile.full_name, 'Customer') as customer_name
        from public.bookings booking
        left join public.profiles profile on profile.id = booking.customer_id
        order by booking.created_at desc
        limit 8
      ) recent
    ),
    'recentQuotations', (
      select coalesce(jsonb_agg(jsonb_build_object(
        'id', id, 'customerName', customer_name, 'serviceName', service_name, 'status', status
      ) order by created_at desc), '[]'::jsonb)
      from (
        select id, created_at, service_name, status, coalesce(customer_name, 'Customer') as customer_name
        from public.quotation_requests
        order by created_at desc
        limit 8
      ) recent
    )
  );
end;
$$;

revoke all on function public.admin_dashboard_snapshot() from public, anon, authenticated;
grant execute on function public.admin_dashboard_snapshot() to service_role;
