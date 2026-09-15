-- ============================================================
-- Authorization helpers
--
-- security definer so RLS policies can read the caller's role
-- without recursing into the profiles policies.
-- stable so Postgres evaluates them once per statement.
--
-- Every one of them fails closed. current_role_of() returns null
-- for an anonymous caller or a user whose profile is missing, and
-- `not null` is null rather than true, so a guard written as
-- `if not is_operator() then ...` would silently skip its checks.
-- The coalesce turns that into a denial.
-- ============================================================

create or replace function current_role_of()
returns user_role
language sql security definer stable
set search_path = public
as $$
  select role from profiles where id = auth.uid();
$$;

-- Operator or above: registers found items, resolves claims.
create or replace function is_operator()
returns boolean
language sql security definer stable
set search_path = public
as $$
  select coalesce(current_role_of() in ('operator', 'admin'), false);
$$;

create or replace function is_admin()
returns boolean
language sql security definer stable
set search_path = public
as $$
  select coalesce(current_role_of() = 'admin', false);
$$;

-- ============================================================
-- System bypass
--
-- Because the guards now fail closed, a scheduled job running
-- with no JWT would be treated as an untrusted caller and have
-- its writes reverted. Trusted definer functions announce
-- themselves with this flag instead.
--
-- set_config's third argument scopes the value to the current
-- transaction, so it cannot leak into a later statement, and a
-- client cannot set it: PostgREST does not expose set_config.
-- ============================================================

create or replace function begin_system_task()
returns void
language sql
set search_path = public
as $$
  select set_config('app.system_task', 'on', true);
$$;

create or replace function is_system_task()
returns boolean
language sql stable
set search_path = public
as $$
  select coalesce(current_setting('app.system_task', true), 'off') = 'on';
$$;

-- ============================================================
-- Grants
--
-- The revoke must precede the grant: 'public' is a pseudo-role
-- that includes 'authenticated', so revoking afterwards would
-- undo it.
--
-- The role helpers only ever reveal the caller's own role, and
-- auth.uid() comes from the verified JWT.
-- ============================================================

revoke execute on function current_role_of()  from public, anon;
revoke execute on function is_operator()      from public, anon;
revoke execute on function is_admin()         from public, anon;
revoke execute on function begin_system_task() from public, anon, authenticated;
revoke execute on function is_system_task()    from public, anon, authenticated;

grant execute on function current_role_of() to authenticated;
grant execute on function is_operator()     to authenticated;
grant execute on function is_admin()        to authenticated;
