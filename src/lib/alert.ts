import { Alert, Platform } from 'react-native'

/**
 * Alert.alert() en react-native-web es un no-op silencioso
 * (su implementación literal es `static alert() {}`): en web no
 * aparece ningún mensaje, ningún botón, ni error en consola. Como
 * el dashboard corre principalmente en web, cualquier alerta o
 * confirmación tiene que pasar por aquí en vez de por Alert.alert
 * directo.
 */

export function notify(title: string, message?: string): void {
  if (Platform.OS === 'web') {
    window.alert(message ? `${title}\n\n${message}` : title)
    return
  }

  Alert.alert(title, message)
}

export function confirm(
  title: string,
  message: string,
  onConfirm: () => void,
  confirmLabel = 'Confirmar',
): void {
  if (Platform.OS === 'web') {
    if (window.confirm(`${title}\n\n${message}`)) {
      onConfirm()
    }
    return
  }

  Alert.alert(title, message, [
    { text: 'Cancelar', style: 'cancel' },
    { text: confirmLabel, onPress: onConfirm },
  ])
}
