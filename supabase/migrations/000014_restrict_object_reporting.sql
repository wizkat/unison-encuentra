-- ============================================================
-- Restrict object reporting to the front desk
--
-- Business rule change: members (students) may no longer file a
-- lost report themselves. Only operators and admins register
-- reports, lost or found alike; a member's access to `objects`
-- stays read-only, through objects_public. See 000010_objects_security.sql
-- for the policy this replaces.
-- ============================================================

drop policy "members report losses, desk registers finds" on objects;

create policy "desk registers reports"
  on objects for insert to authenticated
  with check (
    reported_by = auth.uid()
    and is_operator()
  );
