-- Review only. Do not apply to production until approved.
-- Stores the customer's professional preference on the booking.
-- This is a preference, not an assignment and not a guarantee.

alter table public.bookings
  add column if not exists professional_preference text;

alter table public.bookings
  drop constraint if exists bookings_professional_preference_check;

alter table public.bookings
  add constraint bookings_professional_preference_check
  check (
    professional_preference is null
    or professional_preference in ('female', 'male', 'none')
  );

comment on column public.bookings.professional_preference is
  'Customer preference only. CleanConnect assigns the professional. Not guaranteed.';
