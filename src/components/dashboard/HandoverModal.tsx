import { markObjectReturned } from '@/adapters/supabase/item-repository'
import { notify } from '@/lib/alert'
import { PackageCheck } from 'lucide-react-native'
import { useEffect, useState } from 'react'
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

/**
 * Registrar una entrega sin salir del listado: mismo RPC que usa el
 * detalle del objeto (mark_object_returned), solo que accesible con
 * un clic desde la fila en vez de tener que entrar primero.
 */
export function HandoverModal({
  objectId,
  objectTitle,
  onClose,
  onSuccess,
}: HandoverModalProps) {
  const [recipient, setRecipient] = useState('')
  const [note, setNote] = useState('')
  const [submitting, setSubmitting] = useState(false)

  useEffect(() => {
    if (objectId) {
      setRecipient('')
      setNote('')
    }
  }, [objectId])

  const handleConfirm = async () => {
    if (!objectId) {
      return
    }

    if (recipient.trim().length < 3) {
      notify(
        'Falta información',
        'Especifica a quién se le entregó el objeto.',
      )
      return
    }

    if (note.trim().length < 10) {
      notify(
        'Falta información',
        'Describe cómo se verificó (mínimo 10 caracteres).',
      )
      return
    }

    try {
      setSubmitting(true)
      await markObjectReturned(objectId, recipient, note)
      onSuccess()
    } catch (error) {
      notify(
        'No se pudo registrar la entrega',
        error instanceof Error ? error.message : 'Inténtalo de nuevo.',
      )
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <Modal
      visible={objectId !== null}
      transparent
      animationType="fade"
      onRequestClose={onClose}
    >
      <View className="flex-1 items-center justify-center bg-black/40 px-6">
        <View
          className="w-full max-w-md rounded-2xl bg-white p-6 shadow-md"
          style={{
            shadowColor: '#000',
            shadowOffset: { width: 0, height: 8 },
            shadowOpacity: 0.18,
            shadowRadius: 20,
            elevation: 20,
          }}
        >
          <View className="mb-1 h-11 w-11 items-center justify-center rounded-xl bg-green-50">
            <PackageCheck size={20} color="#2E7D32" />
          </View>

          <Text className="mt-3 text-lg font-bold text-admin-text">
            Registrar entrega
          </Text>

          <Text
            numberOfLines={1}
            className="mt-1 text-sm text-admin-muted"
          >
            {objectTitle}
          </Text>

          <View className="mt-5">
            <Text className="mb-2 text-sm font-semibold text-admin-text">
              ¿A quién se le entregó?
            </Text>

            <TextInput
              value={recipient}
              onChangeText={setRecipient}
              placeholder="Nombre y, si la tiene, matrícula..."
              className="rounded-lg border border-admin-border px-3 py-2.5 text-sm text-admin-text"
              autoFocus
            />
          </View>

          <View className="mt-4">
            <Text className="mb-2 text-sm font-semibold text-admin-text">
              ¿Cómo se verificó?
            </Text>

            <TextInput
              value={note}
              onChangeText={setNote}
              placeholder="Ej. Mostró su credencial escolar, describió el contenido..."
              multiline
              numberOfLines={3}
              textAlignVertical="top"
              className="min-h-[80px] rounded-lg border border-admin-border px-3 py-2.5 text-sm text-admin-text"
            />
          </View>

          <View className="mt-6 flex-row justify-end gap-3">
            <Pressable
              onPress={onClose}
              disabled={submitting}
              className="rounded-lg border border-admin-border px-5 py-3"
            >
              <Text className="font-semibold text-admin-text">
                Cancelar
              </Text>
            </Pressable>

            <Pressable
              onPress={() => void handleConfirm()}
              disabled={submitting}
              className={
                submitting
                  ? 'rounded-lg bg-gray-400 px-5 py-3'
                  : 'rounded-lg bg-admin-primary px-5 py-3'
              }
            >
              {submitting ? (
                <View className="flex-row items-center gap-2">
                  <ActivityIndicator color="#ffffff" size="small" />
                  <Text className="font-semibold text-white">
                    Guardando...
                  </Text>
                </View>
              ) : (
                <Text className="font-semibold text-white">
                  Confirmar entrega
                </Text>
              )}
            </Pressable>
          </View>
        </View>
      </View>
    </Modal>
  )
}
