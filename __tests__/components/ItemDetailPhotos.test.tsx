import { act, fireEvent, render, screen } from '@testing-library/react-native'

import { makeDashboardObject, makeUser } from '../helpers/fixtures'

jest.mock('@/adapters/supabase/item-repository', () => ({
  getObjectById: jest.fn(),
  getFullObjectById: jest.fn(),
}))

jest.mock('@/adapters/supabase/photo-repository', () => ({
  listObjectPhotos: jest.fn(),
}))

jest.mock('@/providers/session-provider', () => ({
  useSession: jest.fn(),
}))

jest.mock('expo-router', () => ({
  useLocalSearchParams: () => ({ id: '1' }),
  useRouter: () => ({ back: jest.fn(), replace: jest.fn(), push: jest.fn() }),
}))

// Componentes pesados que no son objeto de esta prueba.
jest.mock('@/components/dashboard/EditObjectForm', () => ({ EditObjectForm: () => null }))
jest.mock('@/components/dashboard/HandoverModal', () => ({ HandoverModal: () => null }))

jest.mock('expo-image', () => {
  const { View } = require('react-native')
  return {
    Image: ({ source, ...props }: { source: { uri: string } }) => (
      <View testID={`img-${source.uri}`} {...props} />
    ),
  }
})

import { getObjectById } from '@/adapters/supabase/item-repository'
import { listObjectPhotos } from '@/adapters/supabase/photo-repository'
import ItemDetail from '@/app/item/[id]'
import { useSession } from '@/providers/session-provider'

const photos = (n: number) =>
  Array.from({ length: n }, (_, i) => ({
    photoId: `p${i + 1}`,
    url: `https://signed/${i + 1}`,
    width: 1200,
    height: 900,
  }))

/** Cuántas veces aparece cada foto en pantalla. */
const shown = (n: number) => screen.queryAllByTestId(`img-https://signed/${n}`).length

async function renderWith(photoCount: number) {
  ;(listObjectPhotos as jest.Mock).mockResolvedValue(photos(photoCount))
  await render(<ItemDetail />)
  await screen.findByText('Mochila negra')
  // Deja que termine la carga de fotos (segundo efecto).
  await act(async () => {})
}

beforeEach(() => {
  jest.clearAllMocks()
  jest.spyOn(console, 'error').mockImplementation(() => {})
  ;(useSession as jest.Mock).mockReturnValue({ session: { user: makeUser() } })
  ;(getObjectById as jest.Mock).mockResolvedValue(makeDashboardObject({ objectId: '1' }))
})

describe('Detalle de objeto — galería de fotos', () => {
  it('sin fotos no muestra galería', async () => {
    await renderWith(0)
    expect(screen.queryByLabelText('Ampliar fotografía del objeto')).toBeNull()
  })

  it('con una sola foto no muestra miniaturas ni contador', async () => {
    await renderWith(1)

    expect(screen.getByText('Toca la imagen para verla completa')).toBeTruthy()
    expect(screen.queryByLabelText(/Ver foto/)).toBeNull()
  })

  it('con varias fotos muestra miniaturas y la primera como principal', async () => {
    await renderWith(3)

    expect(screen.getAllByLabelText(/^Ver foto \d de 3$/)).toHaveLength(3)
    expect(screen.getByText(/Foto 1 de 3/)).toBeTruthy()
    // La foto 1 aparece como principal y como miniatura; las otras solo como miniatura.
    expect(shown(1)).toBe(2)
    expect(shown(2)).toBe(1)
  })

  it('tocar una miniatura cambia la foto principal', async () => {
    await renderWith(3)

    await fireEvent.press(screen.getByLabelText('Ver foto 3 de 3'))

    expect(screen.getByText(/Foto 3 de 3/)).toBeTruthy()
    expect(shown(3)).toBe(2)
    expect(shown(1)).toBe(1)
  })

  it('el visor recorre las fotos con las flechas y da la vuelta', async () => {
    await renderWith(3)

    await fireEvent.press(screen.getByLabelText('Ampliar fotografía del objeto'))
    expect(screen.getByText('Mochila negra · 1/3')).toBeTruthy()

    await fireEvent.press(screen.getByLabelText('Foto siguiente'))
    expect(screen.getByText('Mochila negra · 2/3')).toBeTruthy()

    await fireEvent.press(screen.getByLabelText('Foto anterior'))
    await fireEvent.press(screen.getByLabelText('Foto anterior'))
    expect(screen.getByText('Mochila negra · 3/3')).toBeTruthy()

    await fireEvent.press(screen.getByLabelText('Foto siguiente'))
    expect(screen.getByText('Mochila negra · 1/3')).toBeTruthy()
  })

  it('con una sola foto el visor no muestra flechas', async () => {
    await renderWith(1)

    await fireEvent.press(screen.getByLabelText('Ampliar fotografía del objeto'))
    expect(screen.queryByLabelText('Foto siguiente')).toBeNull()
  })
})
