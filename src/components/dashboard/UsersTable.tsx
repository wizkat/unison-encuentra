import {
  getUsers,
  updateUserRole,
  type UserProfile,
} from '@/adapters/supabase/user-repository'
import { ROLES, ROLE_LABELS, type Role } from '@/domain'
import { confirm, notify } from '@/lib/alert'
import { useSession } from '@/providers/session-provider'
import { Search, SearchX, X } from 'lucide-react-native'
import { useEffect, useMemo, useState, type ReactNode } from 'react'
import {
  ActivityIndicator,
  Pressable,
  Text,
  TextInput,
  useWindowDimensions,
  View,
} from 'react-native'
import { SelectField } from './SelectField'

const PAGE_SIZE = 10
type AffiliationFilter = 'employee' | 'student' | 'all'

const ROLE_OPTIONS = ROLES.map((role) => ({
  label: ROLE_LABELS[role],
  value: role,
}))

const ROLE_BADGE: Record<Role, { bg: string; text: string }> = {
  admin: { bg: '#E8F0FE', text: '#003366' },
  operator: { bg: '#FFF3E0', text: '#EF6C00' },
  member: { bg: '#F3F4F6', text: '#4B5563' },
}

const AFFILIATION_LABELS: Record<string, string> = {
  student: 'Estudiante',
  employee: 'Empleado',
}

function EmptyState() {
  return (
    <View className="items-center gap-3 px-4 py-14">
      <View className="h-12 w-12 items-center justify-center rounded-full bg-admin-bg">
        <SearchX size={22} color="#7F8C8D" />
      </View>

      <Text className="text-sm text-admin-muted">
        No hay usuarios registrados.
      </Text>
    </View>
  )
}

function RoleBadge({ role }: { role: Role }) {
  const badge = ROLE_BADGE[role]

  return (
    <View
      style={{ backgroundColor: badge.bg }}
      className="self-start rounded-full px-2.5 py-1"
    >
      <Text
        style={{ color: badge.text }}
        className="text-[11px] font-semibold"
      >
        {ROLE_LABELS[role]}
      </Text>
    </View>
  )
}

