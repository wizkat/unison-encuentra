import type { DashboardObject } from '@/adapters/supabase/item-repository'
import {
  Eye,
  MapPin,
  PackageCheck,
  Pencil,
  SearchX,
  Trash2,
} from 'lucide-react-native'
import type { ReactNode } from 'react'
import { Pressable, Text, useWindowDimensions, View } from 'react-native'

interface ReportsTableProps {
  items: DashboardObject[]
  canManage: boolean
  isAdmin: boolean
  onView: (item: DashboardObject) => void
  onEdit: (item: DashboardObject) => void
  onDelete: (item: DashboardObject) => void
  onHandover: (item: DashboardObject) => void
}

function canHandover(item: DashboardObject) {
  return item.status === 'available'
}

const dateFormatter = new Intl.DateTimeFormat('es-MX', {
  day: '2-digit',
  month: '2-digit',
  year: 'numeric',
})

// Pesos relativos de columna: el objeto y la ubicación llevan más
// texto, así que reciben más espacio. Suman al ancho disponible en
// vez de a un pixelaje fijo, para que la tabla llene el contenedor
// en vez de dejar una franja vacía en pantallas anchas.
//
// Sin columna de estado ni de tipo: todo objeto en el catálogo está
// 'available' y ya "encontrado" por definición — ninguna de las dos
// podía variar, así que no aportaban nada.
const COLUMN_FLEX = [2.4, 1.3, 1.7, 1, 0.9]

function EmptyState() {
  return (
    <View className="items-center gap-3 px-4 py-14">
      <View className="h-12 w-12 items-center justify-center rounded-full bg-admin-bg">
        <SearchX size={22} color="#7F8C8D" />
      </View>

      <Text className="text-sm text-admin-muted">
        No se encontraron reportes.
      </Text>
    </View>
  )
}

function RowActions({
  item,
  canManage,
  isAdmin,
  onView,
  onEdit,
  onDelete,
  onHandover,
}: {
  item: DashboardObject
  canManage: boolean
  isAdmin: boolean
  onView: (item: DashboardObject) => void
  onEdit: (item: DashboardObject) => void
  onDelete: (item: DashboardObject) => void
  onHandover: (item: DashboardObject) => void
}) {
  return (
    <View className="flex-row items-center gap-4">
      <Pressable
        onPress={() => onView(item)}
        accessibilityLabel={`Ver ${item.title}`}
        className="active:opacity-60"
      >
        <Eye size={16} color="#7F8C8D" />
      </Pressable>

      {canManage ? (
        <>
          <Pressable
            onPress={() => onEdit(item)}
            accessibilityLabel={`Editar ${item.title}`}
            className="active:opacity-60"
          >
            <Pencil size={16} color="#7F8C8D" />
          </Pressable>

          {canHandover(item) ? (
            <Pressable
              onPress={() => onHandover(item)}
              accessibilityLabel={`Registrar entrega de ${item.title}`}
              className="active:opacity-60"
            >
              <PackageCheck size={16} color="#2E7D32" />
            </Pressable>
          ) : null}

          {isAdmin ? (
            <Pressable
              onPress={() => onDelete(item)}
              accessibilityLabel={`Eliminar ${item.title}`}
              className="active:opacity-60"
            >
              <Trash2 size={16} color="#D9534F" />
            </Pressable>
          ) : null}
        </>
      ) : null}
    </View>
  )
}

