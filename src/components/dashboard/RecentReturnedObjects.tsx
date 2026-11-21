import {
    getDeliveryDisputes,
    getRecentReturnedObjects,
    openDeliveryDispute,
    type DeliveryDispute,
    type RecentReturnedObject,
} from '@/adapters/supabase/item-repository'
import {
    AlertTriangle,
    Building2,
    CheckCircle2,
    Clock3,
    MapPin,
    PackageCheck,
    X,
} from 'lucide-react-native'
import { useCallback, useEffect, useMemo, useState } from 'react'
import {
    ActivityIndicator,
    Modal,
    Pressable,
    ScrollView,
    Text,
    TextInput,
    View,
} from 'react-native'

export function RecentReturnedObjects({
  onDetailsOpened,
}: {
  onDetailsOpened?: () => void
}) {
  const [items, setItems] = useState<RecentReturnedObject[]>([])
  const [disputes, setDisputes] = useState<DeliveryDispute[]>([])
  const [loading, setLoading] = useState(true)
  const PAGE_SIZE = 12
  const [currentPage, setCurrentPage] = useState(1)   

  const [selected, setSelected] =
    useState<RecentReturnedObject | null>(null)

  const [reason, setReason] = useState('')
  const [submitting, setSubmitting] = useState(false)

  const [message, setMessage] = useState<{
    title: string
    text: string
  } | null>(null)

  const loadData = useCallback(async () => {
    try {
      setLoading(true)

      const [recent, currentDisputes] = await Promise.all([
        getRecentReturnedObjects(),
        getDeliveryDisputes(),
      ])

      setItems(recent)
      setDisputes(currentDisputes)
    } catch (error) {
      console.error(
        '[RECENT-RETURNED] Error cargando información:',
        error,
      )

      setMessage({
        title: 'Error',
        text:
          error instanceof Error
            ? error.message
            : 'No fue posible cargar las entregas recientes.',
      })
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void loadData()
  }, [loadData])

  const disputedObjectIds = useMemo(
  () =>
    new Set(
      disputes.map(
        (dispute) => dispute.objectId,
      ),
    ),
  [disputes],
)

const totalPages = Math.max(
  1,
  Math.ceil(items.length / PAGE_SIZE),
)

const paginatedItems = useMemo(() => {
  const start = (currentPage - 1) * PAGE_SIZE
  const end = start + PAGE_SIZE

  return items.slice(start, end)
}, [items, currentPage])

useEffect(() => {
  if (currentPage > totalPages) {
    setCurrentPage(totalPages)
  }
}, [currentPage, totalPages])

  const openModal = (item: RecentReturnedObject) => {
    setReason('')
    setSelected(item)
  }

  const closeModal = () => {
    if (submitting) {
      return
    }

    setSelected(null)
    setReason('')
  }

  const submitDispute = async () => {
    if (!selected) {
      return
    }

    const trimmedReason = reason.trim()

    if (trimmedReason.length < 10 || trimmedReason.length > 500) {
      setMessage({
        title: 'Motivo incompleto',
        text: 'El motivo debe contener entre 10 y 500 caracteres.',
      })

      return
    }

    try {
      setSubmitting(true)

      await openDeliveryDispute(
        selected.objectId,
        trimmedReason,
      )

      setSelected(null)
      setReason('')

      await loadData()

      setMessage({
        title: 'Disputa registrada',
        text:
          'La entrega quedó en disputa. Acude a coordinación para que el caso sea revisado presencialmente.',
      })
    } catch (error) {
      console.error(
        '[RECENT-RETURNED] Error registrando disputa:',
        error,
      )

      setMessage({
        title: 'No se pudo registrar',
        text:
          error instanceof Error
            ? error.message
            : 'No fue posible registrar la disputa.',
      })
    } finally {
      setSubmitting(false)
    }
  }

  if (loading) {
    return (
      <View className="items-center py-12">
        <ActivityIndicator color="#003366" />

        <Text className="mt-3 text-sm text-admin-muted">
          Cargando entregas recientes...
        </Text>
      </View>
    )
  }

  return (
    <>
      <View className="mb-5 rounded-2xl border border-admin-border bg-white p-5">
        <View className="flex-row items-start gap-3">
          <View className="h-10 w-10 items-center justify-center rounded-xl bg-admin-primaryLight">
            <Clock3 size={19} color="#003366" />
          </View>

          <View className="flex-1">
            <Text className="font-bold text-admin-text">
              Entregas de las últimas 48 horas
            </Text>

            <Text className="mt-1 text-sm leading-5 text-admin-muted">
              Si reconoces una entrega que consideras incorrecta,
              puedes ponerla en disputa. La revisión se realiza
              presencialmente en coordinación.
            </Text>
          </View>
        </View>
      </View>

      {items.length === 0 ? (
        <View className="items-center rounded-2xl border border-admin-border bg-white px-6 py-12">
          <PackageCheck size={32} color="#7F8C8D" />

          <Text className="mt-4 font-bold text-admin-text">
            No hay entregas recientes
          </Text>

          <Text className="mt-2 max-w-md text-center text-sm leading-5 text-admin-muted">
            No se han registrado entregas durante las últimas
            48 horas.
          </Text>
        </View>
      ) : (
        <View className="gap-3">
          {paginatedItems.map((item) => {
            
            const userDispute = disputes.find(
  (dispute) => dispute.objectId === item.objectId,
)

const alreadyDisputed = Boolean(userDispute)

const disputeResolved =
  userDispute?.status === 'resolved'

            return (
              <View
  key={item.objectId}
  className="rounded-xl border border-admin-border bg-white px-4 py-3"
>
                <View className="flex-row items-start justify-between gap-3">
                  <Pressable
                    onPress={() => {
                      setSelected(item)
                      onDetailsOpened?.()
                    }}
                    className="flex-1 active:opacity-70"
                  >
                    <Text className="text-base font-bold text-admin-text">
                      {item.title}
                    </Text>

                    <Text className="mt-1 text-xs font-semibold text-admin-primary">
                      {item.categoryName}
                    </Text>
                  </Pressable>

                  {alreadyDisputed ? (
  <View
    className={`rounded-full px-3 py-1.5 ${
      disputeResolved
        ? 'bg-green-50'
        : 'bg-amber-50'
    }`}
  >
    <Text
      className={`text-xs font-semibold ${
        disputeResolved
          ? 'text-green-700'
          : 'text-amber-700'
      }`}
    >
      {disputeResolved
        ? 'Disputa atendida'
        : 'En disputa'}
    </Text>
  </View>
) : (
  <Pressable
    disabled={!item.canDispute}
    onPress={() => openModal(item)}
    className={`rounded-lg px-4 py-2 ${
      item.canDispute
        ? 'bg-admin-primary active:opacity-80'
        : 'bg-gray-200'
    }`}
  >
    <Text
      className={`text-xs font-bold ${
        item.canDispute
          ? 'text-white'
          : 'text-gray-500'
      }`}
    >
      {item.canDispute
        ? 'Disputar'
        : 'Periodo finalizado'}
    </Text>
  </Pressable>
)}
                </View>

                {item.description ? (
                  <Text
  numberOfLines={1}
  className="mt-1 text-xs text-admin-muted"
>
                    {item.description}
                  </Text>
                ) : null}

                <View className="mt-2 flex-row items-start gap-2">
                  <MapPin size={14} color="#7F8C8D" />
                  <Text className="flex-1 text-xs text-admin-muted">
                    Encontrado: {item.foundLocation?.trim() || item.campus || 'Ubicación no especificada'}
                  </Text>
                </View>

                <View className="mt-1 flex-row items-start gap-2">
                  <Building2 size={14} color="#7F8C8D" />
                  <Text className="flex-1 text-xs text-admin-muted">
                    Resguardo: {item.currentLocation?.trim() || item.building || 'Ubicación no especificada'}
                  </Text>
                </View>

                <View className="mt-1 flex-row items-center gap-2">
                  <Clock3 size={14} color="#7F8C8D" />

                  <Text className="text-xs text-admin-muted">
                    Puedes disputar hasta:{' '}
                    {item.disputeDeadline.toLocaleString()}
                  </Text>
                </View>
              </View>
            )
          })}
        {selected ? (
          <View className="mt-2 gap-3 rounded-2xl border border-admin-border bg-white p-5 shadow-sm">
            <View className="flex-row items-center justify-between">
              <Text className="flex-1 text-base font-bold text-admin-text">
                Detalles: {selected.title}
              </Text>
              <Pressable onPress={() => setSelected(null)} className="px-2 py-1">
                <Text className="text-xs font-semibold text-admin-muted">Cerrar</Text>
              </Pressable>
            </View>
            {selected.description ? (
              <Text className="text-sm leading-6 text-admin-muted">{selected.description}</Text>
            ) : null}
            <View className="gap-2 rounded-xl bg-admin-bg p-4">
              <Text className="text-xs text-admin-text">Categoría: {selected.categoryName}</Text>
              <Text className="text-xs text-admin-text">Lugar donde se encontró: {selected.foundLocation?.trim() || selected.campus || 'Ubicación no especificada'}</Text>
              <Text className="text-xs text-admin-text">Ubicación actual: {selected.currentLocation?.trim() || selected.building || 'Ubicación no especificada'}</Text>
              <Text className="text-xs text-admin-text">Fecha de entrega: {selected.returnedAt.toLocaleString()}</Text>
              <Text className="text-xs text-admin-text">Entregado a: {selected.returnedTo}</Text>
            </View>
          </View>
        ) : null}
        {totalPages > 1 ? (
  <View className="mt-5 flex-row items-center justify-center gap-2">
    <Pressable
      disabled={currentPage === 1}
      onPress={() =>
        setCurrentPage((page) =>
          Math.max(1, page - 1),
        )
      }
      className={`rounded-lg border px-3 py-2 ${
        currentPage === 1
          ? 'border-gray-200 bg-gray-100'
          : 'border-admin-border bg-white active:bg-gray-50'
      }`}
    >
      <Text
        className={`text-xs font-semibold ${
          currentPage === 1
            ? 'text-gray-400'
            : 'text-admin-text'
        }`}
      >
        Anterior
      </Text>
    </Pressable>

    {Array.from(
      { length: totalPages },
      (_, index) => index + 1,
    ).map((page) => (
      <Pressable
        key={page}
        onPress={() => setCurrentPage(page)}
        className={`h-9 min-w-9 items-center justify-center rounded-lg px-2 ${
          currentPage === page
            ? 'bg-admin-primary'
            : 'border border-admin-border bg-white'
        }`}
      >
        <Text
          className={`text-xs font-bold ${
            currentPage === page
              ? 'text-white'
              : 'text-admin-text'
          }`}
        >
          {page}
        </Text>
      </Pressable>
    ))}

    <Pressable
      disabled={currentPage === totalPages}
      onPress={() =>
        setCurrentPage((page) =>
          Math.min(totalPages, page + 1),
        )
      }
      className={`rounded-lg border px-3 py-2 ${
        currentPage === totalPages
          ? 'border-gray-200 bg-gray-100'
          : 'border-admin-border bg-white active:bg-gray-50'
      }`}
    >
      <Text
        className={`text-xs font-semibold ${
          currentPage === totalPages
            ? 'text-gray-400'
            : 'text-admin-text'
        }`}
      >
        Siguiente
      </Text>
    </Pressable>
  </View>
) : null}
        </View>
      )}

      <Modal
        transparent
        animationType="fade"
        visible={selected !== null}
        onRequestClose={closeModal}
      >
        <View className="flex-1 items-center justify-center bg-black/50 px-4">
          <View className="w-full max-w-lg max-h-[92%] rounded-2xl bg-white shadow-lg">
            <View className="flex-row items-center justify-between border-b border-admin-border px-5 py-4">
              <View className="flex-1 pr-3">
                <Text className="text-lg font-bold text-admin-text">
                  Poner entrega en disputa
                </Text>

                <Text className="mt-1 text-xs text-admin-muted">
                  {selected?.title}
                </Text>
              </View>

              <Pressable
                disabled={submitting}
                onPress={closeModal}
                className="rounded-lg p-2 active:bg-black/5"
              >
                <X size={19} color="#2C3E50" />
              </Pressable>
            </View>

            <ScrollView className="max-h-[78vh]">
              <View className="p-4 sm:p-5">
                <View className="rounded-xl bg-amber-50 p-4">
                  <View className="flex-row items-start gap-2">
                    <AlertTriangle
                      size={17}
                      color="#B45309"
                    />

                    <Text className="flex-1 text-sm leading-5 text-amber-800">
                      Poner una entrega en disputa no significa
                      que el objeto sea tuyo ni revierte la
                      entrega. El caso deberá revisarse
                      presencialmente en coordinación.
                    </Text>
                  </View>
                </View>

                <Text className="mb-2 mt-5 text-sm font-semibold text-admin-text">
                  ¿Por qué deseas disputar esta entrega?
                </Text>

                <TextInput
                  value={reason}
                  maxLength={500}
                  onChangeText={setReason}
                  editable={!submitting}
                  multiline
                  numberOfLines={5}
                  maxLength={500}
                  placeholder="Describe brevemente por qué consideras que esta entrega debe revisarse..."
                  textAlignVertical="top"
                  className="min-h-32 rounded-xl border border-admin-border bg-white px-4 py-3 text-sm text-admin-text"
                />

                <Text className="mt-1 text-right text-xs text-admin-muted">
                  {reason.length}/500
                </Text>

                <View className="mt-6 flex-row justify-end gap-3">
                  <Pressable
                    disabled={submitting}
                    onPress={closeModal}
                    className="rounded-xl border border-admin-border px-5 py-3 active:opacity-70"
                  >
                    <Text className="text-sm font-semibold text-admin-text">
                      Cancelar
                    </Text>
                  </Pressable>

                  <Pressable
                    disabled={
                      submitting ||
                      (reason.trim().length < 10 || reason.trim().length > 500)
                    }
                    onPress={() => void submitDispute()}
                    className={`rounded-xl px-5 py-3 ${
                      submitting ||
                      (reason.trim().length < 10 || reason.trim().length > 500)
                        ? 'bg-gray-300'
                        : 'bg-admin-primary active:opacity-80'
                    }`}
                  >
                    {submitting ? (
                      <ActivityIndicator
                        size="small"
                        color="#FFFFFF"
                      />
                    ) : (
                      <Text className="text-sm font-bold text-white">
                        Registrar disputa
                      </Text>
                    )}
                  </Pressable>
                </View>
              </View>
            </ScrollView>
          </View>
        </View>
      </Modal>

      <Modal
        transparent
        animationType="fade"
        visible={message !== null}
        onRequestClose={() => setMessage(null)}
      >
        <View className="flex-1 items-center justify-center bg-black/50 px-4">
          <View className="w-full max-w-sm rounded-2xl bg-white p-6 shadow-lg">
            <View className="items-center">
              <View className="h-12 w-12 items-center justify-center rounded-full bg-admin-primaryLight">
                <CheckCircle2
                  size={24}
                  color="#003366"
                />
              </View>

              <Text className="mt-4 text-center text-lg font-bold text-admin-text">
                {message?.title}
              </Text>

              <Text className="mt-2 text-center text-sm leading-5 text-admin-muted">
                {message?.text}
              </Text>

              <Pressable
                onPress={() => setMessage(null)}
                className="mt-6 w-full items-center rounded-xl bg-admin-primary px-4 py-3 active:opacity-80"
              >
                <Text className="font-bold text-white">
                  Entendido
                </Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>
    </>
  )
}