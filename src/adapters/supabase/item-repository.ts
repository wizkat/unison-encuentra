import { validateText } from '@/domain/validation'
import { supabase } from './client'
import type { Database } from './database.types'

type ObjectInsert = Omit<
  Database['public']['Tables']['objects']['Insert'],
  'location_id'
> & {
  location_id: number | null
  found_location: string
  current_location: string
}

type ObjectStatus =
  Database['public']['Enums']['object_status']

export interface CategoryOption {
  categoryId: string
  categoryName: string
  description: string | null
}

export interface LocationOption {
  locationId: string
  campus: string
  building: string | null
  floor: string | null
  room: string | null
  description: string | null
}

export interface CreateObjectInput {
  title: string
  description: string
  categoryId: string
  foundLocation: string
  currentLocation: string
  eventDate: Date

  color?: string
  brand?: string
  model?: string
  observations?: string
}

export interface CreatedObject {
  objectId: string
  title: string
}

export interface UpdateObjectInput {
  title: string
  description: string
  categoryId: string
  foundLocation: string
  currentLocation: string
  eventDate: Date

  color?: string
  brand?: string
  model?: string
  observations?: string
}

/**
 * El registro completo de un objeto, tal como lo ve el operador
 * que lo gestiona — a diferencia de DashboardObject (que viene de
 * objects_public, una proyección deliberadamente incompleta para
 * el catálogo). Es lo que necesita precargar el formulario de
 * edición.
 */
export interface FullObject {
  objectId: string
  title: string
  description: string
  color: string | null
  brand: string | null
  model: string | null
  observations: string | null
  categoryId: string
  locationId: string | null
  foundLocation: string
  currentLocation: string
  eventDate: Date
  status: ObjectStatus
}

export interface DashboardObject {
  objectId: string
  title: string
  description: string
  color: string | null
  brand: string | null
  model: string | null

  categoryId: string
  categoryName: string

  locationId: string | null
  foundLocation: string
  currentLocation: string
  campus: string
  building: string
  floor: string | null
  room: string | null

  status: ObjectStatus

  eventDate: Date
  createdAt: Date

  isMine: boolean
}

/**
 * Un objeto ya entregado: información del objeto + a quién se le
 * entregó. De solo lectura — un objeto en este estado no se edita.
 */
export interface ReturnedObject {
  objectId: string
  title: string
  description: string
  color: string | null
  brand: string | null
  model: string | null

  categoryName: string
  foundLocation: string
  currentLocation: string
  campus: string
  building: string

  eventDate: Date
  returnedAt: Date

  returnedTo: string
  handoverNote: string
}

/**
 * Obtiene las categorías activas.
 */
export async function getCategories(): Promise<CategoryOption[]> {
  const { data, error } = await supabase
    .from('categories')
    .select('category_id, label, description')
    .eq('is_active', true)
    .order('label')

  if (error) {
    console.error(
      '[ITEMS] Error cargando categorías:',
      error,
    )

    throw new Error(
      'No se pudieron cargar las categorías.',
    )
  }

  console.log(
    '[ITEMS] Categorías recibidas:',
    data,
  )

  return (data ?? []).map((category) => ({
    categoryId: String(category.category_id),
    categoryName: category.label,
    description: category.description,
  }))
}

/**
 * Obtiene las ubicaciones activas.
 */
export async function getLocations(): Promise<LocationOption[]> {
  const { data, error } = await supabase
    .from('locations')
    .select(
      'location_id, campus, building, floor, room, description',
    )
    .eq('is_active', true)
    .order('campus')
    .order('building')

  if (error) {
    console.error(
      '[ITEMS] Error cargando ubicaciones:',
      error,
    )

    throw new Error(
      'No se pudieron cargar las ubicaciones.',
    )
  }

  console.log(
    '[ITEMS] Ubicaciones recibidas:',
    data,
  )

  return (data ?? []).map((location) => ({
    locationId: String(location.location_id),
    campus: location.campus,
    building: location.building,
    floor: location.floor,
    room: location.room,
    description: location.description,
  }))
}

