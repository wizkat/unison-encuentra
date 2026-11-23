import { createSupabaseMock } from '../helpers/supabase-mock'

const mock = createSupabaseMock()
// Getter: jest.mock se eleva sobre la declaración de `mock`, así que
// el cliente se resuelve de forma perezosa en cada acceso.
jest.mock('@/adapters/supabase/client', () => ({
  get supabase() {
    return mock.supabase
  },
}))

import {
  createFoundObject,
  getCategories,
  getDeliveryDisputes,
  getFullObjectById,
  getLocations,
  getObjectById,
  getObjects,
  getRecentReturnedObjects,
  getReturnedObjects,
  markObjectReturned,
  openDeliveryDispute,
  registerOwnershipVerification,
  resolveDeliveryDispute,
  updateObject,
  type CreateObjectInput,
} from '@/adapters/supabase/item-repository'

beforeEach(() => {
  jest.clearAllMocks()
  jest.spyOn(console, 'log').mockImplementation(() => {})
  jest.spyOn(console, 'error').mockImplementation(() => {})
})

const validInput: CreateObjectInput = {
  title: '  Mochila negra  ',
  description: '  Con laptop  ',
  categoryId: '3',
  foundLocation: '  Biblioteca Central, planta baja  ',
  currentLocation: 'Oficina de objetos perdidos',
  eventDate: new Date('2026-10-01T10:00:00Z'),
  color: '  ',
  brand: ' Jansport ',
}

describe('catálogos', () => {
  it('getCategories convierte ids a string y renombra campos', async () => {
    mock.respondWith({ data: [{ category_id: 3, label: 'Mochilas', description: null }] })

    await expect(getCategories()).resolves.toEqual([
      { categoryId: '3', categoryName: 'Mochilas', description: null },
    ])
    expect(mock.lastCalls()).toContainEqual({ method: 'eq', args: ['is_active', true] })
  })

  it('getCategories lanza error si Supabase falla', async () => {
    mock.respondWith({ error: { message: 'x' } })
    await expect(getCategories()).rejects.toThrow('No se pudieron cargar las categorías.')
  })

  it('getLocations mapea ubicaciones activas', async () => {
    mock.respondWith({
      data: [{ location_id: 7, campus: 'Hermosillo', building: '5K', floor: '1', room: '101', description: null }],
    })

    await expect(getLocations()).resolves.toEqual([
      { locationId: '7', campus: 'Hermosillo', building: '5K', floor: '1', room: '101', description: null },
    ])
  })

  it('getLocations lanza error si Supabase falla', async () => {
    mock.respondWith({ error: { message: 'x' } })
    await expect(getLocations()).rejects.toThrow('No se pudieron cargar las ubicaciones.')
  })
})

describe('getObjects', () => {
  const row = {
    object_id: 10,
    title: 'Mochila',
    description: null,
    color: null,
    brand: null,
    model: null,
    category_id: null,
    category_label: null,
    location_id: null,
    campus: null,
    building: null,
    status: 'available',
    event_date: '2026-10-01T10:00:00Z',
    created_at: '2026-10-01T12:00:00Z',
    is_mine: null,
  }

  it('aplica valores por defecto a campos nulos', async () => {
    mock.respondWith({ data: [row] })
    const [item] = await getObjects()

    expect(item).toMatchObject({
      objectId: '10',
      description: '',
      categoryId: '',
      categoryName: 'Sin categoría',
      locationId: null,
      foundLocation: '',
      currentLocation: '',
      campus: 'Sin campus',
      building: 'Sin ubicación',
      isMine: false,
    })
    expect(item.eventDate).toEqual(new Date('2026-10-01T10:00:00Z'))
    expect(item.createdAt).toEqual(new Date('2026-10-01T12:00:00Z'))
  })

  it.each(['object_id', 'title', 'status', 'event_date', 'created_at'])(
    'descarta filas con %s nulo',
    async (field) => {
      mock.respondWith({ data: [{ ...row, [field]: null }] })
      await expect(getObjects()).resolves.toEqual([])
    },
  )

  it('lanza error si Supabase falla', async () => {
    mock.respondWith({ error: { message: 'x' } })
    await expect(getObjects()).rejects.toThrow('No se pudieron cargar los reportes.')
  })
})

