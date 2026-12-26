-- Isolated database test for booking update guards.
-- This file creates its own schema. It does not connect to production.

CREATE SCHEMA IF NOT EXISTS auth;
CREATE SCHEMA IF NOT EXISTS private;

CREATE TABLE IF NOT EXISTS auth.users (
  id uuid PRIMARY KEY
);

CREATE OR REPLACE FUNCTION auth.uid()
RETURNS uuid
LANGUAGE sql
STABLE
AS $$
  SELECT NULLIF(current_setting('app.user_id', true), '')::uuid
$$;

CREATE TABLE IF NOT EXISTS public.user_roles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  role text NOT NULL,
  UNIQUE (user_id, role)
);

CREATE OR REPLACE FUNCTION private.has_role(_user_id uuid, _role text)
RETURNS boolean
LANGUAGE sql
STABLE
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.user_roles
    WHERE user_id = _user_id AND role = _role
  )
$$;

CREATE TABLE IF NOT EXISTS public.provider_applications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL UNIQUE,
  status text NOT NULL
);

CREATE TABLE IF NOT EXISTS public.bookings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  reference text NOT NULL UNIQUE,
  customer_id uuid NOT NULL,
  provider_id uuid,
  service text NOT NULL,
  package text,
  category text NOT NULL DEFAULT 'Home Cleaning',
  amount numeric(12,2) NOT NULL DEFAULT 0,
  scheduled_for timestamptz NOT NULL,
  address text,
  notes text,
  professional_preference text,
  status text NOT NULL DEFAULT 'pending',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.payments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  booking_id uuid REFERENCES public.bookings(id),
  customer_id uuid NOT NULL,
  amount numeric(12,2) NOT NULL,
  status text NOT NULL DEFAULT 'pending',
  verified_at timestamptz,
  provider_reference text
);

\ir ../migrations/20261221120000_booking_update_guards.sql
\ir ../migrations/20261223120000_cancellation_penalties.sql

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'booking_client') THEN
    CREATE ROLE booking_client NOLOGIN NOSUPERUSER;
  END IF;
END $$;

GRANT USAGE ON SCHEMA public TO booking_client;
GRANT SELECT, UPDATE ON public.bookings TO booking_client;

ALTER TABLE public.bookings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.bookings FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS booking_client_cancel ON public.bookings;
CREATE POLICY booking_client_cancel
  ON public.bookings
  FOR UPDATE
  TO booking_client
  USING (
    auth.uid() = customer_id
    AND status IN (
      'pending', 'confirmed', 'provider_assigned', 'accepted',
      'on_the_way', 'arrived', 'in_progress', 'completed'
    )
  )
  WITH CHECK (auth.uid() = customer_id AND status = 'cancelled');

DROP POLICY IF EXISTS booking_client_provider_update ON public.bookings;
CREATE POLICY booking_client_provider_update
  ON public.bookings
  FOR UPDATE
  TO booking_client
  USING (auth.uid() = provider_id)
  WITH CHECK (auth.uid() = provider_id);

DROP POLICY IF EXISTS booking_client_read ON public.bookings;
CREATE POLICY booking_client_read
  ON public.bookings
  FOR SELECT
  TO booking_client
  USING (auth.uid() = customer_id OR auth.uid() = provider_id);

CREATE OR REPLACE FUNCTION public.attempt_booking_change(actor uuid, statement text)
RETURNS text
LANGUAGE plpgsql
AS $$
DECLARE
  affected integer;
BEGIN
  EXECUTE 'RESET ROLE';
  PERFORM set_config('app.user_id', coalesce(actor::text, ''), true);
  IF actor IS NOT NULL THEN
    EXECUTE 'SET LOCAL ROLE booking_client';
  END IF;
  EXECUTE statement;
  GET DIAGNOSTICS affected = ROW_COUNT;
  EXECUTE 'RESET ROLE';
  IF affected = 0 THEN
    RETURN 'rows=0';
  END IF;
  RETURN 'ok';
