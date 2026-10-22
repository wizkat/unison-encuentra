import { fireEvent, render, screen } from '@testing-library/react-native'
import { View } from 'react-native'

import { SelectField } from '@/components/dashboard/SelectField'

const options = [
  { label: 'Mochilas', value: '1' },
  { label: 'Electrónicos', value: '2' },
]

beforeEach(() => {
  // En el entorno de pruebas no hay layout real: simulamos la medición
  // que usa el componente para anclar el menú debajo del campo.
  jest
    .spyOn(View.prototype as any, 'measureInWindow')
    .mockImplementation((cb: any) => cb(10, 20, 200, 40))
})

afterEach(() => jest.restoreAllMocks())

describe('SelectField', () => {
  it('muestra la etiqueta y la opción seleccionada', async () => {
    await render(<SelectField label="Categoría" value="2" options={options} onChange={jest.fn()} />)
    expect(screen.getByText('Categoría')).toBeTruthy()
    expect(screen.getByText('Electrónicos')).toBeTruthy()
  })

  it('muestra "Seleccionar" si el valor no coincide con ninguna opción', async () => {
    await render(<SelectField label="Categoría" value="" options={options} onChange={jest.fn()} />)
    expect(screen.getByText('Seleccionar')).toBeTruthy()
  })
})

describe('SelectField (menú desplegable)', () => {
  it('al tocar el campo abre las opciones y al elegir una notifica el valor', async () => {
    const onChange = jest.fn()
    await render(<SelectField label="Categoría" value="1" options={options} onChange={onChange} />)

    expect(screen.queryByText('Electrónicos')).toBeNull()
    await fireEvent.press(screen.getByText('Mochilas'))
    await fireEvent.press(screen.getByText('Electrónicos'))

    expect(onChange).toHaveBeenCalledWith('2')
    // Tras elegir, el menú se cierra.
    expect(screen.queryByText('Electrónicos')).toBeNull()
  })
})
