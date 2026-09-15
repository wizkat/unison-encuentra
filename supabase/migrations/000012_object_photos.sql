-- ============================================================
-- Object photos
--
-- Files live in a private Storage bucket; this table is the
-- index. Paths are always {object_id}/{filename} because the
-- storage policies parse the first folder segment back into an
-- object id to decide who may read the file.
--
-- Privacy: a photo of a found ID card shows its owner's name and
-- face. The text redaction in objects_public would be pointless
-- if the image were public, so sensitive-category photos are
-- restricted the same way the text is.
-- ============================================================

create table object_photos (
  photo_id      uuid primary key default gen_random_uuid(),

  object_id     uuid not null references objects(object_id) on delete cascade,

  -- Path inside the object-photos bucket. Must start with the
  -- object id: the storage policies depend on it.
  storage_path  text not null unique,

  width         integer not null,
  height        integer not null,
  sort_order    smallint not null default 0,

  uploaded_by   uuid not null references profiles(id) on delete restrict,
  created_at    timestamptz not null default now(),

  -- Set when the file was purged from Storage. The row survives so
  -- the trail still shows a photo existed, who uploaded it and
  -- when, without keeping the image itself.
  purged_at     timestamptz,

  constraint object_photos_dimensions check (width > 0 and height > 0),

  constraint object_photos_path_matches_object check (
    storage_path like object_id::text || '/%'
  )
);

create index object_photos_object_idx on object_photos(object_id, sort_order);
create index object_photos_live_idx on object_photos(object_id)
  where purged_at is null;

-- ============================================================
-- Photo cap
--
-- A trigger rather than a constraint: a check cannot count
-- sibling rows.
-- ============================================================

create or replace function enforce_photo_limit()
returns trigger
language plpgsql
set search_path = public
as $$
declare
  v_count integer;
begin
  select count(*) into v_count
  from object_photos
  where object_id = new.object_id and purged_at is null;

  if v_count >= 5 then
    raise exception 'Un objeto no puede tener más de 5 fotos';
  end if;

  return new;
end;
$$;

create trigger object_photos_limit
  before insert on object_photos
  for each row execute function enforce_photo_limit();

-- ============================================================
-- Table authorization
--
-- Mirrors objects: the desk manages photos of found items, the
-- reporter manages photos of their own loss report.
-- ============================================================

alter table object_photos enable row level security;

create policy "full photo index for reporter and desk"
  on object_photos for select to authenticated
  using (
    is_operator()
    or exists (
      select 1 from objects o
      where o.object_id = object_photos.object_id
        and o.reported_by = auth.uid()
    )
  );

create policy "reporter and desk add photos"
  on object_photos for insert to authenticated
  with check (
    uploaded_by = auth.uid()
    and exists (
      select 1 from objects o
      where o.object_id = object_photos.object_id
        and o.deleted_at is null
        and (is_operator()
             or (o.reported_by = auth.uid() and o.status = 'available'))
    )
  );

create policy "reporter and desk remove photos"
  on object_photos for delete to authenticated
  using (
    is_operator()
    or exists (
      select 1 from objects o
      where o.object_id = object_photos.object_id
        and o.reported_by = auth.uid()
        and o.status = 'available'
    )
  );

-- ============================================================
-- Public photo index
--
-- Same pattern as objects_public: definer view, and the safety
-- comes from what it excludes. A sensitive category yields no
-- rows at all, so the catalogue shows a placeholder rather than
-- somebody's ID card. The client must handle zero photos: that is
-- the redaction working, not an error.
-- ============================================================

create view object_photos_public
with (security_invoker = false)
as
select
  p.photo_id,
  p.object_id,
  p.storage_path,
  p.width,
  p.height,
  p.sort_order
from object_photos p
join objects    o on o.object_id   = p.object_id
join categories c on c.category_id = o.category_id
where o.deleted_at is null
  and p.purged_at is null
  and o.status in ('available', 'claimed', 'awaiting_verification')
  and not c.is_sensitive;

revoke all on object_photos_public from anon;
grant select on object_photos_public to authenticated;

-- ============================================================
-- Storage bucket
--
-- Private. Files are served through short-lived signed URLs,
-- never a public URL: a public URL is a permanent, unauthenticated
-- link to a photo of someone's belongings that survives being
-- shared or indexed.
--
-- The 2 MB ceiling assumes client-side compression: resize to
-- 1200px at quality 0.7 puts a camera photo at roughly 200 KB.
-- ============================================================

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'object-photos', 'object-photos', false, 2097152,
  array['image/jpeg', 'image/png', 'image/webp']
)
on conflict (id) do nothing;

-- The object id embedded in a storage path, or null when the path
-- is not shaped {uuid}/... A bare cast would raise, and an
-- exception inside a policy aborts the whole evaluation, so one
-- misnamed file in the bucket would break every query.
create or replace function storage_path_object_id(path text)
returns uuid
language plpgsql immutable
as $$
declare
  v_first text := split_part(path, '/', 1);
begin
  return v_first::uuid;
exception when others then
  return null;
end;
$$;

create policy "desk and reporter upload object photos"
  on storage.objects for insert to authenticated
  with check (
    bucket_id = 'object-photos'
    and exists (
      select 1 from objects o
      where o.object_id = storage_path_object_id(name)
        and o.deleted_at is null
        and (is_operator()
             or (o.reported_by = auth.uid() and o.status = 'available'))
    )
  );

create policy "photos readable unless the category is sensitive"
  on storage.objects for select to authenticated
  using (
    bucket_id = 'object-photos'
    and exists (
      select 1
      from objects o
      join categories c on c.category_id = o.category_id
      where o.object_id = storage_path_object_id(name)
        and o.deleted_at is null
        and (not c.is_sensitive
             or is_operator()
             or o.reported_by = auth.uid())
    )
  );

create policy "desk and reporter delete object photos"
  on storage.objects for delete to authenticated
  using (
    bucket_id = 'object-photos'
    and exists (
      select 1 from objects o
      where o.object_id = storage_path_object_id(name)
        and (is_operator() or o.reported_by = auth.uid())
    )
  );

create trigger object_photos_audit
  after insert or update or delete on object_photos
  for each row execute function write_audit_log('photo_id');
