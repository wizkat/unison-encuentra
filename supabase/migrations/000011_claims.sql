-- ============================================================
-- Claims
--
-- Ownership is proven in person: the desk asks the claimant to
-- unlock the phone, name what is in a pocket, point out a keyring.
-- No stored question can anticipate that, so this table records
-- what was checked rather than a prewritten answer.
--
-- The objection window therefore grants nothing on its own. What
-- it does:
--   removes the footrace, so the first person to reach the counter
--     does not win over an owner who claimed two hours later
--   orders the queue, so the desk sees every rival before citing
--     anyone and compares them in one sitting
--   sets expectations, so a claimant knows when they are due
--
-- One day by default. Claiming happens online from anywhere, so
-- nobody needs to be on campus to object; collection comes later
-- and is not on a clock. The value lives in app_settings.
--
-- Every handover passes through a person. That is stricter than
-- automatic approval, not looser.
-- ============================================================

create type claim_status as enum (
  'open',        -- inside or awaiting the objection window
  'approved',    -- ownership acknowledged; ready to collect
  'rejected',    -- could not account for the item
  'withdrawn',   -- claimant backed out
  'superseded'   -- another claimant was approved instead
);

-- Short catalogue rather than free text: quicker for the desk and
-- it makes the log reportable. "Most phones are proven by
-- unlocking them" is a sentence you can only write with this.
create type verification_method as enum (
  'unlocked_device',
  'identified_content',
  'described_detail',
  'showed_proof',
  'other'
);

create table claims (
  claim_id      uuid primary key default gen_random_uuid(),

  object_id     uuid not null references objects(object_id) on delete cascade,
  claimant_id   uuid not null references profiles(id) on delete restrict,

  -- Why the claimant believes the item is theirs. Written when the
  -- claim is filed, before any meeting, so the desk can tell a
  -- considered claim from a speculative one.
  claim_reason  text not null,

  status        claim_status not null default 'open',

  -- Filled at the counter, after the check.
  verified_with verification_method,
  verification_note text,
  resolved_by   uuid references profiles(id) on delete set null,
  resolved_at   timestamptz,

  created_at    timestamptz not null default now(),

  constraint claims_reason_length
    check (char_length(claim_reason) between 10 and 1000),

  constraint claims_resolution_is_consistent check (
    (status = 'open'  and resolved_at is null) or
    (status <> 'open' and resolved_at is not null)
  ),

  -- An approval must say what was checked and what was observed.
  -- The desk's judgement cannot be audited by the system, so the
  -- least it can do is require the judgement be written down.
  constraint claims_approval_needs_evidence check (
    status <> 'approved' or (
      verified_with is not null
      and char_length(coalesce(verification_note, '')) >= 10
    )
  )
);

-- One open claim per person per object.
create unique index claims_one_open_per_person
  on claims(object_id, claimant_id) where status = 'open';

create index claims_object_idx   on claims(object_id, status);
create index claims_claimant_idx on claims(claimant_id, created_at desc);
create index claims_open_idx     on claims(created_at) where status = 'open';

-- ============================================================
-- Eligibility
--
-- Checked in a trigger rather than a policy so the caller gets a
-- specific message instead of a silent row-level rejection.
-- ============================================================

create or replace function validate_claim()
returns trigger
language plpgsql security definer
set search_path = public
as $$
declare
  v_object objects;
  v_open   integer;
  v_max    integer := setting_int('max_open_claims', 3);
begin
  select * into v_object from objects where object_id = new.object_id;

  if not found or v_object.deleted_at is not null then
    raise exception 'Ese reporte ya no está disponible';
  end if;

  -- Only items in the office's custody can be claimed. A lost
  -- report is someone searching for their own property.
  if v_object.report_type <> 'found' then
    raise exception 'Solo se pueden reclamar objetos encontrados';
  end if;

  if v_object.status not in ('available', 'claimed') then
    raise exception 'Ese objeto ya no acepta reclamos';
  end if;

  if v_object.reported_by = new.claimant_id then
    raise exception 'No puedes reclamar un objeto que tú registraste';
  end if;

  -- Rate limit: without it one account could open a claim on every
  -- item in the catalogue and freeze the whole shelf.
  select count(*) into v_open
  from claims where claimant_id = new.claimant_id and status = 'open';

  if v_open >= v_max then
    raise exception 'Ya tienes % reclamos en revisión', v_max;
  end if;

  return new;
end;
$$;

