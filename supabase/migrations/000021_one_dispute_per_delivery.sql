-- ============================================================
-- 000021_one_dispute_per_delivery.sql
--
-- Regla:
-- Una entrega puede ser disputada por varios usuarios.
-- Cada usuario solamente puede disputar esa entrega una vez.
--
-- Ejemplo:
-- objeto A + student01 -> permitido
-- objeto A + student02 -> permitido
-- objeto A + student03 -> permitido
-- objeto A + student01 -> NO permitido nuevamente
-- ============================================================


-- ============================================================
-- 1. Eliminar la restricción anterior
-- ============================================================

-- La restricción anterior solamente impedía que un usuario
-- tuviera dos disputas ABIERTAS para el mismo objeto.
--
-- Al resolverse una disputa, el usuario podía crear otra.
-- Esa ya no será la regla.

drop index if exists
  delivery_disputes_one_open_per_user_object_idx;


-- ============================================================
-- 2. Una disputa por usuario y entrega
-- ============================================================

-- La combinación object_id + opened_by debe ser única.
--
-- Esto NO impide que diferentes usuarios disputen
-- la misma entrega.

create unique index
  delivery_disputes_one_per_user_object_idx
on delivery_disputes (
  object_id,
  opened_by
);


-- ============================================================
-- 3. Actualizar función para abrir disputas
-- ============================================================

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

  -- ----------------------------------------------------------
  -- Usuario autenticado
  -- ----------------------------------------------------------

  if auth.uid() is null then
    raise exception
      'Debes iniciar sesion para abrir una disputa';
  end if;


  -- ----------------------------------------------------------
  -- Motivo obligatorio
  -- ----------------------------------------------------------

  if char_length(
    trim(
      coalesce(p_reason, '')
    )
  ) < 10 then

    raise exception
      'Explica el motivo de la disputa con al menos 10 caracteres';

  end if;


  -- ----------------------------------------------------------
  -- Obtener la entrega
  -- ----------------------------------------------------------

  select *
  into v_object
  from objects
  where object_id = p_object_id
    and deleted_at is null
    and status = 'returned';


  if not found then
    raise exception
      'El objeto no corresponde a una entrega registrada';
  end if;


  -- ----------------------------------------------------------
  -- Verificar fecha de entrega
  -- ----------------------------------------------------------

  if v_object.concluded_at is null then
    raise exception
      'La entrega no tiene una fecha de conclusion valida';
  end if;


  -- ----------------------------------------------------------
  -- Límite de 48 horas
  -- ----------------------------------------------------------

  if now() >
    v_object.concluded_at + interval '48 hours'
  then

    raise exception
      'El periodo de 48 horas para disputar esta entrega ya termino';

  end if;


  -- ----------------------------------------------------------
  -- Una disputa por usuario y entrega
  -- ----------------------------------------------------------

  -- Importante:
  -- NO buscamos solamente status = 'open'.
  --
  -- Si este usuario ya registró una disputa para esta entrega,
  -- abierta o atendida/resuelta, no puede registrar otra.
  --
  -- Otro usuario diferente SÍ puede registrar su propia disputa.

  if exists (
    select 1
    from delivery_disputes
    where object_id = p_object_id
      and opened_by = auth.uid()
  ) then

    raise exception
      'Ya registraste una disputa para esta entrega';

  end if;


  -- ----------------------------------------------------------
  -- Registrar disputa
  -- ----------------------------------------------------------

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
  returning dispute_id
  into v_dispute_id;


  return v_dispute_id;

end;
$$;


-- ============================================================
-- 4. Permisos
-- ============================================================

revoke all
on function open_delivery_dispute(uuid, text)
from public, anon;


grant execute
on function open_delivery_dispute(uuid, text)
to authenticated;