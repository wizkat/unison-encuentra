import {
    createLostObject,
    getCategories,
    getLocations,
    type CategoryOption,
    type LocationOption,
} from '@/adapters/supabase/item-repository'
import { useEffect, useState } from 'react'
import {
    ActivityIndicator,
    Alert,
    Pressable,
    Text,
    TextInput,
    View,
} from 'react-native'

export function LostObjectForm() {
  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [color, setColor] = useState('')
  const [brand, setBrand] = useState('')
  const [model, setModel] = useState('')
  const [observations, setObservations] = useState('')
  const [eventDate, setEventDate] = useState('')

  const [categories, setCategories] = useState<CategoryOption[]>([])
  const [locations, setLocations] = useState<LocationOption[]>([])

  const [categoryId, setCategoryId] = useState('')
  const [locationId, setLocationId] = useState('')

  const [loadingCatalogs, setLoadingCatalogs] = useState(true)
  const [submitting, setSubmitting] = useState(false)

  // Mensaje visual cuando el registro fue exitoso
  const [successMessage, setSuccessMessage] = useState('')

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
        const message =
          error instanceof Error
            ? error.message
            : 'No se pudieron cargar los catálogos.'

        Alert.alert('Error', message)
      } finally {
        setLoadingCatalogs(false)
      }
    }

    loadCatalogs()
  }, [])

  const resetForm = () => {
    setTitle('')
    setDescription('')
    setColor('')
    setBrand('')
    setModel('')
    setObservations('')
    setEventDate('')
    setCategoryId('')
    setLocationId('')
  }

  const handleSubmit = async () => {
    try {
      setSubmitting(true)
      setSuccessMessage('')

      if (!eventDate.trim()) {
        throw new Error(
          'La fecha en que se perdió el objeto es obligatoria.',
        )
      }

      /*
       * Para esta primera versión usamos YYYY-MM-DD.
       * Interpretamos la fecha seleccionada desde el inicio del día
       * para permitir reportar objetos perdidos durante el día actual.
       */
      const parsedDate = new Date(`${eventDate}T00:00:00`)

      if (Number.isNaN(parsedDate.getTime())) {
        throw new Error(
          'La fecha no es válida. Utiliza el formato AAAA-MM-DD.',
        )
      }

      const result = await createLostObject({
        title,
        description,
        categoryId,
        locationId,
        eventDate: parsedDate,
        color,
        brand,
        model,
        observations,
      })

      // Mostrar confirmación dentro de la página.
      setSuccessMessage(
        `El reporte "${result.title}" fue registrado correctamente.`,
      )

      // Limpiar todos los campos después de guardar.
      resetForm()
    } catch (error) {
      const message =
        error instanceof Error
          ? error.message
          : 'No fue posible registrar el objeto.'

      Alert.alert('No se pudo registrar', message)
    } finally {
      setSubmitting(false)
    }
  }

  if (loadingCatalogs) {
    return (
      <View className="items-center py-12">
        <ActivityIndicator color="#003366" />

        <Text className="mt-3 text-sm text-admin-muted">
          Cargando categorías y ubicaciones...
        </Text>
      </View>
    )
  }

  return (
    <View className="gap-5">

      {/* Mensaje de registro exitoso */}
      {successMessage ? (
        <View className="rounded-lg border border-green-200 bg-green-50 px-4 py-3">
          <Text className="font-medium text-green-800">
            ✓ {successMessage}
          </Text>
        </View>
      ) : null}

      {/* Nombre */}
      <View>
        <Text className="mb-2 font-medium text-admin-text">
          Nombre del objeto *
        </Text>

        <TextInput
          value={title}
          onChangeText={setTitle}
          placeholder="Ej. Calculadora TI-84"
          className="rounded-lg border border-admin-border bg-white px-4 py-3 text-admin-text"
        />
      </View>

      {/* Categoría */}
      <View>
        <Text className="mb-2 font-medium text-admin-text">
          Categoría *
        </Text>

        {categories.length === 0 ? (
          <Text className="text-sm text-admin-muted">
            No hay categorías disponibles.
          </Text>
        ) : (
          <View className="flex-row flex-wrap gap-2">
            {categories.map((category) => {
              const selected =
                categoryId === category.categoryId

              return (
                <Pressable
                  key={category.categoryId}
                  onPress={() =>
                    setCategoryId(category.categoryId)
                  }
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
        )}
      </View>

      {/* Descripción */}
      <View>
        <Text className="mb-2 font-medium text-admin-text">
          Descripción *
        </Text>

        <TextInput
          value={description}
          onChangeText={setDescription}
          placeholder="Describe el objeto y sus características..."
          multiline
          numberOfLines={4}
          textAlignVertical="top"
          className="min-h-[110px] rounded-lg border border-admin-border bg-white px-4 py-3 text-admin-text"
        />
      </View>

      {/* Fecha */}
      <View>
        <Text className="mb-2 font-medium text-admin-text">
          Fecha en que se perdió *
        </Text>

        <TextInput
          value={eventDate}
          onChangeText={setEventDate}
          placeholder="AAAA-MM-DD"
          className="rounded-lg border border-admin-border bg-white px-4 py-3 text-admin-text"
        />
      </View>

      {/* Ubicación */}
      <View>
        <Text className="mb-2 font-medium text-admin-text">
          Ubicación *
        </Text>

        {locations.length === 0 ? (
          <Text className="text-sm text-admin-muted">
            No hay ubicaciones disponibles.
          </Text>
        ) : (
          <View className="gap-2">
            {locations.map((location) => {
              const selected =
                locationId === location.locationId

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
                  onPress={() =>
                    setLocationId(location.locationId)
                  }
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
        )}
      </View>

      {/* Color, marca y modelo */}
      <View className="flex-row flex-wrap gap-4">

        <View className="min-w-[200px] flex-1">
          <Text className="mb-2 font-medium text-admin-text">
            Color
          </Text>

          <TextInput
            value={color}
            onChangeText={setColor}
            placeholder="Ej. Negro"
            className="rounded-lg border border-admin-border bg-white px-4 py-3 text-admin-text"
          />
        </View>

        <View className="min-w-[200px] flex-1">
          <Text className="mb-2 font-medium text-admin-text">
            Marca
          </Text>

          <TextInput
            value={brand}
            onChangeText={setBrand}
            placeholder="Ej. Texas Instruments"
            className="rounded-lg border border-admin-border bg-white px-4 py-3 text-admin-text"
          />
        </View>

        <View className="min-w-[200px] flex-1">
          <Text className="mb-2 font-medium text-admin-text">
            Modelo
          </Text>

          <TextInput
            value={model}
            onChangeText={setModel}
            placeholder="Ej. TI-84"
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
          placeholder="Características adicionales que ayuden a identificarlo..."
          multiline
          numberOfLines={3}
          textAlignVertical="top"
          className="min-h-[90px] rounded-lg border border-admin-border bg-white px-4 py-3 text-admin-text"
        />
      </View>

      {/* Botón */}
      <View className="flex-row justify-end">
        <Pressable
          onPress={handleSubmit}
          disabled={submitting}
          className={
            submitting
              ? 'rounded-lg bg-gray-400 px-6 py-3'
              : 'rounded-lg bg-admin-primary px-6 py-3'
          }
        >
          {submitting ? (
            <View className="flex-row items-center gap-2">
              <ActivityIndicator
                color="#ffffff"
                size="small"
              />

              <Text className="font-semibold text-white">
                Registrando...
              </Text>
            </View>
          ) : (
            <Text className="font-semibold text-white">
              Registrar objeto perdido
            </Text>
          )}
        </Pressable>
      </View>

    </View>
  )
}