describe('getObjectById', () => {
  it('devuelve null si no existe', async () => {
    mock.respondWith({ data: null })
    await expect(getObjectById('404')).resolves.toBeNull()
    expect(mock.lastCalls()).toContainEqual({ method: 'eq', args: ['object_id', '404'] })
  })

  it('devuelve null si faltan campos obligatorios', async () => {
    mock.respondWith({ data: { object_id: '1', title: null } })
    await expect(getObjectById('1')).resolves.toBeNull()
  })

  it('mapea el objeto encontrado', async () => {
    mock.respondWith({
      data: {
        object_id: '1',
        title: 'Llaves',
        description: 'Llavero azul',
        color: 'azul',
        brand: null,
        model: null,
        category_id: 4,
        category_label: 'Llaves',
        location_id: 2,
        campus: 'Hermosillo',
        building: '3K',
        status: 'available',
        event_date: '2026-10-10T10:00:00Z',
        created_at: '2026-10-10T11:00:00Z',
        is_mine: true,
      },
    })
    await expect(getObjectById('1')).resolves.toMatchObject({
      objectId: '1',
      categoryId: '4',
      locationId: '2',
      building: '3K',
      isMine: true,
    })
  })

  it('lanza error si Supabase falla', async () => {
    mock.respondWith({ error: { message: 'x' } })
    await expect(getObjectById('1')).rejects.toThrow('No se pudo cargar el objeto.')
  })
})

describe('getFullObjectById', () => {
  it('devuelve null si no existe', async () => {
    mock.respondWith({ data: null })
    await expect(getFullObjectById('1')).resolves.toBeNull()
  })

  it('incluye observaciones y convierte ids a string', async () => {
    mock.respondWith({
      data: {
        object_id: '1',
        title: 'Llaves',
        description: 'Llavero azul',
        color: null,
        brand: null,
        model: null,
        observations: 'Tiene una etiqueta con iniciales',
        category_id: 4,
        location_id: 2,
        event_date: '2026-10-10T10:00:00Z',
        status: 'available',
      },
    })
    await expect(getFullObjectById('1')).resolves.toEqual({
      objectId: '1',
      title: 'Llaves',
      description: 'Llavero azul',
      color: null,
      brand: null,
      model: null,
      observations: 'Tiene una etiqueta con iniciales',
      categoryId: '4',
      locationId: '2',
      foundLocation: '',
      currentLocation: '',
      eventDate: new Date('2026-10-10T10:00:00Z'),
      status: 'available',
    })
  })
})

