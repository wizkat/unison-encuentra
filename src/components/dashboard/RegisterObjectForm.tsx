import {
  createFoundObject,
  getCategories,
  getLocations,
  type CategoryOption,
  type LocationOption,
} from '@/adapters/supabase/item-repository'
import {
  MAX_PHOTOS_PER_OBJECT,
  uploadObjectPhotos,
  type PreparedPhoto,
} from '@/adapters/supabase/photo-repository'
import { notify } from '@/lib/alert'
import { CalendarDays, Camera, CheckCircle2, Images, Package, X } from 'lucide-react-native'
import { useEffect, useState } from 'react'
import {
  ActivityIndicator,
  Modal,
  Platform,
  Pressable,
  Text,
  TextInput,
  View,
} from 'react-native'

import DateTimePicker, {
  DateTimePickerEvent,
} from '@react-native-community/datetimepicker'
import { Image } from 'expo-image'
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator'
import * as ImagePicker from 'expo-image-picker'

const PHOTO_MAX_WIDTH = 1200
const PHOTO_QUALITY = 0.7

async function prepareImage(uri: string): Promise<PreparedPhoto> {
  const context = ImageManipulator.manipulate(uri)
  context.resize({ width: PHOTO_MAX_WIDTH })
  const rendered = await context.renderAsync()

  const result = await rendered.saveAsync({
    format: SaveFormat.JPEG,
    compress: PHOTO_QUALITY,
    base64: true,
  })

  if (!result.base64) {
    throw new Error('No se pudo procesar la imagen.')
  }

  return {
    base64: result.base64,
    width: result.width,
    height: result.height,
  }
}

interface PendingPhoto extends PreparedPhoto {
  key: string
  previewUri: string
}

let photoKeySeq = 0