export function UsersTable() {
  const { session } = useSession()
  const { width } = useWindowDimensions()
  const isCompact = width < 760

  const [users, setUsers] = useState<UserProfile[]>([])
  const [loading, setLoading] = useState(true)
  const [page, setPage] = useState(1)
  const [search, setSearch] = useState('')
  const [affiliationFilter, setAffiliationFilter] =
  useState<AffiliationFilter>('employee')

  useEffect(() => {
    let mounted = true

    const load = async () => {
      try {
        setLoading(true)
        const result = await getUsers()

        if (mounted) {
          setUsers(result)
        }
      } catch (error) {
        notify(
          'Error',
          error instanceof Error
            ? error.message
            : 'No se pudieron cargar los usuarios.',
        )
      } finally {
        if (mounted) {
          setLoading(false)
        }
      }
    }

    void load()

    return () => {
      mounted = false
    }
  }, [])

  const handleRoleChange = (user: UserProfile, newRole: string) => {
    const role = newRole as Role

    if (role === user.role) {
      return
    }

    confirm(
      'Cambiar rol',
      `¿Confirmas cambiar el rol de "${user.displayName}" a ${ROLE_LABELS[role]}?`,
      () => {
        void (async () => {
          try {
            await updateUserRole(user.id, role)

            setUsers((prev) =>
              prev.map((u) => (u.id === user.id ? { ...u, role } : u)),
            )
          } catch (error) {
            notify(
              'No se pudo cambiar el rol',
              error instanceof Error
                ? error.message
                : 'Inténtalo de nuevo.',
            )
          }
        })()
      },
      'Cambiar',
    )
  }

  const filteredUsers = useMemo(() => {
  const needle = search.trim().toLowerCase()

  return users
    .filter((user) => {
      // Primero aplicamos el filtro de afiliación.
      if (
        affiliationFilter !== 'all' &&
        user.affiliation !== affiliationFilter
      ) {
        return false
      }

      // Si no hay búsqueda, el usuario pasa el filtro.
      if (!needle) {
        return true
      }

      const displayName = user.displayName?.toLowerCase() ?? ''
      const email = user.email?.toLowerCase() ?? ''
      const studentId = user.studentId?.toLowerCase() ?? ''

      return (
        displayName.includes(needle) ||
        email.includes(needle) ||
        studentId.includes(needle)
      )
    })
    .sort((a, b) => {
      // En "Todos", los empleados siempre aparecen primero.
      if (
        affiliationFilter === 'all' &&
        a.affiliation !== b.affiliation
      ) {
        if (a.affiliation === 'employee') return -1
        if (b.affiliation === 'employee') return 1
      }

      return a.displayName.localeCompare(b.displayName, 'es', {
        sensitivity: 'base',
      })
    })
}, [users, search, affiliationFilter])

const totalPages = Math.max(
  1,
  Math.ceil(filteredUsers.length / PAGE_SIZE),
)

const currentPage = Math.min(page, totalPages)

const paginated = useMemo(
  () =>
    filteredUsers.slice(
      (currentPage - 1) * PAGE_SIZE,
      currentPage * PAGE_SIZE,
    ),
  [filteredUsers, currentPage],
)

useEffect(() => {
  setPage(1)
}, [search, affiliationFilter])

  if (loading) {
    return (
      <View className="items-center rounded-2xl border border-admin-border bg-white py-14 shadow-sm">
        <ActivityIndicator color="#003366" />
        <Text className="mt-3 text-sm text-admin-muted">
          Cargando usuarios...
        </Text>
      </View>
    )
  }

  if (users.length === 0) {
    return (
      <View className="overflow-hidden rounded-2xl border border-admin-border bg-white shadow-sm">
        <EmptyState />
      </View>
    )
  }

  return (
    <View className="gap-3">
    {/* Buscador y filtros */}
<View className="gap-4 rounded-2xl border border-admin-border bg-white p-5 shadow-sm">
  <View>
    <Text className="mb-2 text-xs font-semibold uppercase tracking-wide text-admin-muted">
      Buscar usuario
    </Text>

    <View className="flex-row items-center rounded-lg border border-admin-border bg-white px-3">
      <Search size={18} color="#7F8C8D" />

      <TextInput
        value={search}
        maxLength={150}
        onChangeText={setSearch}
        placeholder="Nombre, correo institucional o matrícula..."
        placeholderTextColor="#9CA3AF"
        autoCapitalize="none"
        autoCorrect={false}
        className="flex-1 px-3 py-3 text-sm text-admin-text"
      />

      {search ? (
        <Pressable
          onPress={() => setSearch('')}
          accessibilityLabel="Limpiar búsqueda"
          className="rounded-full p-1.5 active:bg-admin-bg"
        >
          <X size={17} color="#7F8C8D" />
        </Pressable>
      ) : null}
    </View>
  </View>

  <View>
    <Text className="mb-2 text-xs font-semibold uppercase tracking-wide text-admin-muted">
      Afiliación
    </Text>

    <View className="flex-row flex-wrap gap-2">
      <AffiliationButton
        label="Empleados"
        active={affiliationFilter === 'employee'}
        onPress={() => setAffiliationFilter('employee')}
      />

      <AffiliationButton
        label="Estudiantes"
        active={affiliationFilter === 'student'}
        onPress={() => setAffiliationFilter('student')}
      />

      <AffiliationButton
        label="Todos"
        active={affiliationFilter === 'all'}
        onPress={() => setAffiliationFilter('all')}
      />
    </View>
  </View>

  <Text className="text-xs text-admin-muted">
    {filteredUsers.length === 1
      ? '1 usuario encontrado'
      : `${filteredUsers.length} usuarios encontrados`}
  </Text>
</View>
      {filteredUsers.length === 0 ? (
  <View className="overflow-hidden rounded-2xl border border-admin-border bg-white shadow-sm">
    <View className="items-center gap-3 px-4 py-14">
      <View className="h-12 w-12 items-center justify-center rounded-full bg-admin-bg">
        <SearchX size={22} color="#7F8C8D" />
      </View>

      <Text className="text-sm font-medium text-admin-text">
        No se encontraron usuarios
      </Text>

      <Text className="text-center text-xs text-admin-muted">
        Intenta con otro nombre, correo institucional o matrícula.
      </Text>
    </View>
  </View>
) : isCompact ? (
        <View className="gap-3">
          {paginated.map((user) => {
            const isSelf = user.id === session?.user.id

            return (
              <View
                key={user.id}
                className="gap-3 rounded-2xl border border-admin-border bg-white p-4 shadow-sm"
              >
                <View>
                  <Text
                    numberOfLines={1}
                    className="text-sm font-semibold text-admin-text"
                  >
                    {user.displayName}
                    {isSelf ? ' (tú)' : ''}
                  </Text>

                  <Text
                    numberOfLines={1}
                    className="mt-0.5 text-xs text-admin-muted"
                  >
                    {user.email}
                  </Text>
                </View>

                <View className="flex-row flex-wrap items-center gap-2">
                  <RoleBadge role={user.role} />

                  <Text className="text-[11px] text-admin-muted">
                    {AFFILIATION_LABELS[user.affiliation] ?? user.affiliation}
                    {user.studentId ? ` · ${user.studentId}` : ''}
                  </Text>
                </View>

                {isSelf ? null : (
                  <SelectField
                    label="Cambiar rol"
                    value={user.role}
                    options={ROLE_OPTIONS}
                    onChange={(value) => handleRoleChange(user, value)}
                  />
                )}
              </View>
            )
          })}
        </View>
      ) : (
        <View className="overflow-hidden rounded-2xl border border-admin-border bg-white shadow-sm">
          <View className="flex-row border-b border-admin-border bg-admin-bg">
            <HeaderCell flex={2.4} label="Usuario" />
            <HeaderCell flex={1.2} label="Afiliación" />
            <HeaderCell flex={1} label="Rol actual" />
            <HeaderCell flex={1.4} label="Cambiar rol" />
          </View>

          {paginated.map((user, index) => {
            const isSelf = user.id === session?.user.id

            return (
              <View
                key={user.id}
                className={`flex-row items-center border-b border-admin-border last:border-b-0 ${
                  index % 2 === 1 ? 'bg-admin-bg/40' : 'bg-white'
                }`}
              >
                <Cell flex={2.4}>
                  <View>
                    <Text
                      numberOfLines={1}
                      className="text-sm font-semibold text-admin-text"
                    >
                      {user.displayName}
                      {isSelf ? ' (tú)' : ''}
                    </Text>

                    <Text
                      numberOfLines={1}
                      className="mt-0.5 text-xs text-admin-muted"
                    >
                      {user.email}
                    </Text>
                  </View>
                </Cell>

                <Cell flex={1.2}>
                  <Text className="text-sm text-admin-text">
                    {AFFILIATION_LABELS[user.affiliation] ?? user.affiliation}
                  </Text>

                  {user.studentId ? (
                    <Text className="mt-0.5 text-xs text-admin-muted">
                      {user.studentId}
                    </Text>
                  ) : null}
                </Cell>

                <Cell flex={1}>
                  <RoleBadge role={user.role} />
                </Cell>

                <Cell flex={1.4}>
                  {isSelf ? (
                    <Text className="text-xs text-admin-muted">
                      No puedes cambiar tu propio rol
                    </Text>
                  ) : (
                    <SelectField
                      label=""
                      value={user.role}
                      options={ROLE_OPTIONS}
                      onChange={(value) => handleRoleChange(user, value)}
                    />
                  )}
                </Cell>
              </View>
            )
          })}
        </View>
      )}

      {totalPages > 1 ? (
  <View className="flex-row items-center justify-between">
    <Text className="text-xs text-admin-muted">
      Página {currentPage} de {totalPages}
    </Text>

    <View className="flex-row items-center gap-2">
      <PageButton
        label="Anterior"
        disabled={currentPage === 1}
        onPress={() =>
          setPage((p) => Math.max(1, p - 1))
        }
      />

      <PageButton
        label="Siguiente"
        disabled={currentPage === totalPages}
        onPress={() =>
          setPage((p) =>
            Math.min(totalPages, p + 1),
          )
        }
      />
    </View>
  </View>
) : null}
    </View>
  )
}

