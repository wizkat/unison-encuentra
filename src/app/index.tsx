import {
  getCategories,
  getLocations,
  getObjects,
  type CategoryOption,
  type DashboardObject,
  type LocationOption,
} from '@/adapters/supabase/item-repository'
import { FilterCard } from '@/components/dashboard/FilterCard'
import { LostObjectForm } from '@/components/dashboard/LostObjectForm'
import { ReportsTable } from '@/components/dashboard/ReportsTable'
import { Sidebar } from '@/components/dashboard/Sidebar'
import { canManageItems, roleLabel } from '@/domain'
import { useSession } from '@/providers/session-provider'
import { useRouter } from 'expo-router'
import {
  HandHelping,
  LayoutDashboard,
  Menu,
  Package,
  PackageSearch,
  RefreshCw,
  Settings,
  Users as UsersIcon,
  type LucideIcon,
} from 'lucide-react-native'
import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  ActivityIndicator,
  Alert,
  Pressable,
  ScrollView,
  Text,
  useWindowDimensions,
  View,
} from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'

const SECTION_META: Record<
  string,
  { icon: LucideIcon; title: string; subtitle: string }
> = {
  overview: {
    icon: LayoutDashboard,
    title: 'Visión General',
    subtitle: 'Gestión de reportes',
  },
  lost: {
    icon: PackageSearch,
    title: 'Perdidos',
    subtitle: 'Registrar objetos perdidos',
  },
  found: {
    icon: HandHelping,
    title: 'Encontrados',
    subtitle: 'Objetos encontrados',
  },
  users: {
    icon: UsersIcon,
    title: 'Usuarios',
    subtitle: 'Gestión de usuarios',
  },
  settings: {
    icon: Settings,
    title: 'Configuración',
    subtitle: 'Opciones del sistema',
  },
}

function SectionHeader({
  icon: Icon,
  title,
  subtitle,
}: {
  icon: LucideIcon
  title: string
  subtitle: string
}) {
  return (
    <View className="mb-6 flex-row items-center gap-3">
      <View className="h-11 w-11 items-center justify-center rounded-xl bg-admin-primaryLight">
        <Icon size={20} color="#003366" />
      </View>

      <View>
        <Text className="text-lg font-bold text-admin-text">
          {title}
        </Text>

        <Text className="text-xs text-admin-muted">
          {subtitle}
        </Text>
      </View>
    </View>
  )
}

const toDateKey = (date: Date) =>
  `${date.getFullYear()}-${String(
    date.getMonth() + 1,
  ).padStart(2, '0')}-${String(
    date.getDate(),
  ).padStart(2, '0')}`

