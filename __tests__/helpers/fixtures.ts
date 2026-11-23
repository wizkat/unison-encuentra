import type { DashboardObject } from '@/adapters/supabase/item-repository'
import { itemId, userId, type LostFoundItem, type User } from '@/domain'

export const makeUser = (overrides: Partial<User> = {}): User => ({
  id: userId('u-1'),
  email: 'ana@unison.mx',
  upn: 'a123@unison.mx',
  displayName: 'Ana López',
  studentId: '220212345',
  affiliation: 'student',
  role: 'member',
  tenantId: 'tenant-1',
  ...overrides,
})

export const makeItem = (overrides: Partial<LostFoundItem> = {}): LostFoundItem => ({
  id: itemId('i-1'),
  title: 'Mochila negra',
  description: 'Mochila con laptop dentro',
  color: 'negro',
  brand: 'Jansport',
  category: { id: 'c-1', name: 'Mochilas', icon: 'backpack' },
  status: 'found',
  location: { id: 'l-1', campus: 'Hermosillo', building: 'Edificio 5K', room: '101' },
  reportedBy: { id: userId('u-2'), displayName: 'Operador' },
  eventDate: new Date('2026-10-01T10:00:00Z'),
  reportDate: new Date('2026-10-01T12:00:00Z'),
  photoUrl: '',
  isActive: true,
  ...overrides,
})

export const makeDashboardObject = (
  overrides: Partial<DashboardObject> = {},
): DashboardObject => ({
  objectId: '1',
  title: 'Mochila negra',
  description: 'Mochila con laptop',
  color: 'negro',
  brand: 'Jansport',
  model: null,
  categoryId: '1',
  categoryName: 'Mochilas',
  locationId: '1',
  foundLocation: 'Edificio 5K, planta baja',
  currentLocation: 'Oficina de objetos perdidos',
  campus: 'Hermosillo',
  building: 'Edificio 5K',
  floor: null,
  room: null,
  status: 'available',
  eventDate: new Date('2026-10-01T18:00:00Z'),
  createdAt: new Date('2026-10-01T19:00:00Z'),
  isMine: false,
  ...overrides,
})
