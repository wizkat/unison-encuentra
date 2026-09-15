-- ============================================================
-- Audit log
--
-- Append-only by construction. Rows are written exclusively by a
-- security definer trigger and there is no insert, update or
-- delete policy for any role. Two consequences worth stating in
-- the report: the log cannot be forged, and not even an admin can
-- erase their own trail.
--
-- Defined before the domain tables so their files can attach the
-- trigger as they are created.
-- ============================================================

create table audit_log (
  audit_id     bigint generated always as identity primary key,
  occurred_at  timestamptz not null default now(),

  -- set null keeps the entry when the account goes away.
  actor_id     uuid references profiles(id) on delete set null,

  -- Snapshot of who they were at the time, not who they are now.
  -- Survives both deletion and a later role change.
  actor_email  text,
  actor_role   user_role,

  operation    text not null check (operation in ('INSERT', 'UPDATE', 'DELETE')),
  table_name   text not null,
  record_id    text not null,

  old_data     jsonb,
  new_data     jsonb,

  -- Only the keys that actually changed, so an update is readable
  -- without diffing two large blobs by hand.
  changed_keys text[]
);

create index audit_log_record_idx on audit_log(table_name, record_id, occurred_at desc);
create index audit_log_actor_idx  on audit_log(actor_id, occurred_at desc);
create index audit_log_time_idx   on audit_log(occurred_at desc);

-- ============================================================
-- Generic trigger
--
-- Attach to any table, passing its primary key column as the
-- trigger argument, so the function needs no per-table knowledge.
-- ============================================================

create or replace function write_audit_log()
returns trigger
language plpgsql security definer
set search_path = public
as $$
declare
  v_pk      text := TG_ARGV[0];
  v_old     jsonb;
  v_new     jsonb;
  v_record  text;
  v_changed text[];
  v_actor   profiles;
  -- Columns never copied into the log. Empty today; add any field
  -- whose value is itself a credential.
  v_redact  text[] := array[]::text[];
  v_key     text;
begin
  if TG_OP <> 'INSERT' then v_old := to_jsonb(old); end if;
  if TG_OP <> 'DELETE' then v_new := to_jsonb(new); end if;

  v_record := coalesce(v_new ->> v_pk, v_old ->> v_pk);

  foreach v_key in array v_redact loop
    v_old := v_old - v_key;
    v_new := v_new - v_key;
  end loop;

  if TG_OP = 'UPDATE' then
    select array_agg(key order by key) into v_changed
    from jsonb_each(v_new)
    where v_old -> key is distinct from v_new -> key
      -- updated_at has its own trigger and search_vector is
      -- generated, so both change on every write and would make
      -- this diff useless.
      and key not in ('updated_at', 'search_vector');

    -- Nothing of substance changed: record no noise.
    if v_changed is null then return new; end if;
  end if;

  select * into v_actor from profiles where id = auth.uid();

  insert into audit_log (
    actor_id, actor_email, actor_role,
    operation, table_name, record_id,
    old_data, new_data, changed_keys
  )
  values (
    auth.uid(), v_actor.email, v_actor.role,
    TG_OP, TG_TABLE_NAME, v_record,
    v_old, v_new, v_changed
  );

  return coalesce(new, old);

exception
  -- The profiles trigger fires inside the sign-in transaction, so
  -- a failure here would break login with an opaque error. Losing
  -- an audit entry is the lesser harm; the warning surfaces it in
  -- the Postgres logs without aborting the caller.
  when others then
    raise warning 'audit_log write failed for %.%: %',
      TG_TABLE_NAME, v_record, sqlerrm;
    return coalesce(new, old);
end;
$$;

-- profiles changes on every sign-in that carries fresh Entra
-- metadata, which would flood the table. Only the account
-- lifecycle and role changes are worth recording.
create trigger profiles_audit
  after insert or delete on profiles
  for each row execute function write_audit_log('id');

create trigger profiles_role_audit
  after update on profiles
  for each row
  when (old.role is distinct from new.role)
  execute function write_audit_log('id');

-- ============================================================
-- Security: read-only, admins only.
-- ============================================================

alter table audit_log enable row level security;

create policy "admins read the audit log"
  on audit_log for select to authenticated
  using (is_admin());

revoke all on audit_log from anon, authenticated;
grant select on audit_log to authenticated;
