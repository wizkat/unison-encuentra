type AlertRequest = {
  title: string
  message?: string
  kind: 'notice' | 'confirm'
  confirmLabel?: string
  onConfirm?: () => void
}

type AlertListener = (request: AlertRequest | null) => void

let activeListener: AlertListener | null = null
let pendingRequest: AlertRequest | null = null

export function subscribeToAppAlerts(listener: AlertListener): () => void {
  activeListener = listener
  listener(pendingRequest)

  return () => {
    if (activeListener === listener) {
      activeListener = null
    }
  }
}

function show(request: AlertRequest): void {
  pendingRequest = request
  activeListener?.(request)
}

export function dismissAppAlert(): void {
  pendingRequest = null
  activeListener?.(null)
}

/** Muestra avisos dentro de la interfaz de la aplicación, tanto en web como móvil. */
export function notify(title: string, message?: string): void {
  show({ title, message, kind: 'notice' })
}

/** Muestra una confirmación propia de la aplicación, sin diálogos del navegador. */
export function confirm(
  title: string,
  message: string,
  onConfirm: () => void,
  confirmLabel = 'Confirmar',
): void {
  show({ title, message, kind: 'confirm', onConfirm, confirmLabel })
}

export function acceptAppAlert(): void {
  const request = pendingRequest
  dismissAppAlert()

  if (request?.kind === 'confirm') {
    request.onConfirm?.()
  }
}
