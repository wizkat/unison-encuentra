-- ============================================================
-- Objects: authorization
--
-- Two access paths on purpose:
--
--   objects         the full record, reachable only by the person
--                   who reported it and by the desk
--   objects_public  the catalogue, readable by anyone signed in,
--                   with sensitive categories redacted
--
-- RLS is row-level and cannot hide a single column, which is why
-- the catalogue is a separate projection rather than a policy.
-- ============================================================

alter table objects enable row level security;

create policy "reporter and desk read the full record"
  on objects for select to authenticated
  using (reported_by = auth.uid() or is_operator());

-- Model A: physical custody is institutional. Anyone reports a
-- loss, but only the desk registers a found item, because
-- registering one means the object is in their custody. The
-- alternative, letting anyone post a find they keep at home, puts
-- two strangers in charge of an unsupervised handover.
create policy "members report losses, desk registers finds"
  on objects for insert to authenticated
  with check (
    reported_by = auth.uid()
    and (report_type = 'lost' or is_operator())
  );

create policy "reporter edits own open report"
  on objects for update to authenticated
  using (
    reported_by = auth.uid()
    and status = 'available'
    and deleted_at is null
  )
  with check (reported_by = auth.uid());

create policy "desk edits any report"
  on objects for update to authenticated
  using (is_operator()) with check (is_operator());

-- No delete policy for anyone. Removal is deleted_at, applied
-- through the update policies above and narrowed by the trigger.

-- ============================================================
-- Field guard
--
-- 'with check' cannot restrict individual columns, so without
-- this the reporter could run
--   update objects set status = 'returned'
-- and mark their own item as handed over.
-- ============================================================

create or replace function guard_object_fields()
returns trigger
language plpgsql security definer
set search_path = public
as $$
begin
  -- The claim functions and the scheduled jobs raise this flag.
  -- They own the status machine and must be able to move it.
  if is_system_task() then
    return new;
  end if;

  if not is_operator() then
    new.status                 := old.status;
    new.claim_window_closes_at := old.claim_window_closes_at;
    new.reported_by            := old.reported_by;
    new.report_type            := old.report_type;
    new.created_at             := old.created_at;
    new.concluded_at           := old.concluded_at;
  end if;

  -- Soft delete is admin-only, including for operators.
  if not is_admin() then
    new.deleted_at := old.deleted_at;
    new.deleted_by := old.deleted_by;
  end if;

  return new;
end;
$$;

create trigger objects_guard_fields
  before update on objects
  for each row execute function guard_object_fields();

create trigger objects_audit
  after insert or update or delete on objects
  for each row execute function write_audit_log('object_id');

-- ============================================================
-- Public catalogue
--
-- Runs with the definer's rights (security_invoker off) so it can
-- read past the row policies above. That is deliberate, and safe
-- only because of what the projection leaves out: it blanks the
-- descriptive fields for sensitive categories.
--
-- A found ID card appears as "Identificación encontrada" with its
-- building and nothing else. The owner identifies themselves at
-- the desk, not by reading their own name off a public list.
--
-- Do not add a column here without asking whether a stranger
-- should see it. RLS will not catch the mistake.
-- ============================================================

create view objects_public
with (security_invoker = false)
as
select
  o.object_id,
  o.report_type,
  o.status,
  o.event_date,
  o.created_at,
  o.claim_window_closes_at,

  case when c.is_sensitive
       then c.label || ' encontrada'
       else o.title end as title,

  case when c.is_sensitive
       then 'Resguardada en ' || l.building ||
            '. Acude a la oficina para acreditar la propiedad.'
       else o.description end as description,

  case when c.is_sensitive then null else o.color  end as color,
  case when c.is_sensitive then null else o.brand  end as brand,
  case when c.is_sensitive then null else o.model  end as model,

  o.category_id,
  c.label      as category_label,
  c.is_sensitive,

  o.location_id,
  l.campus,
  l.building,

  -- Lets the client offer "edit" without querying the base table.
  (o.reported_by = auth.uid()) as is_mine
from objects o
join categories c on c.category_id = o.category_id
join locations  l on l.location_id = o.location_id
where o.deleted_at is null
  -- A returned, closed or cancelled report helps nobody browsing.
  -- 'claimed' and 'awaiting_verification' stay visible on purpose:
  -- if a contested item vanished from the catalogue, no rival
  -- claimant could ever object.
  and o.status in ('available', 'claimed', 'awaiting_verification');

-- Views do not inherit grants from their base tables.
revoke all on objects_public from anon;
grant select on objects_public to authenticated;

-- ============================================================
-- Matching
--
-- Definer so it can rank across reports the caller cannot read
-- directly, and it returns only the redacted columns of the view.
-- Today this is Spanish full-text ranking plus category and date
-- proximity. If it ever moves to a separate service, the callers
-- do not change.
-- ============================================================

create or replace function find_potential_matches(
  p_object_id uuid,
  p_limit     integer default 5
)
returns table (object_id uuid, title text, building text, event_date timestamptz, score real)
language sql security definer stable
set search_path = public
as $$
  with source as (
    select * from objects where objects.object_id = p_object_id
  )
  select
    p.object_id,
    p.title,
    p.building,
    p.event_date,
    (
      ts_rank(o.search_vector,
              plainto_tsquery('spanish', s.title || ' ' || s.description)) * 0.5
      + case when o.category_id = s.category_id then 0.3 else 0 end
      -- Temporal proximity: something found the same day outranks
      -- something found a month later.
      + greatest(0, 0.2 - (abs(extract(epoch from o.event_date - s.event_date))
                           / 86400 * 0.02))
    )::real as score
  from objects o
  join source s on true
  join objects_public p on p.object_id = o.object_id
  where o.report_type <> s.report_type
    and o.status = 'available'
    and o.deleted_at is null
    and o.object_id <> s.object_id
  order by score desc
  limit least(p_limit, 20);
$$;

revoke all on function find_potential_matches(uuid, integer) from public, anon;
grant execute on function find_potential_matches(uuid, integer) to authenticated;