/**
 * Obtiene los reportes reales visibles para el usuario.
 *
 * Se utiliza objects_public porque la vista ya contiene
 * categoría, campus, edificio y estado del reporte.
 */
export async function getObjects(): Promise<DashboardObject[]> {
  console.log('[ITEMS] Cargando reportes reales...')

  const { data, error } = await supabase
    .from('objects_public')
    .select(`
      object_id,
      title,
      description,
      color,
      brand,
      model,
      category_id,
      category_label,
      location_id,
      found_location,
      current_location,
      campus,
      building,
      status,
      event_date,
      created_at,
      is_mine
    `)
    .order('created_at', {
      ascending: false,
    })

  if (error) {
    console.error(
      '[ITEMS] Error cargando reportes:',
      error,
    )

    throw new Error(
      'No se pudieron cargar los reportes.',
    )
  }

  console.log(
    '[ITEMS] Reportes recibidos:',
    data,
  )

  return (data ?? [])
    .filter(
      (item) =>
        item.object_id !== null &&
        item.title !== null &&
        item.status !== null &&
        item.event_date !== null &&
        item.created_at !== null,
    )
    .map((item) => ({
      objectId: String(item.object_id),

      title: item.title ?? 'Sin nombre',
      description: item.description ?? '',

      color: item.color,
      brand: item.brand,
      model: item.model,

      categoryId:
        item.category_id !== null
          ? String(item.category_id)
          : '',

      categoryName:
        item.category_label ?? 'Sin categoría',

      locationId:
        item.location_id !== null
          ? String(item.location_id)
          : null,

      foundLocation: item.found_location ?? '',
      currentLocation: item.current_location ?? '',

      campus:
        item.campus ?? 'Sin campus',

      building:
        item.building ?? 'Sin ubicación',

      floor: null,
      room: null,

      status: item.status as ObjectStatus,

      eventDate: new Date(item.event_date!),
      createdAt: new Date(item.created_at!),

      isMine: item.is_mine ?? false,
    }))
}

// Obtiene el detalle de un objeto por su ID.
export async function getObjectById(
  objectId: string,
): Promise<DashboardObject | null> {
  console.log(
    '[ITEMS] Cargando detalle del objeto:',
    objectId,
  )

  const { data, error } = await supabase
    .from('objects_public')
    .select(`
      object_id,
      title,
      description,
      color,
      brand,
      model,
      category_id,
      category_label,
      location_id,
      found_location,
      current_location,
      campus,
      building,
      status,
      event_date,
      created_at,
      is_mine
    `)
    .eq('object_id', objectId)
    .maybeSingle()

  if (error) {
    console.error(
      '[ITEMS] Error cargando detalle:',
      error,
    )

    throw new Error(
      'No se pudo cargar el objeto.',
    )
  }

  if (
    !data ||
    !data.object_id ||
    !data.title ||
    !data.status ||
    !data.event_date ||
    !data.created_at
  ) {
    return null
  }

  return {
    objectId: data.object_id,

    title: data.title,
    description: data.description ?? '',

    color: data.color,
    brand: data.brand,
    model: data.model,

    categoryId:
      data.category_id !== null
        ? String(data.category_id)
        : '',

    categoryName:
      data.category_label ?? 'Sin categoría',

    locationId:
      data.location_id !== null
        ? String(data.location_id)
        : null,

    foundLocation: data.found_location ?? '',
    currentLocation: data.current_location ?? '',

    campus: data.campus ?? 'Sin campus',
    building:
      data.building ?? 'Sin ubicación',

    floor: null,
    room: null,

    status: data.status,

    eventDate: new Date(data.event_date),
    createdAt: new Date(data.created_at),

    isMine: data.is_mine ?? false,
  }
}

/**
 * Objetos ya entregados, con quién los recibió. Viene de
 * objects_returned, una vista que hereda las políticas RLS de la
 * tabla base: para quien no es operador, no devuelve nada.
 */
