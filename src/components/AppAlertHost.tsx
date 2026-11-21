import { useEffect, useState } from 'react'
import {
  Modal,
  Pressable,
  Text,
  View,
} from 'react-native'
import {
  acceptAppAlert,
  dismissAppAlert,
  subscribeToAppAlerts,
} from '@/lib/alert'

type AlertRequest = {
  title: string
  message?: string
  kind: 'notice' | 'confirm'
  confirmLabel?: string
}

export function AppAlertHost() {
  const [request, setRequest] = useState<AlertRequest | null>(null)

  useEffect(
    () => subscribeToAppAlerts(setRequest),
    [],
  )

  return (
    <Modal
      visible={request !== null}
      transparent
      animationType="fade"
      onRequestClose={dismissAppAlert}
      statusBarTranslucent
    >
      <View
        className="flex-1 items-center justify-center bg-black/50 px-5"
        accessibilityViewIsModal
      >
        <View className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl">
          <Text className="text-lg font-bold text-admin-text">
            {request?.title ?? ''}
          </Text>

          {request?.message ? (
            <Text className="mt-3 text-sm leading-6 text-admin-muted">
              {request.message}
            </Text>
          ) : null}

          <View className="mt-6 flex-row justify-end gap-3">
            {request?.kind === 'confirm' ? (
              <Pressable
                onPress={dismissAppAlert}
                className="rounded-lg border border-admin-border px-4 py-2.5"
                accessibilityRole="button"
              >
                <Text className="font-semibold text-admin-text">
                  Cancelar
                </Text>
              </Pressable>
            ) : null}

            <Pressable
              onPress={
                request?.kind === 'confirm'
                  ? acceptAppAlert
                  : dismissAppAlert
              }
              className="rounded-lg bg-admin-primary px-5 py-2.5"
              accessibilityRole="button"
            >
              <Text className="font-semibold text-white">
                {request?.kind === 'confirm'
                  ? request.confirmLabel ?? 'Confirmar'
                  : 'Aceptar'}
              </Text>
            </Pressable>
          </View>
        </View>
      </View>
    </Modal>
  )
}
