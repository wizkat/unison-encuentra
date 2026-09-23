import { Search, X } from 'lucide-react-native'
import { Pressable, Text, TextInput, View } from 'react-native'
import { SelectField } from './SelectField'

interface Option {
  label: string
  value: string
}

interface FilterCardProps {
  search: string
  onSearchChange: (v: string) => void
  categoryOptions: Option[]
  categoryValue: string
  onCategoryChange: (v: string) => void
  locationOptions: Option[]
  locationValue: string
  onLocationChange: (v: string) => void
  date: string
  onDateChange: (v: string) => void
  onClear: () => void
}

export function FilterCard({
  search,
  onSearchChange,
  categoryOptions,
  categoryValue,
  onCategoryChange,
  locationOptions,
  locationValue,
  onLocationChange,
  date,
  onDateChange,
  onClear,
}: FilterCardProps) {
  const hasActiveFilters =
    search.trim().length > 0 ||
    categoryValue !== 'todas' ||
    locationValue !== 'todas' ||
    date.trim().length > 0

  return (
    <View className="mb-6 rounded-2xl border border-admin-border bg-white p-5 shadow-sm">
      <View className="mb-4 flex-row items-center justify-between">
        <View className="flex-row items-center gap-2">
          <Search size={16} color="#003366" />
          <Text className="font-semibold text-admin-primary">Buscar y filtrar</Text>
        </View>

        {hasActiveFilters ? (
          <Pressable
            onPress={onClear}
            className="flex-row items-center gap-1.5 rounded-md px-2 py-1 active:opacity-70"
          >
            <X size={13} color="#7F8C8D" />
            <Text className="text-xs font-semibold text-admin-muted">
              Limpiar filtros
            </Text>
          </Pressable>
        ) : null}
      </View>

      <View className="flex-row flex-wrap gap-4">
        <View className="min-w-[160px] flex-1">
          <Text className="mb-1.5 text-xs font-semibold text-admin-muted">Nombre del objeto</Text>
          <TextInput
            value={search}
            onChangeText={onSearchChange}
            placeholder="Ej. Mochila, Llaves..."
            placeholderTextColor="#9CA3AF"
            className="rounded-lg border border-admin-border px-3 py-2.5 text-sm text-admin-text"
          />
        </View>

        <View className="min-w-[160px] flex-1">
          <SelectField label="Categoría" value={categoryValue} options={categoryOptions} onChange={onCategoryChange} />
        </View>

        <View className="min-w-[160px] flex-1">
          <SelectField label="Ubicación" value={locationValue} options={locationOptions} onChange={onLocationChange} />
        </View>

        <View className="min-w-[160px] flex-1">
          <Text className="mb-1.5 text-xs font-semibold text-admin-muted">Fecha exacta</Text>
          <TextInput
            value={date}
            onChangeText={onDateChange}
            placeholder="AAAA-MM-DD"
            placeholderTextColor="#9CA3AF"
            className="rounded-lg border border-admin-border px-3 py-2.5 text-sm text-admin-text"
          />
        </View>
      </View>
    </View>
  )
}