create trigger claims_validate
  before insert on claims
  for each row execute function validate_claim();

-- ============================================================
-- Window opening
--
-- The first claim moves the object to 'claimed' and starts the
-- clock. A later claim joins the same window and leaves the
-- deadline untouched, which is what the coalesce guarantees.
-- ============================================================

create or replace function open_claim_window()
returns trigger
language plpgsql security definer
set search_path = public
as $$
declare
  v_days integer := setting_int('claim_window_days', 1);
begin
  perform begin_system_task();

  update objects
  set status = 'claimed',
      claim_window_closes_at = coalesce(
        claim_window_closes_at,
        now() + make_interval(days => v_days)
      )
  where object_id = new.object_id
    and status = 'available';

  return new;
end;
$$;

create trigger claims_open_window
  after insert on claims
  for each row execute function open_claim_window();

-- ============================================================
-- Window closing
--
-- Run daily by a scheduled job with the service key. It approves
-- nothing: it only moves an expired window into the desk's queue,
-- or releases an object whose claimants all walked away.
-- ============================================================

create or replace function close_expired_claim_windows()
returns table (object_id uuid, outcome text)
language plpgsql security definer
set search_path = public
as $$
declare
  r      record;
  v_open integer;
begin
  perform begin_system_task();

  for r in
    -- Aliased to oid so the loop never shadows the OUT parameter
    -- named object_id.
    select o.object_id as oid
    from objects o
    where o.status = 'claimed'
      and o.claim_window_closes_at is not null
      and o.claim_window_closes_at < now()
      and o.deleted_at is null
    limit 200
  loop
    select count(*) into v_open
    from claims c where c.object_id = r.oid and c.status = 'open';

    if v_open = 0 then
      -- Every claim was withdrawn or rejected: back on the shelf.
      update objects
      set status = 'available', claim_window_closes_at = null
      where objects.object_id = r.oid;

      object_id := r.oid;
      outcome   := 'released';
    else
      update objects
      set status = 'awaiting_verification'
      where objects.object_id = r.oid;

      object_id := r.oid;
      outcome   := 'queued_for_desk';
    end if;

    return next;
  end loop;
end;
$$;

revoke all on function close_expired_claim_windows() from public, anon, authenticated;

-- ============================================================
-- Desk queue
-- ============================================================

create or replace function claims_queue()
returns table (
  object_id     uuid,
  title         text,
  category      text,
  is_sensitive  boolean,
  claim_count   bigint,
  window_closes_at timestamptz,
  contested     boolean,
  ready         boolean
)
language plpgsql security definer stable
set search_path = public
as $$
begin
  if not is_operator() then
    raise exception 'Solo el personal de la oficina puede ver la cola';
  end if;

  return query
  select o.object_id, o.title, cat.label, cat.is_sensitive,
         count(c.claim_id), o.claim_window_closes_at,
         count(c.claim_id) > 1,
         o.claim_window_closes_at < now()
  from objects o
  join claims c       on c.object_id = o.object_id and c.status = 'open'
  join categories cat on cat.category_id = o.category_id
  where o.status in ('claimed', 'awaiting_verification')
    and o.deleted_at is null
  group by o.object_id, o.title, cat.label, cat.is_sensitive,
           o.claim_window_closes_at
  -- Expired windows first, then closest to expiring.
  order by o.claim_window_closes_at;
end;
$$;

revoke all on function claims_queue() from public, anon;
grant execute on function claims_queue() to authenticated;

-- ============================================================
-- Resolution
--
-- The single entry point for approving or rejecting. Approving
-- supersedes every rival in the same transaction, so an object
-- can never have two approved claimants.
-- ============================================================

create or replace function resolve_claim(
  p_claim_id uuid,
  p_approve  boolean,
  p_method   verification_method default null,
  p_note     text default null
)
returns claims
language plpgsql security definer
set search_path = public
as $$
declare
  v_claim  claims;
  v_object objects;