export interface ReturnedObjectsFilters {
  object?: string
  location?: string
  returnedTo?: string
  returnedDate?: string
}

export interface ReturnedObjectsPage {
  items: ReturnedObject[]
  total: number
}

const RETURNED_PAGE_SIZE = 12

/**
 * Objetos entregados con filtrado y paginación realizados
 * directamente por Supabase.
 */
export async function getReturnedObjects(
  page = 1,
  filters: ReturnedObjectsFilters = {},
): Promise<ReturnedObjectsPage> {
  const safePage = Math.max(1, page)
  const from = (safePage - 1) * RETURNED_PAGE_SIZE
  const to = from + RETURNED_PAGE_SIZE - 1

  let query = supabase
    .from('objects_returned')
    .select(
      `
        object_id,
        title,
        description,
        color,
        brand,
        model,
        category_label,
        found_location,
        current_location,
        campus,
        building,
        event_date,
        concluded_at,
        returned_to,
        handover_note
      `,
      { count: 'exact' },
    )

  const object = filters.object?.trim()
  const location = filters.location?.trim()
  const returnedTo = filters.returnedTo?.trim()
  const returnedDate = filters.returnedDate?.trim()

  if (object) {
    query = query.ilike('title', `%${object}%`)
  }

  if (location) {
    // Busca en el lugar donde se encontró y donde está resguardado,
    // además de las ubicaciones históricas de campus y edificio.
    query = query.or(
      `found_location.ilike.%${location}%,current_location.ilike.%${location}%,building.ilike.%${location}%,campus.ilike.%${location}%`,
    )
  }

  if (returnedTo) {
    query = query.ilike('returned_to', `%${returnedTo}%`)
  }

  if (returnedDate) {
    // El input entrega YYYY-MM-DD.
    // Filtramos todo ese día sin depender de la hora guardada.
    const start = `${returnedDate}T00:00:00`
    const nextDay = new Date(`${returnedDate}T00:00:00`)
    nextDay.setDate(nextDay.getDate() + 1)

    query = query
      .gte('concluded_at', start)
      .lt('concluded_at', nextDay.toISOString())
  }

  const { data, error, count } = await query
    .order('concluded_at', { ascending: false })
    .range(from, to)

  if (error) {
    console.error('[ITEMS] Error cargando objetos entregados:', error)
    throw new Error('No se pudieron cargar los objetos entregados.')
  }

  const items: ReturnedObject[] = (data ?? [])
    .filter(
      (item) =>
        item.object_id !== null &&
        item.title !== null &&
        item.concluded_at !== null &&
        item.event_date !== null &&
        item.returned_to !== null &&
        item.handover_note !== null,
    )
    .map((item) => ({
      objectId: item.object_id as string,
      title: item.title as string,
      description: item.description ?? '',

      color: item.color,
      brand: item.brand,
      model: item.model,

      categoryName: item.category_label ?? 'Sin categoría',
      foundLocation: item.found_location ?? '',
      currentLocation: item.current_location ?? '',
      campus: item.campus ?? 'Sin campus',
      building: item.building ?? 'Sin ubicación',

      eventDate: new Date(item.event_date as string),
      returnedAt: new Date(item.concluded_at as string),

      returnedTo: item.returned_to as string,
      handoverNote: item.handover_note as string,
    }))

  return {
    items,
    total: count ?? 0,
  }
}

/**
 * El registro completo de un objeto, leído de la tabla base (no
 * de objects_public, que ni siquiera trae observations). Requiere
 * ser el operador que lo reportó o cualquier operador — lo hace
 * cumplir la política RLS, esto solo pide las columnas.
 */
/**
 * Oculta un reporte mediante borrado lógico.
 * La política y el trigger de Supabase reservan deleted_at/deleted_by
 * exclusivamente para administradores; no se elimina físicamente
 * el registro ni su historial de auditoría.
 */
