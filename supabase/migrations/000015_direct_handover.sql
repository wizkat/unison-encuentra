-- ============================================================
-- Direct handover
--
-- Business rule change: no more claims. Ownership was always
-- proven in person at the desk (see 000011_claims.sql); what this
-- removes is the online reservation/ticketing layer around it that
-- let a student "reclamar" through the app. That step never
-- belonged here: only operators register objects
-- (000014_restrict_object_reporting.sql), and only operators hand
-- them over. A student's only interaction with a found object is
-- seeing it in the catalogue.
--
-- The claims table, and every function that only existed to run
-- its lifecycle (open a claim → wait/approve → hand over), goes
-- away. What replaces it: a single operator action,
-- mark_object_returned(), that records who received the object and
-- how it was verified directly on the object's own row. That row
-- is what has to survive a shift change, not a separate ticket.
--
-- object_status keeps its 'claimed' and 'awaiting_verification'
-- values even though nothing sets them anymore: Postgres enums
-- cannot drop a value, and reworking the type would mean touching
-- every index, check and RLS policy that mentions object_status
-- with no live database here to verify it against. Dead, harmless,
-- documented.
-- ============================================================

drop function if exists resolve_claim(uuid, boolean, verification_method, text);
drop function if exists claims_queue();
drop function if exists claim_details_for_object(uuid);
drop function if exists open_claim_window();
drop function if exists open_claim();
drop function if exists close_expired_claim_windows();
drop function if exists validate_claim();
drop function if exists release_object_if_last_claim();
drop function if exists complete_handover(uuid);

-- Cascade takes claims' own indexes, RLS policies and triggers
-- with it. audit_log (000006_audit_log.sql) keys entries by a
-- generic text record_id, not a foreign key, so it holds no
-- dependency here.
drop table if exists claims cascade;

drop type if exists claim_status;
drop type if exists verification_method;

delete from app_settings where key in ('claim_window_days', 'max_open_claims');

-- ------------------------------------------------------------
-- Public catalogue: an object can no longer sit in a reserved or
-- pending state, so 'available' is the only status worth showing.
--
-- CREATE OR REPLACE VIEW cannot drop a column from an existing
-- view (Postgres error 42P16) — it only allows appending new
-- trailing columns. Removing claim_window_closes_at means dropping
-- the view outright and recreating it, which also means dropping
-- find_potential_matches() first: it's a LANGUAGE SQL function, so
-- Postgres tracks its dependency on objects_public and refuses to
-- drop the view out from under it.
-- ------------------------------------------------------------

drop function if exists find_potential_matches(uuid, integer);
drop view if exists objects_public;

create view objects_public
with (security_invoker = false)
as
select
  o.object_id,
  o.report_type,
  o.status,
  o.event_date,
  o.created_at,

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
  and o.status = 'available';

-- DROP VIEW discards its grants along with it (unlike CREATE OR
-- REPLACE, which would have kept them) — reinstate.
revoke all on objects_public from anon;
grant select on objects_public to authenticated;

-- Cascade-dropped along with the view; back, unchanged.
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

-- ------------------------------------------------------------
-- The column the reservation window hung off of.
-- ------------------------------------------------------------

alter table objects drop column if exists claim_window_closes_at;

-- ------------------------------------------------------------
-- Where the object ended up: who an operator handed it to, and
-- how they verified that person. Lives on the object itself, same
-- spirit as deleted_at/deleted_by, because the object's own row is
-- what the next shift reads.
-- ------------------------------------------------------------

alter table objects
  add column if not exists returned_by   uuid references profiles(id) on delete set null,
  add column if not exists handover_note text;

create or replace function guard_object_fields()
returns trigger
language plpgsql security definer
set search_path = public
as $$
begin
  if is_system_task() then
    return new;
  end if;

  if not is_operator() then
    new.status       := old.status;
    new.reported_by  := old.reported_by;
    new.report_type  := old.report_type;
    new.created_at   := old.created_at;
    new.concluded_at := old.concluded_at;
    new.returned_by  := old.returned_by;
    new.handover_note := old.handover_note;
  end if;

  if not is_admin() then
    new.deleted_at := old.deleted_at;
    new.deleted_by := old.deleted_by;
  end if;

  return new;
end;
$$;

-- ------------------------------------------------------------
-- The one action left: hand the object to whoever showed up and
-- was verified in person.
-- ------------------------------------------------------------

create or replace function mark_object_returned(p_object_id uuid, p_note text)
returns objects
language plpgsql security definer
set search_path = public
as $$
declare
  v_object objects;
begin
  if not is_operator() then
    raise exception 'Solo el personal de la oficina registra entregas';
  end if;

  if char_length(coalesce(p_note, '')) < 10 then
    raise exception 'Describe a quién se le entregó y cómo se verificó (mínimo 10 caracteres)';
  end if;

  perform begin_system_task();

  update objects
  set status        = 'returned',
      returned_by   = auth.uid(),
      handover_note = p_note
  where object_id = p_object_id
    and report_type = 'found'
    and status = 'available'
  returning * into v_object;

  if not found then
    raise exception 'Ese objeto no está disponible para entrega';
  end if;

  return v_object;
end;
$$;

revoke all on function mark_object_returned(uuid, text) from public, anon;
grant execute on function mark_object_returned(uuid, text) to authenticated;
