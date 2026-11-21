import {
  getFullObjectById,
  getObjectById,
  type DashboardObject,
  type FullObject,
} from '@/adapters/supabase/item-repository'
import {
  listObjectPhotos,
  type ObjectPhoto,
} from '@/adapters/supabase/photo-repository'
import { EditObjectForm } from '@/components/dashboard/EditObjectForm'
import { HandoverModal } from '@/components/dashboard/HandoverModal'
import { canManageItems } from '@/domain'
import { notify } from '@/lib/alert'
import { useSession } from '@/providers/session-provider'
import { Image } from 'expo-image'
import { useLocalSearchParams, useRouter } from 'expo-router'
import {
  AlertTriangle,
  ArrowLeft,
  Building2,
  ChevronLeft,
  ChevronRight,
  MapPin,
  Package,
  Palette,
  Pencil,
  SearchX,
  Tag,
  X,
  type LucideIcon,
} from 'lucide-react-native'
import { useEffect, useRef, useState } from 'react'
import {
  ActivityIndicator,
  Modal,
  Pressable,
  ScrollView,
  Text,
  View,
  useWindowDimensions,
} from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'

const dateFormatter = new Intl.DateTimeFormat('es-MX', {
  day: '2-digit',
  month: 'long',
  year: 'numeric',
})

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
  }
}

