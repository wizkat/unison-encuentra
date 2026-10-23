
import { fireEvent, render, screen } from '@testing-library/react-native'

import { Sidebar } from '@/components/dashboard/Sidebar'

const renderSidebar = async (
  props: Partial<React.ComponentProps<typeof Sidebar>> = {},
) => {
  const all = {
    active: 'overview',
    onSelect: jest.fn(),
    canManageItems: false,
    isAdmin: false,
    userName: 'Ana López',
    roleLabel: 'Miembro',
    onLogout: jest.fn(),
    ...props,
  }

  await render(<Sidebar {...all} />)
  return { props: all }
}

describe('Sidebar', () => {
  it('un miembro ve solo Visión General y Entregados', async () => {
    await renderSidebar()

    expect(screen.getByText('Visión General')).toBeTruthy()
    expect(screen.getByText('Entregados')).toBeTruthy()
    expect(screen.queryByText('Registrar objeto')).toBeNull()
    expect(screen.queryByText('Usuarios')).toBeNull()
    expect(screen.queryByText('Configuración')).toBeNull()
  })

  it('un operador ve las secciones de gestión excepto Usuarios', async () => {
    await renderSidebar({ canManageItems: true })

    expect(screen.getByText('Visión General')).toBeTruthy()
    expect(screen.getByText('Registrar objeto')).toBeTruthy()
    expect(screen.getByText('Entregados')).toBeTruthy()
    expect(screen.queryByText('Usuarios')).toBeNull()
  })

  it('un administrador ve Usuarios', async () => {
    await renderSidebar({ canManageItems: true, isAdmin: true })

    expect(screen.getByText('Usuarios')).toBeTruthy()
  })

  it('muestra nombre y rol del usuario', async () => {
    await renderSidebar({ roleLabel: 'Operador' })

    expect(screen.getByText('Ana López')).toBeTruthy()
    expect(screen.getByText('Operador')).toBeTruthy()
  })

  it('notifica la sección seleccionada', async () => {
    const { props } = await renderSidebar()

    await fireEvent.press(screen.getByText('Entregados'))

    expect(props.onSelect).toHaveBeenCalledWith('returned')
  })

  it('el botón de cerrar menú solo aparece con onClose', async () => {
    await renderSidebar()

    expect(screen.queryByLabelText('Cerrar menú')).toBeNull()

    const onClose = jest.fn()
    await renderSidebar({ onClose })

    await fireEvent.press(screen.getByLabelText('Cerrar menú'))

    expect(onClose).toHaveBeenCalled()
  })

  it('cerrar sesión pide confirmación antes de ejecutar onLogout', async () => {
    const { props } = await renderSidebar()

    await fireEvent.press(screen.getByText('Cerrar sesión'))

    expect(props.onLogout).not.toHaveBeenCalled()
    expect(
      screen.getByText(/¿Estás seguro de que deseas cerrar tu sesión/),
    ).toBeTruthy()

    // El modal añade otro texto "Cerrar sesión" para confirmar.
    const buttons = screen.getAllByText('Cerrar sesión')
    await fireEvent.press(buttons[buttons.length - 1])

    expect(props.onLogout).toHaveBeenCalledTimes(1)
  })

  it('cancelar en la confirmación no cierra sesión', async () => {
    const { props } = await renderSidebar()

    await fireEvent.press(screen.getByText('Cerrar sesión'))
    await fireEvent.press(screen.getByText('Cancelar'))

    expect(props.onLogout).not.toHaveBeenCalled()
  })
})
