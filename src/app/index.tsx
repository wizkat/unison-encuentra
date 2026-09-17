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
import { Topbar } from '@/components/dashboard/Topbar'
import { canManageItems, roleLabel } from '@/domain'
import { useSession } from '@/providers/session-provider'
import { useRouter } from 'expo-router'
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

const SECTION_LABELS: Record<string, string> = {
  overview: 'Visión General',
  lost: 'Perdidos',
  found: 'Encontrados',
  users: 'Usuarios',
  settings: 'Configuración',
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

  const handleProfilePress = async () => {
    await signOut()
  }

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
            >
              <Sidebar
                active={activeNav}
                canManageItems={canManage}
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
        <SafeAreaView edges={['top']}>
          <Topbar
            showMenuButton={isMobile}
            onMenuPress={() =>
              setSidebarOpen(true)
            }
            showName={!isMobile}
            userName={
              session?.user.displayName ??
              'Usuario'
            }
            roleLabel={
              session
                ? roleLabel(session.user)
                : ''
            }
            sectionLabel={
              SECTION_LABELS[activeNav] ??
              activeNav
            }
            onProfilePress={
              handleProfilePress
            }
          />
        </SafeAreaView>

        <ScrollView
          className="flex-1 p-4"
          contentContainerStyle={{
            paddingBottom: 40,
          }}
        >
          {activeNav === 'overview' && (
            <>
              <Text className="mb-4 text-base text-admin-text">
                PANEL DE ADMINISTRACIÓN:{' '}
                <Text className="font-normal text-admin-muted">
                  Gestión de Reportes
                </Text>
              </Text>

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
                        className="rounded-md border border-admin-primary px-3 py-2"
                      >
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
              <Text className="mb-4 text-base text-admin-text">
                PANEL DE ADMINISTRACIÓN:{' '}
                <Text className="font-normal text-admin-muted">
                  Objetos Perdidos
                </Text>
              </Text>

              <View className="rounded-xl border border-admin-border bg-white p-6">
                <Text className="text-xl font-bold text-admin-primary">
                  📦 Registrar objeto perdido
                </Text>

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
              <Text className="mb-4 text-base text-admin-text">
                PANEL DE ADMINISTRACIÓN:{' '}
                <Text className="font-normal text-admin-muted">
                  Objetos Encontrados
                </Text>
              </Text>

              <View className="rounded-xl border border-admin-border bg-white p-8">
                <Text className="text-xl font-bold text-admin-primary">
                  📦 Objetos encontrados
                </Text>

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
              <Text className="mb-4 text-base text-admin-text">
                PANEL DE ADMINISTRACIÓN:{' '}
                <Text className="font-normal text-admin-muted">
                  Gestión de Usuarios
                </Text>
              </Text>

              <View className="rounded-xl border border-admin-border bg-white p-8">
                <Text className="text-xl font-bold text-admin-primary">
                  👥 Usuarios
                </Text>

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
              <Text className="mb-4 text-base text-admin-text">
                PANEL DE ADMINISTRACIÓN:{' '}
                <Text className="font-normal text-admin-muted">
                  Configuración
                </Text>
              </Text>

              <View className="rounded-xl border border-admin-border bg-white p-8">
                <Text className="text-xl font-bold text-admin-primary">
                  ⚙️ Configuración
                </Text>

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