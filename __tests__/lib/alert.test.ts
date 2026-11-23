import {
  acceptAppAlert,
  confirm,
  dismissAppAlert,
  notify,
  subscribeToAppAlerts,
} from '@/lib/alert'

// Los avisos se muestran con AppAlertHost (un modal propio de la app),
// así que la prueba observa lo que recibe su suscriptor.
describe('lib/alert', () => {
  let listener: jest.Mock
  let unsubscribe: () => void

  beforeEach(() => {
    dismissAppAlert()
    listener = jest.fn()
    unsubscribe = subscribeToAppAlerts(listener)
    listener.mockClear()
  })

  afterEach(() => {
    unsubscribe()
    dismissAppAlert()
  })

  it('notify publica un aviso con título y mensaje', () => {
    notify('Listo', 'Objeto guardado')
    expect(listener).toHaveBeenCalledWith({ title: 'Listo', message: 'Objeto guardado', kind: 'notice' })
  })

  it('notify sin mensaje publica solo el título', () => {
    notify('Listo')
    expect(listener).toHaveBeenCalledWith(expect.objectContaining({ title: 'Listo', message: undefined }))
  })

  it('confirm publica la etiqueta indicada y no ejecuta la acción todavía', () => {
    const onConfirm = jest.fn()
    confirm('Eliminar', '¿Seguro?', onConfirm, 'Eliminar')

    expect(listener).toHaveBeenCalledWith(
      expect.objectContaining({ title: 'Eliminar', message: '¿Seguro?', kind: 'confirm', confirmLabel: 'Eliminar' }),
    )
    expect(onConfirm).not.toHaveBeenCalled()
  })

  it('confirm usa "Confirmar" como etiqueta por defecto', () => {
    confirm('Título', 'Mensaje', () => {})
    expect(listener).toHaveBeenCalledWith(expect.objectContaining({ confirmLabel: 'Confirmar' }))
  })

  it('aceptar una confirmación ejecuta la acción una vez y cierra el aviso', () => {
    const onConfirm = jest.fn()
    confirm('Eliminar', '¿Seguro?', onConfirm)
    acceptAppAlert()
    acceptAppAlert()

    expect(onConfirm).toHaveBeenCalledTimes(1)
    expect(listener).toHaveBeenLastCalledWith(null)
  })

  it('cancelar no ejecuta la acción', () => {
    const onConfirm = jest.fn()
    confirm('Eliminar', '¿Seguro?', onConfirm)
    dismissAppAlert()
    acceptAppAlert()

    expect(onConfirm).not.toHaveBeenCalled()
  })

  it('un suscriptor nuevo recibe el aviso pendiente', () => {
    notify('Pendiente')
    unsubscribe()

    const late = jest.fn()
    unsubscribe = subscribeToAppAlerts(late)
    expect(late).toHaveBeenCalledWith(expect.objectContaining({ title: 'Pendiente' }))
  })
})
