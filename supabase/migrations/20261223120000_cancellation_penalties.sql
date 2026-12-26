-- Review only. Do not apply until approved.
-- Records a customer cancellation penalty on the booking itself.
-- A penalty is assessed, never marked as collected or counted as revenue.

alter table public.bookings
  add column if not exists previous_status text,
  add column if not exists cancellation_reason text,
  add column if not exists cancellation_penalty numeric(12,2),
  add column if not exists cancelled_at timestamptz,
  add column if not exists cancelled_by uuid,
  add column if not exists penalty_collected_at timestamptz;

comment on column public.bookings.cancellation_penalty is
  'Fee assessed when the booking was cancelled. Null means no fixed fee. This is not money collected.';
comment on column public.bookings.penalty_collected_at is
  'Set only after a verified payment of the cancellation fee. Cancellation never sets this.';

create or replace function public.cancellation_penalty_for(p_status text)
returns numeric
language sql
immutable
as $$
  select case p_status
    when 'pending' then 0
    when 'confirmed' then 1000
    when 'provider_assigned' then 2000
    when 'accepted' then 2000
    when 'on_the_way' then 5000
    when 'arrived' then 5000
    else null
  end
$$;

alter table public.bookings
  drop constraint if exists bookings_cancellation_record_check;
alter table public.bookings
  add constraint bookings_cancellation_record_check
  check (
    status <> 'cancelled'
    or (
      cancelled_at is not null
      and previous_status in (
        'pending', 'confirmed', 'provider_assigned', 'accepted',
        'on_the_way', 'arrived', 'in_progress'
      )
      and length(btrim(coalesce(cancellation_reason, ''))) > 0
      and penalty_collected_at is null
      and (
        (previous_status = 'in_progress' and cancellation_penalty is null)
        or cancellation_penalty = public.cancellation_penalty_for(previous_status)
      )
    )
  );

create or replace function public.enforce_booking_status_transition()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  payment_verified boolean;
  business_change boolean;
  cancellation_fields_changed boolean;
