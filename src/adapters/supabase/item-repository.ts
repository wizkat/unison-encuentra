import { supabase } from './client'
import type { Database } from './database.types'

type ObjectInsert =
  Database['public']['Tables']['objects']['Insert']

type ObjectStatus =
  Database['public']['Enums']['object_status']

type ReportType =
  Database['public']['Enums']['report_type']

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

export interface CreateLostObjectInput {
  title: string
  description: string
  categoryId: string
  locationId: string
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

export interface DashboardObject {
  objectId: string
  title: string
  description: string
  color: string | null
  brand: string | null
  model: string | null

  categoryId: string
  categoryName: string

  locationId: string
  campus: string
  building: string
  floor: string | null
  room: string | null

  reportType: ReportType
  status: ObjectStatus

  eventDate: Date
  createdAt: Date

  isMine: boolean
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
 * categoría, campus, edificio, tipo y estado del reporte.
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
      campus,
      building,
      report_type,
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
        item.report_type !== null &&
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
          : '',

      campus:
        item.campus ?? 'Sin campus',

      building:
        item.building ?? 'Sin ubicación',

      floor: null,
      room: null,

      reportType: item.report_type as ReportType,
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
      campus,
      building,
      report_type,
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
    !data.report_type ||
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
        : '',

    campus: data.campus ?? 'Sin campus',
    building:
      data.building ?? 'Sin ubicación',

    floor: null,
    room: null,

    reportType: data.report_type,
    status: data.status,

    eventDate: new Date(data.event_date),
    createdAt: new Date(data.created_at),

    isMine: data.is_mine ?? false,
  }
}

/**
 * Registra un nuevo reporte de objeto perdido.
 */
export async function createLostObject(
  input: CreateLostObjectInput,
): Promise<CreatedObject> {
  // ----------------------------------------------------------
  // 1. Validaciones
  // ----------------------------------------------------------

  const title = input.title.trim()
  const description = input.description.trim()

  if (!title) {
    throw new Error(
      'El nombre del objeto es obligatorio.',
    )
  }

  if (!description) {
    throw new Error(
      'La descripción del objeto es obligatoria.',
    )
  }

  if (!input.categoryId) {
    throw new Error(
      'Debes seleccionar una categoría.',
    )
  }

  if (!input.locationId) {
    throw new Error(
      'Debes seleccionar una ubicación.',
    )
  }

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
    report_type: 'lost',

    title,
    description,

    color: input.color?.trim() || null,
    brand: input.brand?.trim() || null,
    model: input.model?.trim() || null,
    observations:
      input.observations?.trim() || null,

    category_id: Number(input.categoryId),
    location_id: Number(input.locationId),

    reported_by: user.id,

    event_date: input.eventDate.toISOString(),
  }

  console.log(
    '[ITEMS] Registrando objeto perdido...',
  )

  // ----------------------------------------------------------
  // 4. Insertar en Supabase
  // ----------------------------------------------------------

  const { data, error } = await supabase
    .from('objects')
    .insert(objectToInsert)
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