export default function ItemDetail() {
  const { id, edit } =
    useLocalSearchParams<{ id: string; edit?: string }>()

  const router = useRouter()
  const { session } = useSession()
  const { width: windowWidth, height: windowHeight } = useWindowDimensions()

  const [item, setItem] =
    useState<DashboardObject | null>(null)

  const [loading, setLoading] =
    useState(true)

  const [errorMessage, setErrorMessage] =
    useState<string | null>(null)

  /*
   * Ahora el detalle utiliza exactamente el mismo modal de
   * verificación y entrega que la Visión General.
   */
  const [handoverOpen, setHandoverOpen] =
    useState(false)

  const [photos, setPhotos] =
    useState<ObjectPhoto[]>([])

  const [photoViewerOpen, setPhotoViewerOpen] = useState(false)

  const [selectedPhotoIndex, setSelectedPhotoIndex] = useState(0)

  const selectedPhoto =
    photos[Math.min(selectedPhotoIndex, photos.length - 1)] ?? null

  const showPhoto = (index: number) => {
    if (photos.length === 0) return
    setSelectedPhotoIndex((index + photos.length) % photos.length)
  }

  const [editMode, setEditMode] =
    useState(false)

  const [editingObject, setEditingObject] =
    useState<FullObject | null>(null)

  const [editLoading, setEditLoading] =
    useState(false)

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

        const result = await getObjectById(id)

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

        const result = await listObjectPhotos(
          item.objectId,
          canManage,
        )

        if (mounted) {
          setPhotos(result)
          setSelectedPhotoIndex(0)
        }
      } catch (error) {
        console.error(
          '[ITEM DETAIL] Error cargando fotos:',
          error,
        )
      }
    }

    void loadPhotos()

    return () => {
      mounted = false
    }
  }, [item, session])

  /*
   * Se ejecuta cuando HandoverModal termina correctamente
   * una entrega.
   *
   * No mostramos notify() porque HandoverModal ya contiene
   * su propio modal de resultado.
   */
  const handleHandoverSuccess = async () => {
    setHandoverOpen(false)

    if (!id) {
      return
    }

    try {
      const refreshed = await getObjectById(id)
      setItem(refreshed)
    } catch (error) {
      console.error(
        '[ITEM DETAIL] Error actualizando objeto después de entrega:',
        error,
      )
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
        notify(
          'Error',
          'No se pudo cargar el objeto para editar.',
        )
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

  /*
   * Si se llegó aquí desde el lápiz de la tabla (?edit=1),
   * entra directamente a edición.
   */
  const autoEditRequestedRef = useRef(false)

  useEffect(() => {
    if (
      edit === '1' &&
      item &&
      !autoEditRequestedRef.current
    ) {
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

    notify(
      'Cambios guardados',
      'El objeto fue actualizado.',
    )
  }

  if (loading) {
    return (
      <View className="flex-1 items-center justify-center bg-white">
        <ActivityIndicator color="#003366" />

        <Text className="mt-3 text-sm text-admin-muted">
          Cargando objeto...
        </Text>
      </View>
    )
  }

  if (errorMessage) {
    return (
      <View className="flex-1 items-center justify-center gap-4 bg-white px-8">
        <AlertTriangle
          size={40}
          color="#EF6C00"
        />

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
        <SearchX
          size={40}
          color="#7F8C8D"
        />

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

  const isOperator = session
    ? canManageItems(session.user)
    : false

  const isAvailable =
    item.status === 'available'

  if (editMode && editingObject) {
    return (
      <ScrollView
        className="flex-1 bg-white"
        contentContainerStyle={{
          paddingBottom: 40,
        }}
      >
        <View className="bg-admin-primary px-4 py-6 sm:px-5 sm:py-8">
          <SafeAreaView edges={['top']}>
            <Pressable
              onPress={() => {
                setEditMode(false)
                setEditingObject(null)
              }}
              className="mb-6 flex-row items-center gap-1.5 self-start rounded-lg bg-white/10 px-4 py-2"
            >
              <ArrowLeft
                size={16}
                color="#ffffff"
              />

              <Text className="font-semibold text-white">
                Cancelar
              </Text>
            </Pressable>

            <Text className="text-sm font-semibold uppercase text-white/70">
              Editando objeto
            </Text>

            <Text className="mt-2 text-2xl font-bold text-white sm:text-3xl">
              {editingObject.title}
            </Text>
          </SafeAreaView>
        </View>

        <SafeAreaView
          edges={['bottom']}
          className="px-5 pt-6"
        >
          <View className="rounded-2xl border border-admin-border bg-white p-5 shadow-sm">
            <EditObjectForm
              objectId={editingObject.objectId}
              initial={editingObject}
              onSaved={() =>
                void handleEditSaved()
              }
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
    <>
      <ScrollView
        className="flex-1 bg-white"
        contentContainerStyle={{
          paddingBottom: 40,
        }}
      >
        <View className="bg-admin-primary px-4 py-6 sm:px-5 sm:py-8">
          <SafeAreaView edges={['top']}>
            <Text className="text-sm font-semibold uppercase text-white/70">
              Objeto encontrado
            </Text>

            <Text className="mt-2 text-2xl font-bold text-white sm:text-3xl">
              {item.title}
            </Text>

            <Text className="mt-2 text-sm text-white/70">
              ID: {item.objectId}
            </Text>
          </SafeAreaView>
        </View>

        {selectedPhoto ? (
          <View className="px-4 pt-4">
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Ampliar fotografía del objeto"
              onPress={() => setPhotoViewerOpen(true)}
              className="overflow-hidden rounded-2xl border border-admin-border bg-slate-100"
              style={{ width: '100%', height: Math.min(280, Math.max(160, windowHeight * 0.34)), maxHeight: windowHeight * 0.42 }}
            >
              <Image
                source={{ uri: selectedPhoto.url }}
                style={{ width: '100%', height: '100%' }}
                contentFit="contain"
                transition={200}
              />
              <View className="absolute bottom-0 left-0 right-0 flex-row items-center justify-center bg-black/55 px-3 py-2">
                <Text className="text-xs font-semibold text-white">
                  {photos.length > 1
                    ? `Foto ${selectedPhotoIndex + 1} de ${photos.length} · Toca para verla completa`
                    : 'Toca la imagen para verla completa'}
                </Text>
              </View>
            </Pressable>

            {photos.length > 1 ? (
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={{ gap: 8, paddingTop: 10 }}
              >
                {photos.map((photo, index) => (
                  <Pressable
                    key={photo.photoId}
                    accessibilityRole="button"
                    accessibilityLabel={`Ver foto ${index + 1} de ${photos.length}`}
                    accessibilityState={{ selected: index === selectedPhotoIndex }}
                    onPress={() => setSelectedPhotoIndex(index)}
                    className={
                      index === selectedPhotoIndex
                        ? 'overflow-hidden rounded-lg border-2 border-admin-primary'
                        : 'overflow-hidden rounded-lg border-2 border-transparent opacity-70'
                    }
                  >
                    <Image
                      source={{ uri: photo.url }}
                      style={{ width: Math.min(64, Math.max(48, windowWidth * 0.14)), height: Math.min(64, Math.max(48, windowWidth * 0.14)) }}
                      contentFit="cover"
                    />
                  </Pressable>
                ))}
              </ScrollView>
            ) : null}
          </View>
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
              label={`Encontrado: ${item.foundLocation || item.campus || 'Sin especificar'}`}
            />

            <InfoPill
              icon={Building2}
              label={`Resguardo: ${item.currentLocation || item.building || 'Sin especificar'}`}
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
                label="Lugar donde se encontró"
                value={item.foundLocation || item.campus || 'Sin especificar'}
              />

              <DetailRow
                label="Ubicación actual de resguardo"
                value={item.currentLocation || item.building || 'Sin especificar'}
              />
            </View>
          </View>

          {isOperator && isAvailable ? (
            <Pressable
              onPress={() =>
                void handleStartEdit()
              }
              disabled={editLoading}
              className="flex-row items-center justify-center gap-2 rounded-xl border border-admin-border bg-white py-3 active:opacity-70"
            >
              {editLoading ? (
                <ActivityIndicator
                  color="#003366"
                  size="small"
                />
              ) : (
                <Pencil
                  size={16}
                  color="#003366"
                />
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
                Acude a la oficina de objetos perdidos en{' '}
                {item.currentLocation || item.building || 'la oficina de objetos perdidos'} para verificarlo en persona y
                que te lo entreguen. No hay ningún trámite que
                hacer aquí.
              </Text>
            </View>
          ) : null}

          {isAvailable && isOperator ? (
            <Pressable
              onPress={() =>
                setHandoverOpen(true)
              }
              className="items-center rounded-xl bg-admin-primary py-4 active:opacity-90"
            >
              <Text className="text-base font-semibold text-white">
                Registrar entrega
              </Text>
            </Pressable>
          ) : null}
        </SafeAreaView>
      </ScrollView>

      {/*
       * MISMO MODAL utilizado en Visión General.
       * Aquí ya no existe un segundo flujo de entrega.
       */}
      <HandoverModal
        objectId={
          handoverOpen
            ? item.objectId
            : null
        }
        objectTitle={item.title}
        onClose={() =>
          setHandoverOpen(false)
        }
        onSuccess={() =>
          void handleHandoverSuccess()
        }
      />

      {selectedPhoto ? (
        <Modal
          visible={photoViewerOpen}
          transparent
          animationType="fade"
          statusBarTranslucent
          onRequestClose={() => setPhotoViewerOpen(false)}
        >
          <View
            className="flex-1 items-center justify-center bg-black"
            style={{ width: windowWidth, height: windowHeight }}
          >
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Cerrar fotografía"
              onPress={() => setPhotoViewerOpen(false)}
              className="absolute right-5 top-12 z-10 h-11 w-11 items-center justify-center rounded-full bg-white/15"
            >
              <X size={24} color="#FFFFFF" />
            </Pressable>

            <Image
              source={{ uri: selectedPhoto.url }}
              style={{
                width: windowWidth,
                height: windowHeight * 0.86,
              }}
              contentFit="contain"
              transition={200}
            />

            {photos.length > 1 ? (
              <>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Foto anterior"
                  onPress={() => showPhoto(selectedPhotoIndex - 1)}
                  className="absolute left-3 h-12 w-12 items-center justify-center rounded-full bg-white/15"
                  style={{ top: windowHeight / 2 - 24 }}
                >
                  <ChevronLeft size={28} color="#FFFFFF" />
                </Pressable>

                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Foto siguiente"
                  onPress={() => showPhoto(selectedPhotoIndex + 1)}
                  className="absolute right-3 h-12 w-12 items-center justify-center rounded-full bg-white/15"
                  style={{ top: windowHeight / 2 - 24 }}
                >
                  <ChevronRight size={28} color="#FFFFFF" />
                </Pressable>
              </>
            ) : null}

            <Text className="absolute bottom-8 px-6 text-center text-sm text-white/80">
              {photos.length > 1
                ? `${item.title} · ${selectedPhotoIndex + 1}/${photos.length}`
                : item.title}
            </Text>
          </View>
        </Modal>
      ) : null}
    </>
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
      <Icon
        size={12}
        color="#3F3F46"
      />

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