-- ============================================================
-- Profile guards and authorization
--
-- Every column of profiles mirrors Entra or is granted by an
-- admin, so nothing here is user-editable. There is deliberately
-- no self-update policy: a policy permitting only no-op writes is
-- noise. Add one when the table gains a genuinely personal field,
-- such as notification preferences.
-- ============================================================

create or replace function prevent_privilege_escalation()
returns trigger
language plpgsql security definer
set search_path = public
as $$
begin
  -- sync_user_from_entra() raises this flag. Identity updates from
  -- Microsoft are the one legitimate source of change for the
  -- columns frozen below.
  if is_system_task() then
    return new;
  end if;

  if new.role is distinct from old.role and not is_admin() then
    raise exception 'Only an administrator can change roles';
  end if;

  -- Identity comes from Entra. Freezing these means not even an
  -- admin can quietly reassign a student ID or a UPN, which is
  -- what would let one person inherit another's history.
  new.affiliation  := old.affiliation;
  new.student_id   := old.student_id;
  new.upn          := old.upn;
  new.entra_oid    := old.entra_oid;
  new.email        := old.email;
  new.first_name   := old.first_name;
  new.last_name    := old.last_name;
  new.display_name := old.display_name;
  new.created_at   := old.created_at;

  return new;
end;
$$;

create trigger profiles_guard_role
  before update on profiles
  for each row execute function prevent_privilege_escalation();

-- ============================================================
-- Row level security
--
-- No insert policy on purpose: only provision_profile() creates
-- rows, and it is security definer, so no client can insert a
-- profile with an elevated role.
-- ============================================================

alter table profiles enable row level security;

create policy "users read own profile, desk reads all"
  on profiles for select to authenticated
  using (id = auth.uid() or is_operator());

-- The only field an admin can actually change is 'role'; the
-- guard above reverts everything else.
create policy "admins update any profile"
  on profiles for update to authenticated
  using (is_admin()) with check (is_admin());

-- Deleting a profile cascades from auth.users. Reports reference
-- it with 'on delete restrict', so anyone who ever filed a report
-- cannot be erased: losing the custody trail is worse than
-- keeping a dormant row.
create policy "admins delete profiles"
  on profiles for delete to authenticated
  using (is_admin());
