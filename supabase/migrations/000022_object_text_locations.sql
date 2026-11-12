-- ============================================================
-- Ubicaciones libres para objetos encontrados
-- ============================================================
-- Conserva location_id y locations por compatibilidad historica.
-- Los nuevos registros usan found_location/current_location.

begin;

alter table public.objects
  add column if not exists found_location text,
  add column if not exists current_location text;

-- Backfill de todos los registros existentes usando el catalogo anterior.
-- La subconsulta correlacionada permite actualizar también filas sin
-- location_id o sin una fila relacionada en locations.
update public.objects o
set
  found_location = coalesce(
    nullif(btrim(o.found_location), ''),
    (
      select nullif(
        concat_ws(' · ',
          nullif(btrim(l.campus), ''),
          nullif(btrim(l.building), ''),
          nullif(btrim(l.floor), ''),
          nullif(btrim(l.room), '')
        ),
        ''
      )
      from public.locations l
      where l.location_id = o.location_id
    ),
    'Ubicación histórica no especificada'
  ),
  current_location = coalesce(
    nullif(btrim(o.current_location), ''),
    (
      select nullif(
        concat_ws(' · ',
          nullif(btrim(l.campus), ''),
          nullif(btrim(l.building), ''),
          nullif(btrim(l.floor), ''),
          nullif(btrim(l.room), '')
        ),
        ''
      )
      from public.locations l
      where l.location_id = o.location_id
    ),
    'Ubicación histórica no especificada'
  );

-- Las columnas de texto quedan obligatorias. location_id pasa a
-- admitir NULL para los registros nuevos, conservando su FK histórica.
alter table public.objects
  alter column found_location set not null,
  alter column current_location set not null,
  alter column location_id drop not null;

alter table public.objects
  add constraint objects_found_location_not_blank
    check (char_length(btrim(found_location)) > 0),
  add constraint objects_current_location_not_blank
    check (char_length(btrim(current_location)) > 0);

-- La vista publica deja de depender de locations. Se conservan
-- campus/building como aliases temporales para no romper clientes
-- antiguos mientras se actualiza el frontend.
-- La funcion SQL depende de objects_public y debe retirarse antes
-- de reconstruir la vista. Se restaura al final de la migracion.
drop function if exists public.find_potential_matches(uuid, integer);

drop view if exists public.objects_public;

create view public.objects_public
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
       then 'Objeto resguardado. Acude a la oficina para acreditar la propiedad.'
       else o.description end as description,
  case when c.is_sensitive then null else o.color end as color,
  case when c.is_sensitive then null else o.brand end as brand,
  case when c.is_sensitive then null else o.model end as model,
  o.category_id,
  c.label as category_label,
  c.is_sensitive,
  o.location_id,
  o.found_location,
  o.current_location,
  o.found_location as campus,
  o.current_location as building,
  (o.reported_by = auth.uid()) as is_mine
from public.objects o
join public.categories c on c.category_id = o.category_id
where o.deleted_at is null
  and o.status = 'available';

revoke all on public.objects_public from anon;
grant select on public.objects_public to authenticated;

-- Historial interno de objetos entregados.
drop view if exists public.objects_returned;

create view public.objects_returned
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
  o.found_location,
  o.current_location,
  o.found_location as campus,
  o.current_location as building,
  o.event_date,
  o.concluded_at,
  o.returned_to,
  o.handover_note
from public.objects o
join public.categories c on c.category_id = o.category_id
where o.status = 'returned'
  and o.deleted_at is null;

revoke all on public.objects_returned from anon;
grant select on public.objects_returned to authenticated;

-- Vista publica de entregas recientes (sin datos privados).
drop view if exists public.recent_returned_objects;

create view public.recent_returned_objects
with (security_invoker = false)
as
select
  o.object_id,
  case when c.is_sensitive then c.label || ' entregada' else o.title end as title,
  case when c.is_sensitive then 'Objeto entregado recientemente.' else o.description end as description,
  case when c.is_sensitive then null else o.color end as color,
  case when c.is_sensitive then null else o.brand end as brand,
  case when c.is_sensitive then null else o.model end as model,
  o.category_id,
  c.label as category_label,
  c.is_sensitive,
  o.location_id,
  o.found_location,
  o.current_location,
  o.found_location as campus,
  o.current_location as building,
  o.event_date,
  o.concluded_at,
  o.concluded_at + interval '48 hours' as dispute_deadline,
  (o.concluded_at is not null and now() <= o.concluded_at + interval '48 hours') as can_dispute
from public.objects o
join public.categories c on c.category_id = o.category_id
where o.status = 'returned'
  and o.deleted_at is null
  and o.concluded_at is not null
  and o.concluded_at >= now() - interval '48 hours';

revoke all on public.recent_returned_objects from anon;
grant select on public.recent_returned_objects to authenticated;

-- Recupera la busqueda de coincidencias potenciales.
-- Solo permite consultar coincidencias de un reporte propio o cuando
-- quien llama es operador. La funcion conserva building como alias
-- historico de la ubicacion actual de resguardo.
create or replace function public.find_potential_matches(
  p_object_id uuid,
  p_limit integer default 5
)
returns table (
  object_id uuid,
  title text,
  building text,
  event_date timestamptz,
  score real
)
language sql
security definer
stable
set search_path = pg_catalog
as $$
  with source as (
    select
      o.object_id,
      o.title,
      o.description,
      o.category_id,
      o.event_date
    from public.objects o
    where o.object_id = p_object_id
      and o.deleted_at is null
      and o.status = 'available'
      and (
        o.reported_by = auth.uid()
        or public.is_operator()
      )
  )
  select
    p.object_id,
    p.title,
    p.building,
    p.event_date,
    (
      coalesce(
        ts_rank(
          o.search_vector,
          plainto_tsquery('spanish', s.title || ' ' || s.description)
        ),
        0
      ) * 0.5
      + case when o.category_id = s.category_id then 0.3 else 0 end
      + greatest(
          0,
          0.2 - (
            abs(extract(epoch from o.event_date - s.event_date))
            / 86400 * 0.02
          )
        )
    )::real as score
  from public.objects o
  join source s on true
  join public.objects_public p on p.object_id = o.object_id
  where o.status = 'available'
    and o.deleted_at is null
    and o.object_id <> s.object_id
  order by score desc
  limit greatest(1, least(coalesce(p_limit, 5), 20));
$$;

revoke all on function public.find_potential_matches(uuid, integer) from public, anon;
grant execute on function public.find_potential_matches(uuid, integer) to authenticated;

commit;