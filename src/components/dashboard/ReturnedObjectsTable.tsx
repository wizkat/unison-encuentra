import {
  getReturnedObjects,
  type ReturnedObject,
} from '@/adapters/supabase/item-repository'
import { notify } from '@/lib/alert'
import { PackageCheck, SearchX, User } from 'lucide-react-native'
import { useEffect, useMemo, useState, type ReactNode } from 'react'
import {
  ActivityIndicator,
  Pressable,
  Text,
  useWindowDimensions,
  View,
} from 'react-native'

const dateFormatter = new Intl.DateTimeFormat('es-MX', {
  day: '2-digit',
  month: '2-digit',
  year: 'numeric',
})

const PAGE_SIZE = 10

// Objeto, categoría/ubicación, entregado a, fecha. Sin columna de
// acciones editables: un objeto entregado no se edita ni se borra
// desde aquí, solo se consulta.
const COLUMN_FLEX = [2.2, 1.8, 1.8, 1]

function EmptyState() {
  return (
    <View className="items-center gap-3 px-4 py-14">
      <View className="h-12 w-12 items-center justify-center rounded-full bg-admin-bg">
        <SearchX size={22} color="#7F8C8D" />
      </View>

      <Text className="text-sm text-admin-muted">
        Todavía no se ha entregado ningún objeto.
      </Text>
    </View>
  )
}

export function ReturnedObjectsTable() {
  const { width } = useWindowDimensions()
  const isCompact = width < 720

  const [items, setItems] = useState<ReturnedObject[]>([])
  const [loading, setLoading] = useState(true)
  const [page, setPage] = useState(1)
  const [selected, setSelected] = useState<ReturnedObject | null>(null)

  useEffect(() => {
    let mounted = true

    const load = async () => {
      try {
        setLoading(true)
        const result = await getReturnedObjects()

        if (mounted) {
          setItems(result)
        }
      } catch (error) {
        notify(
          'Error',
          error instanceof Error
            ? error.message
            : 'No se pudieron cargar los objetos entregados.',
        )
      } finally {
        if (mounted) {
          setLoading(false)
        }
      }
    }

    void load()

    return () => {
      mounted = false
    }
  }, [])

  const totalPages = Math.max(1, Math.ceil(items.length / PAGE_SIZE))
  const currentPage = Math.min(page, totalPages)

  const paginated = useMemo(
    () =>
      items.slice(
        (currentPage - 1) * PAGE_SIZE,
        currentPage * PAGE_SIZE,
      ),
    [items, currentPage],
  )

  if (loading) {
    return (
      <View className="items-center rounded-2xl border border-admin-border bg-white py-14 shadow-sm">
        <ActivityIndicator color="#003366" />
        <Text className="mt-3 text-sm text-admin-muted">
          Cargando objetos entregados...
        </Text>
      </View>
    )
  }

  return (
    <View className="gap-3">
      {items.length === 0 ? (
        <View className="overflow-hidden rounded-2xl border border-admin-border bg-white shadow-sm">
          <EmptyState />
        </View>
      ) : isCompact ? (
        <View className="gap-3">
          {paginated.map((item) => (
            <Pressable
              key={item.objectId}
              onPress={() => setSelected(item)}
              className="gap-2 rounded-2xl border border-admin-border bg-white p-4 shadow-sm active:opacity-90"
            >
              <Text
                numberOfLines={1}
                className="text-sm font-semibold text-admin-text"
              >
                {item.title}
              </Text>

              <Text className="text-xs text-admin-muted">
                {item.categoryName}
              </Text>

              <View className="flex-row items-center gap-1">
                <User size={12} color="#7F8C8D" />
                <Text
                  numberOfLines={1}
                  className="flex-1 text-xs text-admin-muted"
                >
                  Entregado a {item.returnedTo}
                </Text>
              </View>

              <Text className="text-[11px] text-admin-muted">
                {dateFormatter.format(item.returnedAt)}
              </Text>
            </Pressable>
          ))}
        </View>
      ) : (
        <View className="overflow-hidden rounded-2xl border border-admin-border bg-white shadow-sm">
          <View className="flex-row border-b border-admin-border bg-admin-bg">
            <HeaderCell flex={COLUMN_FLEX[0]} label="Objeto" />
            <HeaderCell flex={COLUMN_FLEX[1]} label="Ubicación original" />
            <HeaderCell flex={COLUMN_FLEX[2]} label="Entregado a" />
            <HeaderCell flex={COLUMN_FLEX[3]} label="Fecha de entrega" />
          </View>

          {paginated.map((item, index) => (
            <Pressable
              key={item.objectId}
              onPress={() => setSelected(item)}
              className={`flex-row items-center border-b border-admin-border last:border-b-0 hover:bg-admin-bg ${
                index % 2 === 1 ? 'bg-admin-bg/40' : 'bg-white'
              }`}
            >
              <Cell flex={COLUMN_FLEX[0]}>
                <View>
                  <Text
                    numberOfLines={1}
                    className="text-sm font-semibold text-admin-text"
                  >
                    {item.title}
                  </Text>

                  <Text
                    numberOfLines={1}
                    className="mt-0.5 text-xs text-admin-muted"
                  >
                    {item.categoryName}
                  </Text>
                </View>
              </Cell>

              <Cell flex={COLUMN_FLEX[1]}>
                <View>
                  <Text numberOfLines={1} className="text-sm text-admin-text">
                    {item.building}
                  </Text>

                  <Text
                    numberOfLines={1}
                    className="mt-0.5 text-xs text-admin-muted"
                  >
                    {item.campus}
                  </Text>
                </View>
              </Cell>

              <Cell flex={COLUMN_FLEX[2]}>
                <Text numberOfLines={1} className="text-sm text-admin-text">
                  {item.returnedTo}
                </Text>
              </Cell>

              <Cell flex={COLUMN_FLEX[3]}>
                <Text className="text-sm text-admin-text">
                  {dateFormatter.format(item.returnedAt)}
                </Text>
              </Cell>
            </Pressable>
          ))}
        </View>
      )}

      {items.length > 0 && totalPages > 1 ? (
        <View className="flex-row items-center justify-between">
          <Text className="text-xs text-admin-muted">
            Página {currentPage} de {totalPages}
          </Text>

          <View className="flex-row items-center gap-2">
            <Pressable
              onPress={() => setPage((p) => Math.max(1, p - 1))}
              disabled={currentPage === 1}
              className={`rounded-lg border border-admin-border px-3 py-2 ${
                currentPage === 1 ? 'opacity-40' : 'active:opacity-70'
              }`}
            >
              <Text className="text-xs font-semibold text-admin-text">
                Anterior
              </Text>
            </Pressable>

            <Pressable
              onPress={() => setPage((p) => Math.min(totalPages, p + 1))}
              disabled={currentPage === totalPages}
              className={`rounded-lg border border-admin-border px-3 py-2 ${
                currentPage === totalPages
                  ? 'opacity-40'
                  : 'active:opacity-70'
              }`}
            >
              <Text className="text-xs font-semibold text-admin-text">
                Siguiente
              </Text>
            </Pressable>
          </View>
        </View>
      ) : null}

      {selected ? (
        <DetailCard item={selected} onClose={() => setSelected(null)} />
      ) : null}
    </View>
  )
}

