import {
  getReturnedObjects,
  type ReturnedObject,
  type ReturnedObjectsFilters,
} from '@/adapters/supabase/item-repository'
import { notify } from '@/lib/alert'
import DateTimePicker, {
  type DateTimePickerEvent,
} from '@react-native-community/datetimepicker'
import {
  CalendarDays,
  PackageCheck,
  Search,
  SearchX,
  User,
  X,
} from 'lucide-react-native'
import { useCallback, useEffect, useState, type ReactNode } from 'react'
import {
  ActivityIndicator,
  Platform,
  Pressable,
  Text,
  TextInput,
  useWindowDimensions,
  View,
} from 'react-native'

const dateFormatter = new Intl.DateTimeFormat('es-MX', {
  day: '2-digit',
  month: '2-digit',
  year: 'numeric',
})

// Mantiene compatibilidad visual con objetos históricos que aún usan catálogo.
function foundLocationLabel(item: ReturnedObject): string {
  return item.foundLocation?.trim() || [item.building, item.campus].filter(Boolean).join(', ') || 'No especificada'
}

function currentLocationLabel(item: ReturnedObject): string {
  return item.currentLocation?.trim() || 'No especificada'
}

const PAGE_SIZE = 12

const COLUMN_FLEX = [2.2, 1.8, 1.8, 1]

function formatInputDate(date: Date): string {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')

  return `${year}-${month}-${day}`
}

function parseInputDate(value: string): Date {
  if (!value) {
    return new Date()
  }

  const [year, month, day] = value.split('-').map(Number)

  return new Date(year, month - 1, day)
}

function displayFilterDate(value: string): string {
  if (!value) {
    return ''
  }

  return dateFormatter.format(parseInputDate(value))
}

function EmptyState({ filtered }: { filtered: boolean }) {
  return (
    <View className="items-center gap-3 px-4 py-14">
      <View className="h-12 w-12 items-center justify-center rounded-full bg-admin-bg">
        <SearchX size={22} color="#7F8C8D" />
      </View>

      <Text className="text-center text-sm text-admin-muted">
        {filtered
          ? 'No se encontraron objetos con esos filtros.'
          : 'Todavía no se ha entregado ningún objeto.'}
      </Text>
    </View>
  )
}

