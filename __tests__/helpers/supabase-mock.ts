/**
 * Doble del cliente de Supabase para tests de repositorios.
 *
 * `from()` devuelve un query builder encadenable que registra cada
 * llamada y, al hacer `await`, resuelve con la respuesta configurada
 * en `respondWith`. `rpc()` y `auth.getUser()` son jest.fn() simples.
 */

export interface QueryResponse {
  data?: unknown
  error?: { message: string } | null
  count?: number | null
}

export function createQueryBuilder(response: QueryResponse = {}) {
  const calls: { method: string; args: unknown[] }[] = []
  const result = {
    data: response.data ?? null,
    error: response.error ?? null,
    count: response.count ?? null,
  }

  const builder: Record<string, unknown> = {}
  for (const method of ['select', 'insert', 'update', 'delete', 'eq', 'order', 'single', 'maybeSingle', 'range', 'gte', 'lt', 'lte', 'ilike', 'or', 'is']) {
    builder[method] = jest.fn((...args: unknown[]) => {
      calls.push({ method, args })
      return builder
    })
  }
  builder.then = (resolve: (value: typeof result) => unknown, reject?: (e: unknown) => unknown) =>
    Promise.resolve(result).then(resolve, reject)

  return { builder, calls }
}

export function createSupabaseMock() {
  let nextResponse: QueryResponse = {}
  let lastBuilder: ReturnType<typeof createQueryBuilder> | null = null

  const supabase = {
    from: jest.fn(() => {
      lastBuilder = createQueryBuilder(nextResponse)
      return lastBuilder.builder
    }),
    rpc: jest.fn(),
    auth: { getUser: jest.fn() },
  }

  return {
    supabase,
    respondWith(response: QueryResponse) {
      nextResponse = response
    },
    /** Llamadas encadenadas sobre el último `from()`. */
    lastCalls() {
      return lastBuilder?.calls ?? []
    },
  }
}