export function RegisterObjectForm() {
  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [color, setColor] = useState('')
  const [brand, setBrand] = useState('')
  const [model, setModel] = useState('')
  const [observations, setObservations] = useState('')
  const [eventDate, setEventDate] = useState('')
  const [datePickerVisible, setDatePickerVisible] =
  useState(false)

  const [categories, setCategories] = useState<CategoryOption[]>([])
  const [locations, setLocations] = useState<LocationOption[]>([])

  const [categoryId, setCategoryId] = useState('')
  const [locationId, setLocationId] = useState('')

  const [loadingCatalogs, setLoadingCatalogs] = useState(true)
  const [submitting, setSubmitting] = useState(false)

  // Mensaje visual cuando el registro fue exitoso
  const [successMessage, setSuccessMessage] = useState('')

  const [successModalVisible, setSuccessModalVisible] = useState(false)
  const [registeredObjectName, setRegisteredObjectName] = useState('')

  const [confirmationModalVisible, setConfirmationModalVisible] =
  useState(false)

  const [photos, setPhotos] = useState<PendingPhoto[]>([])
  const [preparingPhoto, setPreparingPhoto] = useState(false)

  const remainingPhotos = MAX_PHOTOS_PER_OBJECT - photos.length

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

        notify('Error', message)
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
    setPhotos([])
  }

  const handlePickedAssets = async (
    assets: ImagePicker.ImagePickerAsset[],
  ) => {
    // selectionLimit no se respeta en web, así que recortamos aquí.
    const accepted = assets.slice(0, remainingPhotos)

    if (accepted.length < assets.length) {
      notify(
        'Límite de fotos',
        `Solo se pueden agregar hasta ${MAX_PHOTOS_PER_OBJECT} fotos por objeto.`,
      )
    }

    if (accepted.length === 0) {
      return
    }

    setPreparingPhoto(true)
    let failed = 0

    try {
      // Secuencial: procesar varias imágenes grandes a la vez puede
      // agotar la memoria en dispositivos modestos.
      for (const asset of accepted) {
        try {
          const photo = await prepareImage(asset.uri)
          const pending: PendingPhoto = {
            ...photo,
            key: `photo-${++photoKeySeq}`,
            previewUri: `data:image/jpeg;base64,${photo.base64}`,
          }
          setPhotos((current) =>
            current.length >= MAX_PHOTOS_PER_OBJECT
              ? current
              : [...current, pending],
          )
        } catch (error) {
          console.error('[LOST OBJECT FORM] Error procesando foto:', error)
          failed++
        }
      }
    } finally {
      setPreparingPhoto(false)
    }

    if (failed > 0) {
      notify(
        'No se pudo procesar la foto',
        failed === 1
          ? 'Una de las fotos no se pudo procesar. Inténtalo de nuevo.'
          : `${failed} fotos no se pudieron procesar. Inténtalo de nuevo.`,
      )
    }
  }

  const handleTakePhoto = async () => {
    const permission = await ImagePicker.requestCameraPermissionsAsync()

    if (!permission.granted) {
      notify(
        'Permiso necesario',
        'Activa el permiso de cámara para tomar una foto.',
      )
      return
    }

    const result = await ImagePicker.launchCameraAsync({
      mediaTypes: ['images'],
      quality: 1,
    })

    if (!result.canceled && result.assets.length > 0) {
      await handlePickedAssets(result.assets.slice(0, 1))
    }
  }

  const handlePickFromGallery = async () => {
    const permission =
      await ImagePicker.requestMediaLibraryPermissionsAsync()

    if (!permission.granted) {
      notify(
        'Permiso necesario',
        'Activa el permiso de galería para elegir una foto.',
      )
      return
    }

    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      quality: 1,
      allowsMultipleSelection: remainingPhotos > 1,
      selectionLimit: remainingPhotos,
      orderedSelection: true,
    })

    if (!result.canceled && result.assets.length > 0) {
      await handlePickedAssets(result.assets)
    }
  }

  const removePhoto = (key: string) => {
    setPhotos((current) => current.filter((photo) => photo.key !== key))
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

  const handleSubmit = () => {
  try {
    setSuccessMessage('')

    const cleanTitle = title.trim()
    const cleanDescription = description.trim()

    if (!cleanTitle) {
      throw new Error(
        'El nombre del objeto es obligatorio.',
      )
    }

    if (!categoryId) {
      throw new Error(
        'Debes seleccionar una categoría.',
      )
    }

    if (!cleanDescription) {
      throw new Error(
        'La descripción del objeto es obligatoria.',
      )
    }

    if (cleanDescription.length < 10) {
      throw new Error(
        'La descripción debe contener al menos 10 caracteres.',
      )
    }

    if (!eventDate.trim()) {
      throw new Error(
        'La fecha en que se encontró el objeto es obligatoria.',
      )
    }

    const parsedDate = new Date(
      `${eventDate}T00:00:00`,
    )

    if (Number.isNaN(parsedDate.getTime())) {
      throw new Error(
        'La fecha no es válida. Utiliza el formato AAAA-MM-DD.',
      )
    }

    if (!locationId) {
      throw new Error(
        'Debes seleccionar una ubicación.',
      )
    }

    // Todo está correcto: mostramos confirmación.
    setConfirmationModalVisible(true)
  } catch (error) {
    const message =
      error instanceof Error
        ? error.message
        : 'Revisa la información del formulario.'

    notify(
      'Revisa el formulario',
      message,
    )
  }
}

const confirmSubmit = async () => {
  // Evita doble registro por doble clic.
  if (submitting) {
    return
  }

  try {
    setSubmitting(true)

    const parsedDate = new Date(
      `${eventDate}T00:00:00`,
    )

    const result = await createFoundObject({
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

    // Cerramos la confirmación solamente
    // después de que Supabase respondió correctamente.
    setConfirmationModalVisible(false)

    let message = `El reporte "${result.title}" fue registrado correctamente.`

    // El objeto ya existe; si alguna foto falla no deshacemos el
    // registro, solo avisamos para que se agregue después.
    if (photos.length > 0) {
      const { failed } = await uploadObjectPhotos(result.objectId, photos)

      if (failed === photos.length) {
        message += photos.length === 1
          ? ' La foto no se pudo subir; puedes intentarlo de nuevo más tarde.'
          : ' Las fotos no se pudieron subir; puedes intentarlo de nuevo más tarde.'
      } else if (failed > 0) {
        message += ` ${failed} de ${photos.length} fotos no se pudieron subir; puedes intentarlo de nuevo más tarde.`
      }
    }

    setSuccessMessage(message)

    setRegisteredObjectName(result.title)
    setSuccessModalVisible(true)

    resetForm()
  } catch (error) {
    const message =
      error instanceof Error
        ? error.message
        : 'No fue posible registrar el objeto.'

    notify(
      'No se pudo registrar',
      message,
    )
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
        <View className="flex-row items-center gap-2 rounded-lg border border-green-200 bg-green-50 px-4 py-3">
          <CheckCircle2 size={16} color="#166534" />

          <Text className="flex-1 font-medium text-green-800">
            {successMessage}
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
    Fecha en que se encontró *
  </Text>

  {Platform.OS === 'web' ? (
    <View className="rounded-lg border border-admin-border bg-white px-4 py-3">
      <input
        type="date"
        value={eventDate}
        max={formatDateForStorage(new Date())}
        onChange={(event) =>
          setEventDate(event.target.value)
        }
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
        <Text
          className={
            eventDate
              ? 'text-admin-text'
              : 'text-gray-400'
          }
        >
          {eventDate
            ? formatDateForDisplay(eventDate)
            : 'Seleccionar fecha'}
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
  Señas privadas de identificación
</Text>

<Text className="mb-2 text-xs text-admin-muted">
  Esta información no será visible para los estudiantes. Registra
  características que permitan verificar al propietario, por ejemplo:
  rayones, calcomanías, contenido, grabados o detalles particulares.
</Text>

<TextInput
  value={observations}
  onChangeText={setObservations}
  placeholder="Ej. Tiene una calcomanía debajo y un rayón en la esquina..."
  multiline
  numberOfLines={3}
  textAlignVertical="top"
  className="min-h-[90px] rounded-lg border border-admin-border bg-white px-4 py-3 text-admin-text"
/>
      </View>

      {/* Fotos */}
      <View>
        <View className="mb-1 flex-row items-center justify-between gap-3">
          <Text className="font-medium text-admin-text">
            Fotos del objeto (opcional)
          </Text>

          <View
            accessibilityLabel={`${photos.length} de ${MAX_PHOTOS_PER_OBJECT} fotos`}
            className={
              remainingPhotos <= 0
                ? 'rounded-full bg-amber-100 px-3 py-1'
                : 'rounded-full bg-admin-bg px-3 py-1'
            }
          >
            <Text
              testID="photo-counter"
              className={
                remainingPhotos <= 0
                  ? 'text-xs font-semibold text-amber-800'
                  : 'text-xs font-semibold text-admin-muted'
              }
            >
              {photos.length}/{MAX_PHOTOS_PER_OBJECT}
            </Text>
          </View>
        </View>

        <Text className="mb-3 text-sm text-admin-muted">
          Máximo {MAX_PHOTOS_PER_OBJECT} fotos por objeto. La primera se usa
          como portada.
        </Text>

        {photos.length > 0 ? (
          <View className="mb-3 flex-row flex-wrap gap-3">
            {photos.map((photo, index) => (
              <View key={photo.key}>
                <Image
                  source={{ uri: photo.previewUri }}
                  style={{ width: 96, height: 96, borderRadius: 12 }}
                  contentFit="cover"
                />

                {index === 0 ? (
                  <View className="absolute bottom-1 left-1 rounded bg-black/60 px-1.5 py-0.5">
                    <Text className="text-[10px] font-semibold text-white">
                      Portada
                    </Text>
                  </View>
                ) : null}

                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={`Quitar foto ${index + 1}`}
                  onPress={() => removePhoto(photo.key)}
                  hitSlop={8}
                  className="absolute -right-2 -top-2 h-7 w-7 items-center justify-center rounded-full border border-admin-border bg-white"
                >
                  <X size={14} color="#7F8C8D" />
                </Pressable>
              </View>
            ))}
          </View>
        ) : null}

        {preparingPhoto ? (
          <View className="flex-row items-center gap-2 py-2">
            <ActivityIndicator color="#003366" size="small" />
            <Text className="text-sm text-admin-muted">
              Procesando fotos...
            </Text>
          </View>
        ) : remainingPhotos <= 0 ? (
          <View className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3">
            <Text className="text-sm text-amber-800">
              Llegaste al máximo de {MAX_PHOTOS_PER_OBJECT} fotos. Quita una
              para agregar otra.
            </Text>
          </View>
        ) : (
          <View className="flex-row flex-wrap items-center gap-3">
            <Pressable
              onPress={() => void handleTakePhoto()}
              className="flex-row items-center gap-2 rounded-lg border border-admin-border bg-white px-4 py-3"
            >
              <Camera size={16} color="#003366" />
              <Text className="text-admin-text">Tomar foto</Text>
            </Pressable>

            <Pressable
              onPress={() => void handlePickFromGallery()}
              className="flex-row items-center gap-2 rounded-lg border border-admin-border bg-white px-4 py-3"
            >
              <Images size={16} color="#003366" />
              <Text className="text-admin-text">Elegir de galería</Text>
            </Pressable>

            {photos.length > 0 ? (
              <Text className="text-sm text-admin-muted">
                {remainingPhotos === 1
                  ? 'Puedes agregar 1 foto más'
                  : `Puedes agregar ${remainingPhotos} fotos más`}
              </Text>
            ) : null}
          </View>
        )}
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
              Registrar objeto encontrado
            </Text>
          )}
        </Pressable>
      </View>


          {/* CONFIRMACIÓN ANTES DE REGISTRAR */}
<Modal
  visible={confirmationModalVisible}
  transparent
  animationType="fade"
  onRequestClose={() => {
    if (!submitting) {
      setConfirmationModalVisible(false)
    }
  }}
>
  <View className="flex-1 items-center justify-center bg-black/40 px-6">
    <View
      className="w-full max-w-[460px] rounded-2xl bg-white p-6"
      style={{
        shadowColor: '#000',
        shadowOffset: {
          width: 0,
          height: 6,
        },
        shadowOpacity: 0.18,
        shadowRadius: 16,
        elevation: 15,
      }}
    >
      <View className="mb-4 h-12 w-12 items-center justify-center rounded-full bg-blue-50">
        <Package size={22} color="#003366" />
      </View>

      <Text className="text-xl font-bold text-admin-primary">
        Registrar objeto encontrado
      </Text>

      <Text className="mt-2 text-sm leading-6 text-admin-muted">
        Revisa la información antes de registrar
        el reporte.
      </Text>

      {/* RESUMEN */}
      <View className="mt-5 rounded-xl bg-neutral-50 p-4">
        <ConfirmationRow
          label="Objeto"
          value={title.trim()}
        />

        <ConfirmationRow
          label="Categoría"
          value={
            categories.find(
              (category) =>
                category.categoryId === categoryId,
            )?.categoryName ?? 'Sin categoría'
          }
        />

        <ConfirmationRow
          label="Ubicación"
          value={
            (() => {
              const selectedLocation =
                locations.find(
                  (location) =>
                    location.locationId ===
                    locationId,
                )

              if (!selectedLocation) {
                return 'Sin ubicación'
              }

              return [
                selectedLocation.campus,
                selectedLocation.building,
                selectedLocation.floor,
                selectedLocation.room,
              ]
                .filter(Boolean)
                .join(' · ')
            })()
          }
        />

        <ConfirmationRow
          label="Fecha"
          value={eventDate}
        />

        <ConfirmationRow
          label="Fotos"
          value={
            photos.length === 0
              ? 'Sin fotos'
              : `${photos.length} de ${MAX_PHOTOS_PER_OBJECT}`
          }
          last
        />
      </View>

      <Text className="mt-4 text-xs leading-5 text-admin-muted">
        Al continuar, el reporte será registrado
        en UNISON Encuentra.
      </Text>

      {/* BOTONES */}
      <View className="mt-6 flex-row justify-end gap-3">
        <Pressable
          onPress={() =>
            setConfirmationModalVisible(false)
          }
          disabled={submitting}
          className={
            submitting
              ? 'rounded-lg border border-admin-border px-5 py-3 opacity-50'
              : 'rounded-lg border border-admin-border px-5 py-3'
          }
        >
          <Text className="font-semibold text-admin-text">
            Cancelar
          </Text>
        </Pressable>

        <Pressable
          onPress={() => void confirmSubmit()}
          disabled={submitting}
          className={
            submitting
              ? 'rounded-lg bg-gray-400 px-5 py-3'
              : 'rounded-lg bg-admin-primary px-5 py-3'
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
              Sí, registrar
            </Text>
          )}
        </Pressable>
      </View>
    </View>
  </View>
</Modal>

          <Modal
  visible={successModalVisible}
  transparent
  animationType="fade"
  onRequestClose={() => setSuccessModalVisible(false)}
>
  <View className="flex-1 items-center justify-center bg-black/40 px-6">
    <View
      className="w-full max-w-[430px] rounded-2xl bg-white p-6"
      style={{
        shadowColor: '#000',
        shadowOffset: {
          width: 0,
          height: 6,
        },
        shadowOpacity: 0.18,
        shadowRadius: 16,
        elevation: 10,
      }}
    >
      {/* Ícono */}
      <View className="items-center">
        <View className="h-16 w-16 items-center justify-center rounded-full bg-green-100">
          <CheckCircle2 size={30} color="#15803D" />
        </View>
      </View>

      {/* Título */}
      <Text className="mt-4 text-center text-xl font-bold text-admin-primary">
        Reporte guardado
      </Text>

      {/* Mensaje */}
      <Text className="mt-3 text-center text-sm leading-6 text-admin-muted">
        El objeto{' '}
        <Text className="font-semibold text-admin-text">
          "{registeredObjectName}"
        </Text>{' '}
        fue registrado correctamente en UNISON Encuentra.
      </Text>

      <Text className="mt-2 text-center text-xs text-admin-muted">
        El reporte ya se encuentra almacenado en el sistema.
      </Text>

      {/* Botón */}
      <Pressable
        onPress={() => setSuccessModalVisible(false)}
        className="mt-6 items-center rounded-lg bg-admin-primary px-6 py-3"
      >
        <Text className="font-semibold text-white">
          Entendido
        </Text>
      </Pressable>
    </View>
  </View>
</Modal>
    </View>
  )
}

function ConfirmationRow({
  label,
  value,
  last = false,
}: {
  label: string
  value: string
  last?: boolean
}) {
  return (
    <View
      className={
        last
          ? 'flex-row justify-between gap-4 py-2'
          : 'flex-row justify-between gap-4 border-b border-neutral-200 py-2'
      }
    >
      <Text className="text-sm text-admin-muted">
        {label}
      </Text>

      <Text className="flex-1 text-right text-sm font-semibold text-admin-text">
        {value}
      </Text>
    </View>
  )
}