export function ReturnedObjectsTable({
  onDetailsOpened,
}: {
  onDetailsOpened?: () => void
}) {
  const { width } = useWindowDimensions()
  const isCompact = width < 760

  const [items, setItems] = useState<ReturnedObject[]>([])
  const [loading, setLoading] = useState(true)
  const [page, setPage] = useState(1)
  const [total, setTotal] = useState(0)
  const [selected, setSelected] = useState<ReturnedObject | null>(null)

  const [objectFilter, setObjectFilter] = useState('')
  const [locationFilter, setLocationFilter] = useState('')
  const [returnedToFilter, setReturnedToFilter] = useState('')
  const [dateFilter, setDateFilter] = useState('')

  const [showNativeDatePicker, setShowNativeDatePicker] =
    useState(false)

  const filters: ReturnedObjectsFilters = {
    object: objectFilter,
    location: locationFilter,
    returnedTo: returnedToFilter,
    returnedDate: dateFilter,
  }

  const hasFilters =
    objectFilter.trim().length > 0 ||
    locationFilter.trim().length > 0 ||
    returnedToFilter.trim().length > 0 ||
    dateFilter.length > 0

  const load = useCallback(async () => {
    try {
      setLoading(true)

      const result = await getReturnedObjects(page, {
        object: objectFilter,
        location: locationFilter,
        returnedTo: returnedToFilter,
        returnedDate: dateFilter,
      })

      setItems(result.items)
      setTotal(result.total)
    } catch (error) {
      notify(
        'Error',
        error instanceof Error
          ? error.message
          : 'No se pudieron cargar los objetos entregados.',
      )
    } finally {
      setLoading(false)
    }
  }, [
    page,
    objectFilter,
    locationFilter,
    returnedToFilter,
    dateFilter,
  ])

  useEffect(() => {
    const timeout = setTimeout(() => {
      void load()
    }, 300)

    return () => clearTimeout(timeout)
  }, [load])

  useEffect(() => {
    setPage(1)
  }, [
    objectFilter,
    locationFilter,
    returnedToFilter,
    dateFilter,
  ])

  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE))
  const currentPage = Math.min(page, totalPages)

  const clearFilters = () => {
    setObjectFilter('')
    setLocationFilter('')
    setReturnedToFilter('')
    setDateFilter('')
    setPage(1)
  }

  const handleNativeDateChange = (
    event: DateTimePickerEvent,
    selectedDate?: Date,
  ) => {
    setShowNativeDatePicker(false)

    if (event.type === 'dismissed' || !selectedDate) {
      return
    }

    setDateFilter(formatInputDate(selectedDate))
  }

  return (
    <View className="gap-4">
      <View className="rounded-2xl border border-admin-border bg-white p-4 shadow-sm">
        <View className="mb-4 flex-row items-center justify-between">
          <View className="flex-row items-center gap-2">
            <Search size={17} color="#003366" />

            <Text className="text-sm font-bold text-admin-text">
              Buscar y filtrar
            </Text>
          </View>

          {hasFilters ? (
            <Pressable
              onPress={clearFilters}
              className="flex-row items-center gap-1 rounded-lg px-2 py-1.5 active:opacity-60"
            >
              <X size={14} color="#7F8C8D" />

              <Text className="text-xs font-semibold text-admin-muted">
                Limpiar filtros
              </Text>
            </Pressable>
          ) : null}
        </View>

        <View
          className={
            isCompact
              ? 'gap-3'
              : 'flex-row items-end gap-3'
          }
        >
          <FilterField
            label="Objeto"
            value={objectFilter}
            onChangeText={setObjectFilter}
            placeholder="Ej. Laptop, iPhone..."
          />

          <FilterField
            label="Lugar donde se encontró"
            value={locationFilter}
            onChangeText={setLocationFilter}
            placeholder="Ej. Biblioteca..."
          />

          <FilterField
            label="Entregado a"
            value={returnedToFilter}
            onChangeText={setReturnedToFilter}
            placeholder="Ej. Student001..."
          />

          <View className="flex-1">
            <Text className="mb-2 text-xs font-semibold text-admin-muted">
              Fecha de entrega
            </Text>

            {Platform.OS === 'web' ? (
              <View className="h-[42px] justify-center rounded-lg border border-admin-border bg-white px-3">
                <input
                  type="date"
                  value={dateFilter}
                  max={formatInputDate(new Date())}
                  onChange={(event) =>
                    setDateFilter(event.target.value)
                  }
                  style={{
                    width: '100%',
                    border: 'none',
                    outline: 'none',
                    background: 'transparent',
                    color: '#2C3E50',
                    fontSize: 14,
                    fontFamily: 'inherit',
                  }}
                />
              </View>
            ) : (
              <>
                <Pressable
                  onPress={() => setShowNativeDatePicker(true)}
                  className="h-[42px] flex-row items-center justify-between rounded-lg border border-admin-border bg-white px-3"
                >
                  <Text
                    className={
                      dateFilter
                        ? 'text-sm text-admin-text'
                        : 'text-sm text-admin-muted'
                    }
                  >
                    {dateFilter
                      ? displayFilterDate(dateFilter)
                      : 'Seleccionar fecha'}
                  </Text>

                  <CalendarDays size={16} color="#7F8C8D" />
                </Pressable>

                {showNativeDatePicker ? (
                  <DateTimePicker
                    value={parseInputDate(dateFilter)}
                    mode="date"
                    maximumDate={new Date()}
                    onChange={handleNativeDateChange}
                  />
                ) : null}
              </>
            )}
          </View>
        </View>
      </View>

      <View className="flex-row items-center justify-between px-1">
        <View>
          <Text className="text-sm font-semibold text-admin-text">
            {total} {total === 1 ? 'objeto encontrado' : 'objetos encontrados'}
          </Text>

          <Text className="mt-0.5 text-[11px] text-admin-muted">
            Se muestran máximo 12 objetos por página.
          </Text>
        </View>

        <Pressable
          onPress={() => void load()}
          disabled={loading}
          className="rounded-lg border border-admin-border px-3 py-2 active:opacity-60"
        >
          <Text className="text-xs font-semibold text-admin-text">
            Actualizar
          </Text>
        </Pressable>
      </View>

      {loading ? (
        <View className="items-center rounded-2xl border border-admin-border bg-white py-14 shadow-sm">
          <ActivityIndicator color="#003366" />

          <Text className="mt-3 text-sm text-admin-muted">
            Cargando objetos entregados...
          </Text>
        </View>
      ) : items.length === 0 ? (
        <View className="overflow-hidden rounded-2xl border border-admin-border bg-white shadow-sm">
          <EmptyState filtered={hasFilters} />
        </View>
      ) : isCompact ? (
        <View className="gap-3">
          {items.map((item) => (
            <Pressable
              key={item.objectId}
              onPress={() => {
                setSelected(item)
                onDetailsOpened?.()
              }}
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

              <Text
                numberOfLines={1}
                className="text-xs text-admin-muted"
              >
                Encontrado: {foundLocationLabel(item)}
              </Text>

              <Text numberOfLines={1} className="text-xs text-admin-muted">
                Resguardo: {currentLocationLabel(item)}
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
            <HeaderCell
              flex={COLUMN_FLEX[1]}
              label="Lugar donde se encontró"
            />
            <HeaderCell flex={COLUMN_FLEX[2]} label="Entregado a" />
            <HeaderCell
              flex={COLUMN_FLEX[3]}
              label="Fecha de entrega"
            />
          </View>

          {items.map((item, index) => (
            <Pressable
              key={item.objectId}
              onPress={() => {
                setSelected(item)
                onDetailsOpened?.()
              }}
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
                  <Text
                    numberOfLines={1}
                    className="text-sm text-admin-text"
                  >
                    {foundLocationLabel(item)}
                  </Text>

                  <Text
                    numberOfLines={1}
                    className="mt-0.5 text-xs text-admin-muted"
                  >
                    Resguardo: {currentLocationLabel(item)}
                  </Text>
                </View>
              </Cell>

              <Cell flex={COLUMN_FLEX[2]}>
                <Text
                  numberOfLines={1}
                  className="text-sm text-admin-text"
                >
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

      {total > 0 ? (
  <View className="flex-row flex-wrap items-center justify-between gap-3">
    <Text className="text-xs text-admin-muted">
      Página {currentPage} de {totalPages} · {total}{' '}
      {total === 1 ? 'objeto' : 'objetos'}
    </Text>

    <View className="flex-row flex-wrap items-center gap-2">
      <Pressable
        onPress={() =>
          setPage((current) => Math.max(1, current - 1))
        }
        disabled={currentPage === 1 || loading}
        className={`rounded-lg border border-admin-border px-3 py-2 ${
          currentPage === 1 || loading
            ? 'opacity-40'
            : 'active:opacity-70'
        }`}
      >
        <Text className="text-xs font-semibold text-admin-text">
          Anterior
        </Text>
      </Pressable>

      {Array.from(
        { length: totalPages },
        (_, index) => index + 1,
      ).map((pageNumber) => (
        <Pressable
          key={pageNumber}
          disabled={loading}
          onPress={() => setPage(pageNumber)}
          className={`h-9 min-w-9 items-center justify-center rounded-lg px-2 ${
            currentPage === pageNumber
              ? 'bg-admin-primary'
              : 'border border-admin-border bg-white'
          }`}
        >
          <Text
            className={`text-xs font-bold ${
              currentPage === pageNumber
                ? 'text-white'
                : 'text-admin-text'
            }`}
          >
            {pageNumber}
          </Text>
        </Pressable>
      ))}

      <Pressable
        onPress={() =>
          setPage((current) =>
            Math.min(totalPages, current + 1),
          )
        }
        disabled={currentPage >= totalPages || loading}
        className={`rounded-lg border border-admin-border px-3 py-2 ${
          currentPage >= totalPages || loading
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
        <DetailCard
          item={selected}
          onClose={() => setSelected(null)}
        />
      ) : null}
    </View>
  )
}

function FilterField({
  label,
  value,
  onChangeText,
  placeholder,
}: {
  label: string
  value: string
  onChangeText: (value: string) => void
  placeholder: string
}) {
  return (
    <View className="flex-1">
      <Text className="mb-2 text-xs font-semibold text-admin-muted">
        {label}
      </Text>

      <TextInput
        value={value}
        maxLength={150}
        onChangeText={onChangeText}
        placeholder={placeholder}
        className="h-[42px] rounded-lg border border-admin-border bg-white px-3 text-sm text-admin-text"
      />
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

        <Pressable
          onPress={onClose}
          className="px-2 py-1 active:opacity-60"
        >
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
        <DetailRow
          label="Categoría"
          value={item.categoryName}
        />

        <DetailRow
          label="Lugar donde se encontró"
          value={foundLocationLabel(item)}
        />

        <DetailRow
          label="Ubicación de resguardo"
          value={currentLocationLabel(item)}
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
      <Text className="text-xs font-medium text-admin-text">
        {label}
      </Text>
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
      <Text className="text-xs text-admin-muted">
        {label}
      </Text>

      <Text className="flex-1 text-right text-xs font-medium text-admin-text">
        {value}
      </Text>
    </View>
  )
}

function HeaderCell({
  flex,
  label,
}: {
  flex: number
  label: string
}) {
  return (
    <View
      style={{ flex }}
      className="px-4 py-2.5"
    >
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
    <View
      style={{ flex }}
      className="px-4 py-2.5"
    >
      {children}
    </View>
  )
}