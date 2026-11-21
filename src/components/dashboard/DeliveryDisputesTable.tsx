import {
  getDeliveryDisputes,
  resolveDeliveryDispute,
  type DeliveryDispute,
} from '@/adapters/supabase/item-repository'
import { supabase } from '@/adapters/supabase/client'
import {
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock3,
  RefreshCw,
  User,
  Users,
  X,
} from 'lucide-react-native'
import {
  useCallback,
  useEffect,
  useMemo,
  useState,
} from 'react'
import {
  ActivityIndicator,
  Modal,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
} from 'react-native'

interface DisputeWithDetails extends DeliveryDispute {
  objectTitle: string
  userName: string
  userEmail: string
  studentId: string | null
}

interface DisputeGroup {
  objectId: string
  objectTitle: string
  disputes: DisputeWithDetails[]
  openCount: number
  resolvedCount: number
}

type FilterStatus = 'all' | 'open' | 'resolved'

const PAGE_SIZE = 12

export function DeliveryDisputesTable() {
  const [items, setItems] = useState<DisputeWithDetails[]>([])
  const [loading, setLoading] = useState(true)

  const [statusFilter, setStatusFilter] =
    useState<FilterStatus>('open')

  const [expandedObjectId, setExpandedObjectId] =
    useState<string | null>(null)

  const [currentPage, setCurrentPage] = useState(1)

  const [selected, setSelected] =
    useState<DisputeWithDetails | null>(null)

  const [resolutionNote, setResolutionNote] = useState('')
  const [submitting, setSubmitting] = useState(false)

  const [message, setMessage] = useState<{
    title: string
    text: string
  } | null>(null)

  const loadData = useCallback(async () => {
    try {
      setLoading(true)

      const disputes = await getDeliveryDisputes()

      const enriched = await Promise.all(
        disputes.map(async (dispute) => {
          const [objectResult, profileResult] =
            await Promise.all([
              supabase
                .from('objects')
                .select('title')
                .eq('object_id', dispute.objectId)
                .maybeSingle(),

              supabase
                .from('profiles')
                .select(
                  'display_name, email, student_id',
                )
                .eq('id', dispute.openedBy)
                .maybeSingle(),
            ])

          if (objectResult.error) {
            console.error(
              '[DISPUTES] Error cargando objeto:',
              objectResult.error,
            )
          }

          if (profileResult.error) {
            console.error(
              '[DISPUTES] Error cargando usuario:',
              profileResult.error,
            )
          }

          return {
            ...dispute,

            objectTitle:
              objectResult.data?.title ??
              'Objeto no disponible',

            userName:
              profileResult.data?.display_name ??
              'Usuario no disponible',

            userEmail:
              profileResult.data?.email ?? '',

            studentId:
              profileResult.data?.student_id ?? null,
          }
        }),
      )

      setItems(enriched)
    } catch (error) {
      console.error(
        '[DISPUTES] Error cargando disputas:',
        error,
      )

      setMessage({
        title: 'Error',
        text:
          error instanceof Error
            ? error.message
            : 'No fue posible cargar las disputas.',
      })
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void loadData()
  }, [loadData])

  const filteredItems = useMemo(() => {
    if (statusFilter === 'all') {
      return items
    }

    return items.filter(
      (item) => item.status === statusFilter,
    )
  }, [items, statusFilter])

  /*
   * Agrupamos por objeto.
   *
   * Un objeto puede tener muchas disputas de usuarios
   * diferentes, pero solamente aparecerá una vez en
   * el listado principal.
   */
  const groupedItems = useMemo<DisputeGroup[]>(() => {
    const groups = new Map<string, DisputeWithDetails[]>()

    filteredItems.forEach((item) => {
      const current = groups.get(item.objectId) ?? []

      current.push(item)

      groups.set(item.objectId, current)
    })

    return Array.from(groups.entries()).map(
      ([objectId, disputes]) => ({
        objectId,
        objectTitle:
          disputes[0]?.objectTitle ??
          'Objeto no disponible',

        disputes,

        openCount: disputes.filter(
          (dispute) => dispute.status === 'open',
        ).length,

        resolvedCount: disputes.filter(
          (dispute) => dispute.status === 'resolved',
        ).length,
      }),
    )
  }, [filteredItems])

  const totalPages = Math.max(
    1,
    Math.ceil(groupedItems.length / PAGE_SIZE),
  )

  const paginatedGroups = useMemo(() => {
    const start = (currentPage - 1) * PAGE_SIZE

    return groupedItems.slice(
      start,
      start + PAGE_SIZE,
    )
  }, [groupedItems, currentPage])

  useEffect(() => {
    setCurrentPage(1)
    setExpandedObjectId(null)
  }, [statusFilter])

  useEffect(() => {
    if (currentPage > totalPages) {
      setCurrentPage(totalPages)
    }
  }, [currentPage, totalPages])

  const openCount = useMemo(
    () =>
      items.filter((item) => item.status === 'open')
        .length,
    [items],
  )

  const resolvedCount = useMemo(
    () =>
      items.filter(
        (item) => item.status === 'resolved',
      ).length,
    [items],
  )

  const openResolveModal = (
    item: DisputeWithDetails,
  ) => {
    setResolutionNote('')
    setSelected(item)
  }

  const closeResolveModal = () => {
    if (submitting) {
      return
    }

    setSelected(null)
    setResolutionNote('')
  }

  const handleResolve = async () => {
    if (!selected) {
      return
    }

    const note = resolutionNote.trim()

    if (note.length < 10 || note.length > 1000) {
      setMessage({
        title: 'Resolución incompleta',
        text: 'La resolución debe contener entre 10 y 1000 caracteres.',
      })

      return
    }

    try {
      setSubmitting(true)

      await resolveDeliveryDispute(
        selected.disputeId,
        note,
      )

      setSelected(null)
      setResolutionNote('')

      await loadData()

      setMessage({
        title: 'Disputa resuelta',
        text:
          'La resolución quedó registrada correctamente. El estado de entrega del objeto no fue modificado.',
      })
    } catch (error) {
      console.error(
        '[DISPUTES] Error resolviendo disputa:',
        error,
      )

      setMessage({
        title: 'No se pudo resolver',
        text:
          error instanceof Error
            ? error.message
            : 'No fue posible resolver la disputa.',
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
          Cargando disputas...
        </Text>
      </View>
    )
  }

  return (
    <>
      {/* Filtros */}
      <View className="mb-4 flex-row flex-wrap items-center justify-between gap-3">
        <View className="flex-row flex-wrap gap-2">
          <Pressable
            onPress={() => setStatusFilter('open')}
            className={`rounded-lg px-4 py-2 ${
              statusFilter === 'open'
                ? 'bg-admin-primary'
                : 'border border-admin-border bg-white'
            }`}
          >
            <Text
              className={`text-sm font-semibold ${
                statusFilter === 'open'
                  ? 'text-white'
                  : 'text-admin-text'
              }`}
            >
              Abiertas ({openCount})
            </Text>
          </Pressable>

          <Pressable
            onPress={() =>
              setStatusFilter('resolved')
            }
            className={`rounded-lg px-4 py-2 ${
              statusFilter === 'resolved'
                ? 'bg-admin-primary'
                : 'border border-admin-border bg-white'
            }`}
          >
            <Text
              className={`text-sm font-semibold ${
                statusFilter === 'resolved'
                  ? 'text-white'
                  : 'text-admin-text'
              }`}
            >
              Resueltas ({resolvedCount})
            </Text>
          </Pressable>

          <Pressable
            onPress={() => setStatusFilter('all')}
            className={`rounded-lg px-4 py-2 ${
              statusFilter === 'all'
                ? 'bg-admin-primary'
                : 'border border-admin-border bg-white'
            }`}
          >
            <Text
              className={`text-sm font-semibold ${
                statusFilter === 'all'
                  ? 'text-white'
                  : 'text-admin-text'
              }`}
            >
              Todas ({items.length})
            </Text>
          </Pressable>
        </View>

        <Pressable
          onPress={() => void loadData()}
          className="flex-row items-center gap-2 rounded-lg border border-admin-primary px-3 py-2 active:opacity-70"
        >
          <RefreshCw
            size={14}
            color="#003366"
          />

          <Text className="text-xs font-semibold text-admin-primary">
            Actualizar
          </Text>
        </Pressable>
      </View>

      {/* Sin resultados */}
      {groupedItems.length === 0 ? (
        <View className="items-center rounded-2xl border border-admin-border bg-white px-6 py-12">
          <CheckCircle2
            size={32}
            color="#7F8C8D"
          />

          <Text className="mt-4 font-bold text-admin-text">
            No hay disputas
          </Text>

          <Text className="mt-2 text-center text-sm text-admin-muted">
            No hay disputas que coincidan con el
            estado seleccionado.
          </Text>
        </View>
      ) : (
        <>
          {/* Objetos agrupados */}
          <View className="gap-2">
            {paginatedGroups.map((group) => {
              const expanded =
                expandedObjectId === group.objectId

              return (
                <View
                  key={group.objectId}
                  className="overflow-hidden rounded-xl border border-admin-border bg-white"
                >
                  {/* Resumen del objeto */}
                  <Pressable
                    onPress={() =>
                      setExpandedObjectId(
                        expanded
                          ? null
                          : group.objectId,
                      )
                    }
                    className="flex-row items-center justify-between gap-4 px-4 py-3 active:bg-gray-50"
                  >
                    <View className="min-w-0 flex-1">
                      <Text
                        numberOfLines={1}
                        className="text-sm font-bold text-admin-text"
                      >
                        {group.objectTitle}
                      </Text>

                      <View className="mt-1 flex-row flex-wrap items-center gap-2">
                        <View className="flex-row items-center gap-1">
                          <Users
                            size={13}
                            color="#7F8C8D"
                          />

                          <Text className="text-xs text-admin-muted">
                            {group.disputes.length}{' '}
                            {group.disputes.length === 1
                              ? 'disputa'
                              : 'disputas'}
                          </Text>
                        </View>

                        {statusFilter === 'all' &&
                        group.openCount > 0 ? (
                          <View className="rounded-full bg-amber-50 px-2 py-0.5">
                            <Text className="text-xs font-semibold text-amber-700">
                              {group.openCount}{' '}
                              {group.openCount === 1
                                ? 'abierta'
                                : 'abiertas'}
                            </Text>
                          </View>
                        ) : null}

                        {statusFilter === 'all' &&
                        group.resolvedCount > 0 ? (
                          <View className="rounded-full bg-green-50 px-2 py-0.5">
                            <Text className="text-xs font-semibold text-green-700">
                              {group.resolvedCount}{' '}
                              {group.resolvedCount === 1
                                ? 'resuelta'
                                : 'resueltas'}
                            </Text>
                          </View>
                        ) : null}
                      </View>
                    </View>

                    <View className="flex-row items-center gap-2">
                      <View className="rounded-lg bg-admin-primaryLight px-3 py-1.5">
                        <Text className="text-xs font-semibold text-admin-primary">
                          {expanded
                            ? 'Ocultar'
                            : 'Ver'}
                        </Text>
                      </View>

                      {expanded ? (
                        <ChevronUp
                          size={17}
                          color="#003366"
                        />
                      ) : (
                        <ChevronDown
                          size={17}
                          color="#003366"
                        />
                      )}
                    </View>
                  </Pressable>

                  {/* Disputas del objeto */}
                  {expanded ? (
                    <View className="border-t border-admin-border bg-admin-bg px-3 py-3">
                      <View className="gap-2">
                        {group.disputes.map(
                          (item) => (
                            <View
                              key={item.disputeId}
                              className="rounded-xl border border-admin-border bg-white p-4"
                            >
                              {/* Usuario + estado */}
                              <View className="flex-row items-start justify-between gap-3">
                                <View className="flex-row items-start gap-2">
                                  <User
                                    size={16}
                                    color="#003366"
                                  />

                                  <View>
                                    <Text className="text-sm font-semibold text-admin-text">
                                      {item.userName}
                                    </Text>

                                    {item.studentId ? (
                                      <Text className="mt-0.5 text-xs text-admin-muted">
                                        Matrícula:{' '}
                                        {item.studentId}
                                      </Text>
                                    ) : null}

                                    {item.userEmail ? (
                                      <Text className="mt-0.5 text-xs text-admin-muted">
                                        {item.userEmail}
                                      </Text>
                                    ) : null}
                                  </View>
                                </View>

                                <View
                                  className={`rounded-full px-2.5 py-1 ${
                                    item.status ===
                                    'open'
                                      ? 'bg-amber-50'
                                      : 'bg-green-50'
                                  }`}
                                >
                                  <Text
                                    className={`text-xs font-semibold ${
                                      item.status ===
                                      'open'
                                        ? 'text-amber-700'
                                        : 'text-green-700'
                                    }`}
                                  >
                                    {item.status ===
                                    'open'
                                      ? 'Abierta'
                                      : 'Resuelta'}
                                  </Text>
                                </View>
                              </View>

                              {/* Motivo */}
                              <View className="mt-3">
                                <Text className="text-xs font-semibold uppercase tracking-wide text-admin-muted">
                                  Motivo
                                </Text>

                                <Text className="mt-1 text-sm leading-5 text-admin-text">
                                  {item.reason}
                                </Text>
                              </View>

                              <View className="mt-2 flex-row items-center gap-2">
                                <Clock3
                                  size={13}
                                  color="#7F8C8D"
                                />

                                <Text className="text-xs text-admin-muted">
                                  {item.openedAt.toLocaleString()}
                                </Text>
                              </View>

                              {/* Resolución */}
                              {item.status ===
                                'resolved' &&
                              item.resolutionNote ? (
                                <View className="mt-3 rounded-lg bg-green-50 p-3">
                                  <Text className="text-xs font-semibold text-green-700">
                                    Resolución
                                  </Text>

                                  <Text className="mt-1 text-sm text-green-800">
                                    {
                                      item.resolutionNote
                                    }
                                  </Text>

                                  {item.resolvedAt ? (
                                    <Text className="mt-1 text-xs text-green-700">
                                      Resuelta:{' '}
                                      {item.resolvedAt.toLocaleString()}
                                    </Text>
                                  ) : null}
                                </View>
                              ) : null}

                              {/* Resolver */}
                              {item.status ===
                              'open' ? (
                                <View className="mt-3 flex-row justify-end">
                                  <Pressable
                                    onPress={() =>
                                      openResolveModal(
                                        item,
                                      )
                                    }
                                    className="flex-row items-center gap-1.5 rounded-lg bg-admin-primary px-3 py-2 active:opacity-80"
                                  >
                                    <CheckCircle2
                                      size={14}
                                      color="#FFFFFF"
                                    />

                                    <Text className="text-xs font-bold text-white">
                                      Atender
                                    </Text>
                                  </Pressable>
                                </View>
                              ) : null}
                            </View>
                          ),
                        )}
                      </View>
                    </View>
                  ) : null}
                </View>
              )
            })}
          </View>

          {/* Paginación: 12 objetos, no 12 disputas */}
          {totalPages > 1 ? (
            <View className="mt-5 flex-row flex-wrap items-center justify-center gap-2">
              <Pressable
                disabled={currentPage === 1}
                onPress={() => {
                  setCurrentPage((page) =>
                    Math.max(1, page - 1),
                  )
                  setExpandedObjectId(null)
                }}
                className={`rounded-lg border px-3 py-2 ${
                  currentPage === 1
                    ? 'border-gray-200 bg-gray-100'
                    : 'border-admin-border bg-white'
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
                  onPress={() => {
                    setCurrentPage(page)
                    setExpandedObjectId(null)
                  }}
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
                disabled={
                  currentPage === totalPages
                }
                onPress={() => {
                  setCurrentPage((page) =>
                    Math.min(
                      totalPages,
                      page + 1,
                    ),
                  )
                  setExpandedObjectId(null)
                }}
                className={`rounded-lg border px-3 py-2 ${
                  currentPage === totalPages
                    ? 'border-gray-200 bg-gray-100'
                    : 'border-admin-border bg-white'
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
        </>
      )}

      {/* Modal para resolver */}
      <Modal
        transparent
        animationType="fade"
        visible={selected !== null}
        onRequestClose={closeResolveModal}
      >
        <View className="flex-1 items-center justify-center bg-black/50 px-4">
          <View className="w-full max-w-lg max-h-[92%] rounded-2xl bg-white shadow-lg">
            <View className="flex-row items-center justify-between border-b border-admin-border px-5 py-4">
              <View className="flex-1 pr-3">
                <Text className="text-lg font-bold text-admin-text">
                  Atender disputa
                </Text>

                <Text className="mt-1 text-xs text-admin-muted">
                  {selected?.objectTitle}
                </Text>
              </View>

              <Pressable
                disabled={submitting}
                onPress={closeResolveModal}
                className="rounded-lg p-2 active:bg-black/5"
              >
                <X
                  size={19}
                  color="#2C3E50"
                />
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
                      Registra el resultado únicamente
                      después de revisar el caso
                      presencialmente. Esta acción cerrará
                      la disputa, pero no cambiará el
                      estado de entrega del objeto.
                    </Text>
                  </View>
                </View>

                <Text className="mb-2 mt-5 text-sm font-semibold text-admin-text">
                  Resultado de la atención
                </Text>

                <TextInput
                  value={resolutionNote}
                  maxLength={1000}
                  onChangeText={setResolutionNote}
                  editable={!submitting}
                  multiline
                  numberOfLines={5}
                  maxLength={1000}
                  placeholder="Describe cómo se atendió el caso presencialmente..."
                  textAlignVertical="top"
                  className="min-h-32 rounded-xl border border-admin-border px-4 py-3 text-sm text-admin-text"
                />

                <Text className="mt-1 text-right text-xs text-admin-muted">
                  {resolutionNote.length}/1000
                </Text>

                <View className="mt-6 flex-row justify-end gap-3">
                  <Pressable
                    disabled={submitting}
                    onPress={closeResolveModal}
                    className="rounded-xl border border-admin-border px-5 py-3"
                  >
                    <Text className="text-sm font-semibold text-admin-text">
                      Cancelar
                    </Text>
                  </Pressable>

                  <Pressable
                    disabled={
                      submitting ||
                      (resolutionNote.trim().length < 10 || resolutionNote.trim().length > 1000)
                    }
                    onPress={() =>
                      void handleResolve()
                    }
                    className={`rounded-xl px-5 py-3 ${
                      submitting ||
                      (resolutionNote.trim().length < 10 || resolutionNote.trim().length > 1000)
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
                        Confirmar atención
                      </Text>
                    )}
                  </Pressable>
                </View>
              </View>
            </ScrollView>
          </View>
        </View>
      </Modal>

      {/* Mensaje */}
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
                className="mt-6 w-full items-center rounded-xl bg-admin-primary px-4 py-3"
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