describe('getReturnedObjects', () => {
  const returnedRow = {
    object_id: '1',
    title: 'Llaves',
    description: null,
    color: null,
    brand: null,
    model: null,
    category_label: null,
    campus: null,
    building: null,
    event_date: '2026-10-10T10:00:00Z',
    concluded_at: '2026-10-12T10:00:00Z',
    returned_to: 'Ana López',
    handover_note: 'Verificado con credencial',
  }

  it('pagina de 12 en 12 y devuelve el total', async () => {
    mock.respondWith({ data: [returnedRow], count: 30 })
    const page = await getReturnedObjects(3)

    expect(page.total).toBe(30)
    expect(page.items[0]).toMatchObject({ returnedTo: 'Ana López', categoryName: 'Sin categoría' })
    expect(mock.lastCalls()).toContainEqual({ method: 'range', args: [24, 35] })
  })

  it('páginas menores a 1 se tratan como la primera', async () => {
    mock.respondWith({ data: [] })
    await getReturnedObjects(0)
    expect(mock.lastCalls()).toContainEqual({ method: 'range', args: [0, 11] })
  })

  it('sin filtros no agrega condiciones', async () => {
    mock.respondWith({ data: [] })
    await getReturnedObjects(1, { object: '   ' })
    const methods = mock.lastCalls().map((c) => c.method)
    expect(methods).not.toContain('ilike')
    expect(methods).not.toContain('or')
  })

  it('aplica filtros de objeto, ubicación y receptor', async () => {
    mock.respondWith({ data: [] })
    await getReturnedObjects(1, { object: ' llaves ', location: '5K', returnedTo: 'Ana' })

    const calls = mock.lastCalls()
    expect(calls).toContainEqual({ method: 'ilike', args: ['title', '%llaves%'] })
    expect(calls).toContainEqual({
      method: 'or',
      args: ['found_location.ilike.%5K%,current_location.ilike.%5K%,building.ilike.%5K%,campus.ilike.%5K%'],
    })
    expect(calls).toContainEqual({ method: 'ilike', args: ['returned_to', '%Ana%'] })
  })

  it('el filtro de fecha acota el rango a ese día', async () => {
    mock.respondWith({ data: [] })
    await getReturnedObjects(1, { returnedDate: '2026-10-12' })

    const calls = mock.lastCalls()
    expect(calls).toContainEqual({ method: 'gte', args: ['concluded_at', '2026-10-12T00:00:00'] })
    const lt = calls.find((c) => c.method === 'lt')
    const expectedEnd = new Date('2026-10-12T00:00:00')
    expectedEnd.setDate(expectedEnd.getDate() + 1)
    expect(lt?.args).toEqual(['concluded_at', expectedEnd.toISOString()])
  })

  it('descarta filas sin datos de entrega', async () => {
    mock.respondWith({ data: [{ ...returnedRow, returned_to: null }], count: 1 })
    await expect(getReturnedObjects()).resolves.toEqual({ items: [], total: 1 })
  })

  it('lanza error si Supabase falla', async () => {
    mock.respondWith({ error: { message: 'x' } })
    await expect(getReturnedObjects()).rejects.toThrow('No se pudieron cargar los objetos entregados.')
  })
})

describe('createFoundObject', () => {
  beforeEach(() => {
    mock.supabase.auth.getUser.mockResolvedValue({ data: { user: { id: 'u-1' } }, error: null })
  })

  it.each([
    ['título vacío', { title: '   ' }, 'El nombre del objeto es obligatorio.'],
    ['descripción vacía', { description: '' }, 'La descripción del objeto es obligatoria.'],
    ['sin categoría', { categoryId: '' }, 'Debes seleccionar una categoría.'],
    ['sin lugar de hallazgo', { foundLocation: '   ' }, 'El lugar donde se encontró el objeto es obligatorio.'],
    ['sin ubicación actual', { currentLocation: '' }, 'La ubicación actual del objeto es obligatoria.'],
    ['observaciones solo con símbolos', { observations: '!!!!!!!!!!!!' }, 'Las observaciones deben contener al menos una letra o un número'],
    ['fecha inválida', { eventDate: new Date('no-es-fecha') }, 'La fecha del objeto no es válida.'],
  ])('valida %s', async (_caso, override, message) => {
    await expect(createFoundObject({ ...validInput, ...override })).rejects.toThrow(message)
    expect(mock.supabase.from).not.toHaveBeenCalled()
  })

  it('exige usuario autenticado', async () => {
    mock.supabase.auth.getUser.mockResolvedValue({ data: { user: null }, error: null })
    await expect(createFoundObject(validInput)).rejects.toThrow(
      'Debes iniciar sesión para registrar un objeto.',
    )
  })

  it('reporta error al verificar el usuario', async () => {
    mock.supabase.auth.getUser.mockResolvedValue({ data: { user: null }, error: { message: 'jwt' } })
    await expect(createFoundObject(validInput)).rejects.toThrow(
      'No fue posible verificar al usuario autenticado.',
    )
  })

  it('inserta datos recortados, opcionales vacíos como null e ids numéricos', async () => {
    mock.respondWith({ data: { object_id: 99, title: 'Mochila negra' } })

    await expect(createFoundObject(validInput)).resolves.toEqual({
      objectId: '99',
      title: 'Mochila negra',
    })

    const insert = mock.lastCalls().find((c) => c.method === 'insert')
    expect(insert?.args[0]).toEqual({
      title: 'Mochila negra',
      description: 'Con laptop',
      color: null,
      brand: 'Jansport',
      model: null,
      observations: null,
      category_id: 3,
      location_id: null,
      found_location: 'Biblioteca Central, planta baja',
      current_location: 'Oficina de objetos perdidos',
      reported_by: 'u-1',
      event_date: '2026-10-01T10:00:00.000Z',
    })
  })

  it('propaga el error de inserción', async () => {
    mock.respondWith({ error: { message: 'violates check' } })
    await expect(createFoundObject(validInput)).rejects.toThrow(
      'No se pudo registrar el objeto: violates check',
    )
  })
})