begin
  if not is_operator() then
    raise exception 'Solo el personal de la oficina puede resolver reclamos';
  end if;

  select * into v_claim from claims where claim_id = p_claim_id;

  if not found then
    raise exception 'Reclamo no encontrado';
  end if;

  if v_claim.status <> 'open' then
    raise exception 'Ese reclamo ya fue resuelto';
  end if;

  select * into v_object from objects where object_id = v_claim.object_id;

  -- Approving before the window closes would reinstate the footrace
  -- the window exists to prevent: an owner who claims an hour later
  -- would find the item already given away. Rejecting early is
  -- allowed, since a claim that clearly does not hold up only
  -- clutters the queue.
  if p_approve and v_object.claim_window_closes_at > now() then
    raise exception 'La ventana de objeción cierra el %; espera a que termine para aprobar',
      to_char(v_object.claim_window_closes_at, 'DD/MM HH24:MI');
  end if;

  if p_approve and (p_method is null or char_length(coalesce(p_note, '')) < 10) then
    raise exception 'Para aprobar hay que registrar el método y una nota de al menos 10 caracteres';
  end if;

  perform begin_system_task();

  update claims
  set status        = case when p_approve then 'approved' else 'rejected' end,
      verified_with = case when p_approve then p_method end,
      verification_note = p_note,
      resolved_by   = auth.uid(),
      resolved_at   = now()
  where claim_id = p_claim_id
  returning * into v_claim;

  if p_approve then
    update claims
    set status = 'superseded',
        resolved_by = auth.uid(),
        resolved_at = now(),
        verification_note = 'Otro reclamante acreditó la propiedad'
    where object_id = v_claim.object_id
      and claim_id <> p_claim_id
      and status = 'open';

    -- Approval authorises collection. The object is on a shelf, so
    -- an operator still records the handover separately.
    update objects set status = 'awaiting_verification'
    where objects.object_id = v_claim.object_id;

  elsif not exists (
    select 1 from claims
    where object_id = v_claim.object_id and status = 'open'
  ) then
    -- No claimants left: back on the shelf.
    update objects
    set status = 'available', claim_window_closes_at = null
    where objects.object_id = v_claim.object_id;
  end if;

  return v_claim;
end;
$$;

revoke all on function resolve_claim(uuid, boolean, verification_method, text) from public, anon;
grant execute on function resolve_claim(uuid, boolean, verification_method, text) to authenticated;

-- ============================================================
-- Handover
--
-- Separate from approval on purpose: approving says "this is
-- yours", this says "you have it". Conflating them would lose the
-- difference between an authorised and a completed collection,
-- which is exactly what a dispute turns on.
-- ============================================================

create or replace function complete_handover(p_object_id uuid)
returns objects
language plpgsql security definer
set search_path = public
as $$
declare
  v_object objects;
begin
  if not is_operator() then
    raise exception 'Solo el personal de la oficina registra entregas';
  end if;

  if not exists (
    select 1 from claims
    where object_id = p_object_id and status = 'approved'
  ) then
    raise exception 'Ningún reclamo aprobado para ese objeto';
  end if;

  perform begin_system_task();

  update objects
  set status = 'returned', claim_window_closes_at = null
  where object_id = p_object_id
  returning * into v_object;

  return v_object;
end;
$$;

revoke all on function complete_handover(uuid) from public, anon;
grant execute on function complete_handover(uuid) to authenticated;

-- ============================================================
-- Authorization
--
-- A claimant sees only their own claim. Without that, reading a
-- rival's claim_reason would be enough to copy and improve on it.
-- ============================================================

alter table claims enable row level security;

create policy "claimants read their own claim, desk reads all"
  on claims for select to authenticated
  using (claimant_id = auth.uid() or is_operator());

create policy "members claim on their own behalf"
  on claims for insert to authenticated
  with check (claimant_id = auth.uid() and status = 'open');

-- Claimants may only withdraw. Approval and rejection go through
-- resolve_claim(), the one place that keeps object status and
-- rival claims consistent.
create policy "claimants withdraw their own claim"
  on claims for update to authenticated
  using (claimant_id = auth.uid() and status = 'open')
  with check (claimant_id = auth.uid() and status = 'withdrawn');

-- A withdrawal has to release the object when it was the last
-- claim, which the policy above cannot do on its own.
create or replace function release_object_if_last_claim()
returns trigger
language plpgsql security definer
set search_path = public
as $$
begin
  if not exists (
    select 1 from claims
    where object_id = new.object_id and status = 'open'
  ) then
    perform begin_system_task();

    update objects
    set status = 'available', claim_window_closes_at = null
    where object_id = new.object_id
      and status in ('claimed', 'awaiting_verification');
  end if;

  return new;
end;
$$;

create trigger claims_release_on_withdraw
  after update on claims
  for each row
  when (new.status = 'withdrawn')
  execute function release_object_if_last_claim();

create trigger claims_audit
  after insert or update or delete on claims
  for each row execute function write_audit_log('claim_id');
