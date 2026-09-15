-- ============================================================
-- Objects
--
-- uuid primary key, not a sequence: sequential ids would let
-- anyone enumerate the whole catalogue by walking /items/1,
-- /items/2, which is exactly the material a thief would want.
--
-- Ownership is proven in person at the desk, not by answering a
-- stored question, so this table holds no verification data. See
-- 000010_claims.sql.
-- ============================================================

-- Must precede the gin_trgm_ops index below.
create extension if not exists pg_trgm;

create type report_type as enum ('lost', 'found');

-- available → claimed → awaiting_verification → returned
-- A rejected or withdrawn set of claims sends it back to
-- available. 'awaiting_verification' means the objection window
-- closed and the desk has yet to meet the claimant.
create type object_status as enum (
  'available',
  'claimed',
  'awaiting_verification',
  'returned',
  'closed',
  'cancelled'
);

create table objects (
  object_id     uuid primary key default gen_random_uuid(),

  report_type   report_type not null,
  title         text not null,
  description   text not null,
  color         text,
  brand         text,
  model         text,
  observations  text,

  category_id   bigint not null references categories(category_id)
                  on update cascade on delete restrict,
  location_id   bigint not null references locations(location_id)
                  on update cascade on delete restrict,

  -- on delete restrict: an account that reported something cannot
  -- be erased. Losing the record of who handed what to whom is
  -- worse than keeping a dormant profile.
  reported_by   uuid not null references profiles(id)
                  on update cascade on delete restrict,

  status        object_status not null default 'available',

  -- Set by the first claim, never extended by later ones: a
  -- moving deadline would let someone block an object forever by
  -- claiming it again and again. See open_claim_window().
  claim_window_closes_at timestamptz,

  -- When it was lost or found, not when it was reported.
  event_date    timestamptz not null,

  -- Stamped when the object reaches a terminal state. Starts the
  -- retention clock for its photos.
  concluded_at  timestamptz,

  -- Soft delete, separate from status: status is the object's
  -- lifecycle, this is an admin hiding a record. Keeping the row
  -- preserves the custody trail.
  deleted_at    timestamptz,
  deleted_by    uuid references profiles(id) on delete set null,

  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),

  constraint objects_title_length
    check (char_length(title) between 4 and 150),
  constraint objects_description_length
    check (char_length(description) between 10 and 2000),

  -- One-way implication on purpose. A two-way equality breaks when
  -- the FK sets deleted_by to null: the revalidated check would see
  -- deleted_at set with no actor and refuse, silently making the
  -- deleting admin impossible to remove.
  constraint objects_delete_needs_timestamp check (
    deleted_by is null or deleted_at is not null
  )
);

-- Spanish full-text search: without this, "audífonos" never
-- matches "auriculares". This column is the core of the matching
-- engine, not a nice-to-have.
alter table objects add column search_vector tsvector
  generated always as (
    to_tsvector('spanish',
      coalesce(title, '') || ' ' ||
      coalesce(description, '') || ' ' ||
      coalesce(brand, '') || ' ' ||
      coalesce(model, '') || ' ' ||
      coalesce(color, '')
    )
  ) stored;

create index objects_search_idx   on objects using gin (search_vector);
create index objects_trgm_idx     on objects using gin (title gin_trgm_ops);
create index objects_category_idx on objects(category_id);
create index objects_location_idx on objects(location_id);
create index objects_reporter_idx on objects(reported_by);

-- Partial indexes: almost every query filters to live reports, and
-- each scheduled job filters on one timestamp.
create index objects_open_idx
  on objects(report_type, event_date desc)
  where status = 'available' and deleted_at is null;

create index objects_claim_window_idx on objects(claim_window_closes_at)
  where claim_window_closes_at is not null;

create index objects_concluded_idx on objects(concluded_at)
  where concluded_at is not null;

-- ============================================================
-- Maintenance triggers
--
-- event_date is validated here rather than in a check constraint:
-- check expressions must be immutable and now() is not. Postgres
-- accepts now() in a check but makes no promise about when it is
-- re-evaluated, which makes a restore unpredictable.
-- ============================================================

create or replace function reject_future_event_date()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if new.event_date > now() then
    raise exception 'La fecha del evento no puede estar en el futuro';
  end if;
  return new;
end;
$$;

create trigger objects_check_event_date
  before insert or update of event_date on objects
  for each row execute function reject_future_event_date();

create or replace function touch_updated_at()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

create trigger objects_touch_updated_at
  before update on objects
  for each row execute function touch_updated_at();

create or replace function stamp_concluded_at()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if new.status in ('returned', 'closed', 'cancelled') then
    -- On UPDATE, keep the original stamp so a later status change
    -- does not restart the retention clock for the photos. OLD is
    -- unassigned on INSERT, hence the branch.
    if TG_OP = 'UPDATE' then
      new.concluded_at := coalesce(old.concluded_at, now());
    else
      new.concluded_at := now();
    end if;
  else
    new.concluded_at := null;
  end if;

  return new;
end;
$$;

create trigger objects_stamp_concluded
  before insert or update of status on objects
  for each row execute function stamp_concluded_at();
