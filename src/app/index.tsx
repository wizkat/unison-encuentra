import {
  getCategories,
  getObjects,
  softDeleteObject,
  type CategoryOption,
  type DashboardObject,
} from '@/adapters/supabase/item-repository'
import { DeliveryDisputesTable } from '@/components/dashboard/DeliveryDisputesTable'
import { FilterCard } from '@/components/dashboard/FilterCard'
import { HandoverModal } from '@/components/dashboard/HandoverModal'
import { RecentReturnedObjects } from '@/components/dashboard/RecentReturnedObjects'
import { RegisterObjectForm } from '@/components/dashboard/RegisterObjectForm'
import { ReportsTable } from '@/components/dashboard/ReportsTable'
import { ReturnedObjectsTable } from '@/components/dashboard/ReturnedObjectsTable'
import { Sidebar } from '@/components/dashboard/Sidebar'
import { UsersTable } from '@/components/dashboard/UsersTable'
import { canDeleteItems, canManageItems, roleLabel } from '@/domain'
import { confirm, notify } from '@/lib/alert'
import { useSession } from '@/providers/session-provider'
import { useRouter } from 'expo-router'
import {
  ChevronLeft,
  ChevronRight,
  Construction,
  LayoutDashboard,
  Menu,
  Package,
  PackageCheck,
  PackageSearch,
  RefreshCw,
  Settings,
  Users as UsersIcon,
  type LucideIcon,
} from 'lucide-react-native'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  ActivityIndicator,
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
  register: {
    icon: PackageSearch,
    title: 'Registrar objeto',
    subtitle: 'Registrar un objeto encontrado',
  },
  returned: {
    icon: PackageCheck,
    title: 'Entregados',
    subtitle: 'Objetos ya devueltos a su dueño',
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

function ComingSoon({
  icon: Icon,
  title,
  description,
}: {
  icon: LucideIcon
  title: string
  description: string
}) {
  return (
    <View className="items-center rounded-2xl border border-admin-border bg-white px-8 py-16 shadow-sm">
      <View className="h-14 w-14 items-center justify-center rounded-2xl bg-admin-primaryLight">
        <Icon size={24} color="#003366" />
      </View>

      <Text className="mt-4 text-lg font-bold text-admin-text">
        {title}
      </Text>

      <Text className="mt-2 max-w-sm text-center text-sm leading-6 text-admin-muted">
        {description}
      </Text>

      <View className="mt-5 flex-row items-center gap-1.5 rounded-full bg-admin-bg px-3 py-1.5">
        <Construction size={12} color="#7F8C8D" />
        <Text className="text-xs font-semibold text-admin-muted">
          En desarrollo
        </Text>
      </View>
    </View>
  )
}

const PAGE_SIZE = 10
const AUTO_RELOAD_MS = 30000

const toDateKey = (date: Date) =>
  `${date.getFullYear()}-${String(
    date.getMonth() + 1,
  ).padStart(2, '0')}-${String(
    date.getDate(),
  ).padStart(2, '0')}`

export default function Dashboard() {
  const router = useRouter()
  const mainScrollRef = useRef<ScrollView>(null)
  const { session, signOut } = useSession()

  const { width } = useWindowDimensions()

  const isMobile = width < 900

  const scrollToDetails = useCallback(() => {
    setTimeout(() => {
      mainScrollRef.current?.scrollToEnd({ animated: true })
    }, 120)
  }, [])

  const [allItems, setAllItems] = useState<
    DashboardObject[]
  >([])

  const [categories, setCategories] = useState<
    CategoryOption[]
  >([])

  const [loading, setLoading] = useState(true)

  const [sidebarOpen, setSidebarOpen] =
    useState(false)

  const [returnedAdminTab, setReturnedAdminTab] =
  useState<'history' | 'disputes'>('history')

  const [activeNav, setActiveNav] =
    useState('overview')

  const [search, setSearch] = useState('')
  const [category, setCategory] =
    useState('todas')

  const [location, setLocation] =
    useState('todas')

  const [date, setDate] = useState('')

  const [page, setPage] = useState(1)

  const [handoverTarget, setHandoverTarget] =
    useState<DashboardObject | null>(null)

  const canManage = session
    ? canManageItems(session.user)
    : false

  const isAdmin = session
    ? canDeleteItems(session.user)
    : false

  /*
   * Solo el personal de la oficina reporta objetos.
   * Si un alumno llega a esta pestaña (por ejemplo por
   * un estado obsoleto), lo regresamos al listado.
   */
  useEffect(() => {
  if (
    !canManage &&
    (activeNav === 'register' ||
      activeNav === 'users' ||
      activeNav === 'settings')
  ) {
    setActiveNav('overview')
    return
  }

  if (!isAdmin && activeNav === 'users') {
    setActiveNav('overview')
  }
}, [canManage, isAdmin, activeNav])

  /**
   * Trae objetos y categorías desde Supabase.
   */
  const fetchDashboardData = useCallback(async () => {
    const [items, cats] = await Promise.all([
      getObjects(),
      getCategories(),
    ])

    setAllItems(items)
    setCategories(cats)
  }, [])

  /**
   * Carga manual: muestra el spinner grande y avisa si algo falla.
   * La usan el botón "Actualizar" y la carga inicial.
   */
  const loadDashboard = useCallback(async () => {
    try {
      setLoading(true)
      await fetchDashboardData()
    } catch (error) {
      console.error(
        '[DASHBOARD] Error cargando información:',
        error,
      )

      notify(
        'Error',
        error instanceof Error
          ? error.message
          : 'No fue posible cargar los reportes.',
      )
    } finally {
      setLoading(false)
    }
  }, [fetchDashboardData])

  useEffect(() => {
    void loadDashboard()
  }, [loadDashboard])

  /**
   * Auto-actualización silenciosa: refresca los datos en segundo
   * plano cada AUTO_RELOAD_MS sin tocar el spinner ni interrumpir
   * con una alerta si una vuelta falla (la siguiente lo reintenta).
   */
  useEffect(() => {
    const interval = setInterval(() => {
      fetchDashboardData().catch((error) => {
        console.error(
          '[DASHBOARD] Error en auto-actualización:',
          error,
        )
      })
    }, AUTO_RELOAD_MS)

    return () => clearInterval(interval)
  }, [fetchDashboardData])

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
   * Opciones del filtro basadas en el lugar donde se encontró
   * cada objeto. Se conserva un respaldo para registros antiguos.
   */
  const locationOptions = useMemo(() => {
    const uniqueLocations = Array.from(
      new Set(
        allItems
          .map((item) =>
            item.foundLocation?.trim() ||
            [item.building, item.campus].filter(Boolean).join(', '),
          )
          .filter((value) => value.length > 0),
      ),
    ).sort((a, b) => a.localeCompare(b, 'es'))

    return [
      { label: 'Todas', value: 'todas' },
      ...uniqueLocations.map((value) => ({
        label: value,
        value,
      })),
    ]
  }, [allItems])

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
        (item.foundLocation?.trim() ||
          [item.building, item.campus].filter(Boolean).join(', ')) === location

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

  // Si cambian los filtros (o llega menos datos tras un reload),
  // regresa a la primera página en vez de dejar una vacía.
  useEffect(() => {
    setPage(1)
  }, [search, category, location, date])

  const totalPages = Math.max(
    1,
    Math.ceil(filtered.length / PAGE_SIZE),
  )

  const currentPage = Math.min(page, totalPages)

  const paginated = useMemo(
    () =>
      filtered.slice(
        (currentPage - 1) * PAGE_SIZE,
        currentPage * PAGE_SIZE,
      ),
    [filtered, currentPage],
  )

  /**
 * Abre el detalle del reporte.
 */

  const handleView = (
    item: DashboardObject,
  ) => {
    router.push(`/item/${item.objectId}`)
  }

  const handleClearFilters = () => {
    setSearch('')
    setCategory('todas')
    setLocation('todas')
    setDate('')
  }

  const handleEdit = (
    item: DashboardObject,
  ) => {
    router.push(`/item/${item.objectId}?edit=1`)
  }

  /**
   * El administrador puede retirar un reporte del sistema mediante
   * borrado lógico. Supabase conserva el registro y su auditoría.
   */
  const handleDelete = (item: DashboardObject) => {
    if (!session || !isAdmin) {
      notify('Acceso denegado', 'Solo un administrador puede eliminar reportes.')
      return
    }

    confirm(
      'Eliminar reporte',
      `¿Deseas eliminar el reporte "${item.title}"? Dejará de aparecer en los listados, pero se conservará su registro de auditoría.`,
      () => {
        void (async () => {
          try {
            await softDeleteObject(item.objectId, String(session.user.id))
            await fetchDashboardData()
            notify('Reporte eliminado', `El reporte "${item.title}" se eliminó correctamente.`)
          } catch (error) {
            notify(
              'No se pudo eliminar',
              error instanceof Error ? error.message : 'Ocurrió un error al eliminar el reporte.',
            )
          }
        })()
      },
      'Eliminar',
    )
  }

  const handleHandover = (item: DashboardObject) => {
    setHandoverTarget(item)
  }

  const handleHandoverSuccess = () => {
    setHandoverTarget(null)
    void fetchDashboardData()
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
                isAdmin={isAdmin}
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
          ref={mainScrollRef}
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
                  onClear={handleClearFilters}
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
                      <View>
                        <Text className="text-sm text-admin-muted">
                          {filtered.length}{' '}
                          {filtered.length === 1
                            ? 'reporte encontrado'
                            : 'reportes encontrados'}
                        </Text>

                        <Text className="text-[11px] text-admin-muted">
                          Se actualiza solo cada 30s
                        </Text>
                      </View>

                      <Pressable
                        onPress={() =>
                          void loadDashboard()
                        }
                        className="flex-row items-center gap-1.5 rounded-lg border border-admin-primary px-3 py-2 active:opacity-70"
                      >
                        <RefreshCw size={13} color="#003366" />

                        <Text className="text-xs font-semibold text-admin-primary">
                          Actualizar
                        </Text>
                      </Pressable>
                    </View>

                    <ReportsTable
                      items={paginated}
                      canManage={canManage}
                      isAdmin={isAdmin}
                      onView={handleView}
                      onEdit={handleEdit}
                      onDelete={handleDelete}
                      onHandover={handleHandover}
                    />

                    {filtered.length > 0 ? (
                      <View className="mt-4 flex-row items-center justify-between">
                        <Text className="text-xs text-admin-muted">
                          Página {currentPage} de {totalPages}
                        </Text>

                        <View className="flex-row items-center gap-2">
                          <Pressable
                            onPress={() =>
                              setPage((p) => Math.max(1, p - 1))
                            }
                            disabled={currentPage === 1}
                            className={`flex-row items-center gap-1 rounded-lg border border-admin-border px-3 py-2 ${
                              currentPage === 1
                                ? 'opacity-40'
                                : 'active:opacity-70'
                            }`}
                          >
                            <ChevronLeft size={14} color="#2C3E50" />
                            <Text className="text-xs font-semibold text-admin-text">
                              Anterior
                            </Text>
                          </Pressable>

                          <Pressable
                            onPress={() =>
                              setPage((p) =>
                                Math.min(totalPages, p + 1),
                              )
                            }
                            disabled={currentPage === totalPages}
                            className={`flex-row items-center gap-1 rounded-lg border border-admin-border px-3 py-2 ${
                              currentPage === totalPages
                                ? 'opacity-40'
                                : 'active:opacity-70'
                            }`}
                          >
                            <Text className="text-xs font-semibold text-admin-text">
                              Siguiente
                            </Text>
                            <ChevronRight size={14} color="#2C3E50" />
                          </Pressable>
                        </View>
                      </View>
                    ) : null}
                  </>
                )}
              </View>
            </>
          )}

          {activeNav === 'register' && canManage && (
            <View>
              <SectionHeader
                icon={activeSection.icon}
                title={activeSection.title}
                subtitle={activeSection.subtitle}
              />

              <View className="rounded-2xl border border-admin-border bg-white p-6 shadow-sm">
                <View className="mb-1 flex-row items-center gap-2">
                  <Package size={18} color="#003366" />

                  <Text className="text-xl font-bold text-admin-primary">
                    Registrar objeto encontrado
                  </Text>
                </View>

                <Text className="mb-6 mt-2 text-sm text-admin-muted">
                  Registra un objeto que alguien encontró y
                  entregó en la oficina, dentro de la
                  Universidad de Sonora.
                </Text>

                <RegisterObjectForm />
              </View>
            </View>
          )}

          {activeNav === 'returned' && (
  <View>
    <SectionHeader
      icon={activeSection.icon}
      title={activeSection.title}
      subtitle={
        canManage
          ? 'Historial de entregas y gestión de disputas'
          : 'Entregas registradas durante las últimas 48 horas'
      }
    />

    {canManage ? (
      <>
        <View className="mb-5 flex-row gap-2">
          <Pressable
            onPress={() =>
              setReturnedAdminTab('history')
            }
            className={`rounded-xl px-4 py-2.5 ${
              returnedAdminTab === 'history'
                ? 'bg-admin-primary'
                : 'border border-admin-border bg-white'
            }`}
          >
            <Text
              className={`text-sm font-semibold ${
                returnedAdminTab === 'history'
                  ? 'text-white'
                  : 'text-admin-text'
              }`}
            >
              Historial de entregas
            </Text>
          </Pressable>

          <Pressable
            onPress={() =>
              setReturnedAdminTab('disputes')
            }
            className={`rounded-xl px-4 py-2.5 ${
              returnedAdminTab === 'disputes'
                ? 'bg-admin-primary'
                : 'border border-admin-border bg-white'
            }`}
          >
            <Text
              className={`text-sm font-semibold ${
                returnedAdminTab === 'disputes'
                  ? 'text-white'
                  : 'text-admin-text'
              }`}
            >
              Disputas
            </Text>
          </Pressable>
        </View>

        {returnedAdminTab === 'history' ? (
          <ReturnedObjectsTable onDetailsOpened={scrollToDetails} />
        ) : (
          <DeliveryDisputesTable />
        )}
      </>
    ) : (
      <RecentReturnedObjects onDetailsOpened={scrollToDetails} />
    )}
  </View>
)}

          {activeNav === 'users' && isAdmin && (
            <View>
              <SectionHeader
                icon={activeSection.icon}
                title={activeSection.title}
                subtitle={activeSection.subtitle}
              />

              <UsersTable />
            </View>
          )}

          {activeNav === 'settings' && canManage && (
            <View>
              <SectionHeader
                icon={activeSection.icon}
                title={activeSection.title}
                subtitle={activeSection.subtitle}
              />

              <ComingSoon
                icon={Settings}
                title="Configuración"
                description="Aquí se mostrarán las opciones de configuración del sistema."
              />
            </View>
          )}
        </ScrollView>
      </View>

      <HandoverModal
        objectId={handoverTarget?.objectId ?? null}
        objectTitle={handoverTarget?.title ?? ''}
        onClose={() => setHandoverTarget(null)}
        onSuccess={handleHandoverSuccess}
      />
    </View>
  )
}
