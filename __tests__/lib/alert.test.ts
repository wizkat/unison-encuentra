import { Alert, Platform } from 'react-native'

import { confirm, notify } from '@/lib/alert'

const setPlatform = (os: typeof Platform.OS) => {
  Object.defineProperty(Platform, 'OS', { get: () => os, configurable: true })
}

describe('lib/alert', () => {
  const originalOS = Platform.OS

  beforeEach(() => {
    jest.spyOn(Alert, 'alert').mockImplementation(() => {})
  })

  afterEach(() => {
    setPlatform(originalOS)
    jest.restoreAllMocks()
  })

  describe('en web', () => {
    beforeEach(() => {
      setPlatform('web')
      ;(globalThis as any).window.alert = jest.fn()
      ;(globalThis as any).window.confirm = jest.fn()
    })

    it('notify usa window.alert con título y mensaje', () => {
      notify('Listo', 'Objeto guardado')
      expect(window.alert).toHaveBeenCalledWith('Listo\n\nObjeto guardado')
      expect(Alert.alert).not.toHaveBeenCalled()
    })

    it('notify sin mensaje muestra solo el título', () => {
      notify('Listo')
      expect(window.alert).toHaveBeenCalledWith('Listo')
    })

    it('confirm ejecuta la acción si el usuario acepta', () => {
      ;(window.confirm as jest.Mock).mockReturnValue(true)
      const onConfirm = jest.fn()
      confirm('Eliminar', '¿Seguro?', onConfirm)
      expect(window.confirm).toHaveBeenCalledWith('Eliminar\n\n¿Seguro?')
      expect(onConfirm).toHaveBeenCalledTimes(1)
    })

    it('confirm no ejecuta la acción si el usuario cancela', () => {
      ;(window.confirm as jest.Mock).mockReturnValue(false)
      const onConfirm = jest.fn()
      confirm('Eliminar', '¿Seguro?', onConfirm)
      expect(onConfirm).not.toHaveBeenCalled()
    })
  })

  describe('en nativo', () => {
    beforeEach(() => setPlatform('android'))

    it('notify usa Alert.alert', () => {
      notify('Listo', 'Objeto guardado')
      expect(Alert.alert).toHaveBeenCalledWith('Listo', 'Objeto guardado')
    })

    it('confirm muestra botones Cancelar y la etiqueta indicada', () => {
      const onConfirm = jest.fn()
      confirm('Eliminar', '¿Seguro?', onConfirm, 'Eliminar')

      const buttons = (Alert.alert as jest.Mock).mock.calls[0][2]
      expect(buttons).toEqual([
        { text: 'Cancelar', style: 'cancel' },
        { text: 'Eliminar', onPress: onConfirm },
      ])
      expect(onConfirm).not.toHaveBeenCalled()

      buttons[1].onPress()
      expect(onConfirm).toHaveBeenCalledTimes(1)
    })

    it('confirm usa "Confirmar" como etiqueta por defecto', () => {
      confirm('Título', 'Mensaje', () => {})
      const buttons = (Alert.alert as jest.Mock).mock.calls[0][2]
      expect(buttons[1].text).toBe('Confirmar')
    })
  })
})
