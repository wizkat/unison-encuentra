import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native'

// --- Dependencias externas ------------------------------------------------

jest.mock('@/adapters/supabase/item-repository', () => ({
  getCategories: jest.fn(async () => [
    { categoryId: '1', categoryName: 'Mochilas', description: null },
  ]),
  getLocations: jest.fn(async () => [
    { locationId: '7', campus: 'Hermosillo', building: '5K', floor: null, room: null },
  ]),
  createFoundObject: jest.fn(async () => ({ objectId: 'obj-1', title: 'Mochila negra' })),
}))

jest.mock('@/adapters/supabase/photo-repository', () => ({
  MAX_PHOTOS_PER_OBJECT: 5,
  uploadObjectPhotos: jest.fn(async (_id: string, photos: unknown[]) => ({
    uploaded: photos.length,
    failed: 0,
  })),
}))

jest.mock('@/lib/alert', () => ({ notify: jest.fn() }))

jest.mock('expo-image', () => {
  const { View } = require('react-native')
  return { Image: (props: object) => <View testID="photo-thumb" {...props} /> }
})

jest.mock('expo-image-picker', () => ({
  requestCameraPermissionsAsync: jest.fn(async () => ({ granted: true })),
  requestMediaLibraryPermissionsAsync: jest.fn(async () => ({ granted: true })),
  launchCameraAsync: jest.fn(),
  launchImageLibraryAsync: jest.fn(),
}))

// El manipulador "procesa" cada uri y devuelve un base64 que la
// identifica, así podemos comprobar el orden en que se suben.
jest.mock('expo-image-manipulator', () => ({
  SaveFormat: { JPEG: 'jpeg' },
  ImageManipulator: {
    manipulate: (uri: string) => ({
      resize: jest.fn(),
      renderAsync: async () => ({
        saveAsync: async () => {
          if (uri.includes('broken')) throw new Error('corrupt')
          return { base64: `b64-${uri}`, width: 1200, height: 900 }
        },
      }),
    }),
  },
}))

// El selector nativo de fecha no existe en Jest: lo sustituimos por un
// botón que elige el 1 de octubre de 2026.
jest.mock('@react-native-community/datetimepicker', () => {
  const { Pressable, Text } = require('react-native')
  return {
    __esModule: true,
    default: ({ onChange }: { onChange: (e: object, d: Date) => void }) => (
      <Pressable testID="fake-date-picker" onPress={() => onChange({ type: 'set' }, new Date(2026, 9, 1))}>
        <Text>elegir fecha</Text>
      </Pressable>
    ),
  }
})

import { createFoundObject } from '@/adapters/supabase/item-repository'
import { uploadObjectPhotos } from '@/adapters/supabase/photo-repository'
import { RegisterObjectForm } from '@/components/dashboard/RegisterObjectForm'
import { notify } from '@/lib/alert'
import * as ImagePicker from 'expo-image-picker'

const launchLibrary = ImagePicker.launchImageLibraryAsync as jest.Mock
const launchCamera = ImagePicker.launchCameraAsync as jest.Mock
const upload = uploadObjectPhotos as jest.Mock

const assets = (...uris: string[]) => ({
  canceled: false,
  assets: uris.map((uri) => ({ uri, width: 4000, height: 3000 })),
})

async function renderForm() {
  await render(<RegisterObjectForm />)
  // Espera a que carguen los catálogos.
  await screen.findByText('Mochilas')
}

async function pickFromGallery(...uris: string[]) {
  launchLibrary.mockResolvedValueOnce(assets(...uris))
  await act(async () => {
    await fireEvent.press(screen.getByText('Elegir de galería'))
  })
  await waitFor(() => expect(screen.queryByText('Procesando fotos...')).toBeNull())
}

const thumbs = () => screen.queryAllByTestId('photo-thumb')
const counter = () => screen.getByTestId('photo-counter')

beforeEach(() => {
  jest.clearAllMocks()
  jest.spyOn(console, 'error').mockImplementation(() => {})
})

