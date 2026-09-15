-- ============================================================
-- Entra sync
--
-- The insert trigger runs once, so without this a name or email
-- changed in Entra would never reach profiles.
--
-- role, affiliation, upn and student_id are deliberately left
-- out: the first is ours, and the rest are identity facts. A UPN
-- that changes means a different person, which deserves review
-- rather than a silent overwrite.
-- ============================================================

create or replace function sync_user_from_entra()
returns trigger
language plpgsql security definer
set search_path = public
as $$
begin
  -- Marks this transaction as trusted so the profile guard steps
  -- aside. Triggers fire regardless of security definer, so
  -- without the flag the guard would freeze the very columns this
  -- function exists to update.
  perform begin_system_task();

  update public.profiles
  set
    email        = coalesce(new.email, new.raw_user_meta_data ->> 'email', email),
    display_name = coalesce(new.raw_user_meta_data ->> 'full_name', display_name),
    first_name   = coalesce(new.raw_user_meta_data ->> 'given_name', first_name),
    last_name    = coalesce(new.raw_user_meta_data ->> 'family_name', last_name),
    entra_oid    = coalesce(
                     (new.raw_user_meta_data -> 'custom_claims' ->> 'oid')::uuid,
                     entra_oid
                   )
  where id = new.id;

  return new;
end;
$$;

-- Guarded by 'when': raw_user_meta_data is rewritten on every
-- token refresh, which happens many times a day per user.
create trigger on_auth_user_updated
  after update on auth.users
  for each row
  when (old.raw_user_meta_data is distinct from new.raw_user_meta_data)
  execute function sync_user_from_entra();