export function ReportsTable({
  items,
  canManage,
  isAdmin,
  onView,
  onEdit,
  onDelete,
  onHandover,
}: ReportsTableProps) {
  const { width } = useWindowDimensions()
  const isCompact = width < 760

  if (items.length === 0) {
    return (
      <View className="overflow-hidden rounded-2xl border border-admin-border bg-white shadow-sm">
        <EmptyState />
      </View>
    )
  }

  if (isCompact) {
    return (
      <View className="gap-3">
        {items.map((item) => (
          <View
            key={item.objectId}
            className="gap-3 rounded-2xl border border-admin-border bg-white p-4 shadow-sm"
          >
            <View className="flex-1">
              <Text
                numberOfLines={1}
                className="text-sm font-semibold text-admin-text"
              >
                {item.title}
              </Text>

              {item.brand ? (
                <Text
                  numberOfLines={1}
                  className="mt-0.5 text-xs text-admin-muted"
                >
                  {item.brand}
                </Text>
              ) : null}
            </View>

            <Text className="text-[11px] text-admin-muted">
              {item.categoryName}
            </Text>

            <View className="flex-row items-center justify-between border-t border-admin-border pt-3">
              <View className="min-w-0 flex-1 gap-1">
                <View className="flex-row items-center gap-1">
                  <MapPin size={12} color="#7F8C8D" />
                  <Text numberOfLines={2} className="flex-1 text-xs text-admin-muted">
                    Encontrado: {item.foundLocation || item.campus || 'Sin especificar'}
                  </Text>
                </View>
                <View className="flex-row items-center gap-1">
                  <MapPin size={12} color="#7F8C8D" />
                  <Text numberOfLines={2} className="flex-1 text-xs text-admin-muted">
                    Resguardo: {item.currentLocation || item.building || 'Sin especificar'}
                  </Text>
                </View>
                <Text className="text-[11px] text-admin-muted">
                  {dateFormatter.format(item.eventDate)}
                </Text>
              </View>

              <RowActions
                item={item}
                canManage={canManage}
                isAdmin={isAdmin}
                onView={onView}
                onEdit={onEdit}
                onDelete={onDelete}
                onHandover={onHandover}
              />
            </View>
          </View>
        ))}
      </View>
    )
  }

  return (
    <View className="overflow-hidden rounded-2xl border border-admin-border bg-white shadow-sm">
      <View className="flex-row border-b border-admin-border bg-admin-bg">
        <HeaderCell flex={COLUMN_FLEX[0]} label="Objeto" />
        <HeaderCell flex={COLUMN_FLEX[1]} label="Categoría" />
        <HeaderCell flex={COLUMN_FLEX[2]} label="Ubicación" />
        <HeaderCell flex={COLUMN_FLEX[3]} label="Fecha" />
        <HeaderCell flex={COLUMN_FLEX[4]} label="Acciones" />
      </View>

      {items.map((item, index) => (
        <View
          key={item.objectId}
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

              {item.brand ? (
                <Text
                  numberOfLines={1}
                  className="mt-0.5 text-xs text-admin-muted"
                >
                  {item.brand}
                </Text>
              ) : null}
            </View>
          </Cell>

          <Cell flex={COLUMN_FLEX[1]}>
            <Text numberOfLines={1} className="text-sm text-admin-text">
              {item.categoryName}
            </Text>
          </Cell>

          <Cell flex={COLUMN_FLEX[2]}>
            <View>
              <Text numberOfLines={2} className="text-sm text-admin-text">
                Encontrado: {item.foundLocation || item.campus || 'Sin especificar'}
              </Text>

              <Text
                numberOfLines={2}
                className="mt-1 text-xs text-admin-muted"
              >
                Resguardo: {item.currentLocation || item.building || 'Sin especificar'}
              </Text>
            </View>
          </Cell>

          <Cell flex={COLUMN_FLEX[3]}>
            <Text className="text-sm text-admin-text">
              {dateFormatter.format(item.eventDate)}
            </Text>
          </Cell>

          <Cell flex={COLUMN_FLEX[4]}>
            <RowActions
              item={item}
              canManage={canManage}
              isAdmin={isAdmin}
              onView={onView}
              onEdit={onEdit}
              onDelete={onDelete}
              onHandover={onHandover}
            />
          </Cell>
        </View>
      ))}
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

function Cell({ flex, children }: { flex: number; children: ReactNode }) {
  return (
    <View style={{ flex }} className="px-4 py-3.5">
      {children}
    </View>
  )
}
