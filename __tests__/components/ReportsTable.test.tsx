import { fireEvent, render, screen } from '@testing-library/react-native'

import { ReportsTable } from '@/components/dashboard/ReportsTable'

import { makeDashboardObject } from '../helpers/fixtures'

// El ancho de ventana decide entre tabla (escritorio) y tarjetas (móvil).
let mockWidth = 1280
jest.mock('react-native/Libraries/Utilities/useWindowDimensions', () => ({
  __esModule: true,
  default: () => ({ width: mockWidth, height: 900, scale: 1, fontScale: 1 }),
}))

const setWidth = (width: number) => {
  mockWidth = width
}

const handlers = () => ({
  onView: jest.fn(),
  onEdit: jest.fn(),
  onDelete: jest.fn(),
  onHandover: jest.fn(),
})

describe('ReportsTable', () => {
  beforeEach(() => setWidth(1280))

  it('muestra el estado vacío sin objetos', async () => {
    await render(<ReportsTable items={[]} canManage isAdmin {...handlers()} />)
    expect(screen.getByText('No se encontraron reportes.')).toBeTruthy()
  })

  it('en escritorio muestra encabezados y datos del objeto', async () => {
    await render(<ReportsTable items={[makeDashboardObject()]} canManage={false} isAdmin={false} {...handlers()} />)

    for (const header of ['Objeto', 'Categoría', 'Ubicación', 'Fecha', 'Acciones']) {
      expect(screen.getByText(header)).toBeTruthy()
    }
    expect(screen.getByText('Mochila negra')).toBeTruthy()
    expect(screen.getByText('Jansport')).toBeTruthy()
    expect(screen.getByText('Mochilas')).toBeTruthy()
    expect(screen.getByText('Encontrado: Edificio 5K, planta baja')).toBeTruthy()
    expect(screen.getByText('Resguardo: Oficina de objetos perdidos')).toBeTruthy()
  })

  it('un miembro solo puede ver el objeto', async () => {
    const h = handlers()
    const item = makeDashboardObject()
    await render(<ReportsTable items={[item]} canManage={false} isAdmin={false} {...h} />)

    await fireEvent.press(screen.getByLabelText('Ver Mochila negra'))
    expect(h.onView).toHaveBeenCalledWith(item)
    expect(screen.queryByLabelText('Editar Mochila negra')).toBeNull()
    expect(screen.queryByLabelText('Registrar entrega de Mochila negra')).toBeNull()
    expect(screen.queryByLabelText('Eliminar Mochila negra')).toBeNull()
  })

  it('un operador puede editar y registrar entrega, pero no eliminar', async () => {
    const h = handlers()
    const item = makeDashboardObject()
    await render(<ReportsTable items={[item]} canManage isAdmin={false} {...h} />)

    await fireEvent.press(screen.getByLabelText('Editar Mochila negra'))
    await fireEvent.press(screen.getByLabelText('Registrar entrega de Mochila negra'))
    expect(h.onEdit).toHaveBeenCalledWith(item)
    expect(h.onHandover).toHaveBeenCalledWith(item)
    expect(screen.queryByLabelText('Eliminar Mochila negra')).toBeNull()
  })

  it('un administrador puede eliminar', async () => {
    const h = handlers()
    const item = makeDashboardObject()
    await render(<ReportsTable items={[item]} canManage isAdmin {...h} />)

    await fireEvent.press(screen.getByLabelText('Eliminar Mochila negra'))
    expect(h.onDelete).toHaveBeenCalledWith(item)
  })

  it('solo ofrece registrar entrega para objetos disponibles', async () => {
    await render(
      <ReportsTable items={[makeDashboardObject({ status: 'claimed' })]} canManage isAdmin {...handlers()} />,
    )
    expect(screen.queryByLabelText('Registrar entrega de Mochila negra')).toBeNull()
  })

  it('en pantallas angostas usa tarjetas sin encabezados de tabla', async () => {
    setWidth(400)
    await render(<ReportsTable items={[makeDashboardObject()]} canManage isAdmin {...handlers()} />)

    expect(screen.queryByText('Acciones')).toBeNull()
    expect(screen.getByText('Mochila negra')).toBeTruthy()
    expect(screen.getByLabelText('Ver Mochila negra')).toBeTruthy()
  })
})