describe('updateObject', () => {
  it('valida antes de llamar a Supabase', async () => {
    await expect(updateObject('1', { ...validInput, title: '' })).rejects.toThrow(
      'El nombre del objeto es obligatorio.',
    )
    expect(mock.supabase.from).not.toHaveBeenCalled()
  })

  it('actualiza el objeto indicado sin tocar el estado', async () => {
    mock.respondWith({})
    await updateObject('15', validInput)

    const update = mock.lastCalls().find((c) => c.method === 'update')
    expect(update?.args[0]).not.toHaveProperty('status')
    expect(update?.args[0]).toMatchObject({
      title: 'Mochila negra',
      category_id: 3,
      found_location: 'Biblioteca Central, planta baja',
      current_location: 'Oficina de objetos perdidos',
    })
    expect(mock.lastCalls()).toContainEqual({ method: 'eq', args: ['object_id', '15'] })
  })

  it('propaga el error de Supabase', async () => {
    mock.respondWith({ error: { message: 'rls' } })
    await expect(updateObject('15', validInput)).rejects.toThrow('No se pudo actualizar el objeto: rls')
  })
})

describe('markObjectReturned', () => {
  it('exige destinatario de al menos 3 caracteres', async () => {
    await expect(markObjectReturned('1', ' ab ', 'Verificado con credencial')).rejects.toThrow(
      'Especifica a quién se le entregó el objeto.',
    )
  })

  it('exige nota de al menos 10 caracteres', async () => {
    await expect(markObjectReturned('1', 'Ana López', 'corta')).rejects.toThrow(
      'Describe cómo se verificó (mínimo 10 caracteres).',
    )
  })

  it('llama al RPC con valores recortados', async () => {
    mock.supabase.rpc.mockResolvedValue({ data: null, error: null })
    await markObjectReturned('1', '  Ana López ', '  Verificado con credencial  ')

    expect(mock.supabase.rpc).toHaveBeenCalledWith('mark_object_returned', {
      p_object_id: '1',
      p_recipient: 'Ana López',
      p_note: 'Verificado con credencial',
    })
  })

  it('propaga el error del RPC', async () => {
    mock.supabase.rpc.mockResolvedValue({ data: null, error: { message: 'ya entregado' } })
    await expect(markObjectReturned('1', 'Ana López', 'Verificado con credencial')).rejects.toThrow(
      'No se pudo registrar la entrega: ya entregado',
    )
  })
})

describe('registerOwnershipVerification', () => {
  it('valida reclamante y respuesta', async () => {
    await expect(registerOwnershipVerification('1', 'ab', 'respuesta larga', 'passed')).rejects.toThrow(
      'Especifica quién está reclamando el objeto.',
    )
    await expect(registerOwnershipVerification('1', 'Ana López', 'corta', 'failed')).rejects.toThrow(
      'Describe lo que indicó la persona con al menos 10 caracteres.',
    )
    expect(mock.supabase.rpc).not.toHaveBeenCalled()
  })

  it('devuelve el id generado por el RPC', async () => {
    mock.supabase.rpc.mockResolvedValue({ data: 123, error: null })
    await expect(
      registerOwnershipVerification('1', 'Ana López', 'Tiene un llavero rojo', 'failed'),
    ).resolves.toBe(123)

    expect(mock.supabase.rpc).toHaveBeenCalledWith('register_ownership_verification', {
      p_object_id: '1',
      p_claimant: 'Ana López',
      p_claimant_answer: 'Tiene un llavero rojo',
      p_result: 'failed',
    })
  })
})

