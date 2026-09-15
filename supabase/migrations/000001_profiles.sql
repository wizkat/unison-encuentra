grant usage on schema public to authenticated, anon;

grant select, insert, update, delete on all tables in schema public to authenticated;
grant usage, select on all sequences in schema public to authenticated;
grant execute on all functions in schema public to authenticated;

-- ============================================================
-- Profiles
--
-- Two independent dimensions:
--   affiliation  who the person is   (derived from the UPN)
--   role         what they may do    (granted manually)
--
-- A student working the lost-and-found desk is
-- affiliation='student' AND role='operator'. Both are true, and
-- folding them into one column would force a lie.
-- ============================================================

create type affiliation as enum ('student', 'employee');
create type user_role   as enum ('member', 'operator', 'admin');

create table profiles (
  id            uuid primary key references auth.users(id) on delete cascade,

  -- Stable identifier of the user inside the Entra tenant.
  entra_oid     uuid,

  email         text not null,
  upn           text,
  student_id    text unique,

  first_name    text,
  last_name     text,
  display_name  text not null,

  affiliation   affiliation not null default 'employee',
  role          user_role   not null default 'member',

  created_at    timestamptz not null default now(),

  constraint student_id_format check (student_id ~ '^[0-9]{9}$'),

  -- Only students carry a student ID, and every student has one.
  -- If the derivation regex ever breaks, the database refuses the
  -- row instead of storing an impossible state.
  constraint student_id_matches_affiliation check (
    (affiliation = 'student'  and student_id is not null) or
    (affiliation = 'employee' and student_id is null)
  )
);

-- Partial index: 'member' is the overwhelming majority, so only
-- the elevated rows are worth indexing.
create index profiles_role_idx on profiles(role) where role <> 'member';
create index profiles_student_id_idx on profiles(student_id);
create index profiles_last_name_idx on profiles(last_name);