describe('RegisterObjectForm — fotos', () => {
  it('indica que el máximo es 5 fotos y arranca en 0/5', async () => {
    await renderForm()

    expect(screen.getByText(/Máximo 5 fotos por objeto/)).toBeTruthy()
    expect(counter()).toHaveTextContent('0/5')
    expect(thumbs()).toHaveLength(0)
  })

  it('la galería permite selección múltiple limitada a lo que queda', async () => {
    await renderForm()
    await pickFromGallery('a', 'b')

    expect(launchLibrary).toHaveBeenLastCalledWith(
      expect.objectContaining({ allowsMultipleSelection: true, selectionLimit: 5 }),
    )

    await pickFromGallery('c')
    expect(launchLibrary).toHaveBeenLastCalledWith(
      expect.objectContaining({ allowsMultipleSelection: true, selectionLimit: 3 }),
    )
  })

  it('agrega varias fotos de una vez y actualiza el contador', async () => {
    await renderForm()
    await pickFromGallery('a', 'b', 'c')

    expect(thumbs()).toHaveLength(3)
    expect(counter()).toHaveTextContent('3/5')
    expect(screen.getByText('Portada')).toBeTruthy()
    expect(screen.getByText('Puedes agregar 2 fotos más')).toBeTruthy()
  })

  it('combina cámara y galería', async () => {
    await renderForm()

    launchCamera.mockResolvedValueOnce(assets('cam'))
    await act(async () => {
      await fireEvent.press(screen.getByText('Tomar foto'))
    })
    await waitFor(() => expect(thumbs()).toHaveLength(1))

    await pickFromGallery('a')
    expect(thumbs()).toHaveLength(2)
    expect(screen.getByText('Puedes agregar 3 fotos más')).toBeTruthy()
  })

  it('al pasar de 5 recorta, avisa y oculta los botones', async () => {
    await renderForm()
    await pickFromGallery('1', '2', '3', '4', '5', '6', '7')

    expect(thumbs()).toHaveLength(5)
    expect(counter()).toHaveTextContent('5/5')
    expect(notify).toHaveBeenCalledWith(
      'Límite de fotos',
      'Solo se pueden agregar hasta 5 fotos por objeto.',
    )
    expect(screen.queryByText('Elegir de galería')).toBeNull()
    expect(screen.queryByText('Tomar foto')).toBeNull()
    expect(screen.getByText(/Llegaste al máximo de 5 fotos/)).toBeTruthy()
  })

  it('quitar una foto libera un lugar y vuelve a mostrar los botones', async () => {
    await renderForm()
    await pickFromGallery('1', '2', '3', '4', '5')

    await act(async () => {
      await fireEvent.press(screen.getByLabelText('Quitar foto 2'))
    })

    expect(thumbs()).toHaveLength(4)
    expect(counter()).toHaveTextContent('4/5')
    expect(screen.getByText('Elegir de galería')).toBeTruthy()
    expect(screen.getByText('Puedes agregar 1 foto más')).toBeTruthy()

    // Con un solo lugar libre ya no tiene sentido la selección múltiple.
    await pickFromGallery('6')
    expect(launchLibrary).toHaveBeenLastCalledWith(
      expect.objectContaining({ allowsMultipleSelection: false, selectionLimit: 1 }),
    )
  })

  it('una imagen que no se puede procesar no bloquea las demás', async () => {
    await renderForm()
    await pickFromGallery('a', 'broken', 'c')

    expect(thumbs()).toHaveLength(2)
    expect(notify).toHaveBeenCalledWith(
      'No se pudo procesar la foto',
      'Una de las fotos no se pudo procesar. Inténtalo de nuevo.',
    )
  })

  it('cancelar el selector no cambia nada', async () => {
    await renderForm()
    launchLibrary.mockResolvedValueOnce({ canceled: true, assets: null })
    await act(async () => {
      await fireEvent.press(screen.getByText('Elegir de galería'))
    })

    expect(thumbs()).toHaveLength(0)
  })
})

describe('RegisterObjectForm — envío con fotos', () => {
  async function fillRequiredFields() {
    await fireEvent.changeText(screen.getByPlaceholderText('Ej. Calculadora TI-84'), 'Mochila negra')
    await fireEvent.changeText(
      screen.getByPlaceholderText('Describe el objeto y sus características...'),
      'Mochila negra con laptop adentro',
    )
    await act(async () => {
      await fireEvent.press(screen.getByText('Mochilas'))
      await fireEvent.press(screen.getByText('Seleccionar fecha'))
    })
    await act(async () => {
      await fireEvent.press(screen.getByTestId('fake-date-picker'))
    })
    await fireEvent.changeText(
      screen.getByPlaceholderText('Ej. Biblioteca Central, salón 204 o cafetería'),
      'Biblioteca Central, planta baja',
    )
    await fireEvent.changeText(
      screen.getByPlaceholderText('Ej. Oficina de objetos perdidos, edificio 8'),
      'Oficina de objetos perdidos',
    )
  }

  async function submitAndConfirm() {
    await act(async () => {
      await fireEvent.press(screen.getAllByText('Registrar objeto encontrado')[0])
    })
    const confirm = await screen.findByText('Sí, registrar')
    await act(async () => {
      await fireEvent.press(confirm)
    })
  }

  it('muestra cuántas fotos se van a subir en la confirmación y las sube en orden', async () => {
    await renderForm()
    await fillRequiredFields()
    await pickFromGallery('a', 'b', 'c')

    await act(async () => {
      await fireEvent.press(screen.getAllByText('Registrar objeto encontrado')[0])
    })
    expect(await screen.findByText('3 de 5')).toBeTruthy()

    await act(async () => {
      await fireEvent.press(screen.getByText('Sí, registrar'))
    })

    await waitFor(() => expect(upload).toHaveBeenCalledTimes(1))
    expect(createFoundObject).toHaveBeenCalledTimes(1)

    const [objectId, sent] = upload.mock.calls[0]
    expect(objectId).toBe('obj-1')
    expect(sent.map((p: { base64: string }) => p.base64)).toEqual(['b64-a', 'b64-b', 'b64-c'])
  })

  it('sin fotos no llama a la subida', async () => {
    await renderForm()
    await fillRequiredFields()
    await submitAndConfirm()

    await waitFor(() => expect(createFoundObject).toHaveBeenCalledTimes(1))
    expect(upload).not.toHaveBeenCalled()
  })

  it('si fallan algunas fotos lo dice en el mensaje de éxito', async () => {
    upload.mockResolvedValueOnce({ uploaded: 1, failed: 2 })

    await renderForm()
    await fillRequiredFields()
    await pickFromGallery('a', 'b', 'c')
    await submitAndConfirm()

    expect(
      await screen.findByText(/2 de 3 fotos no se pudieron subir/),
    ).toBeTruthy()
  })

  it('después de registrar se limpian las fotos', async () => {
    await renderForm()
    await fillRequiredFields()
    await pickFromGallery('a', 'b')
    await submitAndConfirm()

    await waitFor(() => expect(upload).toHaveBeenCalled())
    await waitFor(() => expect(counter()).toHaveTextContent('0/5'))
  })
})