export async function softDeleteObject(
  objectId: string,
  deletedBy: string,
): Promise<void> {
  if (!objectId || !deletedBy) {
    throw new Error('No se pudo identificar el reporte o al administrador.')
  }

  const { data, error } = await supabase
    .from('objects')
    .update({
      deleted_at: new Date().toISOString(),
      deleted_by: deletedBy,
    })
    .eq('object_id', objectId)
    .is('deleted_at', null)
    .select('object_id')
    .maybeSingle()

  if (error) {
    console.error('[ITEMS] Error eliminando reporte:', error)
    throw new Error(
      'No se pudo eliminar el reporte. Verifica que tengas permisos de administrador.',
    )
  }

  if (!data) {
    throw new Error('El reporte ya no existe o ya fue eliminado.')
  }
}

export async function getFullObjectById(
  objectId: string,
): Promise<FullObject | null> {
  const { data, error } = await supabase
    .from('objects')
    .select(`
      object_id,
      title,
      description,
      color,
      brand,
      model,
      observations,
      category_id,
      location_id,
      found_location,
      current_location,
      event_date,
      status
    `)
    .eq('object_id', objectId)
    .maybeSingle()

  if (error) {
    console.error('[ITEMS] Error cargando objeto para editar:', error)
    throw new Error('No se pudo cargar el objeto.')
  }

  if (!data) {
    return null
  }

  return {
    objectId: data.object_id,
    title: data.title,
    description: data.description,
    color: data.color,
    brand: data.brand,
    model: data.model,
    observations: data.observations,
    categoryId: String(data.category_id),
    locationId: data.location_id !== null ? String(data.location_id) : null,
    foundLocation: data.found_location ?? '',
    currentLocation: data.current_location ?? '',
    eventDate: new Date(data.event_date),
    status: data.status,
  }
}

/**
 * Actualiza los datos descriptivos de un objeto ya registrado.
 * status no se toca aquí: sigue su propio camino a través de
 * mark_object_returned.
 */
export async function updateObject(
  objectId: string,
  input: UpdateObjectInput,
): Promise<void> {
  const title = validateText(input.title, 'title', 'El nombre del objeto')
  const description = validateText(input.description, 'description', 'La descripción del objeto')

  if (!input.categoryId) {
    throw new Error('Debes seleccionar una categoría.')
  }

  const foundLocation = validateText(input.foundLocation, 'location', 'El lugar donde se encontró el objeto')
  const currentLocation = validateText(input.currentLocation, 'location', 'La ubicación actual del objeto')

  if (
    !(input.eventDate instanceof Date) ||
    Number.isNaN(input.eventDate.getTime())
  ) {
    throw new Error('La fecha del objeto no es válida.')
  }

  validateText(input.color ?? '', 'color', 'El color', true)
  validateText(input.brand ?? '', 'brand', 'La marca', true)
  validateText(input.model ?? '', 'model', 'El modelo', true)
  validateText(input.observations ?? '', 'observations', 'Las observaciones', true)

  console.log('[ITEMS] Actualizando objeto:', objectId)

  const { error } = await supabase
    .from('objects')
    .update(({
      title,
      description,
      color: input.color?.trim() || null,
      brand: input.brand?.trim() || null,
      model: input.model?.trim() || null,
      observations: input.observations?.trim() || null,
      category_id: Number(input.categoryId),
      found_location: foundLocation,
      current_location: currentLocation,
      event_date: input.eventDate.toISOString(),
    }) as never)
    .eq('object_id', objectId)

  if (error) {
    console.error('[ITEMS] Error actualizando objeto:', error)
    throw new Error(`No se pudo actualizar el objeto: ${error.message}`)
  }
}

/**
 * Registra un objeto que alguien encontró y entregó en la oficina.
 * Es el único punto de entrada de objetos al sistema.
 */