function AffiliationButton({
  label,
  active,
  onPress,
}: {
  label: string
  active: boolean
  onPress: () => void
}) {
  return (
    <Pressable
      onPress={onPress}
      className={
        active
          ? 'rounded-lg bg-admin-primary px-4 py-2.5'
          : 'rounded-lg border border-admin-border bg-white px-4 py-2.5 active:bg-admin-bg'
      }
    >
      <Text
        className={
          active
            ? 'text-xs font-semibold text-white'
            : 'text-xs font-semibold text-admin-text'
        }
      >
        {label}
      </Text>
    </Pressable>
  )
}

function PageButton({
  label,
  disabled,
  onPress,
}: {
  label: string
  disabled: boolean
  onPress: () => void
}) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      className={`rounded-lg border border-admin-border px-3 py-2 ${
        disabled ? 'opacity-40' : 'active:opacity-70'
      }`}
    >
      <Text className="text-xs font-semibold text-admin-text">{label}</Text>
    </Pressable>
  )
}

function HeaderCell({ flex, label }: { flex: number; label: string }) {
  return (
    <View style={{ flex }} className="px-4 py-3.5">
      <Text className="text-[11px] font-semibold uppercase tracking-wide text-admin-muted">
        {label}
      </Text>
    </View>
  )
}

function Cell({
  flex,
  children,
}: {
  flex: number
  children: ReactNode
}) {
  return (
    <View style={{ flex }} className="px-4 py-3.5">
      {children}
    </View>
  )
}
