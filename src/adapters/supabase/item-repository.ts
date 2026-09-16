import { supabase } from './client'
import type { Database } from './database.types'
type ObjectInsert =
  Database['public']['Tables']['objects']['Insert']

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

export async function getCategories(): Promise<CategoryOption[]> {
  const { data, error } = await supabase
    .from('categories')
    .select('category_id, label, description')
    .eq('is_active', true)
    .order('label')

  if (error) {
    console.error('[ITEMS] Error cargando categorías:', error)
    throw new Error('No se pudieron cargar las categorías.')
  }

  console.log('[ITEMS] Categorías recibidas:', data)

  return (data ?? []).map((category: any) => ({
    categoryId: String(category.category_id),
    categoryName: category.label,
    description: category.description,
  }))
}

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
    console.error('[ITEMS] Error cargando ubicaciones:', error)
    throw new Error('No se pudieron cargar las ubicaciones.')
  }

  console.log('[ITEMS] Ubicaciones recibidas:', data)

  return (data ?? []).map((location: any) => ({
    locationId: String(location.location_id),
    campus: location.campus,
    building: location.building,
    floor: location.floor,
    room: location.room,
    description: location.description,
  }))
}

export async function createLostObject(
  input: CreateLostObjectInput,
): Promise<CreatedObject> {
  // ----------------------------------------------------------
  // 1. Validaciones
  // ----------------------------------------------------------

  const title = input.title.trim()
  const description = input.description.trim()

  if (!title) {
    throw new Error('El nombre del objeto es obligatorio.')
  }

  if (!description) {
    throw new Error('La descripción del objeto es obligatoria.')
  }

  if (!input.categoryId) {
    throw new Error('Debes seleccionar una categoría.')
  }

  if (!input.locationId) {
    throw new Error('Debes seleccionar una ubicación.')
  }

  if (!(input.eventDate instanceof Date)) {
    throw new Error('La fecha del objeto no es válida.')
  }

  if (Number.isNaN(input.eventDate.getTime())) {
    throw new Error('La fecha del objeto no es válida.')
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
  observations: input.observations?.trim() || null,

  category_id: Number(input.categoryId),
  location_id: Number(input.locationId),

  reported_by: user.id,

  event_date: input.eventDate.toISOString(),
}

  console.log('[ITEMS] Registrando objeto perdido...')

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