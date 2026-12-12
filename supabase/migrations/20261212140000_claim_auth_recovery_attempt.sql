-- Review only. Do not apply until approved.
-- Requires 20261212120000_auth_recovery_limits.sql.
-- One transaction checks and records both identifiers, then deletes rows
-- older than the 15-minute window. No separate scheduled job is required.

create or replace function public.claim_auth_recovery_attempt(
  email_hash text,
  network_hash text
)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  email_count integer;
  network_count integer;
  email_lock integer;
  network_lock integer;
  first_lock integer;
  second_lock integer;
begin
  if email_hash is null or length(email_hash) <> 64 then
    return false;
  end if;

  email_lock := hashtext(email_hash);
  network_lock := case
    when network_hash is null or network_hash = '' or network_hash = email_hash then null
    else hashtext(network_hash)
  end;

  if network_lock is null or email_lock <= network_lock then
    first_lock := email_lock;
    second_lock := network_lock;
  else
    first_lock := network_lock;
    second_lock := email_lock;
  end if;

  perform pg_advisory_xact_lock(first_lock);
  if second_lock is not null and second_lock <> first_lock then
    perform pg_advisory_xact_lock(second_lock);
  end if;

  delete from public.auth_recovery_limits
  where created_at < now() - interval '15 minutes';

  select count(*)::integer into email_count
  from public.auth_recovery_limits
  where subject_hash = email_hash
    and created_at >= now() - interval '15 minutes';
  if email_count >= 3 then
    return false;
  end if;

  if network_hash is not null and network_hash <> '' and network_hash <> email_hash then
    select count(*)::integer into network_count
    from public.auth_recovery_limits
    where subject_hash = network_hash
      and created_at >= now() - interval '15 minutes';
    if network_count >= 3 then
      return false;
    end if;
  end if;

  insert into public.auth_recovery_limits (subject_hash) values (email_hash);
  if network_hash is not null and network_hash <> '' and network_hash <> email_hash then
    insert into public.auth_recovery_limits (subject_hash) values (network_hash);
  end if;

  return true;
end;
$$;

revoke all on function public.claim_auth_recovery_attempt(text, text) from public, anon, authenticated;
grant execute on function public.claim_auth_recovery_attempt(text, text) to service_role;
