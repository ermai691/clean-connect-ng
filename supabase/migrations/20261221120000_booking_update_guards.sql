-- Review only. Do not apply until approved.
-- Replaces the booking trigger from 20261220120000 with stricter checks.
-- Does not verify any payment and does not change live accounts.

create or replace function public.provider_is_approved(p_user_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select p_user_id is not null
    and exists (
      select 1 from public.user_roles
      where user_id = p_user_id and role = 'provider'
    )
    and exists (
      select 1 from public.provider_applications
      where user_id = p_user_id and status = 'approved'
    );
$$;

revoke all on function public.provider_is_approved(uuid) from public, anon, authenticated;
grant execute on function public.provider_is_approved(uuid) to service_role;

create or replace function public.enforce_booking_status_transition()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  payment_verified boolean;
  protected_change boolean;
begin
  protected_change :=
    new.customer_id is distinct from old.customer_id
    or new.provider_id is distinct from old.provider_id
    or new.service is distinct from old.service
    or new.package is distinct from old.package
    or new.category is distinct from old.category
    or new.amount is distinct from old.amount
    or new.scheduled_for is distinct from old.scheduled_for
    or new.address is distinct from old.address
    or new.notes is distinct from old.notes
    or new.reference is distinct from old.reference;

  if auth.uid() = old.customer_id and not private.has_role(auth.uid(), 'admin') then
    if protected_change or new.status is distinct from 'cancelled' then
      raise exception 'Customers can only cancel an eligible booking';
    end if;
    if old.status not in ('pending', 'confirmed', 'provider_assigned', 'accepted') then
      raise exception 'This booking can no longer be cancelled';
    end if;
  end if;

  if auth.uid() = old.provider_id
     and auth.uid() is distinct from old.customer_id
     and not private.has_role(auth.uid(), 'admin')
     and protected_change then
    raise exception 'Providers cannot change protected booking details';
  end if;

  if new.provider_id is distinct from old.provider_id
     or new.status in ('provider_assigned', 'accepted', 'on_the_way', 'arrived', 'in_progress', 'completed') then
    if new.provider_id is null
       and new.status in ('provider_assigned', 'accepted', 'on_the_way', 'arrived', 'in_progress', 'completed') then
      raise exception 'This booking requires an approved provider';
    end if;
    if new.provider_id is not null and not public.provider_is_approved(new.provider_id) then
      raise exception 'That provider is not approved';
    end if;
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

drop trigger if exists trg_bookings_status_transition on public.bookings;
create trigger trg_bookings_status_transition
  before update on public.bookings
  for each row
  execute function public.enforce_booking_status_transition();

