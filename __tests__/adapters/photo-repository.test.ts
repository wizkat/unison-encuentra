import { createSupabaseMock } from '../helpers/supabase-mock'

const mock = createSupabaseMock()

// Storage no está en el doble genérico: lo agregamos aquí.
const mockBucket = {
  upload: jest.fn(),
  createSignedUrls: jest.fn(),
}
const mockStorage = { from: jest.fn(() => mockBucket) }

jest.mock('@/adapters/supabase/client', () => ({
  get supabase() {
    return { ...mock.supabase, storage: mockStorage }
  },
}))

let mockUuidSeq = 0
jest.mock('expo-crypto', () => ({
  randomUUID: () => `uuid-${++mockUuidSeq}`,
}))

import {
  MAX_PHOTOS_PER_OBJECT,
  listObjectPhotos,
  uploadObjectPhoto,
  uploadObjectPhotos,
  type PreparedPhoto,
} from '@/adapters/supabase/photo-repository'

const OBJECT_ID = '11111111-1111-1111-1111-111111111111'

const photo = (n: number): PreparedPhoto => ({
  // "aGVsbG8=" es "hello" en base64: basta con que decode() funcione.
  base64: 'aGVsbG8=',
  width: 1200,
  height: 800 + n,
})

/** Filas insertadas en object_photos, en orden. */
function insertedRows() {
  return mock.supabase.from.mock.results
    .map((result) => result.value as Record<string, jest.Mock>)
    .flatMap((builder) => builder.insert?.mock.calls.map((call) => call[0]) ?? [])
}

beforeEach(() => {
  jest.clearAllMocks()
  mockUuidSeq = 0
  jest.spyOn(console, 'log').mockImplementation(() => {})
  jest.spyOn(console, 'error').mockImplementation(() => {})

  mock.supabase.auth.getUser.mockResolvedValue({ data: { user: { id: 'user-1' } }, error: null })
  mockBucket.upload.mockResolvedValue({ error: null })
  mock.respondWith({})
})

describe('MAX_PHOTOS_PER_OBJECT', () => {
  it('coincide con el límite del trigger enforce_photo_limit', () => {
    expect(MAX_PHOTOS_PER_OBJECT).toBe(5)
  })
})

describe('uploadObjectPhoto', () => {
  it('sube al bucket bajo {objectId}/ y registra la fila con sort_order', async () => {
    await uploadObjectPhoto(OBJECT_ID, photo(1), 3)

    expect(mockStorage.from).toHaveBeenCalledWith('object-photos')
    expect(mockBucket.upload).toHaveBeenCalledWith(
      `${OBJECT_ID}/uuid-1.jpg`,
      expect.any(ArrayBuffer),
      { contentType: 'image/jpeg' },
    )
    expect(mock.supabase.from).toHaveBeenCalledWith('object_photos')
    expect(insertedRows()).toEqual([
      {
        object_id: OBJECT_ID,
        storage_path: `${OBJECT_ID}/uuid-1.jpg`,
        width: 1200,
        height: 801,
        sort_order: 3,
        uploaded_by: 'user-1',
      },
    ])
  })

  it('usa sort_order 0 por defecto', async () => {
    await uploadObjectPhoto(OBJECT_ID, photo(1))
    expect(insertedRows()[0].sort_order).toBe(0)
  })

  it('no registra la fila si falla la subida a Storage', async () => {
    mockBucket.upload.mockResolvedValue({ error: { message: 'too big' } })

    await expect(uploadObjectPhoto(OBJECT_ID, photo(1))).rejects.toThrow(
      'No se pudo subir la foto: too big',
    )
    expect(mock.supabase.from).not.toHaveBeenCalled()
  })

  it('exige sesión iniciada', async () => {
    mock.supabase.auth.getUser.mockResolvedValue({ data: { user: null }, error: null })

    await expect(uploadObjectPhoto(OBJECT_ID, photo(1))).rejects.toThrow(
      'Debes iniciar sesión para continuar.',
    )
    expect(mockBucket.upload).not.toHaveBeenCalled()
  })
})

