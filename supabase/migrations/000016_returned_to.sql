-- ============================================================
-- Who received it
--
-- 000015_direct_handover.sql recorded how an object was verified
-- (handover_note) and which operator processed it (returned_by),
-- but never who actually walked away with it. That is its own
-- fact, not a detail buried in a free-text note.
--
-- Free text, not a link to a profile: the person picking up a
-- found object is often the very student who never made an
-- account, or someone collecting on their behalf. Whoever is at
-- the desk writes down whatever identifies them well enough
-- (name, student ID, both), the same way handover_note already
-- works.
-- ============================================================

alter table objects add column if not exists returned_to text;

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

-- ------------------------------------------------------------
-- mark_object_returned() gains a required recipient. CREATE OR
-- REPLACE cannot change a function's argument list — it would
-- create a second, 2-argument overload alongside this one, and
-- that overload would still let an operator record a handover
-- with no recipient at all. Drop it first.
-- ------------------------------------------------------------

drop function if exists mark_object_returned(uuid, text);

create function mark_object_returned(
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
    and report_type = 'found'
    and status = 'available'
  returning * into v_object;

  if not found then
    raise exception 'Ese objeto no está disponible para entrega';
  end if;

  return v_object;
end;
$$;

revoke all on function mark_object_returned(uuid, text, text) from public, anon;
grant execute on function mark_object_returned(uuid, text, text) to authenticated;