export async function createFoundObject(
  input: CreateObjectInput,
): Promise<CreatedObject> {
  // ----------------------------------------------------------
  // 1. Validaciones
  // ----------------------------------------------------------

  const title = validateText(input.title, 'title', 'El nombre del objeto')
  const description = validateText(input.description, 'description', 'La descripción del objeto')

  if (!input.categoryId) {
    throw new Error(
      'Debes seleccionar una categoría.',
    )
  }

  const foundLocation = validateText(input.foundLocation, 'location', 'El lugar donde se encontró el objeto')
  const currentLocation = validateText(input.currentLocation, 'location', 'La ubicación actual del objeto')

  if (!(input.eventDate instanceof Date)) {
    throw new Error(
      'La fecha del objeto no es válida.',
    )
  }

  if (Number.isNaN(input.eventDate.getTime())) {
    throw new Error(
      'La fecha del objeto no es válida.',
    )
  }

  validateText(input.color ?? '', 'color', 'El color', true)
  validateText(input.brand ?? '', 'brand', 'La marca', true)
  validateText(input.model ?? '', 'model', 'El modelo', true)
  validateText(input.observations ?? '', 'observations', 'Las observaciones', true)

  // ----------------------------------------------------------
  // 2. Obtener usuario autenticado
  // ----------------------------------------------------------

  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser()

  if (userError) {
    console.error(
      '[ITEMS] Error obteniendo usuario:',
      userError,
    )

    throw new Error(
      'No fue posible verificar al usuario autenticado.',
    )
  }

  if (!user) {
    throw new Error(
      'Debes iniciar sesión para registrar un objeto.',
    )
  }

  // ----------------------------------------------------------
  // 3. Preparar registro
  // ----------------------------------------------------------

  const objectToInsert: ObjectInsert = {
    title,
    description,

    color: input.color?.trim() || null,
    brand: input.brand?.trim() || null,
    model: input.model?.trim() || null,
    observations:
      input.observations?.trim() || null,

    category_id: Number(input.categoryId),
    location_id: null,
    found_location: foundLocation,
    current_location: currentLocation,

    reported_by: user.id,

    event_date: input.eventDate.toISOString(),
  }

  console.log(
    '[ITEMS] Registrando objeto encontrado...',
  )

  // ----------------------------------------------------------
  // 4. Insertar en Supabase
  // ----------------------------------------------------------

  const { data, error } = await supabase
    .from('objects')
    .insert(objectToInsert as never)
    .select('object_id, title')
    .single()

  if (error) {
    console.error(
      '[ITEMS] Error registrando objeto:',
      error,
    )

    throw new Error(
      `No se pudo registrar el objeto: ${error.message}`,
    )
  }

  console.log(
    '[ITEMS] Objeto registrado:',
    data.object_id,
  )

  return {
    objectId: String(data.object_id),
    title: data.title,
  }
}

/**
 * Registra la entrega en persona de un objeto encontrado: quién lo
 * recibió y cómo se verificó, anotado directamente en el objeto
 * para que cualquier operador vea el historial en un cambio de
 * turno. Sin ningún paso de reclamo previo: el alumno se presenta,
 * el operador lo verifica, y aquí se registra.
 */
