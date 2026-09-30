-- ============================================================
-- Ownership verification attempts
--
-- Registra las verificaciones presenciales realizadas por
-- operadores antes de entregar un objeto.
--
-- Las señas privadas NO se copian aquí. Permanecen únicamente
-- en objects.observations.
-- ============================================================

create type verification_result as enum (
  'failed',
  'passed'
);

create table ownership_verification_attempts (
  attempt_id bigint generated always as identity primary key,

  object_id uuid not null
    references objects(object_id) on delete cascade,

  attempted_by uuid not null
    references profiles(id) on delete restrict,

  claimant text not null,

  claimant_answer text not null,

  result verification_result not null,

  created_at timestamptz not null default now(),

  constraint verification_claimant_length
    check (char_length(trim(claimant)) >= 3),

  constraint verification_answer_length
    check (char_length(trim(claimant_answer)) >= 10)
);

create index ownership_verification_object_idx
  on ownership_verification_attempts(object_id, created_at desc);

create index ownership_verification_actor_idx
  on ownership_verification_attempts(attempted_by, created_at desc);


-- ============================================================
-- RLS
-- ============================================================

alter table ownership_verification_attempts
  enable row level security;

create policy "operators read verification attempts"
  on ownership_verification_attempts
  for select
  to authenticated
  using (is_operator());

revoke all on ownership_verification_attempts
  from anon, authenticated;

grant select on ownership_verification_attempts
  to authenticated;


-- ============================================================
-- Registro seguro de una verificación
--
-- Solo operator/admin puede ejecutarlo.
-- El usuario nunca proporciona attempted_by; se obtiene
-- directamente de auth.uid().
-- ============================================================

create or replace function register_ownership_verification(
  p_object_id uuid,
  p_claimant text,
  p_claimant_answer text,
  p_result verification_result
)
returns bigint
language plpgsql
security definer
set search_path = public
as $$
declare
  v_attempt_id bigint;
begin
  if not is_operator() then
    raise exception 'Solo el personal autorizado puede verificar la propiedad';
  end if;

  if not exists (
    select 1
    from objects
    where object_id = p_object_id
      and deleted_at is null
      and status = 'available'
  ) then
    raise exception 'El objeto no está disponible para verificación';
  end if;

  if char_length(trim(p_claimant)) < 3 then
    raise exception 'Especifica quién está reclamando el objeto';
  end if;

  if char_length(trim(p_claimant_answer)) < 10 then
    raise exception 'Describe la respuesta del reclamante con al menos 10 caracteres';
  end if;

  insert into ownership_verification_attempts (
    object_id,
    attempted_by,
    claimant,
    claimant_answer,
    result
  )
  values (
    p_object_id,
    auth.uid(),
    trim(p_claimant),
    trim(p_claimant_answer),
    p_result
  )
  returning attempt_id into v_attempt_id;

  return v_attempt_id;
end;
$$;


-- ============================================================
-- Permisos del RPC
-- ============================================================

revoke all on function register_ownership_verification(
  uuid,
  text,
  text,
  verification_result
) from public, anon;

grant execute on function register_ownership_verification(
  uuid,
  text,
  text,
  verification_result
) to authenticated;


-- ============================================================
-- Auditoría
--
-- Cada intento queda además registrado en audit_log.
-- ============================================================

create trigger ownership_verification_attempts_audit
  after insert or update or delete
  on ownership_verification_attempts
  for each row
  execute function write_audit_log('attempt_id');