export default function Dashboard() {
  const router = useRouter()
  const { session, signOut } = useSession()

  const { width } = useWindowDimensions()

  const isMobile = width < 768

  const [allItems, setAllItems] = useState<
    DashboardObject[]
  >([])

  const [categories, setCategories] = useState<
    CategoryOption[]
  >([])

  const [locations, setLocations] = useState<
    LocationOption[]
  >([])

  const [loading, setLoading] = useState(true)

  const [sidebarOpen, setSidebarOpen] =
    useState(false)

  const [activeNav, setActiveNav] =
    useState('overview')

  const [search, setSearch] = useState('')
  const [category, setCategory] =
    useState('todas')

  const [location, setLocation] =
    useState('todas')

  const [date, setDate] = useState('')

  const canManage = session
    ? canManageItems(session.user)
    : false

  /*
   * Solo el personal de la oficina reporta objetos.
   * Si un alumno llega a esta pestaña (por ejemplo por
   * un estado obsoleto), lo regresamos al listado.
   */
  useEffect(() => {
    if (
      !canManage &&
      (activeNav === 'lost' ||
        activeNav === 'found' ||
        activeNav === 'users' ||
        activeNav === 'settings')
    ) {
      setActiveNav('overview')
    }
  }, [canManage, activeNav])

  /**
   * Carga los datos reales desde Supabase.
   */
  const loadDashboard = useCallback(async () => {
    try {
      setLoading(true)

      const [items, cats, locs] =
        await Promise.all([
          getObjects(),
          getCategories(),
          getLocations(),
        ])

      setAllItems(items)
      setCategories(cats)
      setLocations(locs)
    } catch (error) {
      console.error(
        '[DASHBOARD] Error cargando información:',
        error,
      )

      Alert.alert(
        'Error',
        error instanceof Error
          ? error.message
          : 'No fue posible cargar los reportes.',
      )
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void loadDashboard()
  }, [loadDashboard])

  /**
   * Opciones del filtro de categorías.
   */
  const categoryOptions = useMemo(
    () => [
      {
        label: 'Todas',
        value: 'todas',
      },

      ...categories.map((categoryItem) => ({
        label: categoryItem.categoryName,
        value: categoryItem.categoryId,
      })),
    ],
    [categories],
  )

  /**
   * Opciones del filtro de ubicaciones.
   */
  const locationOptions = useMemo(
    () => [
      {
        label: 'Todas',
        value: 'todas',
      },

      ...locations.map((locationItem) => ({
        label:
          locationItem.room
            ? `${locationItem.building} - ${locationItem.room}`
            : locationItem.building ??
              locationItem.campus,

        value: locationItem.locationId,
      })),
    ],
    [locations],
  )

  /**
   * Filtrado local de los registros que ya fueron
   * obtenidos desde Supabase.
   */
  const filtered = useMemo(() => {
    return allItems.filter((item) => {
      const needle = search
        .trim()
        .toLowerCase()

      const matchesSearch =
        !needle ||
        item.title
          .toLowerCase()
          .includes(needle) ||
        item.objectId
          .toLowerCase()
          .includes(needle) ||
        item.description
          .toLowerCase()
          .includes(needle) ||
        (item.brand ?? '')
          .toLowerCase()
          .includes(needle)

      const matchesCategory =
        category === 'todas' ||
        item.categoryId === category

      const matchesLocation =
        location === 'todas' ||
        item.locationId === location

      const matchesDate =
        !date ||
        toDateKey(item.eventDate) === date

      return (
        matchesSearch &&
        matchesCategory &&
        matchesLocation &&
        matchesDate
      )
    })
  }, [
    allItems,
    search,
    category,
    location,
    date,
  ])

  /**
 * Abre el detalle del reporte.
 */

  const handleView = (
    item: DashboardObject,
  ) => {
    router.push(`/item/${item.objectId}`)
  }

  const handleEdit = (
    item: DashboardObject,
  ) => {
    router.push(`/item/${item.objectId}`)
  }

  /**
   * Todavía no eliminamos físicamente el reporte.
   *
   * Primero conectaremos la acción con el flujo
   * permitido por las políticas RLS.
   */
  const handleDelete = (
    item: DashboardObject,
  ) => {
    Alert.alert(
      'Eliminar reporte',
      `La eliminación de "${item.title}" todavía no está habilitada.`,
      [
        {
          text: 'Entendido',
        },
      ],
    )
  }

  const activeSection =
    SECTION_META[activeNav] ?? SECTION_META.overview

  return (
    <View className="flex-1 flex-row bg-admin-bg">
      {!isMobile || sidebarOpen ? (
        <>
          {isMobile ? (
            <Pressable
              onPress={() =>
                setSidebarOpen(false)
              }
              className="absolute inset-0 z-10 bg-black/40"
            />
          ) : null}

          <View
            className={
              isMobile
                ? 'absolute bottom-0 left-0 top-0 z-20'
                : undefined
            }
          >
            <SafeAreaView
              edges={
                isMobile
                  ? ['top', 'bottom']
                  : []
              }
              className="h-full"
            >
              <Sidebar
                active={activeNav}
                canManageItems={canManage}
                userName={
                  session?.user.displayName ??
                  'Usuario'
                }
                roleLabel={
                  session
                    ? roleLabel(session.user)
                    : ''
                }
                onLogout={signOut}
                onClose={
                  isMobile
                    ? () => setSidebarOpen(false)
                    : undefined
                }
                onSelect={(key) => {
                  setActiveNav(key)
                  setSidebarOpen(false)
                }}
              />
            </SafeAreaView>
          </View>
        </>
      ) : null}

      <View className="flex-1">
        {isMobile ? (
          <SafeAreaView edges={['top']} className="bg-admin-bg">
            <View className="h-14 flex-row items-center gap-3 px-4">
              <Pressable
                onPress={() => setSidebarOpen(true)}
                accessibilityLabel="Abrir menú"
                className="rounded-lg p-1.5 active:bg-black/5"
              >
                <Menu size={22} color="#003366" />
              </Pressable>

              <Text className="text-sm font-semibold text-admin-text">
                {activeSection.title}
              </Text>
            </View>
          </SafeAreaView>
        ) : null}

        <ScrollView
          className="flex-1 p-4 md:p-6"
          contentContainerStyle={{
            paddingBottom: 40,
          }}
        >
          {activeNav === 'overview' && (
            <>
              <SectionHeader
                icon={activeSection.icon}
                title={activeSection.title}
                subtitle={activeSection.subtitle}
              />

              <View>
                <FilterCard
                  search={search}
                  onSearchChange={setSearch}
                  categoryOptions={
                    categoryOptions
                  }
                  categoryValue={category}
                  onCategoryChange={
                    setCategory
                  }
                  locationOptions={
                    locationOptions
                  }
                  locationValue={location}
                  onLocationChange={
                    setLocation
                  }
                  date={date}
                  onDateChange={setDate}
                  onFilter={() => {}}
                />

                {loading ? (
                  <View className="items-center py-10">
                    <ActivityIndicator
                      color="#003366"
                    />

                    <Text className="mt-3 text-sm text-admin-muted">
                      Cargando reportes...
                    </Text>
                  </View>
                ) : (
                  <>
                    <View className="mb-3 flex-row items-center justify-between">
                      <Text className="text-sm text-admin-muted">
                        {filtered.length}{' '}
                        {filtered.length === 1
                          ? 'reporte encontrado'
                          : 'reportes encontrados'}
                      </Text>

                      <Pressable
                        onPress={() =>
                          void loadDashboard()
                        }
                        className="flex-row items-center gap-1.5 rounded-md border border-admin-primary px-3 py-2"
                      >
                        <RefreshCw size={13} color="#003366" />

                        <Text className="text-xs font-semibold text-admin-primary">
                          Actualizar
                        </Text>
                      </Pressable>
                    </View>

                    <ReportsTable
                      items={filtered}
                      onView={handleView}
                      onEdit={handleEdit}
                      onDelete={handleDelete}
                    />
                  </>
                )}
              </View>
            </>
          )}

          {activeNav === 'lost' && canManage && (
            <View>
              <SectionHeader
                icon={activeSection.icon}
                title={activeSection.title}
                subtitle={activeSection.subtitle}
              />

              <View className="rounded-xl border border-admin-border bg-white p-6">
                <View className="mb-1 flex-row items-center gap-2">
                  <Package size={18} color="#003366" />

                  <Text className="text-xl font-bold text-admin-primary">
                    Registrar objeto perdido
                  </Text>
                </View>

                <Text className="mb-6 mt-2 text-sm text-admin-muted">
                  Registra un reporte de un
                  objeto perdido dentro de la
                  Universidad de Sonora.
                </Text>

                <LostObjectForm />
              </View>
            </View>
          )}

          {activeNav === 'found' && canManage && (
            <View>
              <SectionHeader
                icon={activeSection.icon}
                title={activeSection.title}
                subtitle={activeSection.subtitle}
              />

              <View className="rounded-xl border border-admin-border bg-white p-8">
                <View className="flex-row items-center gap-2">
                  <HandHelping size={18} color="#003366" />

                  <Text className="text-xl font-bold text-admin-primary">
                    Objetos encontrados
                  </Text>
                </View>

                <Text className="mt-3 text-sm text-admin-muted">
                  El registro y gestión de
                  objetos encontrados se
                  implementará en esta sección.
                </Text>

                <Text className="mt-6 text-sm text-admin-muted">
                  Esta sección se encuentra en
                  desarrollo.
                </Text>
              </View>
            </View>
          )}

          {activeNav === 'users' && canManage && (
            <View>
              <SectionHeader
                icon={activeSection.icon}
                title={activeSection.title}
                subtitle={activeSection.subtitle}
              />

              <View className="rounded-xl border border-admin-border bg-white p-8">
                <View className="flex-row items-center gap-2">
                  <UsersIcon size={18} color="#003366" />

                  <Text className="text-xl font-bold text-admin-primary">
                    Usuarios
                  </Text>
                </View>

                <Text className="mt-3 text-sm text-admin-muted">
                  Aquí se administrarán los
                  usuarios de Encuentra UNISON.
                </Text>

                <Text className="mt-6 text-sm text-admin-muted">
                  Esta sección se encuentra en
                  desarrollo.
                </Text>
              </View>
            </View>
          )}

          {activeNav === 'settings' && canManage && (
            <View>
              <SectionHeader
                icon={activeSection.icon}
                title={activeSection.title}
                subtitle={activeSection.subtitle}
              />

              <View className="rounded-xl border border-admin-border bg-white p-8">
                <View className="flex-row items-center gap-2">
                  <Settings size={18} color="#003366" />

                  <Text className="text-xl font-bold text-admin-primary">
                    Configuración
                  </Text>
                </View>

                <Text className="mt-3 text-sm text-admin-muted">
                  Aquí se mostrarán las opciones
                  de configuración del sistema.
                </Text>

                <Text className="mt-6 text-sm text-admin-muted">
                  Esta sección se encuentra en
                  desarrollo.
                </Text>
              </View>
            </View>
          )}
        </ScrollView>
      </View>
    </View>
  )
}
