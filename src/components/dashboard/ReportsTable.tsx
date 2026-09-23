import type { DashboardObject } from '@/adapters/supabase/item-repository'
import { Eye, Pencil, Trash2 } from 'lucide-react-native'
import type { ReactNode } from 'react'
import { Pressable, ScrollView, Text, View } from 'react-native'

interface ReportsTableProps {
  items: DashboardObject[]
  onView: (item: DashboardObject) => void
  onEdit: (item: DashboardObject) => void
  onDelete: (item: DashboardObject) => void
}

const dateFormatter = new Intl.DateTimeFormat('es-MX', {
  day: '2-digit',
  month: '2-digit',
  year: 'numeric',
})

const COLUMN_WIDTHS = [
  90,
  190,
  140,
  160,
  110,
  110,
  150,
  110,
]

function reportTypeLabel(item: DashboardObject) {
  return item.reportType === 'lost'
    ? 'Perdido'
    : 'Encontrado'
}

function statusInfo(status: DashboardObject['status']) {
  switch (status) {
    case 'available':
      return {
        label: 'Disponible',
        backgroundColor: '#E8F5E9',
        textColor: '#2E7D32',
      }

    case 'claimed':
      return {
        label: 'Reclamado',
        backgroundColor: '#FFF3E0',
        textColor: '#EF6C00',
      }

    case 'awaiting_verification':
      return {
        label: 'En verificación',
        backgroundColor: '#FFF8E1',
        textColor: '#9A6700',
      }

    case 'returned':
      return {
        label: 'Devuelto',
        backgroundColor: '#E3F2FD',
        textColor: '#1565C0',
      }

    case 'closed':
      return {
        label: 'Cerrado',
        backgroundColor: '#F3F4F6',
        textColor: '#4B5563',
      }

    case 'cancelled':
      return {
        label: 'Cancelado',
        backgroundColor: '#FFEBEE',
        textColor: '#C62828',
      }

    default:
      return {
        label: status,
        backgroundColor: '#F3F4F6',
        textColor: '#4B5563',
      }
  }
}

export function ReportsTable({
  items,
  onView,
  onEdit,
  onDelete,
}: ReportsTableProps) {
  return (
    <View className="overflow-hidden rounded-lg border border-admin-border bg-white">
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
      >
        <View>
          <View className="flex-row border-b border-admin-border bg-neutral-50">
            <HeaderCell
              width={COLUMN_WIDTHS[0]}
              label="ID"
            />

            <HeaderCell
              width={COLUMN_WIDTHS[1]}
              label="Objeto"
            />

            <HeaderCell
              width={COLUMN_WIDTHS[2]}
              label="Categoría"
            />

            <HeaderCell
              width={COLUMN_WIDTHS[3]}
              label="Ubicación"
            />

            <HeaderCell
              width={COLUMN_WIDTHS[4]}
              label="Fecha"
            />

            <HeaderCell
              width={COLUMN_WIDTHS[5]}
              label="Tipo"
            />

            <HeaderCell
              width={COLUMN_WIDTHS[6]}
              label="Estado"
            />

            <HeaderCell
              width={COLUMN_WIDTHS[7]}
              label="Acciones"
            />
          </View>

          {items.length === 0 ? (
            <View className="items-center justify-center px-4 py-10">
              <Text className="text-sm text-admin-muted">
                No se encontraron reportes.
              </Text>
            </View>
          ) : (
            items.map((item) => {
              const type = reportTypeLabel(item)
              const status = statusInfo(item.status)

              return (
                <View
                  key={item.objectId}
                  className="flex-row items-center border-b border-admin-border"
                >
                  <Cell width={COLUMN_WIDTHS[0]}>
                    <Text className="text-xs font-bold text-admin-text">
                      {item.objectId.slice(0, 8)}
                    </Text>
                  </Cell>

                  <Cell width={COLUMN_WIDTHS[1]}>
                    <View>
                      <Text
                        numberOfLines={1}
                        className="text-xs font-semibold text-admin-text"
                      >
                        {item.title}
                      </Text>

                      {item.brand ? (
                        <Text
                          numberOfLines={1}
                          className="mt-1 text-[10px] text-admin-muted"
                        >
                          {item.brand}
                        </Text>
                      ) : null}
                    </View>
                  </Cell>

                  <Cell width={COLUMN_WIDTHS[2]}>
                    <Text
                      numberOfLines={1}
                      className="text-xs text-admin-text"
                    >
                      {item.categoryName}
                    </Text>
                  </Cell>

                  <Cell width={COLUMN_WIDTHS[3]}>
                    <View>
                      <Text
                        numberOfLines={1}
                        className="text-xs text-admin-text"
                      >
                        {item.building}
                      </Text>

                      <Text
                        numberOfLines={1}
                        className="mt-1 text-[10px] text-admin-muted"
                      >
                        {item.campus}
                      </Text>
                    </View>
                  </Cell>

                  <Cell width={COLUMN_WIDTHS[4]}>
                    <Text className="text-xs text-admin-text">
                      {dateFormatter.format(item.eventDate)}
                    </Text>
                  </Cell>

                  <Cell width={COLUMN_WIDTHS[5]}>
                    <View
                      className={`self-start rounded-full px-2.5 py-1 ${
                        item.reportType === 'lost'
                          ? 'bg-reportStatus-lost'
                          : 'bg-reportStatus-found'
                      }`}
                    >
                      <Text className="text-[11px] font-semibold text-white">
                        {type}
                      </Text>
                    </View>
                  </Cell>

                  <Cell width={COLUMN_WIDTHS[6]}>
                    <View
                      style={{
                        backgroundColor:
                          status.backgroundColor,
                      }}
                      className="self-start rounded-full px-2.5 py-1"
                    >
                      <Text
                        style={{
                          color: status.textColor,
                        }}
                        className="text-[11px] font-semibold"
                      >
                        {status.label}
                      </Text>
                    </View>
                  </Cell>

                  <Cell width={COLUMN_WIDTHS[7]}>
                    <View className="flex-row items-center gap-3">
                      <Pressable
                        onPress={() => onView(item)}
                        accessibilityLabel={`Ver ${item.title}`}
                        className="active:opacity-60"
                      >
                        <Eye size={16} color="#7F8C8D" />
                      </Pressable>

                      {item.isMine ? (
                        <>
                          <Pressable
                            onPress={() => onEdit(item)}
                            accessibilityLabel={`Editar ${item.title}`}
                            className="active:opacity-60"
                          >
                            <Pencil size={16} color="#7F8C8D" />
                          </Pressable>

                          <Pressable
                            onPress={() => onDelete(item)}
                            accessibilityLabel={`Eliminar ${item.title}`}
                            className="active:opacity-60"
                          >
                            <Trash2 size={16} color="#D9534F" />
                          </Pressable>
                        </>
                      ) : null}
                    </View>
                  </Cell>
                </View>
              )
            })
          )}
        </View>
      </ScrollView>
    </View>
  )
}

function HeaderCell({
  width,
  label,
}: {
  width: number
  label: string
}) {
  return (
    <View
      style={{ width }}
      className="px-3 py-3"
    >
      <Text className="text-[10px] font-semibold uppercase text-admin-muted">
        {label}
      </Text>
    </View>
  )
}

function Cell({
  width,
  children,
}: {
  width: number
  children: ReactNode
}) {
  return (
    <View
      style={{ width }}
      className="px-3 py-3"
    >
      {children}
    </View>
  )
}