-- ============================================================
-- Retention
--
-- Photos of a concluded report serve no further purpose. Deleting
-- them is data minimisation, not a disk-space saving: keeping an
-- image of someone's belongings past the point of usefulness is
-- what the rule exists to prevent.
--
-- Ninety days rather than immediately, because a dispute over who
-- collected what needs evidence, and the photo is the only record
-- of what actually sat on the shelf.
--
-- Both functions are called by a scheduled job with the service
-- key and are granted to nobody.
-- ============================================================

create or replace function photos_pending_purge(p_retention_days integer default null)
returns table (photo_id uuid, storage_path text)
language sql security definer stable
set search_path = public
as $$
  select p.photo_id, p.storage_path
  from object_photos p
  join objects o on o.object_id = p.object_id
  where p.purged_at is null
    and o.concluded_at is not null
    and o.concluded_at < now() - make_interval(
          days => coalesce(p_retention_days, setting_int('photo_retention_days', 90))
        )
  -- Bounded so one large batch cannot time the job out. Whatever
  -- is left over is picked up on the next run.
  limit 500;
$$;

revoke all on function photos_pending_purge(integer) from public, anon, authenticated;

-- ============================================================
-- Stale reports
--
-- Without this, an item nobody ever claims keeps concluded_at at
-- null and its photos live forever, which defeats the retention
-- rule above. Closing them also keeps the catalogue honest: a
-- report from two years ago is not something anyone is coming for.
-- ============================================================

create or replace function close_stale_reports(p_stale_days integer default null)
returns integer
language plpgsql security definer
set search_path = public
as $$
declare
  v_count integer;
  v_days  integer := coalesce(p_stale_days, setting_int('stale_report_days', 365));
begin
  perform begin_system_task();

  with closed as (
    update objects
    set status = 'closed'
    where status = 'available'
      and deleted_at is null
      and event_date < now() - make_interval(days => v_days)
    returning 1
  )
  select count(*) into v_count from closed;

  return v_count;
end;
$$;

revoke all on function close_stale_reports(integer) from public, anon, authenticated;
