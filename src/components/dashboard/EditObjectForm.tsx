import {
  getCategories,
  getLocations,
  updateObject,
  type CategoryOption,
  type FullObject,
  type LocationOption,
} from '@/adapters/supabase/item-repository'
import { notify } from '@/lib/alert'
import { CalendarDays } from 'lucide-react-native'
import { useEffect, useState } from 'react'
import {
  ActivityIndicator,
  Platform,
  Pressable,
  Text,
  TextInput,
  View,
} from 'react-native'

import DateTimePicker, {
  DateTimePickerEvent,
} from '@react-native-community/datetimepicker'

interface EditObjectFormProps {
  objectId: string
  initial: FullObject
  onSaved: () => void
  onCancel: () => void
}

const formatDateForStorage = (date: Date) => {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')

  return `${year}-${month}-${day}`
}

const formatDateForDisplay = (dateString: string) => {
  if (!dateString) {
    return ''
  }

  const [year, month, day] = dateString.split('-')

  return `${day}/${month}/${year}`
}

export function EditObjectForm({
  objectId,
  initial,
  onSaved,
  onCancel,
}: EditObjectFormProps) {
  const [title, setTitle] = useState(initial.title)
  const [description, setDescription] = useState(initial.description)
  const [color, setColor] = useState(initial.color ?? '')
  const [brand, setBrand] = useState(initial.brand ?? '')
  const [model, setModel] = useState(initial.model ?? '')
  const [observations, setObservations] = useState(
    initial.observations ?? '',
  )
  const [eventDate, setEventDate] = useState(
    formatDateForStorage(initial.eventDate),
  )
  const [datePickerVisible, setDatePickerVisible] = useState(false)

  const [categories, setCategories] = useState<CategoryOption[]>([])
  const [locations, setLocations] = useState<LocationOption[]>([])
  const [categoryId, setCategoryId] = useState(initial.categoryId)
  const [locationId, setLocationId] = useState(initial.locationId)

  const [loadingCatalogs, setLoadingCatalogs] = useState(true)
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    async function loadCatalogs() {
      try {
        setLoadingCatalogs(true)

        const [categoryData, locationData] = await Promise.all([
          getCategories(),
          getLocations(),
        ])

        setCategories(categoryData)
        setLocations(locationData)
      } catch (error) {
        notify(
          'Error',
          error instanceof Error
            ? error.message
            : 'No se pudieron cargar los catálogos.',
        )
      } finally {
        setLoadingCatalogs(false)
      }
    }

    void loadCatalogs()
  }, [])

  const getSelectedDate = () => {
    if (!eventDate) {
      return new Date()
    }

    return new Date(`${eventDate}T00:00:00`)
  }

  const handleDateChange = (
    event: DateTimePickerEvent,
    selectedDate?: Date,
  ) => {
    if (Platform.OS === 'android') {
      setDatePickerVisible(false)
    }

    if (event.type === 'dismissed' || !selectedDate) {
      return
    }

    setEventDate(formatDateForStorage(selectedDate))
  }

  const handleSave = async () => {
    if (saving) {
      return
    }

    try {
      setSaving(true)

      await updateObject(objectId, {
        title,
        description,
        categoryId,
        locationId,
        eventDate: new Date(`${eventDate}T00:00:00`),
        color,
        brand,
        model,
        observations,
      })

      onSaved()
    } catch (error) {
      notify(
        'No se pudo guardar',
        error instanceof Error
          ? error.message
          : 'Inténtalo de nuevo.',
      )
    } finally {
      setSaving(false)
    }
  }

  if (loadingCatalogs) {
    return (
      <View className="items-center py-12">
        <ActivityIndicator color="#003366" />

        <Text className="mt-3 text-sm text-admin-muted">
          Cargando catálogos...
        </Text>
      </View>
    )
  }

  return (
    <View className="gap-5">
      {/* Nombre */}
      <View>
        <Text className="mb-2 font-medium text-admin-text">
          Nombre del objeto *
        </Text>

        <TextInput
          value={title}
          onChangeText={setTitle}
          className="rounded-lg border border-admin-border bg-white px-4 py-3 text-admin-text"
        />
      </View>

      {/* Categoría */}
      <View>
        <Text className="mb-2 font-medium text-admin-text">
          Categoría *
        </Text>

        <View className="flex-row flex-wrap gap-2">
          {categories.map((category) => {
            const selected = categoryId === category.categoryId

            return (
              <Pressable
                key={category.categoryId}
                onPress={() => setCategoryId(category.categoryId)}
                className={
                  selected
                    ? 'rounded-lg bg-admin-primary px-4 py-3'
                    : 'rounded-lg border border-admin-border bg-white px-4 py-3'
                }
              >
                <Text
                  className={
                    selected
                      ? 'font-medium text-white'
                      : 'text-admin-text'
                  }
                >
                  {category.categoryName}
                </Text>
              </Pressable>
            )
          })}
        </View>
      </View>

      {/* Descripción */}
      <View>
        <Text className="mb-2 font-medium text-admin-text">
          Descripción *
        </Text>

        <TextInput
          value={description}
          onChangeText={setDescription}
          multiline
          numberOfLines={4}
          textAlignVertical="top"
          className="min-h-[110px] rounded-lg border border-admin-border bg-white px-4 py-3 text-admin-text"
        />
      </View>

      {/* Fecha */}
      <View>
        <Text className="mb-2 font-medium text-admin-text">
          Fecha del suceso *
        </Text>

        {Platform.OS === 'web' ? (
          <View className="rounded-lg border border-admin-border bg-white px-4 py-3">
            <input
              type="date"
              value={eventDate}
              max={formatDateForStorage(new Date())}
              onChange={(event) => setEventDate(event.target.value)}
              style={{
                width: '100%',
                border: 'none',
                outline: 'none',
                backgroundColor: 'transparent',
                fontSize: 16,
                color: '#1f2937',
                fontFamily: 'inherit',
              }}
            />
          </View>
        ) : (
          <>
            <Pressable
              onPress={() => setDatePickerVisible(true)}
              className="flex-row items-center justify-between rounded-lg border border-admin-border bg-white px-4 py-3"
            >
              <Text className="text-admin-text">
                {formatDateForDisplay(eventDate)}
              </Text>

              <CalendarDays size={18} color="#7F8C8D" />
            </Pressable>

            {datePickerVisible ? (
              <DateTimePicker
                value={getSelectedDate()}
                mode="date"
                display="default"
                maximumDate={new Date()}
                onChange={handleDateChange}
              />
            ) : null}
          </>
        )}
      </View>

      {/* Ubicación */}
      <View>
        <Text className="mb-2 font-medium text-admin-text">
          Ubicación *
        </Text>

        <View className="gap-2">
          {locations.map((location) => {
            const selected = locationId === location.locationId

            const locationName = [
              location.campus,
              location.building,
              location.floor,
              location.room,
            ]
              .filter(Boolean)
              .join(' · ')

            return (
              <Pressable
                key={location.locationId}
                onPress={() => setLocationId(location.locationId)}
                className={
                  selected
                    ? 'rounded-lg bg-admin-primary px-4 py-3'
                    : 'rounded-lg border border-admin-border bg-white px-4 py-3'
                }
              >
                <Text
                  className={
                    selected
                      ? 'font-medium text-white'
                      : 'text-admin-text'
                  }
                >
                  {locationName}
                </Text>
              </Pressable>
            )
          })}
        </View>
      </View>

      {/* Color, marca y modelo */}
      <View className="flex-row flex-wrap gap-4">
        <View className="min-w-[200px] flex-1">
          <Text className="mb-2 font-medium text-admin-text">Color</Text>

          <TextInput
            value={color}
            onChangeText={setColor}
            className="rounded-lg border border-admin-border bg-white px-4 py-3 text-admin-text"
          />
        </View>

        <View className="min-w-[200px] flex-1">
          <Text className="mb-2 font-medium text-admin-text">Marca</Text>

          <TextInput
            value={brand}
            onChangeText={setBrand}
            className="rounded-lg border border-admin-border bg-white px-4 py-3 text-admin-text"
          />
        </View>

        <View className="min-w-[200px] flex-1">
          <Text className="mb-2 font-medium text-admin-text">Modelo</Text>

          <TextInput
            value={model}
            onChangeText={setModel}
            className="rounded-lg border border-admin-border bg-white px-4 py-3 text-admin-text"
          />
        </View>
      </View>

      {/* Observaciones */}
      <View>
        <Text className="mb-2 font-medium text-admin-text">
          Señas u observaciones
        </Text>

        <TextInput
          value={observations}
          onChangeText={setObservations}
          multiline
          numberOfLines={3}
          textAlignVertical="top"
          className="min-h-[90px] rounded-lg border border-admin-border bg-white px-4 py-3 text-admin-text"
        />
      </View>

      {/* Botones */}
      <View className="flex-row justify-end gap-3">
        <Pressable
          onPress={onCancel}
          disabled={saving}
          className="rounded-lg border border-admin-border px-6 py-3"
        >
          <Text className="font-semibold text-admin-text">Cancelar</Text>
        </Pressable>

        <Pressable
          onPress={() => void handleSave()}
          disabled={saving}
          className={
            saving
              ? 'rounded-lg bg-gray-400 px-6 py-3'
              : 'rounded-lg bg-admin-primary px-6 py-3'
          }
        >
          {saving ? (
            <View className="flex-row items-center gap-2">
              <ActivityIndicator color="#ffffff" size="small" />
              <Text className="font-semibold text-white">Guardando...</Text>
            </View>
          ) : (
            <Text className="font-semibold text-white">
              Guardar cambios
            </Text>
          )}
        </Pressable>
      </View>
    </View>
  )
}
