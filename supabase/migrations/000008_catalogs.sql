-- ============================================================
-- Catalogs
--
-- Display labels are data and may be edited. Behaviour never
-- depends on them: a rule the code must enforce lives in a column
-- such as is_sensitive, so no query ever compares a label string.
-- ============================================================

create table categories (
  category_id   bigint generated always as identity primary key,
  label         text not null unique,
  description   text,

  -- Categories that can expose a third party's personal data. A
  -- found ID card must not show its owner's name, or a photo of
  -- their face, to everyone browsing the catalogue.
  is_sensitive  boolean not null default false,

  -- Whether the category is offered when creating a new report.
  -- It does NOT hide existing objects: see the select policy.
  is_active     boolean not null default true,

  created_at    timestamptz not null default now(),

  constraint categories_label_length check (char_length(label) between 2 and 100)
);

create table locations (
  location_id   bigint generated always as identity primary key,
  campus        text not null,
  building      text not null,
  floor         text,
  room          text,
  description   text,
  is_active     boolean not null default true,
  created_at    timestamptz not null default now(),

  -- Without this you accumulate three rows for the same library.
  -- 'nulls not distinct' so two rows with null floor and room do
  -- collide; plain unique treats each null as different.
  constraint locations_unique
    unique nulls not distinct (campus, building, floor, room)
);

insert into categories (label, description, is_sensitive) values
  ('Electrónica',       'Dispositivos y accesorios electrónicos',       false),
  ('Mochilas y bolsos', 'Mochilas, bolsas, carteras y similares',       false),
  ('Identificación',    'Credenciales, identificaciones y documentos',  true),
  ('Llaves',            'Llaves, llaveros y controles',                 false),
  ('Ropa y accesorios', 'Prendas, gorras, lentes y accesorios',         false),
  ('Útiles escolares',  'Libretas, libros, lápices y material escolar', false),
  ('Otros',             'Objetos que no pertenecen a otra categoría',   false);

insert into locations (campus, building, floor, room, description) values
  ('Campus Centro', 'Departamento de Matemáticas',   null,          null, 'Departamento de Matemáticas'),
  ('Campus Centro', 'Biblioteca Fernando Pesqueira', null,          null, 'Biblioteca central'),
  ('Campus Centro', 'Cafetería Central',             null,          null, 'Área de cafetería'),
  ('Campus Centro', 'Gimnasio Universitario',        null,          null, 'Área deportiva'),
  ('Campus Centro', 'Edificio 3K',                   'Planta baja', null, 'Edificio académico');

-- ============================================================
-- Security
--
-- The select policies do NOT filter on is_active. A deactivated
-- category still has objects referencing it, and the public view
-- joins this table: filtering here would make those objects
-- vanish from the catalogue while still sitting on the shelf.
-- Filter by is_active in the new-report form instead.
-- ============================================================

alter table categories enable row level security;
alter table locations  enable row level security;

create policy "anyone signed in reads categories"
  on categories for select to authenticated using (true);

create policy "admins manage categories"
  on categories for all to authenticated
  using (is_admin()) with check (is_admin());

create policy "anyone signed in reads locations"
  on locations for select to authenticated using (true);

create policy "admins manage locations"
  on locations for all to authenticated
  using (is_admin()) with check (is_admin());

create trigger categories_audit
  after insert or update or delete on categories
  for each row execute function write_audit_log('category_id');

create trigger locations_audit
  after insert or update or delete on locations
  for each row execute function write_audit_log('location_id');