function DetailCard({
  item,
  onClose,
}: {
  item: ReturnedObject
  onClose: () => void
}) {
  return (
    <View className="gap-4 rounded-2xl border border-admin-border bg-white p-5 shadow-sm">
      <View className="flex-row items-start justify-between">
        <View className="flex-1 flex-row items-center gap-2">
          <View className="h-9 w-9 items-center justify-center rounded-xl bg-green-50">
            <PackageCheck size={16} color="#2E7D32" />
          </View>

          <Text className="flex-1 text-base font-bold text-admin-text">
            {item.title}
          </Text>
        </View>

        <Pressable onPress={onClose} className="px-2 py-1 active:opacity-60">
          <Text className="text-xs font-semibold text-admin-muted">
            Cerrar
          </Text>
        </Pressable>
      </View>

      <Text className="text-sm leading-6 text-admin-muted">
        {item.description}
      </Text>

      <View className="flex-row flex-wrap gap-2">
        {item.color ? <InfoPill label={item.color} /> : null}
        {item.brand ? <InfoPill label={item.brand} /> : null}
        {item.model ? <InfoPill label={item.model} /> : null}
      </View>

      <View className="gap-2 rounded-xl bg-admin-bg p-4">
        <DetailRow label="Categoría" value={item.categoryName} />
        <DetailRow
          label="Ubicación original"
          value={`${item.building}, ${item.campus}`}
        />
        <DetailRow
          label="Fecha del suceso"
          value={dateFormatter.format(item.eventDate)}
        />
        <DetailRow
          label="Entregado a"
          value={item.returnedTo}
        />
        <DetailRow
          label="Fecha de entrega"
          value={dateFormatter.format(item.returnedAt)}
        />
        <DetailRow
          label="Cómo se verificó"
          value={item.handoverNote}
          last
        />
      </View>
    </View>
  )
}

function InfoPill({ label }: { label: string }) {
  return (
    <View className="rounded-full bg-admin-bg px-3 py-1.5">
      <Text className="text-xs font-medium text-admin-text">{label}</Text>
    </View>
  )
}

function DetailRow({
  label,
  value,
  last = false,
}: {
  label: string
  value: string
  last?: boolean
}) {
  return (
    <View
      className={
        last
          ? 'flex-row justify-between gap-4 py-1'
          : 'flex-row justify-between gap-4 border-b border-admin-border py-1'
      }
    >
      <Text className="text-xs text-admin-muted">{label}</Text>
      <Text className="flex-1 text-right text-xs font-medium text-admin-text">
        {value}
      </Text>
    </View>
  )
}

function HeaderCell({ flex, label }: { flex: number; label: string }) {
  return (
    <View style={{ flex }} className="px-4 py-3.5">
      <Text className="text-[11px] font-semibold uppercase tracking-wide text-admin-muted">
        {label}
      </Text>
    </View>
  )
}

function Cell({
  flex,
  children,
}: {
  flex: number
  children: ReactNode
}) {
  return (
    <View style={{ flex }} className="px-4 py-3.5">
      {children}
    </View>
  )
}
