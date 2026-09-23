-- ============================================================
-- Returned objects, for the desk's own record
-- ============================================================
--
-- A history list of what has already been handed over: the object
-- itself plus who received it. Operator-only, and the objects it
-- lists cannot be edited from the UI — once returned, that record
-- is done, the same way an audit trail should be.
--
-- Unlike objects_public, this view does NOT set
-- security_invoker = false. Left at its default (true in intent
-- here — see below), it runs with the CALLING user's row security,
-- so it inherits the "reporter and desk read the full record"
-- policy on objects: a plain member is never a report's reporter
-- (only operators register objects), so for them this view returns
-- nothing at all. No redaction logic needed here, unlike the public
-- catalog — only operators ever see a row.
-- ============================================================

create view objects_returned
with (security_invoker = true)
as
select
  o.object_id,
  o.title,
  o.description,
  o.color,
  o.brand,
  o.model,
  o.category_id,
  c.label as category_label,
  o.location_id,
  l.campus,
  l.building,
  o.event_date,
  o.concluded_at,
  o.returned_to,
  o.handover_note
from objects o
join categories c on c.category_id = o.category_id
join locations  l on l.location_id = o.location_id
where o.status = 'returned'
  and o.deleted_at is null;

revoke all on objects_returned from anon;
grant select on objects_returned to authenticated;
