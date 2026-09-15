-- ============================================================
-- App settings
--
-- The policy numbers of the system in one place, readable by the
-- app and adjustable by an admin without a migration. Each row is
-- a decision with a stated reason, which is also what makes them
-- citable in the project's documentation.
-- ============================================================

create table app_settings (
  key         text primary key,
  value       jsonb not null,
  description text not null,
  updated_at  timestamptz not null default now()
);

insert into app_settings (key, value, description) values
  ('claim_window_days', '1',
   'Días que permanece abierta la ventana de objeción. Un día basta porque reclamar es en línea desde cualquier lugar; la recogida es posterior y no tiene prisa.'),

  ('max_open_claims', '3',
   'Reclamos simultáneos por persona. Impide que una cuenta reclame todo el catálogo y congele el estante.'),

  ('photo_retention_days', '90',
   'Días tras concluir un reporte antes de purgar sus fotos. Minimización de datos personales, con ventana para disputas.'),

  ('stale_report_days', '365',
   'Días sin reclamo antes de cerrar un reporte. Sin esto, concluded_at nunca se llena y las fotos viven para siempre.');

-- ============================================================
-- Reader
--
-- Returns the default when the key is absent or unparseable, so a
-- deleted or malformed row degrades to the documented behaviour
-- instead of breaking a claim.
-- ============================================================

create or replace function setting_int(p_key text, p_default integer)
returns integer
language plpgsql security definer stable
set search_path = public
as $$
declare
  v_raw text;
begin
  select value #>> '{}' into v_raw from app_settings where key = p_key;
  return coalesce(v_raw::integer, p_default);
exception when others then
  return p_default;
end;
$$;

revoke all on function setting_int(text, integer) from public, anon;
grant execute on function setting_int(text, integer) to authenticated;

-- ============================================================
-- Security
-- ============================================================

alter table app_settings enable row level security;

create policy "anyone signed in reads settings"
  on app_settings for select to authenticated using (true);

create policy "admins change settings"
  on app_settings for update to authenticated
  using (is_admin()) with check (is_admin());

-- No insert or delete policy: the set of keys is part of the
-- schema, not data. Adding one is a migration.

create trigger app_settings_audit
  after insert or update or delete on app_settings
  for each row execute function write_audit_log('key');
