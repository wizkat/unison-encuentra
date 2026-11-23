/**
 * Validaciones comunes de texto.
 * Se valida siempre sobre el valor recortado (trim), de modo que los
 * espacios al inicio/final nunca cuentan para mínimos ni se guardan.
 */
export const TEXT_LIMITS = {
  title: { min: 4, max: 150 },
  description: { min: 10, max: 2000 },
  location: { min: 3, max: 150 },
  color: { min: 2, max: 40 },
  brand: { min: 2, max: 60 },
  model: { min: 1, max: 60 },
  observations: { min: 10, max: 500 },
  person: { min: 3, max: 120 },
  verification: { min: 10, max: 500 },
  dispute: { min: 10, max: 500 },
  resolution: { min: 10, max: 1000 },
} as const

export type TextField = keyof typeof TEXT_LIMITS

export const cleanText = (value: string): string => value.trim()

const hasLetterOrNumber = (value: string) => /[\p{L}\p{N}]/u.test(value)

/**
 * Detecta entradas típicas de relleno:
 * - una misma tecla repetida (aaaaa, 11111)
 * - secuencias alfabéticas o numéricas (abcd, 1234, 4321)
 * - recorridos de teclado (qwerty, asdf, zxcv)
 * - secuencia de tres caracteres seguida por repetición (abcc)
 */
const isObviousPattern = (value: string): boolean => {
  const tokens = value.toLocaleLowerCase().match(/[\p{L}\p{N}]+/gu) ?? []
  const keyboardRuns = [
    'qwertyuiop', 'poiuytrewq',
    'asdfghjkl', 'lkjhgfdsa',
    'zxcvbnm', 'mnbvcxz',
  ]

  return tokens.some((token) => {
    if (/(.)\1{3,}/u.test(token)) return true

    for (let i = 0; i <= token.length - 4; i += 1) {
      const part = token.slice(i, i + 4)
      const chars = [...part]
      const codes = chars.map((char) => char.codePointAt(0) ?? 0)
      const ascending = codes.every((code, index) =>
        index === 0 || code === codes[index - 1] + 1,
      )
      const descending = codes.every((code, index) =>
        index === 0 || code === codes[index - 1] - 1,
      )
      if (ascending || descending) return true
    }

    if (/^[a-z]{3}([a-z])\1$/u.test(token)) return true
    if (keyboardRuns.some((run) => run.includes(token) && token.length >= 4)) return true
    return false
  })
}

const validateCharacterSet = (value: string, field: TextField) => {
  // Campos identificadores: letras/números y separadores razonables.
  // Los textos largos conservan puntuación para permitir una redacción normal.
  const patterns: Partial<Record<TextField, RegExp>> = {
    title: /^[\p{L}\p{M}\p{N}\s-]+$/u,
    location: /^[\p{L}\p{M}\p{N}\s,.-/#]+$/u,
    color: /^[\p{L}\p{M}\p{N}\s-]+$/u,
    brand: /^[\p{L}\p{M}\p{N}\s&.'-]+$/u,
    model: /^[\p{L}\p{M}\p{N}\s._/+()#-]+$/u,
    person: /^[\p{L}\p{M}\s'-]+$/u,
  }
  const pattern = patterns[field]
  if (pattern && !pattern.test(value)) {
    const messages: Partial<Record<TextField, string>> = {
      title: 'El nombre del objeto solo puede contener letras, números, espacios y guiones.',
      location: 'La ubicación contiene caracteres no permitidos.',
      color: 'El color solo puede contener letras, números, espacios y guiones.',
      brand: 'La marca contiene caracteres no permitidos.',
      model: 'El modelo contiene caracteres no permitidos.',
      person: 'El nombre solo puede contener letras, espacios, guiones y apóstrofes.',
    }
    throw new Error(messages[field] ?? 'El texto contiene caracteres no permitidos.')
  }
}

export const validateText = (
  value: string,
  field: TextField,
  label: string,
  optional = false,
): string => {
  const clean = cleanText(value)
  const { min, max } = TEXT_LIMITS[field]

  // La etiqueta empieza con su artículo ("La descripción", "Las
  // observaciones"): de él salen el género y el número de los mensajes.
  const article = label.split(' ')[0].toLowerCase()
  const feminine = article === 'la' || article === 'las'
  const plural = article === 'los' || article === 'las'
  const required = `obligatori${feminine ? 'a' : 'o'}${plural ? 's' : ''}`
  const must = plural ? 'deben' : 'debe'
  const cannot = plural ? 'no pueden' : 'no puede'

  if (optional && !clean) return ''
  if (!clean) throw new Error(`${label} ${plural ? 'son' : 'es'} ${required}.`)
  if (!hasLetterOrNumber(clean)) {
    throw new Error(`${label} ${must} contener al menos una letra o un número; ${cannot} contener solamente símbolos.`)
  }
  if (clean.length < min) {
    throw new Error(`${label} ${must} contener al menos ${min} caracteres, sin contar espacios al inicio o al final.`)
  }
  if (clean.length > max) {
    throw new Error(`${label} ${cannot} superar los ${max} caracteres.`)
  }

  validateCharacterSet(clean, field)

  if (isObviousPattern(clean)) {
    throw new Error(`${label} ${cannot} contener secuencias o patrones repetitivos como "qwerty", "1234", "aaaaa" o "11111".`)
  }

  return clean
}

export const validatePersonName = (value: string): string =>
  validateText(value, 'person', 'El nombre')