EXCEPTION WHEN OTHERS THEN
  BEGIN
    EXECUTE 'RESET ROLE';
  EXCEPTION WHEN OTHERS THEN
    NULL;
  END;
  RETURN SQLERRM;
END;
$$;

CREATE OR REPLACE FUNCTION public.run_booking_security_tests()
RETURNS void
LANGUAGE plpgsql
AS $$
DECLARE
  customer_a uuid := '11111111-1111-4111-8111-111111111111';
  customer_b uuid := '22222222-2222-4222-8222-222222222222';
  provider_ok uuid := '33333333-3333-4333-8333-333333333333';
  provider_pending uuid := '44444444-4444-4444-8444-444444444444';
  provider_rejected uuid := '55555555-5555-4555-8555-555555555555';
  own_booking uuid := 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1';
  other_booking uuid := 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa2';
  unpaid_booking uuid := 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa3';
  paid_booking uuid := 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa4';
  partial_booking uuid := 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa5';
  assign_booking uuid := 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa6';
  fee_confirmed uuid := 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa7';
  fee_assigned uuid := 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa8';
  fee_accepted uuid := 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa9';
  fee_travel uuid := 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaab';
  fee_arrived uuid := 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaac';
  fee_started uuid := 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaad';
  fee_done uuid := 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaae';
  result text;
  created timestamptz;