describe('uploadObjectPhotos', () => {
  it('sube todas las fotos en orden con sort_order 0..n-1', async () => {
    const result = await uploadObjectPhotos(OBJECT_ID, [photo(1), photo(2), photo(3)])

    expect(result).toEqual({ uploaded: 3, failed: 0 })
    expect(mockBucket.upload).toHaveBeenCalledTimes(3)
    expect(insertedRows().map((row) => [row.sort_order, row.height])).toEqual([
      [0, 801],
      [1, 802],
      [2, 803],
    ])
  })

  it('si una foto falla, sigue con las demás y la cuenta como fallida', async () => {
    mockBucket.upload
      .mockResolvedValueOnce({ error: null })
      .mockResolvedValueOnce({ error: { message: 'network' } })
      .mockResolvedValueOnce({ error: null })

    const result = await uploadObjectPhotos(OBJECT_ID, [photo(1), photo(2), photo(3)])

    expect(result).toEqual({ uploaded: 2, failed: 1 })
    // La fallida conserva su lugar: la tercera sigue siendo sort_order 2.
    expect(insertedRows().map((row) => row.sort_order)).toEqual([0, 2])
  })

  it('una lista vacía no toca Supabase', async () => {
    await expect(uploadObjectPhotos(OBJECT_ID, [])).resolves.toEqual({ uploaded: 0, failed: 0 })
    expect(mockBucket.upload).not.toHaveBeenCalled()
  })
})

describe('listObjectPhotos', () => {
  const rows = [
    { photo_id: 'p1', storage_path: `${OBJECT_ID}/a.jpg`, width: 10, height: 20, sort_order: 0 },
    { photo_id: 'p2', storage_path: `${OBJECT_ID}/b.jpg`, width: 30, height: 40, sort_order: 1 },
  ]

  it('devuelve todas las fotos ordenadas con su URL firmada', async () => {
    mock.respondWith({ data: rows })
    mockBucket.createSignedUrls.mockResolvedValue({
      data: [
        { path: `${OBJECT_ID}/a.jpg`, signedUrl: 'https://signed/a' },
        { path: `${OBJECT_ID}/b.jpg`, signedUrl: 'https://signed/b' },
      ],
      error: null,
    })

    await expect(listObjectPhotos(OBJECT_ID, true)).resolves.toEqual([
      { photoId: 'p1', url: 'https://signed/a', width: 10, height: 20 },
      { photoId: 'p2', url: 'https://signed/b', width: 30, height: 40 },
    ])
    expect(mock.supabase.from).toHaveBeenCalledWith('object_photos')
    expect(mock.lastCalls()).toContainEqual({ method: 'order', args: ['sort_order'] })
    expect(mockBucket.createSignedUrls).toHaveBeenCalledWith(
      [`${OBJECT_ID}/a.jpg`, `${OBJECT_ID}/b.jpg`],
      3600,
    )
  })

  it('sin permisos de gestión consulta la vista pública', async () => {
    mock.respondWith({ data: [] })

    await expect(listObjectPhotos(OBJECT_ID, false)).resolves.toEqual([])
    expect(mock.supabase.from).toHaveBeenCalledWith('object_photos_public')
    expect(mockBucket.createSignedUrls).not.toHaveBeenCalled()
  })

  it('omite las fotos que no se pudieron firmar', async () => {
    mock.respondWith({ data: rows })
    mockBucket.createSignedUrls.mockResolvedValue({
      data: [{ path: `${OBJECT_ID}/b.jpg`, signedUrl: 'https://signed/b' }],
      error: null,
    })

    const result = await listObjectPhotos(OBJECT_ID, true)
    expect(result.map((p) => p.photoId)).toEqual(['p2'])
  })
})
