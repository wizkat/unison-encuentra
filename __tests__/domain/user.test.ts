import {
  ROLE_LABELS,
  canDeleteItems,
  canManageItems,
  canManageUsers,
  isStudent,
  roleLabel,
  type Role,
} from '@/domain'

import { makeUser } from '../helpers/fixtures'

describe('permisos por rol', () => {
  // [rol, gestionar objetos, gestionar usuarios, eliminar objetos]
  const matrix: [Role, boolean, boolean, boolean][] = [
    ['member', false, false, false],
    ['operator', true, false, false],
    ['admin', true, true, true],
  ]

  it.each(matrix)('%s → manageItems=%s, manageUsers=%s, deleteItems=%s', (role, items, users, del) => {
    const user = makeUser({ role })
    expect(canManageItems(user)).toBe(items)
    expect(canManageUsers(user)).toBe(users)
    expect(canDeleteItems(user)).toBe(del)
  })
})

describe('afiliación y etiquetas', () => {
  it('isStudent depende de la afiliación, no del rol', () => {
    expect(isStudent(makeUser({ affiliation: 'student', role: 'admin' }))).toBe(true)
    expect(isStudent(makeUser({ affiliation: 'employee' }))).toBe(false)
  })

  it('roleLabel devuelve la etiqueta en español', () => {
    expect(roleLabel(makeUser({ role: 'admin' }))).toBe('Administrador')
    expect(roleLabel(makeUser({ role: 'operator' }))).toBe('Operador')
    expect(roleLabel(makeUser({ role: 'member' }))).toBe('Miembro')
  })

  it('ROLE_LABELS cubre todos los roles', () => {
    expect(Object.keys(ROLE_LABELS).sort()).toEqual(['admin', 'member', 'operator'])
  })
})