export async function markObjectReturned(
  objectId: string,
  recipient: string,
  note: string,
): Promise<void> {
  const trimmedRecipient = recipient.trim()
  const trimmedNote = note.trim()

  if (trimmedRecipient.length < 3 || trimmedRecipient.length > 120 || !/^[\p{L}\p{M} .'-]+$/u.test(trimmedRecipient)) {
    throw new Error('Especifica a quién se le entregó el objeto.')
  }

  if (trimmedNote.length < 10 || trimmedNote.length > 500) {
    throw new Error(
      'Describe cómo se verificó (mínimo 10 caracteres).',
    )
  }

  console.log('[ITEMS] Registrando entrega:', objectId)

  const { error } = await supabase.rpc('mark_object_returned', {
    p_object_id: objectId,
    p_recipient: trimmedRecipient,
    p_note: trimmedNote,
  })

  if (error) {
    console.error('[ITEMS] Error registrando entrega:', error)
    throw new Error(`No se pudo registrar la entrega: ${error.message}`)
  }
}

export type OwnershipVerificationResult = 'failed' | 'passed'

/**
 * Registra un intento presencial de verificación de propiedad.
 *
 * Las señas privadas del objeto NO se envían aquí.
 * Únicamente se registra lo que declaró la persona y el resultado
 * determinado por el operador.
 */
export async function registerOwnershipVerification(
  objectId: string,
  claimant: string,
  claimantAnswer: string,
  result: OwnershipVerificationResult,
): Promise<number> {
  const trimmedClaimant = claimant.trim()
  const trimmedAnswer = claimantAnswer.trim()

  if (trimmedClaimant.length < 3 || trimmedClaimant.length > 120 || !/^[\p{L}\p{M} .'-]+$/u.test(trimmedClaimant)) {
    throw new Error(
      'Especifica quién está reclamando el objeto.',
    )
  }

  if (trimmedAnswer.length < 10 || trimmedAnswer.length > 500) {
    throw new Error(
      'Describe lo que indicó la persona con al menos 10 caracteres.',
    )
  }

  console.log(
    '[ITEMS] Registrando verificación de propiedad:',
    objectId,
    result,
  )

  const { data, error } = await supabase.rpc(
    'register_ownership_verification',
    {
      p_object_id: objectId,
      p_claimant: trimmedClaimant,
      p_claimant_answer: trimmedAnswer,
      p_result: result,
    },
  )

  if (error) {
    console.error(
      '[ITEMS] Error registrando verificación:',
      error,
    )

    throw new Error(
      `No se pudo registrar la verificación: ${error.message}`,
    )
  }

  return data
}

// ============================================================
// DISPUTAS DE ENTREGAS
// ============================================================

export type DeliveryDisputeStatus = 'open' | 'resolved'

/**
 * Información pública de una entrega reciente.
 *
 * IMPORTANTE:
 * Esta información proviene de recent_returned_objects.
 * No contiene:
 * - señas privadas
 * - observaciones
 * - handover_note
 * - nombre de quien recibió el objeto
 */
export interface RecentReturnedObject {
  objectId: string
  title: string
  description: string
  color: string | null
  brand: string | null
  model: string | null

  categoryId: string
  categoryName: string
  isSensitive: boolean

  locationId: string | null
  foundLocation: string
  currentLocation: string
  campus: string
  building: string

  eventDate: Date
  returnedAt: Date

  disputeDeadline: Date
  canDispute: boolean
}

/**
 * Disputa registrada por un usuario.
 */
export interface DeliveryDispute {
  disputeId: number
  objectId: string
  openedBy: string
  reason: string
  status: DeliveryDisputeStatus
  openedAt: Date

  resolvedAt: Date | null
  resolvedBy: string | null
  resolutionNote: string | null
}

/**
 * Obtiene las entregas que pueden mostrarse a los usuarios.
 *
 * La propia vista de Supabase limita los resultados a objetos
 * entregados durante las últimas 48 horas.
 */
export async function getRecentReturnedObjects(): Promise<
  RecentReturnedObject[]
> {
  console.log('[ITEMS] Cargando entregas recientes...')

  const { data, error } = await supabase
    .from('recent_returned_objects')
    .select(`
      object_id,
      title,
      description,
      color,
      brand,
      model,
      category_id,
      category_label,
      is_sensitive,
      location_id,
      found_location,
      current_location,
      campus,
      building,
      event_date,
      concluded_at,
      dispute_deadline,
      can_dispute
    `)
    .order('concluded_at', {
      ascending: false,
    })

  if (error) {
    console.error(
      '[ITEMS] Error cargando entregas recientes:',
      error,
    )

    throw new Error(
      'No se pudieron cargar las entregas recientes.',
    )
  }

  return (data ?? [])
    .filter(
      (item) =>
        item.object_id !== null &&
        item.title !== null &&
        item.event_date !== null &&
        item.concluded_at !== null &&
        item.dispute_deadline !== null,
    )
    .map((item) => ({
      objectId: String(item.object_id),

      title: item.title ?? 'Sin nombre',
      description: item.description ?? '',

      color: item.color,
      brand: item.brand,
      model: item.model,

      categoryId:
        item.category_id !== null
          ? String(item.category_id)
          : '',

      categoryName:
        item.category_label ?? 'Sin categoría',

      isSensitive:
        item.is_sensitive ?? false,

      locationId:
        item.location_id !== null
          ? String(item.location_id)
          : null,

      foundLocation: item.found_location ?? '',
      currentLocation: item.current_location ?? '',

      campus:
        item.campus ?? 'Sin campus',

      building:
        item.building ?? 'Sin ubicación',

      eventDate:
        new Date(item.event_date as string),

      returnedAt:
        new Date(item.concluded_at as string),

      disputeDeadline:
        new Date(item.dispute_deadline as string),

      canDispute:
        item.can_dispute ?? false,
    }))
}

/**
 * Abre una disputa sobre una entrega.
 *
 * La validación real de las 48 horas ocurre también en PostgreSQL.
 * Por lo tanto, no depende solamente de lo que muestre la interfaz.
 */
export async function openDeliveryDispute(
  objectId: string,
  reason: string,
): Promise<number> {
  const trimmedReason = reason.trim()

  if (trimmedReason.length < 10 || trimmedReason.length > 500) {
    throw new Error(
      'Explica el motivo de la disputa con al menos 10 caracteres.',
    )
  }

  console.log(
    '[ITEMS] Abriendo disputa de entrega:',
    objectId,
  )

  const { data, error } = await supabase.rpc(
    'open_delivery_dispute',
    {
      p_object_id: objectId,
      p_reason: trimmedReason,
    },
  )

  if (error) {
    console.error(
      '[ITEMS] Error abriendo disputa:',
      error,
    )

    throw new Error(
      `No se pudo abrir la disputa: ${error.message}`,
    )
  }

  return data
}

/**
 * Obtiene las disputas visibles para el usuario actual.
 *
 * RLS se encarga de que:
 * - un miembro vea únicamente las suyas;
 * - operador/admin pueda ver todas.
 */
export async function getDeliveryDisputes(): Promise<
  DeliveryDispute[]
> {
  console.log('[ITEMS] Cargando disputas...')

  const { data, error } = await supabase
    .from('delivery_disputes')
    .select(`
      dispute_id,
      object_id,
      opened_by,
      reason,
      status,
      opened_at,
      resolved_at,
      resolved_by,
      resolution_note
    `)
    .order('opened_at', {
      ascending: false,
    })

  if (error) {
    console.error(
      '[ITEMS] Error cargando disputas:',
      error,
    )

    throw new Error(
      'No se pudieron cargar las disputas.',
    )
  }

  return (data ?? []).map((item) => ({
    disputeId: item.dispute_id,

    objectId: item.object_id,
    openedBy: item.opened_by,

    reason: item.reason,

    status:
      item.status as DeliveryDisputeStatus,

    openedAt:
      new Date(item.opened_at),

    resolvedAt:
      item.resolved_at
        ? new Date(item.resolved_at)
        : null,

    resolvedBy:
      item.resolved_by ?? null,

    resolutionNote:
      item.resolution_note ?? null,
  }))
}

/**
 * Resuelve una disputa después de la revisión presencial.
 *
 * Solo operador/admin puede ejecutar esta función.
 */
export async function resolveDeliveryDispute(
  disputeId: number,
  resolutionNote: string,
): Promise<void> {
  const trimmedNote = resolutionNote.trim()

  if (trimmedNote.length < 10 || trimmedNote.length > 1000) {
    throw new Error(
      'Describe la resolución con al menos 10 caracteres.',
    )
  }

  console.log(
    '[ITEMS] Resolviendo disputa:',
    disputeId,
  )

  const { error } = await supabase.rpc(
    'resolve_delivery_dispute',
    {
      p_dispute_id: disputeId,
      p_resolution_note: trimmedNote,
    },
  )

  if (error) {
    console.error(
      '[ITEMS] Error resolviendo disputa:',
      error,
    )

    throw new Error(
      `No se pudo resolver la disputa: ${error.message}`,
    )
  }
}