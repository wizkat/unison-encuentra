import { validateText } from '@/domain/validation'
import {
  getCategories,
  updateObject,
  type CategoryOption,
  type FullObject,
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
  const [categoryId, setCategoryId] = useState(initial.categoryId)
  const [foundLocation, setFoundLocation] = useState(initial.foundLocation ?? '')
  const [currentLocation, setCurrentLocation] = useState(initial.currentLocation ?? '')

  const [loadingCatalogs, setLoadingCatalogs] = useState(true)
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    async function loadCatalogs() {
      try {
        setLoadingCatalogs(true)

        const categoryData = await getCategories()
        setCategories(categoryData)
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
      const cleanTitle = validateText(title, 'title', 'El nombre del objeto')
      const cleanDescription = validateText(description, 'description', 'La descripción del objeto')
      const cleanFoundLocation = validateText(foundLocation, 'location', 'El lugar donde se encontró el objeto')
      const cleanCurrentLocation = validateText(currentLocation, 'location', 'La ubicación actual del objeto')

      if (!categoryId.trim()) {
        throw new Error('Debes seleccionar una categoría.')
      }
      if (!eventDate.trim()) {
        throw new Error('La fecha en que se encontró el objeto es obligatoria.')
      }

      const parsedDate = new Date(`${eventDate}T00:00:00`)
      if (Number.isNaN(parsedDate.getTime())) {
        throw new Error('La fecha no es válida. Utiliza el formato AAAA-MM-DD.')
      }
      validateText(color, 'color', 'El color', true)
      validateText(brand, 'brand', 'La marca', true)
      validateText(model, 'model', 'El modelo', true)
      validateText(observations, 'observations', 'Las observaciones', true)

      setSaving(true)

      await updateObject(objectId, {
        title: cleanTitle,
        description: cleanDescription,
        categoryId,
        foundLocation: cleanFoundLocation,
        currentLocation: cleanCurrentLocation,
        eventDate: parsedDate,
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
          Cargando categorías...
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
          maxLength={150}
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
          maxLength={2000}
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

      {/* Lugar donde se encontró */}
      <View>
        <Text className="mb-2 font-medium text-admin-text">
          Lugar donde se encontró *
        </Text>
        <TextInput
          value={foundLocation}
          maxLength={150}
          onChangeText={setFoundLocation}
          placeholder="Ej. Biblioteca Central, salón 204"
          className="rounded-lg border border-admin-border bg-white px-4 py-3 text-admin-text"
        />
      </View>

      {/* Ubicación actual */}
      <View>
        <Text className="mb-2 font-medium text-admin-text">
          Ubicación actual (resguardo) *
        </Text>
        <TextInput
          value={currentLocation}
          maxLength={150}
          onChangeText={setCurrentLocation}
          placeholder="Ej. Oficina de objetos perdidos, edificio 8"
          className="rounded-lg border border-admin-border bg-white px-4 py-3 text-admin-text"
        />
      </View>

      {/* Color, marca y modelo */}
      <View className="flex-row flex-wrap gap-4">
        <View className="min-w-[200px] flex-1">
          <Text className="mb-2 font-medium text-admin-text">Color</Text>

          <TextInput
            value={color}
          maxLength={40}
            onChangeText={setColor}
            className="rounded-lg border border-admin-border bg-white px-4 py-3 text-admin-text"
          />
        </View>

        <View className="min-w-[200px] flex-1">
          <Text className="mb-2 font-medium text-admin-text">Marca</Text>

          <TextInput
            value={brand}
          maxLength={60}
            onChangeText={setBrand}
            className="rounded-lg border border-admin-border bg-white px-4 py-3 text-admin-text"
          />
        </View>

        <View className="min-w-[200px] flex-1">
          <Text className="mb-2 font-medium text-admin-text">Modelo</Text>

          <TextInput
            value={model}
          maxLength={60}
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
          maxLength={500}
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
