-- The age gate: sign-up now asks the year someone was born (not a full birthdate —
-- less to type, less to store) and refuses under-13 before the account is made. The
-- refusal is enforced in the client (src/lib/birth-year.ts, checked again inside
-- signUpWithEmail), same tier as the password rule. This column is just the record
-- of it, so the year a profile's owner gave at sign-up is there if it is ever needed —
-- the same idea as terms_accepted_at, a timestamped note of a compliance step, not a
-- field anything else reads.
--
-- includes: supabase/migrations/20260909195009_profiles.sql
-- includes: supabase/migrations/20260916234432_profiles_backfill.sql

alter table public.profiles
  add column if not exists birth_year smallint;

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, name, email, color, birth_year)
  values (
    new.id,
    coalesce(
      nullif(new.raw_user_meta_data->>'name', ''),
      nullif(new.raw_user_meta_data->>'full_name', ''),
      split_part(coalesce(new.email, 'someone@'), '@', 1)
    ),
    new.email,
    (array['purple','teal','coral','blue','amber','pink','green','gray'])[1 + floor(random() * 8)],
    (new.raw_user_meta_data->>'birth_year')::smallint
  )
  on conflict (id) do nothing;
  return new;
end $$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
after insert on auth.users
for each row execute function public.handle_new_user();
