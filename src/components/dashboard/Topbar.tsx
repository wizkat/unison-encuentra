import { Image } from 'expo-image'
import { useState } from 'react'
import {
  Modal,
  Pressable,
  Text,
  View,
} from 'react-native'

interface TopbarProps {
  onMenuPress?: () => void
  showMenuButton: boolean
  showName: boolean
  userName: string
  roleLabel: string
  sectionLabel: string
  onProfilePress: () => void
}

export function Topbar({
  onMenuPress,
  showMenuButton,
  showName,
  userName,
  roleLabel,
  sectionLabel,
  onProfilePress,
}: TopbarProps) {
  const [profileMenuOpen, setProfileMenuOpen] =
    useState(false)

  const [
    logoutConfirmationOpen,
    setLogoutConfirmationOpen,
  ] = useState(false)

  /**
   * Desde el menú de perfil mostramos primero
   * la confirmación. Todavía NO cerramos sesión.
   */
  const requestLogout = () => {
    setProfileMenuOpen(false)
    setLogoutConfirmationOpen(true)
  }

  /**
   * El usuario confirmó que desea cerrar sesión.
   */
  const confirmLogout = async () => {
    setLogoutConfirmationOpen(false)
    await onProfilePress()
  }

  const cancelLogout = () => {
    setLogoutConfirmationOpen(false)
  }

  return (
    <>
      <View className="h-[60px] flex-row items-center justify-between border-b border-admin-border bg-white px-4">
        {/* LADO IZQUIERDO */}
        <View className="flex-row items-center gap-3">
          {showMenuButton ? (
            <Pressable
              onPress={onMenuPress}
              className="p-1"
            >
              <Text className="text-lg">
                ☰
              </Text>
            </Pressable>
          ) : null}

          <Text className="text-xs text-admin-muted">
            Dashboard {'>'} {roleLabel} {'>'}{' '}
            <Text className="font-semibold text-admin-text">
              {sectionLabel}
            </Text>
          </Text>
        </View>

        {/* LADO DERECHO */}
        <View className="flex-row items-center gap-4">
          {/* NOTIFICACIONES */}
          <View className="relative">
            <Text className="text-base">
              🔔
            </Text>

            <View className="absolute -right-0.5 -top-0.5 h-2 w-2 rounded-full bg-reportStatus-lost" />
          </View>

          {/* PERFIL */}
          <Pressable
            onPress={() =>
              setProfileMenuOpen(true)
            }
            className="flex-row items-center gap-2 rounded-lg px-2 py-1"
          >
            <Image
              source={{
                uri: `https://ui-avatars.com/api/?name=${encodeURIComponent(
                  userName,
                )}&background=003366&color=fff`,
              }}
              style={{
                width: 32,
                height: 32,
                borderRadius: 16,
              }}
            />

            {showName ? (
              <Text className="text-sm font-medium text-admin-text">
                {userName}
              </Text>
            ) : null}

            <Text className="text-xs text-admin-muted">
              ▾
            </Text>
          </Pressable>
        </View>
      </View>

      {/* MENÚ DEL PERFIL */}
      <Modal
        visible={profileMenuOpen}
        transparent
        animationType="fade"
        onRequestClose={() =>
          setProfileMenuOpen(false)
        }
      >
        <Pressable
          onPress={() =>
            setProfileMenuOpen(false)
          }
          className="flex-1"
        >
          <View
            className="absolute right-4 top-[55px] w-[230px] rounded-xl border border-admin-border bg-white p-2"
            style={{
              shadowColor: '#000',
              shadowOffset: {
                width: 0,
                height: 4,
              },
              shadowOpacity: 0.15,
              shadowRadius: 12,
              elevation: 20,
            }}
          >
            {/* INFORMACIÓN DEL USUARIO */}
            <View className="border-b border-admin-border px-3 py-3">
              <Text className="text-xs text-admin-muted">
                Sesión iniciada como
              </Text>

              <Text
                className="mt-1 text-sm font-semibold text-admin-text"
                numberOfLines={1}
              >
                {userName}
              </Text>
            </View>

            {/* CERRAR SESIÓN */}
            <Pressable
              onPress={requestLogout}
              className="mt-1 flex-row items-center gap-3 rounded-lg px-3 py-3"
            >
              <Text className="text-base">
                ↪
              </Text>

              <Text className="text-sm font-semibold text-red-600">
                Cerrar sesión
              </Text>
            </Pressable>
          </View>
        </Pressable>
      </Modal>

      {/* CONFIRMACIÓN PARA CERRAR SESIÓN */}
      <Modal
        visible={logoutConfirmationOpen}
        transparent
        animationType="fade"
        onRequestClose={cancelLogout}
      >
        <View className="flex-1 items-center justify-center bg-black/40 px-5">
          <View
            className="w-full max-w-[420px] rounded-2xl bg-white p-6"
            style={{
              shadowColor: '#000',
              shadowOffset: {
                width: 0,
                height: 8,
              },
              shadowOpacity: 0.2,
              shadowRadius: 20,
              elevation: 25,
            }}
          >
            {/* ICONO */}
            <View className="mb-4 h-12 w-12 items-center justify-center rounded-full bg-red-50">
              <Text className="text-xl">
                ↪
              </Text>
            </View>

            {/* TÍTULO */}
            <Text className="text-xl font-bold text-admin-text">
              Cerrar sesión
            </Text>

            {/* MENSAJE */}
            <Text className="mt-2 text-sm leading-6 text-admin-muted">
              ¿Estás seguro de que deseas cerrar
              tu sesión en UNISON Encuentra?
            </Text>

            <Text className="mt-2 text-xs text-admin-muted">
              Tendrás que iniciar sesión nuevamente
              para acceder al sistema.
            </Text>

            {/* BOTONES */}
            <View className="mt-6 flex-row justify-end gap-3">
              <Pressable
                onPress={cancelLogout}
                className="rounded-lg border border-admin-border px-5 py-3"
              >
                <Text className="text-sm font-semibold text-admin-text">
                  Cancelar
                </Text>
              </Pressable>

              <Pressable
                onPress={() =>
                  void confirmLogout()
                }
                className="rounded-lg bg-red-600 px-5 py-3"
              >
                <Text className="text-sm font-semibold text-white">
                  Cerrar sesión
                </Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>
    </>
  )
}