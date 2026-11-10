import { decode } from 'base64-arraybuffer'
import * as Crypto from 'expo-crypto'

import { supabase } from './client'
import type { Database } from './database.types'

type ObjectPhotoInsert =
  Database['public']['Tables']['object_photos']['Insert']

const BUCKET = 'object-photos'
const SIGNED_URL_TTL_SECONDS = 60 * 60

/** Debe coincidir con enforce_photo_limit() en 000012_object_photos.sql. */
export const MAX_PHOTOS_PER_OBJECT = 5

export interface PreparedPhoto {
  base64: string
  width: number
  height: number
}

export interface ObjectPhoto {
  photoId: string
  url: string
  width: number
  height: number
}

/**
 * Sube una foto ya redimensionada/comprimida (ver RegisterObjectForm) al
 * bucket privado y registra la fila en object_photos. El objeto ya
 * debe existir: el path de Storage empieza con su object_id porque
 * las políticas de Storage dependen de eso.
 */
export async function uploadObjectPhoto(
  objectId: string,
  photo: PreparedPhoto,
  sortOrder = 0,
): Promise<void> {
  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser()

  if (userError) {
    console.error('[PHOTOS] Error obteniendo usuario:', userError)
    throw new Error('No fue posible verificar al usuario autenticado.')
  }

  if (!user) {
    throw new Error('Debes iniciar sesión para continuar.')
  }

  const storagePath = `${objectId}/${Crypto.randomUUID()}.jpg`

  console.log('[PHOTOS] Subiendo foto:', storagePath)

  const { error: uploadError } = await supabase.storage
    .from(BUCKET)
    .upload(storagePath, decode(photo.base64), {
      contentType: 'image/jpeg',
    })

  if (uploadError) {
    console.error('[PHOTOS] Error subiendo la foto:', uploadError)
    throw new Error(`No se pudo subir la foto: ${uploadError.message}`)
  }

  const photoToInsert: ObjectPhotoInsert = {
    object_id: objectId,
    storage_path: storagePath,
    width: photo.width,
    height: photo.height,
    sort_order: sortOrder,
    uploaded_by: user.id,
  }

  const { error: insertError } = await supabase
    .from('object_photos')
    .insert(photoToInsert)

  if (insertError) {
    console.error('[PHOTOS] Error registrando la foto:', insertError)

    // La foto ya quedó en Storage; sin la fila queda huérfana pero
    // no rompe nada — se puede limpiar o reintentar después.
    throw new Error(`No se pudo registrar la foto: ${insertError.message}`)
  }
}

/**
 * Sube varias fotos en orden, una por una (para respetar el límite
 * del trigger y conservar sort_order). Devuelve cuántas fallaron;
 * una falla no detiene las demás.
 */
export async function uploadObjectPhotos(
  objectId: string,
  photos: PreparedPhoto[],
): Promise<{ uploaded: number; failed: number }> {
  let uploaded = 0
  let failed = 0

  for (const [index, photo] of photos.entries()) {
    try {
      await uploadObjectPhoto(objectId, photo, index)
      uploaded++
    } catch (error) {
      console.error(`[PHOTOS] Falló la foto ${index + 1}:`, error)
      failed++
    }
  }

  return { uploaded, failed }
}

/**
 * Fotos de un objeto con URL firmada lista para mostrar. `full`
 * decide la tabla: quien puede gestionar el objeto ve todas sus
 * fotos (incluidas las de categorías sensibles); cualquier otro ve
 * solo la proyección ya redactada.
 */
export async function listObjectPhotos(
  objectId: string,
  full: boolean,
): Promise<ObjectPhoto[]> {
  const { data, error } = full
    ? await supabase
        .from('object_photos')
        .select('photo_id, storage_path, width, height, sort_order')
        .eq('object_id', objectId)
        .is('purged_at', null)
        .order('sort_order')
    : await supabase
        .from('object_photos_public')
        .select('photo_id, storage_path, width, height, sort_order')
        .eq('object_id', objectId)
        .order('sort_order')

  if (error) {
    console.error('[PHOTOS] Error cargando fotos:', error)
    throw new Error('No se pudieron cargar las fotos de este objeto.')
  }

  const rows = (data ?? []).filter(
    (row) =>
      row.photo_id !== null &&
      row.storage_path !== null &&
      row.width !== null &&
      row.height !== null,
  )

  if (rows.length === 0) {
    return []
  }

  const paths = rows.map((row) => row.storage_path as string)

  const { data: signed, error: signError } = await supabase.storage
    .from(BUCKET)
    .createSignedUrls(paths, SIGNED_URL_TTL_SECONDS)

  if (signError) {
    console.error('[PHOTOS] Error firmando URLs:', signError)
    throw new Error('No se pudieron cargar las fotos de este objeto.')
  }

  const urlByPath = new Map(
    (signed ?? []).map((entry) => [entry.path, entry.signedUrl]),
  )

  return rows
    .map((row) => ({
      photoId: row.photo_id as string,
      url: urlByPath.get(row.storage_path as string) ?? null,
      width: row.width as number,
      height: row.height as number,
    }))
    .filter((photo): photo is ObjectPhoto => photo.url !== null)
}