begin
  if new.id is distinct from old.id then
    raise exception 'The booking id cannot be changed';
  end if;
  if new.created_at is distinct from old.created_at then
    raise exception 'The booking creation time cannot be changed';
  end if;

  business_change :=
    (to_jsonb(new) - 'status' - 'updated_at'
      - 'cancellation_reason' - 'cancellation_penalty' - 'cancelled_at'
      - 'cancelled_by' - 'previous_status' - 'penalty_collected_at')
    is distinct from
    (to_jsonb(old) - 'status' - 'updated_at'
      - 'cancellation_reason' - 'cancellation_penalty' - 'cancelled_at'
      - 'cancelled_by' - 'previous_status' - 'penalty_collected_at');
  cancellation_fields_changed :=
    new.cancellation_reason is distinct from old.cancellation_reason
    or new.cancellation_penalty is distinct from old.cancellation_penalty
    or new.cancelled_at is distinct from old.cancelled_at
    or new.cancelled_by is distinct from old.cancelled_by
    or new.previous_status is distinct from old.previous_status
    or new.penalty_collected_at is distinct from old.penalty_collected_at;

  if auth.uid() = old.customer_id and not private.has_role(auth.uid(), 'admin') then
    if business_change or new.penalty_collected_at is not null then
      raise exception 'Customers can only cancel an eligible booking';
    end if;
    if new.status is distinct from 'cancelled' then
      raise exception 'Customers can only cancel an eligible booking';
    end if;
    if old.status = 'cancelled' then
      raise exception 'This booking is already cancelled';
    end if;
    if old.status = 'in_progress' then
      raise exception 'Work has already started. Contact CleanConnect Support to review this booking.';
    end if;
    if old.status = 'completed' then
      raise exception 'A completed booking cannot be cancelled';
    end if;
    if public.cancellation_penalty_for(old.status) is null then
      raise exception 'This booking can no longer be cancelled';
    end if;
    if nullif(btrim(coalesce(new.cancellation_reason, '')), '') is null then
      raise exception 'A cancellation reason is required';
    end if;
    new.cancellation_reason := btrim(new.cancellation_reason);
    new.previous_status := old.status;
    new.cancellation_penalty := public.cancellation_penalty_for(old.status);
    new.cancelled_at := now();
    new.cancelled_by := auth.uid();
    new.penalty_collected_at := null;
  end if;

  if auth.uid() = old.provider_id
     and auth.uid() is distinct from old.customer_id
     and not private.has_role(auth.uid(), 'admin') then
    if new.status = 'cancelled' then
      raise exception 'Providers cannot cancel a customer booking';
    end if;
    if business_change or cancellation_fields_changed then
      raise exception 'Providers cannot change protected booking details';
    end if;
  end if;

  if new.status = 'cancelled'
     and old.status is distinct from 'cancelled'
     and (
       auth.uid() is null
       or private.has_role(auth.uid(), 'admin')
     ) then
    if old.status = 'in_progress' then
      new.cancellation_penalty := null;
    elsif public.cancellation_penalty_for(old.status) is null then
      raise exception 'That booking status change is not allowed';
    else
      new.cancellation_penalty := public.cancellation_penalty_for(old.status);
    end if;
    new.previous_status := old.status;
    new.cancelled_at := now();
    new.cancelled_by := auth.uid();
    new.penalty_collected_at := null;
    if nullif(btrim(coalesce(new.cancellation_reason, '')), '') is null then
      new.cancellation_reason := 'Cancelled by CleanConnect admin';
    else
      new.cancellation_reason := btrim(new.cancellation_reason);
    end if;
  end if;

  if new.provider_id is distinct from old.provider_id then
    if new.provider_id is null
       and old.status in ('provider_assigned', 'accepted', 'on_the_way', 'arrived', 'in_progress', 'completed')
       and new.status in ('provider_assigned', 'accepted', 'on_the_way', 'arrived', 'in_progress', 'completed') then
      raise exception 'This booking requires an approved provider';
    elsif new.provider_id is not null and not public.provider_is_approved(new.provider_id) then
      raise exception 'That provider is not approved';
    end if;
  elsif new.provider_id is null
        and new.status in ('provider_assigned', 'accepted', 'on_the_way', 'arrived', 'in_progress', 'completed')
        and old.status in ('confirmed', 'provider_assigned', 'accepted', 'on_the_way', 'arrived', 'in_progress') then
    raise exception 'This booking requires an approved provider';
  end if;

  if new.status is not distinct from old.status then
    return new;
  end if;

  select coalesce(sum(amount) filter (where verified_at is not null), 0) >= new.amount
     and count(*) filter (where verified_at is not null) > 0
    into payment_verified
  from public.payments
  where booking_id = new.id;

  if old.status = 'pending' and new.status in ('cancelled', 'rejected') then
    return new;
  elsif old.status = 'pending' and new.status = 'confirmed' and payment_verified then
    return new;
  elsif old.status = 'confirmed' and new.status = 'cancelled' then
    return new;
  elsif old.status = 'confirmed' and new.status = 'provider_assigned' and public.provider_is_approved(new.provider_id) then
    return new;
  elsif old.status = 'provider_assigned' and new.status = 'cancelled' then
    return new;
  elsif old.status = 'provider_assigned' and new.status = 'accepted' and public.provider_is_approved(new.provider_id) then
    return new;
  elsif old.status = 'accepted' and new.status = 'cancelled' then
    return new;
  elsif old.status = 'accepted' and new.status = 'on_the_way' and public.provider_is_approved(new.provider_id) then
    return new;
  elsif old.status = 'on_the_way' and new.status in ('arrived', 'cancelled') and public.provider_is_approved(new.provider_id) then
    return new;
  elsif old.status = 'arrived' and new.status in ('in_progress', 'cancelled') and public.provider_is_approved(new.provider_id) then
    return new;
  elsif old.status = 'in_progress' and new.status = 'cancelled' and public.provider_is_approved(new.provider_id) then
    return new;
  elsif old.status = 'in_progress' and new.status = 'completed'
        and public.provider_is_approved(new.provider_id)
        and payment_verified then
    return new;
  end if;

  raise exception 'That booking status change is not allowed';
end;
$$;

revoke all on function public.enforce_booking_status_transition() from public, anon, authenticated;

drop policy if exists "Customers cancel own open bookings" on public.bookings;
create policy "Customers cancel own open bookings"
  on public.bookings
  for update
  to authenticated
  using (
    auth.uid() = customer_id
    and status in (
      'pending', 'confirmed', 'provider_assigned', 'accepted',
      'on_the_way', 'arrived', 'in_progress', 'completed'
    )
  )
  with check (auth.uid() = customer_id and status = 'cancelled');
