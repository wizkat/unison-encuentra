import {
  getFullObjectById,
  markObjectReturned,
  registerOwnershipVerification,
} from '@/adapters/supabase/item-repository'
import { notify } from '@/lib/alert'
import {
  AlertTriangle,
  CheckCircle2,
  PackageCheck,
  ShieldCheck,
  XCircle,
} from 'lucide-react-native'
import { useEffect, useRef, useState } from 'react'
import {
  ActivityIndicator,
  Modal,
  Pressable,
  Text,
  TextInput,
  View,
} from 'react-native'

interface HandoverModalProps {
  objectId: string | null
  objectTitle: string
  onClose: () => void
  onSuccess: () => void
}

export function HandoverModal({
  objectId,
  objectTitle,
  onClose,
  onSuccess,
}: HandoverModalProps) {
  const [claimant, setClaimant] = useState('')
  const [claimantAnswer, setClaimantAnswer] = useState('')
  const [privateSigns, setPrivateSigns] = useState<string | null>(null)

  const [loadingObject, setLoadingObject] = useState(false)
  const [submitting, setSubmitting] = useState(false)

  const [confirmation, setConfirmation] = useState<
    'failed' | 'passed' | null
  >(null)

  // Guarda el último estado de confirmación para evitar parpadeos visuales durante la animación de cierre
  const lastConfirmationRef = useRef<'failed' | 'passed'>('passed')
  if (confirmation) {
    lastConfirmationRef.current = confirmation
  }
  const activeConfirmation = confirmation ?? lastConfirmationRef.current

  const [resultMessage, setResultMessage] = useState<
    'failed' | 'passed' | null
  >(null)

  useEffect(() => {
    setClaimant('')
    setClaimantAnswer('')
    setPrivateSigns(null)
    setConfirmation(null)
    setResultMessage(null)

    if (!objectId) {
      return
    }

    let cancelled = false

    const loadObject = async () => {
      try {
        setLoadingObject(true)

        const object = await getFullObjectById(objectId)

        if (!cancelled) {
          setPrivateSigns(object?.observations ?? null)
        }
      } catch (error) {
        if (!cancelled) {
          notify(
            'No se pudieron cargar las señas privadas',
            error instanceof Error
              ? error.message
              : 'Inténtalo de nuevo.',
          )
        }
      } finally {
        if (!cancelled) {
          setLoadingObject(false)
        }
      }
    }

    void loadObject()

    return () => {
      cancelled = true
    }
  }, [objectId])

  const validateFields = (): boolean => {
    if (!claimant.trim() || claimant.trim().length > 120 || !/^[\p{L}\p{M} .'-]+$/u.test(claimant.trim())) {
      notify(
        'Falta información',
        'Especifica un nombre válido (3 a 120 caracteres; solo letras, espacios, guiones y apóstrofes).',
      )
      return false
    }

    if (claimantAnswer.trim().length < 10 || claimantAnswer.trim().length > 500) {
      notify(
        'Falta información',
        'La descripción debe contener entre 10 y 500 caracteres.',
      )
      return false
    }

    return true
  }

  const handleFailedVerification = async () => {
    if (!objectId || !validateFields()) {
      setConfirmation(null)
      return
    }

    try {
      setSubmitting(true)

      await registerOwnershipVerification(
        objectId,
        claimant,
        claimantAnswer,
        'failed',
      )

      setConfirmation(null)
      setClaimant('')
      setClaimantAnswer('')
      setResultMessage('failed')
    } catch (error) {
      setConfirmation(null)
      notify(
        'No se pudo registrar la verificación',
        error instanceof Error
          ? error.message
          : 'Inténtalo de nuevo.',
      )
    } finally {
      setSubmitting(false)
    }
  }

  const handlePassedVerification = async () => {
    if (!objectId || !validateFields()) {
      setConfirmation(null)
      return
    }

    try {
      setSubmitting(true)

      await registerOwnershipVerification(
        objectId,
        claimant,
        claimantAnswer,
        'passed',
      )

      await markObjectReturned(
        objectId,
        claimant,
        claimantAnswer,
      )

      setConfirmation(null)
      setResultMessage('passed')
    } catch (error) {
      setConfirmation(null)
      notify(
        'No se pudo completar la entrega',
        error instanceof Error
          ? error.message
          : 'Inténtalo de nuevo.',
      )
    } finally {
      setSubmitting(false)
    }
  }

  const requestFailedVerification = () => {
    if (!objectId || !validateFields()) {
      return
    }

    setConfirmation('failed')
  }

  const requestPassedVerification = () => {
    if (!objectId || !validateFields()) {
      return
    }

    setConfirmation('passed')
  }

  const handleConfirmation = () => {
    if (submitting) {
      return
    }

    if (confirmation === 'failed') {
      void handleFailedVerification()
    } else if (confirmation === 'passed') {
      void handlePassedVerification()
    }
  }

  const closeResultMessage = () => {
    const result = resultMessage

    setResultMessage(null)

    if (result === 'passed') {
      onSuccess()
    }
  }

  const handleClose = () => {
    if (submitting) {
      return
    }

    setConfirmation(null)
    setResultMessage(null)
    onClose()
  }

  return (
    <>
      {/* MODAL PRINCIPAL */}
      <Modal
        visible={objectId !== null && resultMessage === null}
        transparent
        animationType="fade"
        onRequestClose={handleClose}
      >
        <View className="flex-1 items-center justify-center bg-black/40 px-6">
          <View
            className="w-full max-w-lg rounded-2xl bg-white p-4 sm:p-6 shadow-md"
            style={{
              shadowColor: '#000',
              shadowOffset: { width: 0, height: 8 },
              shadowOpacity: 0.18,
              shadowRadius: 20,
              elevation: 20,
            }}
          >
            <View className="h-11 w-11 items-center justify-center rounded-xl bg-green-50">
              <PackageCheck size={20} color="#2E7D32" />
            </View>

            <Text className="mt-3 text-lg font-bold text-admin-text">
              Verificar propiedad
            </Text>

            <Text
              numberOfLines={1}
              className="mt-1 text-sm text-admin-muted"
            >
              {objectTitle}
            </Text>

            {/* SEÑAS PRIVADAS */}
            <View className="mt-5 rounded-xl border border-amber-200 bg-amber-50 p-4">
              <View className="flex-row items-center gap-2">
                <ShieldCheck size={18} color="#92400E" />

                <Text className="font-semibold text-amber-900">
                  Señas privadas de identificación
                </Text>
              </View>

              {loadingObject ? (
                <View className="mt-3 flex-row items-center gap-2">
                  <ActivityIndicator size="small" />

                  <Text className="text-sm text-amber-900">
                    Cargando...
                  </Text>
                </View>
              ) : (
                <Text className="mt-2 text-sm text-amber-900">
                  {privateSigns?.trim()
                    ? privateSigns
                    : 'Este objeto no tiene señas privadas registradas.'}
                </Text>
              )}

              <View className="mt-3 flex-row items-start gap-2">
                <AlertTriangle
                  size={15}
                  color="#92400E"
                />

                <Text className="flex-1 text-xs text-amber-800">
                  Esta información es exclusiva para el personal.
                  No debe mostrarse ni leerse a la persona que reclama
                  el objeto.
                </Text>
              </View>
            </View>

            {/* RECLAMANTE */}
            <View className="mt-5">
              <Text className="mb-2 text-sm font-semibold text-admin-text">
                ¿Quién reclama el objeto?
              </Text>

              <TextInput
                value={claimant}
                maxLength={120}
                onChangeText={setClaimant}
                placeholder="Nombre y, si la tiene, matrícula..."
                className="rounded-lg border border-admin-border px-3 py-2.5 text-sm text-admin-text"
                autoFocus
              />
            </View>

            {/* DESCRIPCIÓN */}
            <View className="mt-4">
              <Text className="mb-2 text-sm font-semibold text-admin-text">
                ¿Cómo describió el objeto?
              </Text>

              <TextInput
                value={claimantAnswer}
                maxLength={500}
                onChangeText={setClaimantAnswer}
                placeholder="Escribe únicamente lo que indicó la persona..."
                multiline
                numberOfLines={3}
                textAlignVertical="top"
                className="min-h-[80px] rounded-lg border border-admin-border px-3 py-2.5 text-sm text-admin-text"
              />
            </View>

            <Text className="mt-3 text-xs text-admin-muted">
              Compara la descripción de la persona con las señas
              privadas y registra el resultado.
            </Text>

            {/* BOTONES */}
            <View className="mt-6 flex-row flex-wrap justify-end gap-3">
              <Pressable
                onPress={handleClose}
                disabled={submitting}
                className="rounded-lg border border-admin-border px-4 py-3"
              >
                <Text className="font-semibold text-admin-text">
                  Cancelar
                </Text>
              </Pressable>

              <Pressable
                onPress={requestFailedVerification}
                disabled={submitting || loadingObject}
                className={
                  submitting || loadingObject
                    ? 'flex-row items-center gap-2 rounded-lg bg-gray-300 px-4 py-3'
                    : 'flex-row items-center gap-2 rounded-lg bg-red-600 px-4 py-3'
                }
              >
                <XCircle size={17} color="#ffffff" />

                <Text className="font-semibold text-white">
                  No coincide
                </Text>
              </Pressable>

              <Pressable
                onPress={requestPassedVerification}
                disabled={submitting || loadingObject}
                className={
                  submitting || loadingObject
                    ? 'flex-row items-center gap-2 rounded-lg bg-gray-400 px-4 py-3'
                    : 'flex-row items-center gap-2 rounded-lg bg-admin-primary px-4 py-3'
                }
              >
                <CheckCircle2
                  size={17}
                  color="#ffffff"
                />

                <Text className="font-semibold text-white">
                  Sí coincide
                </Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>

      {/* MODAL DE CONFIRMACIÓN */}
      <Modal
        visible={confirmation !== null}
        transparent
        animationType="fade"
        onRequestClose={() => {
          if (!submitting) {
            setConfirmation(null)
          }
        }}
      >
        <View className="flex-1 items-center justify-center bg-black/50 px-6">
          <View
            className="w-full max-w-sm rounded-2xl bg-white p-6"
            style={{
              shadowColor: '#000',
              shadowOffset: { width: 0, height: 8 },
              shadowOpacity: 0.2,
              shadowRadius: 20,
              elevation: 24,
            }}
          >
            <View
              className={
                activeConfirmation === 'passed'
                  ? 'h-12 w-12 items-center justify-center rounded-xl bg-green-50'
                  : 'h-12 w-12 items-center justify-center rounded-xl bg-red-50'
              }
            >
              {activeConfirmation === 'passed' ? (
                <CheckCircle2
                  size={23}
                  color="#2E7D32"
                />
              ) : (
                <AlertTriangle
                  size={23}
                  color="#DC2626"
                />
              )}
            </View>

            <Text className="mt-4 text-lg font-bold text-admin-text">
              {activeConfirmation === 'passed'
                ? 'Confirmar propiedad y entrega'
                : 'Registrar como no coincidente'}
            </Text>

            <Text className="mt-2 text-sm leading-5 text-admin-muted">
              {activeConfirmation === 'passed'
                ? 'La verificación se registrará como aprobada y el objeto será marcado como entregado.'
                : 'Se registrará un intento fallido de verificación. El objeto continuará disponible para futuras reclamaciones.'}
            </Text>

            {activeConfirmation === 'passed' && (
              <View className="mt-4 rounded-lg bg-amber-50 p-3">
                <View className="flex-row items-start gap-2">
                  <AlertTriangle
                    size={16}
                    color="#92400E"
                  />

                  <Text className="flex-1 text-sm text-amber-900">
                    Esta acción cambiará el estado del objeto a entregado.
                  </Text>
                </View>
              </View>
            )}

            <View className="mt-6 flex-row justify-end gap-3">
              <Pressable
                onPress={() => setConfirmation(null)}
                disabled={submitting}
                className="rounded-lg border border-admin-border px-5 py-3"
              >
                <Text className="font-semibold text-admin-text">
                  Cancelar
                </Text>
              </Pressable>

              <Pressable
                onPress={handleConfirmation}
                disabled={submitting}
                className={
                  activeConfirmation === 'passed'
                    ? 'rounded-lg bg-admin-primary px-5 py-3'
                    : 'rounded-lg bg-red-600 px-5 py-3'
                }
              >
                {submitting ? (
                  <ActivityIndicator
                    color="#ffffff"
                    size="small"
                  />
                ) : (
                  <Text className="font-semibold text-white">
                    {activeConfirmation === 'passed'
                      ? 'Confirmar entrega'
                      : 'Registrar intento'}
                  </Text>
                )}
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>

      {/* MODAL DE RESULTADO */}
      <Modal
        visible={resultMessage !== null}
        transparent
        animationType="fade"
        onRequestClose={closeResultMessage}
      >
        <View className="flex-1 items-center justify-center bg-black/50 px-6">
          <View
            className="w-full max-w-sm rounded-2xl bg-white p-6"
            style={{
              shadowColor: '#000',
              shadowOffset: { width: 0, height: 8 },
              shadowOpacity: 0.2,
              shadowRadius: 20,
              elevation: 24,
            }}
          >
            <View
              className={
                resultMessage === 'passed'
                  ? 'h-12 w-12 items-center justify-center rounded-xl bg-green-50'
                  : 'h-12 w-12 items-center justify-center rounded-xl bg-amber-50'
              }
            >
              {resultMessage === 'passed' ? (
                <CheckCircle2
                  size={24}
                  color="#2E7D32"
                />
              ) : (
                <AlertTriangle
                  size={24}
                  color="#B45309"
                />
              )}
            </View>

            <Text className="mt-4 text-lg font-bold text-admin-text">
              {resultMessage === 'passed'
                ? 'Entrega registrada'
                : 'Intento registrado'}
            </Text>

            <Text className="mt-2 text-sm leading-5 text-admin-muted">
              {resultMessage === 'passed'
                ? 'La propiedad fue verificada y el objeto fue entregado correctamente.'
                : 'Las señas no coinciden. El intento fue registrado y el objeto continuará disponible.'}
            </Text>

            {resultMessage === 'passed' ? (
              <View className="mt-4 rounded-lg bg-green-50 p-3">
                <View className="flex-row items-start gap-2">
                  <CheckCircle2
                    size={16}
                    color="#2E7D32"
                  />

                  <Text className="flex-1 text-sm text-green-900">
                    El objeto ahora aparecerá en la sección de entregados.
                  </Text>
                </View>
              </View>
            ) : (
              <View className="mt-4 rounded-lg bg-amber-50 p-3">
                <View className="flex-row items-start gap-2">
                  <AlertTriangle
                    size={16}
                    color="#B45309"
                  />

                  <Text className="flex-1 text-sm text-amber-900">
                    Se guardó el intento para mantener un registro de la verificación.
                  </Text>
                </View>
              </View>
            )}

            <View className="mt-6 flex-row justify-end">
              <Pressable
                onPress={closeResultMessage}
                className="rounded-lg bg-admin-primary px-6 py-3"
              >
                <Text className="font-semibold text-white">
                  Aceptar
                </Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>
    </>
  )
}