import {
  getObjectById,
  type DashboardObject,
} from '@/adapters/supabase/item-repository'
import { useLocalSearchParams, useRouter } from 'expo-router'
import {
  AlertTriangle,
  ArrowLeft,
  Building2,
  MapPin,
  Package,
  Palette,
  SearchX,
  Tag,
  type LucideIcon,
} from 'lucide-react-native'
import { useEffect, useState } from 'react'
import {
  ActivityIndicator,
  Alert,
  Pressable,
  ScrollView,
  Text,
  View,
} from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'

const dateFormatter = new Intl.DateTimeFormat('es-MX', {
  day: '2-digit',
  month: 'long',
  year: 'numeric',
})

function statusInfo(
  status: DashboardObject['status'],
) {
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
  }
}

export default function ItemDetail() {
  const { id } =
    useLocalSearchParams<{ id: string }>()

  const router = useRouter()

  const [item, setItem] =
    useState<DashboardObject | null>(null)

  const [loading, setLoading] =
    useState(true)

  const [errorMessage, setErrorMessage] =
    useState<string | null>(null)

  useEffect(() => {
    if (!id) {
      setLoading(false)
      return
    }

    let mounted = true

    const loadItem = async () => {
      try {
        setLoading(true)
        setErrorMessage(null)

        const result =
          await getObjectById(id)

        if (mounted) {
          setItem(result)
        }
      } catch (error) {
        console.error(
          '[ITEM DETAIL] Error:',
          error,
        )

        if (mounted) {
          setErrorMessage(
            error instanceof Error
              ? error.message
              : 'No se pudo cargar el objeto.',
          )
        }
      } finally {
        if (mounted) {
          setLoading(false)
        }
      }
    }

    void loadItem()

    return () => {
      mounted = false
    }
  }, [id])

  const handleClaim = () => {
    Alert.alert(
      'Solicitar recuperación',
      'El flujo de reclamaciones se conectará en una siguiente etapa.',
    )
  }

  if (loading) {
    return (
      <View className="flex-1 items-center justify-center bg-white">
        <ActivityIndicator
          color="#003366"
        />

        <Text className="mt-3 text-sm text-neutral-500">
          Cargando objeto...
        </Text>
      </View>
    )
  }

  if (errorMessage) {
    return (
      <View className="flex-1 items-center justify-center gap-4 bg-white px-8">
        <AlertTriangle size={40} color="#EF6C00" />

        <Text className="text-center text-lg font-semibold text-neutral-900">
          No fue posible cargar el objeto
        </Text>

        <Text className="text-center text-neutral-500">
          {errorMessage}
        </Text>

        <Pressable
          onPress={() => router.back()}
          className="mt-2 rounded-lg bg-admin-primary px-5 py-3"
        >
          <Text className="font-semibold text-white">
            Regresar
          </Text>
        </Pressable>
      </View>
    )
  }

  if (!item) {
    return (
      <View className="flex-1 items-center justify-center gap-4 bg-white px-8">
        <SearchX size={40} color="#7F8C8D" />

        <Text className="text-center text-lg font-semibold text-neutral-900">
          No encontramos este objeto
        </Text>

        <Text className="text-center text-neutral-500">
          Es posible que el reporte ya no esté disponible.
        </Text>

        <Pressable
          onPress={() => router.back()}
          className="mt-2 rounded-lg bg-admin-primary px-5 py-3"
        >
          <Text className="font-semibold text-white">
            Regresar
          </Text>
        </Pressable>
      </View>
    )
  }

  const status = statusInfo(item.status)

  return (
    <ScrollView
      className="flex-1 bg-white"
      contentContainerStyle={{
        paddingBottom: 40,
      }}
    >
      <View className="bg-admin-primary px-5 py-8">
        <SafeAreaView edges={['top']}>
          <Pressable
            onPress={() => router.back()}
            className="mb-6 flex-row items-center gap-1.5 self-start rounded-lg bg-white/10 px-4 py-2"
          >
            <ArrowLeft size={16} color="#ffffff" />

            <Text className="font-semibold text-white">
              Regresar
            </Text>
          </Pressable>

          <Text className="text-sm font-semibold uppercase text-white/70">
            {item.reportType === 'lost'
              ? 'Objeto perdido'
              : 'Objeto encontrado'}
          </Text>

          <Text className="mt-2 text-3xl font-bold text-white">
            {item.title}
          </Text>

          <Text className="mt-2 text-sm text-white/70">
            ID: {item.objectId}
          </Text>
        </SafeAreaView>
      </View>

      <SafeAreaView
        edges={['bottom']}
        className="gap-6 px-5 pt-6"
      >
        <View className="flex-row flex-wrap items-center justify-between gap-3">
          <View
            style={{
              backgroundColor:
                status.backgroundColor,
            }}
            className="rounded-full px-4 py-2"
          >
            <Text
              style={{
                color: status.textColor,
              }}
              className="text-sm font-semibold"
            >
              {status.label}
            </Text>
          </View>

          <Text className="text-xs text-neutral-400">
            Reportado el{' '}
            {dateFormatter.format(
              item.createdAt,
            )}
          </Text>
        </View>

        <View className="flex-row flex-wrap gap-2">
          <InfoPill
            icon={Tag}
            label={item.categoryName}
          />

          <InfoPill
            icon={MapPin}
            label={item.building}
          />

          <InfoPill
            icon={Building2}
            label={item.campus}
          />

          {item.color ? (
            <InfoPill
              icon={Palette}
              label={item.color}
            />
          ) : null}

          {item.brand ? (
            <InfoPill
              icon={Tag}
              label={item.brand}
            />
          ) : null}

          {item.model ? (
            <InfoPill
              icon={Package}
              label={item.model}
            />
          ) : null}
        </View>

        <View className="rounded-xl border border-neutral-200 p-5">
          <Text className="mb-2 text-sm font-semibold text-neutral-900">
            Descripción
          </Text>

          <Text className="text-base leading-relaxed text-neutral-600">
            {item.description}
          </Text>
        </View>

        <View className="rounded-xl bg-neutral-50 p-5">
          <Text className="text-sm font-semibold text-neutral-900">
            Información del reporte
          </Text>

          <View className="mt-4 gap-3">
            <DetailRow
              label="Tipo"
              value={
                item.reportType === 'lost'
                  ? 'Perdido'
                  : 'Encontrado'
              }
            />

            <DetailRow
              label="Fecha del suceso"
              value={dateFormatter.format(
                item.eventDate,
              )}
            />

            <DetailRow
              label="Estado"
              value={status.label}
            />

            <DetailRow
              label="Categoría"
              value={item.categoryName}
            />

            <DetailRow
              label="Ubicación"
              value={`${item.building}, ${item.campus}`}
            />
          </View>
        </View>

        {item.reportType === 'found' &&
        item.status === 'available' ? (
          <Pressable
            onPress={handleClaim}
            className="items-center rounded-xl bg-admin-primary py-4 active:opacity-90"
          >
            <Text className="text-base font-semibold text-white">
              Solicitar recuperación
            </Text>
          </Pressable>
        ) : null}
      </SafeAreaView>
    </ScrollView>
  )
}

function InfoPill({
  icon: Icon,
  label,
}: {
  icon: LucideIcon
  label: string
}) {
  return (
    <View className="flex-row items-center gap-1.5 rounded-full bg-neutral-100 px-3 py-2">
      <Icon size={12} color="#3F3F46" />

      <Text className="text-xs font-medium text-neutral-700">
        {label}
      </Text>
    </View>
  )
}

function DetailRow({
  label,
  value,
}: {
  label: string
  value: string
}) {
  return (
    <View className="flex-row justify-between gap-4 border-b border-neutral-200 pb-3">
      <Text className="text-sm text-neutral-500">
        {label}
      </Text>

      <Text className="flex-1 text-right text-sm font-medium text-neutral-900">
        {value}
      </Text>
    </View>
  )
}