import { createSupabaseMock } from '../helpers/supabase-mock'

const mock = createSupabaseMock()
// Getter: jest.mock se eleva sobre la declaración de `mock`, así que
// el cliente se resuelve de forma perezosa en cada acceso.
jest.mock('@/adapters/supabase/client', () => ({
  get supabase() {
    return mock.supabase
  },
}))

import { getUsers, updateUserRole } from '@/adapters/supabase/user-repository'

beforeEach(() => {
  jest.clearAllMocks()
  jest.spyOn(console, 'error').mockImplementation(() => {})
})

describe('getUsers', () => {
  it('mapea las filas de profiles a UserProfile', async () => {
    mock.respondWith({
      data: [
        {
          id: 'u-1',
          display_name: 'Ana López',
          email: 'ana@unison.mx',
          student_id: '220212345',
          affiliation: 'student',
          role: 'member',
        },
      ],
    })

    await expect(getUsers()).resolves.toEqual([
      {
        id: 'u-1',
        displayName: 'Ana López',
        email: 'ana@unison.mx',
        studentId: '220212345',
        affiliation: 'student',
        role: 'member',
      },
    ])
    expect(mock.supabase.from).toHaveBeenCalledWith('profiles')
    expect(mock.lastCalls()).toContainEqual({ method: 'order', args: ['display_name'] })
  })

  it('devuelve lista vacía si data es null', async () => {
    mock.respondWith({ data: null })
    await expect(getUsers()).resolves.toEqual([])
  })

  it('lanza un error legible si Supabase falla', async () => {
    mock.respondWith({ error: { message: 'permission denied' } })
    await expect(getUsers()).rejects.toThrow('No se pudieron cargar los usuarios.')
  })
})

describe('updateUserRole', () => {
  it('actualiza el rol filtrando por id', async () => {
    mock.respondWith({})
    await updateUserRole('u-1', 'operator')

    expect(mock.supabase.from).toHaveBeenCalledWith('profiles')
    expect(mock.lastCalls()).toEqual([
      { method: 'update', args: [{ role: 'operator' }] },
      { method: 'eq', args: ['id', 'u-1'] },
    ])
  })

  it('propaga el mensaje de error de Supabase', async () => {
    mock.respondWith({ error: { message: 'solo administradores' } })
    await expect(updateUserRole('u-1', 'admin')).rejects.toThrow(
      'No se pudo actualizar el rol: solo administradores',
    )
  })
})
