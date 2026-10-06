import { Image } from 'expo-image'
import {
  GraduationCap,
  LayoutDashboard,
  LogOut,
  PackageCheck,
  PackageSearch,
  Settings,
  Users as UsersIcon,
  X,
  type LucideIcon,
} from 'lucide-react-native'
import { useState } from 'react'
import { Modal, Pressable, Text, View } from 'react-native'

const NAV_ITEMS: {
  key: string
  icon: LucideIcon
  label: string
  requiresManage: boolean
  requiresAdmin?: boolean
}[] = [
  { key: 'overview', icon: LayoutDashboard, label: 'Visión General', requiresManage: false },
  { key: 'register', icon: PackageSearch, label: 'Registrar objeto', requiresManage: true },
  { key: 'returned', icon: PackageCheck, label: 'Entregados', requiresManage: false },
  { key: 'users', icon: UsersIcon, label: 'Usuarios', requiresManage: true, requiresAdmin: true },
  { key: 'settings', icon: Settings, label: 'Configuración', requiresManage: true },
]

interface SidebarProps {
  active: string
  onSelect: (key: string) => void
  canManageItems: boolean
  isAdmin: boolean
  userName: string
  roleLabel: string
  onLogout: () => void | Promise<void>
  onClose?: () => void
}

export function Sidebar({
  active,
  onSelect,
  canManageItems,
  isAdmin,
  userName,
  roleLabel,
  onLogout,
  onClose,
}: SidebarProps) {
  const visibleItems = NAV_ITEMS.filter(
    (item) =>
      (!item.requiresManage || canManageItems) &&
      (!item.requiresAdmin || isAdmin),
  )

  const [logoutConfirmationOpen, setLogoutConfirmationOpen] = useState(false)

  const confirmLogout = async () => {
    setLogoutConfirmationOpen(false)
    await onLogout()
  }

  return (
    <View className="h-full w-64 gap-6 bg-admin-primary px-4 py-6">
      {/* MARCA */}
      <View className="flex-row items-center justify-between px-1">
        <View className="flex-row items-center gap-2.5">
          <View className="h-9 w-9 items-center justify-center rounded-xl bg-white/10">
            <GraduationCap size={20} color="#ffffff" />
          </View>

          <Text className="text-base font-bold text-white">
            UNISON <Text className="text-admin-accent">Encuentra</Text>
          </Text>
        </View>

        {onClose ? (
          <Pressable
            onPress={onClose}
            accessibilityLabel="Cerrar menú"
            className="rounded-lg p-1.5 active:bg-white/10"
          >
            <X size={18} color="#ffffff" />
          </Pressable>
        ) : null}
      </View>

      {/* NAVEGACIÓN */}
      <View className="gap-1">
        <Text className="mb-1 pl-3 text-xs font-semibold uppercase tracking-wide text-white/40">
          Acceso rápido
        </Text>

        {visibleItems.map((item) => {
          const isActive = item.key === active
          const Icon = item.icon

          return (
            <Pressable
              key={item.key}
              onPress={() => onSelect(item.key)}
              className={`flex-row items-center gap-3 rounded-lg px-3 py-2.5 ${
                isActive ? 'bg-white' : 'active:bg-white/10'
              }`}
            >
              <Icon
                size={18}
                color={isActive ? '#003366' : '#ffffff'}
                strokeWidth={isActive ? 2.25 : 2}
              />

              <Text
                className={`text-sm font-medium ${
                  isActive ? 'text-admin-primary' : 'text-white/90'
                }`}
              >
                {item.label}
              </Text>
            </Pressable>
          )
        })}
      </View>

      {/* ESPACIO FLEXIBLE */}
      <View className="flex-1" />

      {/* CERRAR SESIÓN */}
      <Pressable
        onPress={() => setLogoutConfirmationOpen(true)}
        className="flex-row items-center gap-3 rounded-lg px-3 py-2.5 active:bg-white/10"
      >
        <LogOut size={18} color="#FCA5A5" />

        <Text className="text-sm font-semibold text-red-300">
          Cerrar sesión
        </Text>
      </Pressable>

      {/* USUARIO */}
      <View className="flex-row items-center gap-3 rounded-lg bg-white/5 px-3 py-2.5">
        <Image
          source={{
            uri: `https://ui-avatars.com/api/?name=${encodeURIComponent(
              userName,
            )}&background=E6A100&color=052646`,
          }}
          style={{
            width: 36,
            height: 36,
            borderRadius: 18,
          }}
        />

        <View className="flex-1">
          <Text
            numberOfLines={1}
            className="text-sm font-semibold text-white"
          >
            {userName}
          </Text>

          <Text
            numberOfLines={1}
            className="text-xs text-white/50"
          >
            {roleLabel}
          </Text>
        </View>
      </View>

      {/* CONFIRMACIÓN PARA CERRAR SESIÓN */}
      <Modal
        visible={logoutConfirmationOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setLogoutConfirmationOpen(false)}
      >
        <View className="flex-1 items-center justify-center bg-black/40 px-5">
          <View
            className="w-full max-w-[420px] rounded-2xl bg-white p-6"
            style={{
              shadowColor: '#000',
              shadowOffset: { width: 0, height: 8 },
              shadowOpacity: 0.2,
              shadowRadius: 20,
              elevation: 25,
            }}
          >
            <View className="mb-4 h-12 w-12 items-center justify-center rounded-full bg-red-50">
              <LogOut size={20} color="#DC2626" />
            </View>

            <Text className="text-xl font-bold text-admin-text">
              Cerrar sesión
            </Text>

            <Text className="mt-2 text-sm leading-6 text-admin-muted">
              ¿Estás seguro de que deseas cerrar tu sesión en UNISON Encuentra?
            </Text>

            <Text className="mt-2 text-xs text-admin-muted">
              Tendrás que iniciar sesión nuevamente para acceder al sistema.
            </Text>

            <View className="mt-6 flex-row justify-end gap-3">
              <Pressable
                onPress={() => setLogoutConfirmationOpen(false)}
                className="rounded-lg border border-admin-border px-5 py-3"
              >
                <Text className="text-sm font-semibold text-admin-text">
                  Cancelar
                </Text>
              </Pressable>

              <Pressable
                onPress={() => void confirmLogout()}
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
    </View>
  )
}
