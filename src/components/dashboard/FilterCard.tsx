import DateTimePicker, {
  type DateTimePickerEvent,
} from '@react-native-community/datetimepicker'
import { CalendarDays, Search, X } from 'lucide-react-native'
import { useState } from 'react'
import {
  Platform,
  Pressable,
  Text,
  TextInput,
  View,
} from 'react-native'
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

function formatDate(date: Date) {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')

  return `${year}-${month}-${day}`
}

function parseDate(value: string) {
  if (!value) {
    return new Date()
  }

  const [year, month, day] = value.split('-').map(Number)

  if (!year || !month || !day) {
    return new Date()
  }

  return new Date(year, month - 1, day)
}

function getToday() {
  return formatDate(new Date())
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
  const [showDatePicker, setShowDatePicker] = useState(false)

  const hasActiveFilters =
    search.trim().length > 0 ||
    categoryValue !== 'todas' ||
    locationValue !== 'todas' ||
    date.trim().length > 0

  const handleNativeDateChange = (
    event: DateTimePickerEvent,
    selectedDate?: Date,
  ) => {
    setShowDatePicker(false)

    if (event.type === 'dismissed' || !selectedDate) {
      return
    }

    onDateChange(formatDate(selectedDate))
  }

  return (
    <View className="mb-6 rounded-2xl border border-admin-border bg-white p-5 shadow-sm">
      {/* Encabezado */}
      <View className="mb-4 flex-row items-center justify-between">
        <View className="flex-row items-center gap-2">
          <Search size={16} color="#003366" />

          <Text className="font-semibold text-admin-primary">
            Buscar y filtrar
          </Text>
        </View>

        {hasActiveFilters ? (
          <Pressable
            onPress={() => {
              setShowDatePicker(false)
              onClear()
            }}
            className="flex-row items-center gap-1.5 rounded-md px-2 py-1 active:opacity-70"
          >
            <X size={13} color="#7F8C8D" />

            <Text className="text-xs font-semibold text-admin-muted">
              Limpiar filtros
            </Text>
          </Pressable>
        ) : null}
      </View>

      {/* Filtros */}
      <View className="flex-row flex-wrap gap-4">
        {/* Nombre */}
        <View className="min-w-[160px] flex-1">
          <Text className="mb-1.5 text-xs font-semibold text-admin-muted">
            Nombre del objeto
          </Text>

          <TextInput
            value={search}
            onChangeText={onSearchChange}
            placeholder="Ej. Mochila, Llaves..."
            placeholderTextColor="#9CA3AF"
            className="rounded-lg border border-admin-border px-3 py-2.5 text-sm text-admin-text"
          />
        </View>

        {/* Categoría */}
        <View className="min-w-[160px] flex-1">
          <SelectField
            label="Categoría"
            value={categoryValue}
            options={categoryOptions}
            onChange={onCategoryChange}
          />
        </View>

        {/* Ubicación */}
        <View className="min-w-[160px] flex-1">
          <SelectField
            label="Ubicación"
            value={locationValue}
            options={locationOptions}
            onChange={onLocationChange}
          />
        </View>

        {/* Fecha */}
        <View className="min-w-[160px] flex-1">
          <Text className="mb-1.5 text-xs font-semibold text-admin-muted">
            Fecha exacta
          </Text>

          {Platform.OS === 'web' ? (
            <View>
              {/*
                En Web usamos un input HTML real.
                React Native Web permite renderizar elementos HTML
                directamente en este caso.
              */}
              <input
                type="date"
                value={date}
                max={getToday()}
                onChange={(event) => {
                  onDateChange(event.currentTarget.value)
                }}
                aria-label="Fecha exacta"
                style={{
                  width: '100%',
                  height: 42,
                  boxSizing: 'border-box',
                  border: '1px solid #D9E0E7',
                  borderRadius: 8,
                  padding: '0 12px',
                  backgroundColor: '#FFFFFF',
                  color: '#1F2937',
                  fontSize: 14,
                  fontFamily: 'inherit',
                  outline: 'none',
                  cursor: 'pointer',
                }}
              />

              {date ? (
                <Pressable
                  onPress={() => onDateChange('')}
                  className="mt-1 flex-row items-center gap-1 self-start"
                >
                  <X size={12} color="#7F8C8D" />

                  <Text className="text-xs text-admin-muted">
                    Quitar fecha
                  </Text>
                </Pressable>
              ) : null}
            </View>
          ) : (
            <View>
              <Pressable
                onPress={() => setShowDatePicker(true)}
                className="flex-row items-center justify-between rounded-lg border border-admin-border bg-white px-3 py-2.5 active:opacity-70"
              >
                <Text
                  className={
                    date
                      ? 'text-sm text-admin-text'
                      : 'text-sm text-[#9CA3AF]'
                  }
                >
                  {date || 'Seleccionar fecha'}
                </Text>

                <CalendarDays size={18} color="#003366" />
              </Pressable>

              {date ? (
                <Pressable
                  onPress={() => {
                    onDateChange('')
                    setShowDatePicker(false)
                  }}
                  className="mt-1 flex-row items-center gap-1 self-start"
                >
                  <X size={12} color="#7F8C8D" />

                  <Text className="text-xs text-admin-muted">
                    Quitar fecha
                  </Text>
                </Pressable>
              ) : null}

              {showDatePicker ? (
                <DateTimePicker
                  value={parseDate(date)}
                  mode="date"
                  display="default"
                  maximumDate={new Date()}
                  onChange={handleNativeDateChange}
                />
              ) : null}
            </View>
          )}
        </View>
      </View>
    </View>
  )
}