describe('disputas de entrega', () => {
  it('getRecentReturnedObjects mapea fechas y valores por defecto', async () => {
    mock.respondWith({
      data: [
        {
          object_id: 5,
          title: 'Celular',
          description: null,
          color: null,
          brand: null,
          model: null,
          category_id: 2,
          category_label: 'Electrónicos',
          is_sensitive: null,
          location_id: 1,
          campus: 'Hermosillo',
          building: null,
          event_date: '2026-10-20T10:00:00Z',
          concluded_at: '2026-10-21T10:00:00Z',
          dispute_deadline: '2026-10-23T10:00:00Z',
          can_dispute: true,
        },
      ],
    })

    const [item] = await getRecentReturnedObjects()
    expect(item).toMatchObject({
      objectId: '5',
      categoryId: '2',
      isSensitive: false,
      building: 'Sin ubicación',
      canDispute: true,
    })
    expect(item.disputeDeadline).toEqual(new Date('2026-10-23T10:00:00Z'))
  })

  it('getRecentReturnedObjects descarta filas incompletas', async () => {
    mock.respondWith({ data: [{ object_id: 5, title: 'X', event_date: null, concluded_at: null, dispute_deadline: null }] })
    await expect(getRecentReturnedObjects()).resolves.toEqual([])
  })

  it('openDeliveryDispute exige motivo de al menos 10 caracteres', async () => {
    await expect(openDeliveryDispute('5', '   corto   ')).rejects.toThrow(
      'Explica el motivo de la disputa con al menos 10 caracteres.',
    )
  })

  it('openDeliveryDispute devuelve el id de la disputa', async () => {
    mock.supabase.rpc.mockResolvedValue({ data: 8, error: null })
    await expect(openDeliveryDispute('5', 'Ese celular es mío')).resolves.toBe(8)
    expect(mock.supabase.rpc).toHaveBeenCalledWith('open_delivery_dispute', {
      p_object_id: '5',
      p_reason: 'Ese celular es mío',
    })
  })

  it('openDeliveryDispute propaga errores (p. ej. plazo vencido)', async () => {
    mock.supabase.rpc.mockResolvedValue({ data: null, error: { message: 'plazo vencido' } })
    await expect(openDeliveryDispute('5', 'Ese celular es mío')).rejects.toThrow(
      'No se pudo abrir la disputa: plazo vencido',
    )
  })

  it('getDeliveryDisputes mapea disputas abiertas y resueltas', async () => {
    mock.respondWith({
      data: [
        {
          dispute_id: 1,
          object_id: '5',
          opened_by: 'u-1',
          reason: 'Es mío',
          status: 'open',
          opened_at: '2026-10-21T11:00:00Z',
          resolved_at: null,
          resolved_by: null,
          resolution_note: null,
        },
        {
          dispute_id: 2,
          object_id: '6',
          opened_by: 'u-2',
          reason: 'Es mío',
          status: 'resolved',
          opened_at: '2026-10-21T11:00:00Z',
          resolved_at: '2026-10-22T09:00:00Z',
          resolved_by: 'u-9',
          resolution_note: 'Se verificó con factura',
        },
      ],
    })

    const [open, resolved] = await getDeliveryDisputes()
    expect(open).toMatchObject({ disputeId: 1, status: 'open', resolvedAt: null, resolvedBy: null })
    expect(resolved).toMatchObject({ status: 'resolved', resolvedBy: 'u-9' })
    expect(resolved.resolvedAt).toEqual(new Date('2026-10-22T09:00:00Z'))
  })

  it('resolveDeliveryDispute valida la nota y llama al RPC', async () => {
    await expect(resolveDeliveryDispute(1, 'corta')).rejects.toThrow(
      'Describe la resolución con al menos 10 caracteres.',
    )

    mock.supabase.rpc.mockResolvedValue({ data: null, error: null })
    await resolveDeliveryDispute(1, ' Se verificó con factura ')
    expect(mock.supabase.rpc).toHaveBeenCalledWith('resolve_delivery_dispute', {
      p_dispute_id: 1,
      p_resolution_note: 'Se verificó con factura',
    })
  })
})
