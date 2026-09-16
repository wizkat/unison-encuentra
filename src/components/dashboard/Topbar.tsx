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
  onProfilePress: () => void
}

export function Topbar({
  onMenuPress,
  showMenuButton,
  showName,
  userName,
  onProfilePress,
}: TopbarProps) {
  const [profileMenuOpen, setProfileMenuOpen] = useState(false)

  const handleLogout = () => {
    setProfileMenuOpen(false)
    onProfilePress()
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
            Dashboard {'>'} Administrador {'>'}{' '}
            <Text className="font-semibold text-admin-text">
              Reportes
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
            onPress={() => setProfileMenuOpen(true)}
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

      {/* MENÚ DE PERFIL */}
      <Modal
        visible={profileMenuOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setProfileMenuOpen(false)}
      >
        {/* Fondo transparente que permite cerrar el menú */}
        <Pressable
          onPress={() => setProfileMenuOpen(false)}
          className="flex-1"
        >
          {/* MENÚ */}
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
              onPress={handleLogout}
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
    </>
  )
}