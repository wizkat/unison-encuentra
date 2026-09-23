-- ============================================================
-- No such thing as "lost" on this platform
-- ============================================================
--
-- Business rule correction, confirmed with the office: a student
-- can never report a loss here, not even as a note. The only way
-- an object enters this system is that someone found it physically
-- and handed it to an operator. Every row in `objects` is, by
-- definition, something already in the office's custody.
--
-- report_type ('lost' | 'found') therefore never described a real
-- distinction — it could only ever hold one value. Same reasoning
-- that already took the always-"Disponible" status column out of
-- the dashboard table: a field that cannot vary should not exist.
--
-- find_potential_matches() existed to compare a lost report
-- against found objects. With no lost side left to compare, the
-- whole function has nothing to do — it is dropped, not adapted.
-- ============================================================

-- LANGUAGE SQL functions are dependency-tracked; drop before the
-- view it joins.
drop function if exists find_potential_matches(uuid, integer);

-- CREATE OR REPLACE VIEW cannot drop a column (Postgres 42P16),
-- same as in 000015_direct_handover.sql.
drop view if exists objects_public;

-- report_type was a column of this partial index.
drop index if exists objects_open_idx;

alter table objects drop column if exists report_type;

drop type if exists report_type;

create index if not exists objects_open_idx
  on objects(event_date desc)
  where status = 'available' and deleted_at is null;

create or replace view objects_public
with (security_invoker = false)
as
select
  o.object_id,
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

-- DROP VIEW discards its grants along with it.
revoke all on objects_public from anon;
grant select on objects_public to authenticated;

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
    new.created_at   := old.created_at;
    new.concluded_at := old.concluded_at;
    new.returned_by  := old.returned_by;
    new.returned_to  := old.returned_to;
    new.handover_note := old.handover_note;
  end if;

  if not is_admin() then
    new.deleted_at := old.deleted_at;
    new.deleted_by := old.deleted_by;
  end if;

  return new;
end;
$$;

-- Same signature as 000016_returned_to.sql, just one less
-- condition to check before a handover.
create or replace function mark_object_returned(
  p_object_id  uuid,
  p_recipient  text,
  p_note       text
)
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

  if char_length(coalesce(p_recipient, '')) < 3 then
    raise exception 'Especifica a quién se le entregó el objeto';
  end if;

  if char_length(coalesce(p_note, '')) < 10 then
    raise exception 'Describe cómo se verificó (mínimo 10 caracteres)';
  end if;

  perform begin_system_task();

  update objects
  set status        = 'returned',
      returned_by   = auth.uid(),
      returned_to   = p_recipient,
      handover_note = p_note
  where object_id = p_object_id
    and status = 'available'
  returning * into v_object;

  if not found then
    raise exception 'Ese objeto no está disponible para entrega';
  end if;

  return v_object;
end;
$$;
