-- ============================================================
-- Delivery disputes
--
-- Permite que un miembro consulte objetos entregados durante
-- las ultimas 48 horas y solicite una revision presencial.
--
-- IMPORTANTE:
-- - No restaura el antiguo sistema de claims.
-- - Una disputa NO cambia el estado del objeto.
-- - Una disputa NO revierte una entrega.
-- - La resolucion ocurre presencialmente en coordinacion.
-- ============================================================


-- ------------------------------------------------------------
-- 1. Estados de una disputa
-- ------------------------------------------------------------

create type delivery_dispute_status as enum (
  'open',
  'resolved'
);


-- ------------------------------------------------------------
-- 2. Tabla de disputas
-- ------------------------------------------------------------

create table delivery_disputes (
  dispute_id bigint generated always as identity primary key,

  object_id uuid not null
    references objects(object_id) on delete restrict,

  opened_by uuid not null
    references profiles(id) on delete restrict,

  reason text not null,

  status delivery_dispute_status not null default 'open',

  opened_at timestamptz not null default now(),

  resolved_at timestamptz,

  resolved_by uuid
    references profiles(id) on delete set null,

  resolution_note text,

  constraint delivery_dispute_reason_length
    check (char_length(trim(reason)) >= 10),

  constraint delivery_dispute_resolution_consistency
    check (
      (
        status = 'open'
        and resolved_at is null
        and resolved_by is null
        and resolution_note is null
      )
      or
      (
        status = 'resolved'
        and resolved_at is not null
        and resolved_by is not null
        and char_length(trim(resolution_note)) >= 10
      )
    )
);


-- ------------------------------------------------------------
-- 3. Indices
-- ------------------------------------------------------------

create index delivery_disputes_object_idx
  on delivery_disputes(object_id, opened_at desc);

create index delivery_disputes_opened_by_idx
  on delivery_disputes(opened_by, opened_at desc);

create index delivery_disputes_status_idx
  on delivery_disputes(status, opened_at desc);


-- Un usuario no puede abrir dos disputas activas
-- sobre la misma entrega.
create unique index delivery_disputes_one_open_per_user_object_idx
  on delivery_disputes(object_id, opened_by)
  where status = 'open';


-- ------------------------------------------------------------
-- 4. RLS
-- ------------------------------------------------------------

alter table delivery_disputes enable row level security;


-- Un miembro solamente puede consultar sus propias disputas.
-- Operadores y administradores pueden consultar todas.
create policy "users read allowed delivery disputes"
  on delivery_disputes
  for select
  to authenticated
  using (
    opened_by = auth.uid()
    or is_operator()
  );


-- No damos INSERT/UPDATE/DELETE directo al cliente.
-- Las modificaciones se realizan exclusivamente mediante RPC.
revoke all on delivery_disputes from anon, authenticated;

grant select on delivery_disputes to authenticated;


-- ------------------------------------------------------------
-- 5. Vista publica de objetos entregados recientemente
--
-- Esta vista es DISTINTA de objects_returned.
--
-- objects_returned:
--   historial interno para operadores.
--
-- recent_returned_objects:
--   informacion limitada para miembros durante 48 horas.
--
-- No incluye:
--   observations
--   handover_note
--   returned_to
--   returned_by
--   datos privados de verificacion
-- ------------------------------------------------------------

create view recent_returned_objects
with (security_invoker = false)
as
select
  o.object_id,

  case
    when c.is_sensitive then c.label || ' entregada'
    else o.title
  end as title,

  case
    when c.is_sensitive then
      'Objeto entregado recientemente.'
    else o.description
  end as description,

  case when c.is_sensitive then null else o.color end as color,
  case when c.is_sensitive then null else o.brand end as brand,
  case when c.is_sensitive then null else o.model end as model,

  o.category_id,
  c.label as category_label,
  c.is_sensitive,

  o.location_id,
  l.campus,
  l.building,

  o.event_date,
  o.concluded_at,

  -- Momento limite para poder disputar.
  o.concluded_at + interval '48 hours' as dispute_deadline,

  -- Ayuda al frontend a decidir si mostrar el boton.
  (
    o.concluded_at is not null
    and now() <= o.concluded_at + interval '48 hours'
  ) as can_dispute

