import { isClaimable, matchesFilters } from '@/domain'

import { makeItem } from '../helpers/fixtures'

describe('isClaimable', () => {
  it('es reclamable si está encontrado y activo', () => {
    expect(isClaimable(makeItem())).toBe(true)
  })

  it('no es reclamable si está inactivo', () => {
    expect(isClaimable(makeItem({ isActive: false }))).toBe(false)
  })

  it.each(['lost', 'claimed', 'returned'] as const)('no es reclamable con estado %s', (status) => {
    expect(isClaimable(makeItem({ status }))).toBe(false)
  })
})

describe('matchesFilters', () => {
  const item = makeItem()

  it('sin filtros, todo coincide', () => {
    expect(matchesFilters(item, {})).toBe(true)
  })

  it('filtra por estado', () => {
    expect(matchesFilters(item, { status: 'found' })).toBe(true)
    expect(matchesFilters(item, { status: 'returned' })).toBe(false)
  })

  it('filtra por categoría', () => {
    expect(matchesFilters(item, { categoryId: 'c-1' })).toBe(true)
    expect(matchesFilters(item, { categoryId: 'c-2' })).toBe(false)
  })

  it.each([
    ['título', 'mochila'],
    ['descripción', 'LAPTOP'],
    ['marca', 'jansport'],
    ['edificio', '5k'],
  ])('la búsqueda coincide por %s sin importar mayúsculas', (_campo, search) => {
    expect(matchesFilters(item, { search })).toBe(true)
  })

  it('la búsqueda ignora espacios alrededor', () => {
    expect(matchesFilters(item, { search: '  mochila  ' })).toBe(true)
  })

  it('una búsqueda vacía o solo espacios no filtra', () => {
    expect(matchesFilters(item, { search: '   ' })).toBe(true)
  })

  it('una búsqueda sin coincidencias excluye el objeto', () => {
    expect(matchesFilters(item, { search: 'celular' })).toBe(false)
  })

  it('tolera marca nula', () => {
    expect(matchesFilters(makeItem({ brand: null }), { search: 'mochila' })).toBe(true)
  })

  it('combina filtros con AND', () => {
    expect(matchesFilters(item, { status: 'found', categoryId: 'c-1', search: 'mochila' })).toBe(true)
    expect(matchesFilters(item, { status: 'found', categoryId: 'c-1', search: 'celular' })).toBe(false)
  })
})