BEGIN
  INSERT INTO auth.users (id) VALUES
    (customer_a), (customer_b), (provider_ok), (provider_pending), (provider_rejected);
  INSERT INTO public.user_roles (user_id, role) VALUES
    (customer_a, 'customer'),
    (customer_b, 'customer'),
    (provider_ok, 'provider'),
    (provider_pending, 'provider'),
    (provider_rejected, 'provider');
  INSERT INTO public.provider_applications (user_id, status) VALUES
    (provider_ok, 'approved'),
    (provider_pending, 'pending'),
    (provider_rejected, 'rejected');

  INSERT INTO public.bookings (id, reference, customer_id, service, amount, scheduled_for, address, created_at) VALUES
    (own_booking, 'CC-OWN', customer_a, 'House Cleaning', 10000, '2026-03-02T09:00:00Z', 'Wuse', '2026-03-01T09:00:00Z'),
    (other_booking, 'CC-OTHER', customer_b, 'House Cleaning', 10000, '2026-03-02T09:00:00Z', 'Garki', '2026-03-01T09:00:00Z'),
    (unpaid_booking, 'CC-UNPAID', customer_a, 'House Cleaning', 10000, '2026-03-03T09:00:00Z', 'Wuse', '2026-03-01T09:00:00Z'),
    (paid_booking, 'CC-PAID', customer_a, 'House Cleaning', 10000, '2026-03-04T09:00:00Z', 'Wuse', '2026-03-01T09:00:00Z'),
    (partial_booking, 'CC-PART', customer_a, 'House Cleaning', 10000, '2026-03-05T09:00:00Z', 'Wuse', '2026-03-01T09:00:00Z'),
    (assign_booking, 'CC-ASSIGN', customer_a, 'House Cleaning', 10000, '2026-03-06T09:00:00Z', 'Wuse', '2026-03-01T09:00:00Z');

  INSERT INTO public.bookings (
    id, reference, customer_id, provider_id, service, amount, scheduled_for, address, status, created_at
  ) VALUES
    (fee_confirmed, 'CC-FEE-C', customer_a, NULL, 'House Cleaning', 10000, '2026-03-07T09:00:00Z', 'Wuse', 'confirmed', '2026-03-01T09:00:00Z'),
    (fee_assigned, 'CC-FEE-A', customer_a, provider_ok, 'House Cleaning', 10000, '2026-03-08T09:00:00Z', 'Wuse', 'provider_assigned', '2026-03-01T09:00:00Z'),
    (fee_accepted, 'CC-FEE-AC', customer_a, provider_ok, 'House Cleaning', 10000, '2026-03-09T09:00:00Z', 'Wuse', 'accepted', '2026-03-01T09:00:00Z'),
    (fee_travel, 'CC-FEE-T', customer_a, provider_ok, 'House Cleaning', 10000, '2026-03-10T09:00:00Z', 'Wuse', 'on_the_way', '2026-03-01T09:00:00Z'),
    (fee_arrived, 'CC-FEE-AR', customer_a, provider_ok, 'House Cleaning', 10000, '2026-03-11T09:00:00Z', 'Wuse', 'arrived', '2026-03-01T09:00:00Z'),
    (fee_started, 'CC-FEE-S', customer_a, provider_ok, 'House Cleaning', 10000, '2026-03-12T09:00:00Z', 'Wuse', 'in_progress', '2026-03-01T09:00:00Z'),
    (fee_done, 'CC-FEE-D', customer_a, provider_ok, 'House Cleaning', 10000, '2026-03-13T09:00:00Z', 'Wuse', 'completed', '2026-03-01T09:00:00Z');

  INSERT INTO public.payments (booking_id, customer_id, amount, status, verified_at) VALUES
    (paid_booking, customer_a, 10000, 'successful', '2026-03-01T12:00:00Z'),
    (partial_booking, customer_a, 4000, 'successful', '2026-03-01T12:00:00Z'),
    (partial_booking, customer_a, 6000, 'successful', NULL),
    (assign_booking, customer_a, 10000, 'successful', '2026-03-01T12:00:00Z');

  result := public.attempt_booking_change(customer_a, format(
    'UPDATE public.bookings SET status = ''cancelled'', cancellation_reason = ''Plans changed'' WHERE id = %L', own_booking));
  IF result <> 'ok' THEN
    RAISE EXCEPTION 'customer cancel failed: %', result;
  END IF;
  IF (SELECT status FROM public.bookings WHERE id = own_booking) <> 'cancelled' THEN
    RAISE EXCEPTION 'customer cancel did not save';
  END IF;
  IF (SELECT amount FROM public.bookings WHERE id = own_booking) <> 10000 THEN
    RAISE EXCEPTION 'customer cancel changed the price';
  END IF;
  IF (SELECT cancellation_penalty FROM public.bookings WHERE id = own_booking) <> 0 THEN
    RAISE EXCEPTION 'pending cancellation was not free';
  END IF;
  IF (SELECT penalty_collected_at FROM public.bookings WHERE id = own_booking) IS NOT NULL THEN
    RAISE EXCEPTION 'a free cancellation was marked as collected';
  END IF;

  result := public.attempt_booking_change(customer_a, format(
    'UPDATE public.bookings SET id = %L, status = ''cancelled'' WHERE id = %L',
    'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaf', unpaid_booking));
  IF result NOT LIKE '%booking id cannot be changed%' THEN
    RAISE EXCEPTION 'id change was not blocked: %', result;
  END IF;

  result := public.attempt_booking_change(customer_a, format(
    'UPDATE public.bookings SET created_at = ''2020-01-01'', status = ''cancelled'' WHERE id = %L',
    unpaid_booking));
  IF result NOT LIKE '%creation time cannot be changed%' THEN
    RAISE EXCEPTION 'created_at change was not blocked: %', result;
  END IF;

  result := public.attempt_booking_change(customer_a, format(
    'UPDATE public.bookings SET amount = 1, status = ''cancelled'' WHERE id = %L', unpaid_booking));
  IF result NOT LIKE '%Customers can only cancel%' THEN
    RAISE EXCEPTION 'price change was not blocked: %', result;
  END IF;

  result := public.attempt_booking_change(customer_a, format(
    'UPDATE public.bookings SET service = ''Other'', status = ''cancelled'' WHERE id = %L', unpaid_booking));
  IF result NOT LIKE '%Customers can only cancel%' THEN
    RAISE EXCEPTION 'service change was not blocked: %', result;
  END IF;

  result := public.attempt_booking_change(customer_a, format(
    'UPDATE public.bookings SET address = ''Other'', status = ''cancelled'' WHERE id = %L', unpaid_booking));
  IF result NOT LIKE '%Customers can only cancel%' THEN
    RAISE EXCEPTION 'address change was not blocked: %', result;
  END IF;

  result := public.attempt_booking_change(customer_a, format(
    'UPDATE public.bookings SET scheduled_for = ''2026-04-01'', status = ''cancelled'' WHERE id = %L', unpaid_booking));
  IF result NOT LIKE '%Customers can only cancel%' THEN
    RAISE EXCEPTION 'schedule change was not blocked: %', result;
  END IF;

  result := public.attempt_booking_change(customer_a, format(
    'UPDATE public.bookings SET provider_id = %L, status = ''cancelled'' WHERE id = %L', provider_ok, unpaid_booking));
  IF result NOT LIKE '%Customers can only cancel%' THEN
    RAISE EXCEPTION 'provider change was not blocked: %', result;
  END IF;

  result := public.attempt_booking_change(customer_a, format(
    'UPDATE public.bookings SET professional_preference = ''female'', status = ''cancelled'' WHERE id = %L', unpaid_booking));
  IF result NOT LIKE '%Customers can only cancel%' THEN
    RAISE EXCEPTION 'preference change was not blocked: %', result;
  END IF;

  result := public.attempt_booking_change(customer_a, format(
    'UPDATE public.bookings SET status = ''cancelled'' WHERE id = %L', other_booking));
  IF result <> 'rows=0' THEN
    RAISE EXCEPTION 'customer changed another booking: %', result;
  END IF;
  IF (SELECT status FROM public.bookings WHERE id = other_booking) <> 'pending' THEN
    RAISE EXCEPTION 'another customer booking was modified';
  END IF;

  result := public.attempt_booking_change(customer_a, format(
    'UPDATE public.bookings SET status = ''confirmed'' WHERE id = %L', unpaid_booking));
  IF result NOT LIKE '%Customers can only cancel%' THEN
    RAISE EXCEPTION 'customer confirmed a booking: %', result;
  END IF;

  result := public.attempt_booking_change(customer_a, format(
    'UPDATE public.bookings SET status = ''completed'' WHERE id = %L', unpaid_booking));
  IF result NOT LIKE '%Customers can only cancel%' THEN
    RAISE EXCEPTION 'customer completed a booking: %', result;
  END IF;

  result := public.attempt_booking_change(NULL, format(
    'UPDATE public.bookings SET status = ''confirmed'' WHERE id = %L', unpaid_booking));
  IF result NOT LIKE '%not allowed%' THEN
    RAISE EXCEPTION 'unpaid booking was confirmed: %', result;
  END IF;

  result := public.attempt_booking_change(NULL, format(
    'UPDATE public.bookings SET status = ''completed'' WHERE id = %L', unpaid_booking));
  IF result NOT LIKE '%not allowed%' THEN
    RAISE EXCEPTION 'unpaid booking was completed: %', result;
  END IF;

  result := public.attempt_booking_change(NULL, format(
    'UPDATE public.bookings SET status = ''confirmed'' WHERE id = %L', partial_booking));
  IF result NOT LIKE '%not allowed%' THEN
    RAISE EXCEPTION 'partial payment confirmed a booking: %', result;
  END IF;

  result := public.attempt_booking_change(NULL, format(
    'UPDATE public.bookings SET status = ''confirmed'' WHERE id = %L', paid_booking));
  IF result <> 'ok' THEN
    RAISE EXCEPTION 'verified payment did not allow confirmation: %', result;
  END IF;

  result := public.attempt_booking_change(NULL, format(
    'UPDATE public.bookings SET status = ''provider_assigned'', provider_id = %L WHERE id = %L',
    provider_ok, paid_booking));
  IF result <> 'ok' THEN
    RAISE EXCEPTION 'approved provider was not assigned: %', result;
  END IF;

  result := public.attempt_booking_change(NULL, format(
    'UPDATE public.bookings SET provider_id = %L WHERE id = %L', provider_pending, paid_booking));
  IF result NOT LIKE '%not approved%' THEN
    RAISE EXCEPTION 'pending provider was assigned without a status change: %', result;
  END IF;

  result := public.attempt_booking_change(NULL, format(
    'UPDATE public.bookings SET status = ''confirmed'' WHERE id = %L', assign_booking));
  IF result <> 'ok' THEN
    RAISE EXCEPTION 'second verified booking was not confirmed: %', result;
  END IF;

  result := public.attempt_booking_change(NULL, format(
    'UPDATE public.bookings SET status = ''provider_assigned'', provider_id = %L WHERE id = %L',
    provider_pending, assign_booking));
  IF result NOT LIKE '%not approved%' THEN
    RAISE EXCEPTION 'pending provider was assigned: %', result;
  END IF;

  result := public.attempt_booking_change(NULL, format(
    'UPDATE public.bookings SET status = ''provider_assigned'', provider_id = %L WHERE id = %L',
    provider_rejected, assign_booking));
  IF result NOT LIKE '%not approved%' THEN
    RAISE EXCEPTION 'rejected provider was assigned: %', result;
  END IF;

  result := public.attempt_booking_change(NULL, format(
    'UPDATE public.bookings SET status = ''provider_assigned'', provider_id = %L WHERE id = %L',
    provider_ok, assign_booking));
  IF result <> 'ok' THEN
    RAISE EXCEPTION 'approved provider assignment failed: %', result;
  END IF;

  result := public.attempt_booking_change(provider_ok, format(
    'UPDATE public.bookings SET amount = 1 WHERE id = %L', assign_booking));
  IF result NOT LIKE '%Providers cannot change%' THEN
    RAISE EXCEPTION 'provider changed the price: %', result;
  END IF;

  result := public.attempt_booking_change(provider_ok, format(
    'UPDATE public.bookings SET status = ''accepted'' WHERE id = %L', assign_booking));
  IF result <> 'ok' THEN
    RAISE EXCEPTION 'provider could not accept an assigned booking: %', result;
  END IF;

  result := public.attempt_booking_change(provider_ok, format(
    'UPDATE public.bookings SET status = ''cancelled'', cancellation_reason = ''Provider wants to cancel'' WHERE id = %L',
    assign_booking));
  IF result NOT LIKE '%Providers cannot cancel%' THEN
    RAISE EXCEPTION 'provider cancelled a customer booking: %', result;
  END IF;

  result := public.attempt_booking_change(NULL, format(
    'UPDATE public.bookings SET status = ''completed'' WHERE id = %L', unpaid_booking));
  IF result NOT LIKE '%not allowed%' THEN
    RAISE EXCEPTION 'invalid completion was accepted: %', result;
  END IF;

  SELECT created_at INTO created FROM public.bookings WHERE id = unpaid_booking;
  IF created <> '2026-03-01T09:00:00Z' THEN
    RAISE EXCEPTION 'created_at changed';
  END IF;
  IF (SELECT id FROM public.bookings WHERE reference = 'CC-UNPAID') <> unpaid_booking THEN
    RAISE EXCEPTION 'booking id changed';
  END IF;

  result := public.attempt_booking_change(customer_a, format(
    'UPDATE public.bookings SET status = ''cancelled'', cancellation_reason = ''Changed my mind'', cancellation_penalty = 1 WHERE id = %L',
    fee_confirmed));
  IF result <> 'ok' THEN
    RAISE EXCEPTION 'confirmed cancellation failed: %', result;
  END IF;
  IF (SELECT cancellation_penalty FROM public.bookings WHERE id = fee_confirmed) <> 1000 THEN
    RAISE EXCEPTION 'fake penalty was accepted';
  END IF;
  IF (SELECT penalty_collected_at FROM public.bookings WHERE id = fee_confirmed) IS NOT NULL THEN
    RAISE EXCEPTION 'assessed penalty was marked collected';
  END IF;

  result := public.attempt_booking_change(customer_a, format(
    'UPDATE public.bookings SET status = ''cancelled'', cancellation_reason = ''Again'', cancellation_penalty = 1000 WHERE id = %L',
    fee_confirmed));
  IF result <> 'rows=0' THEN
    RAISE EXCEPTION 'second cancellation was accepted: %', result;
  END IF;
  IF (SELECT cancellation_penalty FROM public.bookings WHERE id = fee_confirmed) <> 1000 THEN
    RAISE EXCEPTION 'second cancellation changed the fee';
  END IF;

  result := public.attempt_booking_change(customer_a, format(
    'UPDATE public.bookings SET status = ''cancelled'', cancellation_reason = ''Need to reschedule'' WHERE id = %L',
    fee_assigned));
  IF result <> 'ok' OR (SELECT cancellation_penalty FROM public.bookings WHERE id = fee_assigned) <> 2000 THEN
    RAISE EXCEPTION 'assignment penalty was wrong: %', result;
  END IF;

  result := public.attempt_booking_change(customer_a, format(
    'UPDATE public.bookings SET status = ''cancelled'', cancellation_reason = ''Need to reschedule'' WHERE id = %L',
    fee_accepted));
  IF result <> 'ok' OR (SELECT cancellation_penalty FROM public.bookings WHERE id = fee_accepted) <> 2000 THEN
    RAISE EXCEPTION 'accepted penalty was wrong: %', result;
  END IF;

  result := public.attempt_booking_change(customer_a, format(
    'UPDATE public.bookings SET status = ''cancelled'', cancellation_reason = ''No longer needed'' WHERE id = %L',
    fee_travel));
  IF result <> 'ok' OR (SELECT cancellation_penalty FROM public.bookings WHERE id = fee_travel) <> 5000 THEN
    RAISE EXCEPTION 'travel penalty was wrong: %', result;
  END IF;

  result := public.attempt_booking_change(customer_a, format(
    'UPDATE public.bookings SET status = ''cancelled'', cancellation_reason = ''No longer needed'' WHERE id = %L',
    fee_arrived));
  IF result <> 'ok' OR (SELECT cancellation_penalty FROM public.bookings WHERE id = fee_arrived) <> 5000 THEN
    RAISE EXCEPTION 'arrived penalty was wrong: %', result;
  END IF;

  result := public.attempt_booking_change(customer_a, format(
    'UPDATE public.bookings SET status = ''cancelled'', cancellation_reason = ''Stop'' WHERE id = %L',
    fee_started));
  IF result NOT LIKE '%Work has already started%' THEN
    RAISE EXCEPTION 'started work was cancelled: %', result;
  END IF;

  result := public.attempt_booking_change(customer_a, format(
    'UPDATE public.bookings SET status = ''cancelled'', cancellation_reason = ''Stop'' WHERE id = %L',
    fee_done));
  IF result NOT LIKE '%completed booking cannot be cancelled%' THEN
    RAISE EXCEPTION 'completed booking was cancelled: %', result;
  END IF;

  PERFORM set_config('app.user_id', customer_b::text, true);
  EXECUTE 'SET LOCAL ROLE booking_client';
  IF EXISTS (SELECT 1 FROM public.bookings WHERE id = fee_confirmed) THEN
    RAISE EXCEPTION 'another customer could read the cancellation';
  END IF;
  EXECUTE 'RESET ROLE';

  BEGIN
    ALTER TABLE public.bookings DISABLE TRIGGER trg_bookings_status_transition;
    UPDATE public.bookings
      SET status = 'cancelled',
          cancellation_penalty = 999,
          cancellation_reason = 'bad',
          previous_status = 'pending',
          cancelled_at = now(),
          cancelled_by = customer_a
    WHERE id = unpaid_booking;
    RAISE EXCEPTION 'bad penalty was saved';
  EXCEPTION WHEN OTHERS THEN
    IF SQLERRM LIKE '%bad penalty was saved%' THEN
      RAISE;
    END IF;
  END;
  ALTER TABLE public.bookings ENABLE TRIGGER trg_bookings_status_transition;
  IF (SELECT status FROM public.bookings WHERE id = unpaid_booking) <> 'pending' THEN
    RAISE EXCEPTION 'failed fee recording did not roll back';
  END IF;
END;
$$;

SELECT public.run_booking_security_tests();
