import {
  ConflictError,
  ForbiddenError,
  InfrastructureError,
  NotFoundError,
  UnauthorizedError,
  ValidationError,
  isDomainError,
} from '@/domain'

describe('errores de dominio', () => {
  it('NotFoundError incluye el recurso y el id en el mensaje', () => {
    const error = new NotFoundError('el objeto', '42')
    expect(error.code).toBe('NOT_FOUND')
    expect(error.message).toBe('No encontramos el objeto con id 42')
    expect(error.name).toBe('NotFoundError')
  })

  it('NotFoundError sin id omite la parte del id', () => {
    expect(new NotFoundError('el perfil').message).toBe('No encontramos el perfil')
  })

  it('UnauthorizedError y ForbiddenError tienen mensajes por defecto', () => {
    expect(new UnauthorizedError().message).toBe('Inicia sesión para continuar')
    expect(new UnauthorizedError().code).toBe('UNAUTHORIZED')
    expect(new ForbiddenError().message).toBe('Tu cuenta no tiene permiso para esta acción')
    expect(new ForbiddenError().code).toBe('FORBIDDEN')
  })

  it('ValidationError conserva los campos inválidos', () => {
    const error = new ValidationError('Datos inválidos', { title: 'Requerido' })
    expect(error.code).toBe('VALIDATION')
    expect(error.fields).toEqual({ title: 'Requerido' })
    expect(new ValidationError('x').fields).toEqual({})
  })

  it('InfrastructureError guarda la causa original', () => {
    const cause = new Error('timeout')
    const error = new InfrastructureError(undefined, cause)
    expect(error.code).toBe('INFRASTRUCTURE')
    expect(error.message).toBe('No pudimos completar la operación. Intenta de nuevo.')
    expect(error.cause).toBe(cause)
  })

  it('ConflictError tiene código CONFLICT', () => {
    expect(new ConflictError('duplicado').code).toBe('CONFLICT')
  })

  it('isDomainError distingue errores de dominio de errores genéricos', () => {
    expect(isDomainError(new ForbiddenError())).toBe(true)
    expect(isDomainError(new Error('genérico'))).toBe(false)
    expect(isDomainError('texto')).toBe(false)
    expect(isDomainError(null)).toBe(false)
  })

  it('los errores de dominio siguen siendo instancias de Error', () => {
    expect(new NotFoundError('x')).toBeInstanceOf(Error)
  })
})