from objects o

join categories c
  on c.category_id = o.category_id

join locations l
  on l.location_id = o.location_id

where o.status = 'returned'
  and o.deleted_at is null
  and o.concluded_at is not null
  and o.concluded_at >= now() - interval '48 hours';


revoke all on recent_returned_objects from anon;

grant select on recent_returned_objects to authenticated;


-- ------------------------------------------------------------
-- 6. Abrir una disputa
--
-- Reglas:
-- - usuario autenticado
-- - objeto realmente entregado
-- - entrega dentro de las ultimas 48 horas
-- - motivo minimo de 10 caracteres
-- - no duplicar disputa abierta del mismo usuario
-- ------------------------------------------------------------

create or replace function open_delivery_dispute(
  p_object_id uuid,
  p_reason text
)
returns bigint
language plpgsql
security definer
set search_path = public
as $$
declare
  v_object objects;
  v_dispute_id bigint;
begin

  if auth.uid() is null then
    raise exception 'Debes iniciar sesion para abrir una disputa';
  end if;


  if char_length(trim(coalesce(p_reason, ''))) < 10 then
    raise exception 'Explica el motivo de la disputa con al menos 10 caracteres';
  end if;


  select *
  into v_object
  from objects
  where object_id = p_object_id
    and deleted_at is null
    and status = 'returned';


  if not found then
    raise exception 'El objeto no corresponde a una entrega registrada';
  end if;


  if v_object.concluded_at is null then
    raise exception 'La entrega no tiene una fecha de conclusion valida';
  end if;


  if now() > v_object.concluded_at + interval '48 hours' then
    raise exception 'El periodo de 48 horas para disputar esta entrega ya termino';
  end if;


  if exists (
    select 1
    from delivery_disputes
    where object_id = p_object_id
      and opened_by = auth.uid()
      and status = 'open'
  ) then
    raise exception 'Ya tienes una disputa abierta para esta entrega';
  end if;


  insert into delivery_disputes (
    object_id,
    opened_by,
    reason
  )
  values (
    p_object_id,
    auth.uid(),
    trim(p_reason)
  )
  returning dispute_id into v_dispute_id;


  return v_dispute_id;
end;
$$;


revoke all on function open_delivery_dispute(uuid, text)
  from public, anon;

grant execute on function open_delivery_dispute(uuid, text)
  to authenticated;


-- ------------------------------------------------------------
-- 7. Resolver una disputa
--
-- Solamente operador/admin.
-- La resolucion representa el resultado de la revision presencial.
-- NO cambia automaticamente el estado del objeto.
-- ------------------------------------------------------------

create or replace function resolve_delivery_dispute(
  p_dispute_id bigint,
  p_resolution_note text
)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin

  if not is_operator() then
    raise exception 'Solo el personal autorizado puede resolver disputas';
  end if;


  if char_length(trim(coalesce(p_resolution_note, ''))) < 10 then
    raise exception 'La resolucion debe contener al menos 10 caracteres';
  end if;


  update delivery_disputes
  set
    status = 'resolved',
    resolved_at = now(),
    resolved_by = auth.uid(),
    resolution_note = trim(p_resolution_note)

  where dispute_id = p_dispute_id
    and status = 'open';


  if not found then
    raise exception 'La disputa no existe o ya fue resuelta';
  end if;

end;
$$;


revoke all on function resolve_delivery_dispute(bigint, text)
  from public, anon;

grant execute on function resolve_delivery_dispute(bigint, text)
  to authenticated;


-- ------------------------------------------------------------
-- 8. Auditoria
-- ------------------------------------------------------------

create trigger delivery_disputes_audit
  after insert or update or delete
  on delivery_disputes
  for each row
  execute function write_audit_log('dispute_id');