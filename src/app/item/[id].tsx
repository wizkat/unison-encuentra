import {
  getFullObjectById,
  getObjectById,
  markObjectReturned,
  type DashboardObject,
  type FullObject,
} from '@/adapters/supabase/item-repository'
import {
  listObjectPhotos,
  type ObjectPhoto,
} from '@/adapters/supabase/photo-repository'
import { EditObjectForm } from '@/components/dashboard/EditObjectForm'
import { canManageItems } from '@/domain'
import { notify } from '@/lib/alert'
import { useSession } from '@/providers/session-provider'
import { Image } from 'expo-image'
import { useLocalSearchParams, useRouter } from 'expo-router'
import {
  AlertTriangle,
  ArrowLeft,
  Building2,
  MapPin,
  Package,
  Palette,
  Pencil,
  SearchX,
  Tag,
  type LucideIcon,
} from 'lucide-react-native'
import { useEffect, useRef, useState } from 'react'
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  Text,
  TextInput,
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
  const { id, edit } =
    useLocalSearchParams<{ id: string; edit?: string }>()

  const router = useRouter()
  const { session } = useSession()

  const [item, setItem] =
    useState<DashboardObject | null>(null)

  const [loading, setLoading] =
    useState(true)

  const [errorMessage, setErrorMessage] =
    useState<string | null>(null)

  const [handoverFormOpen, setHandoverFormOpen] =
    useState(false)

  const [handoverRecipient, setHandoverRecipient] =
    useState('')

  const [handoverNote, setHandoverNote] =
    useState('')

  const [handoverSubmitting, setHandoverSubmitting] =
    useState(false)

  const [photos, setPhotos] = useState<ObjectPhoto[]>([])

  const [editMode, setEditMode] = useState(false)
  const [editingObject, setEditingObject] = useState<FullObject | null>(
    null,
  )
  const [editLoading, setEditLoading] = useState(false)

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

  useEffect(() => {
    if (!item) {
      setPhotos([])
      return
    }

    let mounted = true

    const loadPhotos = async () => {
      try {
        const canManage = session
          ? canManageItems(session.user) || item.isMine
          : false

        const result = await listObjectPhotos(item.objectId, canManage)

        if (mounted) {
          setPhotos(result)
        }
      } catch (error) {
        console.error('[ITEM DETAIL] Error cargando fotos:', error)
      }
    }

    void loadPhotos()

    return () => {
      mounted = false
    }
  }, [item, session])

  const handleMarkReturned = async () => {
    if (!id) {
      return
    }

    if (handoverRecipient.trim().length < 3) {
      notify(
        'Falta información',
        'Especifica a quién se le entregó el objeto.',
      )
      return
    }

    if (handoverNote.trim().length < 10) {
      notify(
        'Falta información',
        'Describe cómo se verificó (mínimo 10 caracteres).',
      )
      return
    }

    try {
      setHandoverSubmitting(true)
      await markObjectReturned(id, handoverRecipient, handoverNote)
      setHandoverRecipient('')
      setHandoverNote('')
      setHandoverFormOpen(false)

      const refreshed = await getObjectById(id)
      setItem(refreshed)

      notify('Entrega registrada', 'El objeto ya fue entregado.')
    } catch (error) {
      notify(
        'No se pudo registrar la entrega',
        error instanceof Error
          ? error.message
          : 'Inténtalo de nuevo más tarde.',
      )
    } finally {
      setHandoverSubmitting(false)
    }
  }

  const handleStartEdit = async () => {
    if (!id) {
      return
    }

    if (item && item.status !== 'available') {
      notify(
        'No se puede editar',
        'Un objeto ya entregado no se puede editar.',
      )
      return
    }

    try {
      setEditLoading(true)
      const full = await getFullObjectById(id)

      if (!full) {
        notify('Error', 'No se pudo cargar el objeto para editar.')
        return
      }

      setEditingObject(full)
      setEditMode(true)
    } catch (error) {
      notify(
        'Error',
        error instanceof Error
          ? error.message
          : 'No se pudo cargar el objeto para editar.',
      )
    } finally {
      setEditLoading(false)
    }
  }

  // Si se llegó aquí desde el lápiz de la tabla (?edit=1), entra
  // directo a edición en vez de mostrar primero la vista de lectura.
  // El ref evita que un refresco de `item` después de guardar (que
  // cambia de referencia) vuelva a abrir el formulario solo.
  const autoEditRequestedRef = useRef(false)

  useEffect(() => {
    if (edit === '1' && item && !autoEditRequestedRef.current) {
      autoEditRequestedRef.current = true
      void handleStartEdit()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [edit, item])

  const handleEditSaved = async () => {
    setEditMode(false)
    setEditingObject(null)

    if (id) {
      const refreshed = await getObjectById(id)
      setItem(refreshed)
    }

    notify('Cambios guardados', 'El objeto fue actualizado.')
  }

  if (loading) {
    return (
      <View className="flex-1 items-center justify-center bg-white">
        <ActivityIndicator
          color="#003366"
        />

        <Text className="mt-3 text-sm text-admin-muted">
          Cargando objeto...
        </Text>
      </View>
    )
  }

  if (errorMessage) {
    return (
      <View className="flex-1 items-center justify-center gap-4 bg-white px-8">
        <AlertTriangle size={40} color="#EF6C00" />

        <Text className="text-center text-lg font-semibold text-admin-text">
          No fue posible cargar el objeto
        </Text>

        <Text className="text-center text-admin-muted">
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

        <Text className="text-center text-lg font-semibold text-admin-text">
          No encontramos este objeto
        </Text>

        <Text className="text-center text-admin-muted">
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

  const isOperator = session ? canManageItems(session.user) : false

  const isAvailable = item.status === 'available'

  if (editMode && editingObject) {
    return (
      <ScrollView
        className="flex-1 bg-white"
        contentContainerStyle={{ paddingBottom: 40 }}
      >
        <View className="bg-admin-primary px-5 py-8">
          <SafeAreaView edges={['top']}>
            <Pressable
              onPress={() => {
                setEditMode(false)
                setEditingObject(null)
              }}
              className="mb-6 flex-row items-center gap-1.5 self-start rounded-lg bg-white/10 px-4 py-2"
            >
              <ArrowLeft size={16} color="#ffffff" />
              <Text className="font-semibold text-white">Cancelar</Text>
            </Pressable>

            <Text className="text-sm font-semibold uppercase text-white/70">
              Editando objeto
            </Text>

            <Text className="mt-2 text-3xl font-bold text-white">
              {editingObject.title}
            </Text>
          </SafeAreaView>
        </View>

        <SafeAreaView edges={['bottom']} className="px-5 pt-6">
          <View className="rounded-2xl border border-admin-border bg-white p-5 shadow-sm">
            <EditObjectForm
              objectId={editingObject.objectId}
              initial={editingObject}
              onSaved={() => void handleEditSaved()}
              onCancel={() => {
                setEditMode(false)
                setEditingObject(null)
              }}
            />
          </View>
        </SafeAreaView>
      </ScrollView>
    )
  }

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
            Objeto encontrado
          </Text>

          <Text className="mt-2 text-3xl font-bold text-white">
            {item.title}
          </Text>

          <Text className="mt-2 text-sm text-white/70">
            ID: {item.objectId}
          </Text>
        </SafeAreaView>
      </View>

      {photos[0] ? (
        <Image
          source={{ uri: photos[0].url }}
          style={{ width: '100%', aspectRatio: 4 / 3 }}
          contentFit="cover"
          transition={200}
        />
      ) : null}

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

          <Text className="text-xs text-admin-muted">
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

        <View className="rounded-2xl border border-admin-border bg-white p-5 shadow-sm">
          <Text className="mb-2 text-sm font-semibold text-admin-text">
            Descripción
          </Text>

          <Text className="text-base leading-relaxed text-admin-muted">
            {item.description}
          </Text>
        </View>

        <View className="rounded-2xl bg-admin-bg p-5">
          <Text className="text-sm font-semibold text-admin-text">
            Información del reporte
          </Text>

          <View className="mt-4 gap-3">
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

        {isOperator && isAvailable ? (
          <Pressable
            onPress={() => void handleStartEdit()}
            disabled={editLoading}
            className="flex-row items-center justify-center gap-2 rounded-xl border border-admin-border bg-white py-3 active:opacity-70"
          >
            {editLoading ? (
              <ActivityIndicator color="#003366" size="small" />
            ) : (
              <Pencil size={16} color="#003366" />
            )}

            <Text className="text-sm font-semibold text-admin-primary">
              Editar objeto
            </Text>
          </Pressable>
        ) : null}

        {isAvailable && !isOperator ? (
          <View className="rounded-xl bg-blue-50 p-4">
            <Text className="text-sm font-semibold text-blue-900">
              ¿Es tuyo?
            </Text>

            <Text className="mt-1 text-sm leading-5 text-blue-800">
              Acude a la oficina de objetos perdidos en {item.building} para
              verificarlo en persona y que te lo entreguen. No hay ningún
              trámite que hacer aquí.
            </Text>
          </View>
        ) : null}

        {isAvailable && isOperator ? (
          <View className="gap-3">
            {handoverFormOpen ? (
              <View className="gap-3 rounded-xl border border-admin-border p-4">
                <View>
                  <Text className="mb-2 text-sm font-semibold text-admin-text">
                    ¿A quién se le entregó?
                  </Text>

                  <TextInput
                    value={handoverRecipient}
                    onChangeText={setHandoverRecipient}
                    placeholder="Nombre y, si la tiene, matrícula..."
                    className="rounded-lg border border-admin-border p-3 text-sm text-admin-text"
                  />
                </View>

                <View>
                  <Text className="mb-2 text-sm font-semibold text-admin-text">
                    ¿Cómo se verificó?
                  </Text>

                  <TextInput
                    value={handoverNote}
                    onChangeText={setHandoverNote}
                    placeholder="Ej. Mostró su credencial escolar, describió el contenido..."
                    multiline
                    numberOfLines={4}
                    className="min-h-[96px] rounded-lg border border-admin-border p-3 text-sm text-admin-text"
                    textAlignVertical="top"
                  />
                </View>

                <View className="flex-row gap-3">
                  <Pressable
                    onPress={() => {
                      setHandoverFormOpen(false)
                      setHandoverRecipient('')
                      setHandoverNote('')
                    }}
                    className="flex-1 items-center rounded-xl border border-admin-border py-3 active:opacity-70"
                  >
                    <Text className="text-sm font-semibold text-admin-text">
                      Cancelar
                    </Text>
                  </Pressable>

                  <Pressable
                    onPress={() => void handleMarkReturned()}
                    disabled={handoverSubmitting}
                    className="flex-1 items-center rounded-xl bg-admin-primary py-3 active:opacity-90"
                  >
                    <Text className="text-sm font-semibold text-white">
                      {handoverSubmitting
                        ? 'Guardando...'
                        : 'Confirmar entrega'}
                    </Text>
                  </Pressable>
                </View>
              </View>
            ) : (
              <Pressable
                onPress={() => setHandoverFormOpen(true)}
                className="items-center rounded-xl bg-admin-primary py-4 active:opacity-90"
              >
                <Text className="text-base font-semibold text-white">
                  Registrar entrega
                </Text>
              </Pressable>
            )}
          </View>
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
    <View className="flex-row items-center gap-1.5 rounded-full bg-admin-bg px-3 py-2">
      <Icon size={12} color="#3F3F46" />

      <Text className="text-xs font-medium text-admin-text">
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
    <View className="flex-row justify-between gap-4 border-b border-admin-border pb-3">
      <Text className="text-sm text-admin-muted">
        {label}
      </Text>

      <Text className="flex-1 text-right text-sm font-medium text-admin-text">
        {value}
      </Text>
    </View>
  )
}