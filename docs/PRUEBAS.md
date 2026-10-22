# Pruebas

## 1. Casos de prueba

### 1.1 Dominio — `src/domain`

#### `errors.ts`

| ID | Caso | Resultado esperado |
|---|---|---|
| DOM-ERR-01 | `NotFoundError('el objeto', '42')` | Mensaje "No encontramos el objeto con id 42", código `NOT_FOUND` |
| DOM-ERR-02 | `NotFoundError` sin id | Mensaje sin la parte del id |
| DOM-ERR-03 | `UnauthorizedError` / `ForbiddenError` sin argumentos | Mensajes por defecto en español y códigos correctos |
| DOM-ERR-04 | `ValidationError` con campos | Conserva `fields`; vacío por defecto |
| DOM-ERR-05 | `InfrastructureError` con causa | Mensaje por defecto y `cause` preservada |
| DOM-ERR-06 | `ConflictError` | Código `CONFLICT` |
| DOM-ERR-07 | `isDomainError` | `true` solo para errores de dominio; `false` para `Error`, texto o `null` |
| DOM-ERR-08 | Herencia | Los errores de dominio son `instanceof Error` |

#### `user.ts` — permisos

| ID | Caso | Resultado esperado |
|---|---|---|
| DOM-USR-01 | Rol `member` | No gestiona objetos, ni usuarios, ni elimina |
| DOM-USR-02 | Rol `operator` | Gestiona objetos; no gestiona usuarios ni elimina |
| DOM-USR-03 | Rol `admin` | Todos los permisos |
| DOM-USR-04 | `isStudent` | Depende de la afiliación, no del rol |
| DOM-USR-05 | `roleLabel` | "Administrador", "Operador", "Miembro" |
| DOM-USR-06 | `ROLE_LABELS` | Tiene etiqueta para cada rol |

#### `item.ts` — reclamos y filtros

| ID | Caso | Resultado esperado |
|---|---|---|
| DOM-ITM-01 | Objeto `found` y activo | Es reclamable |
| DOM-ITM-02 | Objeto inactivo | No es reclamable |
| DOM-ITM-03 | Estados `lost`, `claimed`, `returned` | No es reclamable |
| DOM-ITM-04 | Sin filtros | Coincide |
| DOM-ITM-05 | Filtro por estado / categoría | Coincide solo con el valor exacto |
| DOM-ITM-06 | Búsqueda por título, descripción, marca y edificio | Coincide sin distinguir mayúsculas |
| DOM-ITM-07 | Búsqueda con espacios alrededor | Se recortan |
| DOM-ITM-08 | Búsqueda vacía o solo espacios | No filtra |
| DOM-ITM-09 | Búsqueda sin coincidencias | Excluye el objeto |
| DOM-ITM-10 | Marca `null` | No falla |
| DOM-ITM-11 | Varios filtros | Se combinan con AND |

### 1.2 Utilidades — `src/lib/alert.ts`

| ID | Caso | Resultado esperado |
|---|---|---|
| LIB-ALR-01 | `notify` en web | Usa `window.alert("Título\n\nMensaje")`, no `Alert.alert` |
| LIB-ALR-02 | `notify` en web sin mensaje | Solo el título |
| LIB-ALR-03 | `confirm` en web, usuario acepta | Ejecuta la acción |
| LIB-ALR-04 | `confirm` en web, usuario cancela | No ejecuta la acción |
| LIB-ALR-05 | `notify` en nativo | Usa `Alert.alert(título, mensaje)` |
| LIB-ALR-06 | `confirm` en nativo | Botones "Cancelar" + etiqueta dada; la acción solo corre al presionar confirmar |
| LIB-ALR-07 | `confirm` sin etiqueta | Botón "Confirmar" |

### 1.3 Repositorio de usuarios — `user-repository.ts`

| ID | Caso | Resultado esperado |
|---|---|---|
| REP-USR-01 | `getUsers` | Mapea `snake_case` → `camelCase`, ordena por `display_name` |
| REP-USR-02 | `getUsers` con `data: null` | Lista vacía |
| REP-USR-03 | `getUsers` con error | "No se pudieron cargar los usuarios." |
| REP-USR-04 | `updateUserRole` | `update({ role })` filtrado por `id` |
| REP-USR-05 | `updateUserRole` con error | Propaga el mensaje de Supabase |

### 1.4 Repositorio de objetos — `item-repository.ts`

| ID | Función | Caso | Resultado esperado |
|---|---|---|---|
| REP-ITM-01 | `getCategories` | Respuesta válida | Ids como string, solo activas |
| REP-ITM-02 | `getCategories` | Error | Mensaje legible |
| REP-ITM-03 | `getLocations` | Respuesta válida / error | Mapeo correcto / mensaje legible |
| REP-ITM-04 | `getObjects` | Campos opcionales nulos | Valores por defecto ("Sin categoría", "Sin campus", "Sin ubicación", `isMine=false`) |
| REP-ITM-05 | `getObjects` | `object_id`, `title`, `status`, `event_date` o `created_at` nulos | Se descarta la fila |
| REP-ITM-06 | `getObjects` | Error | "No se pudieron cargar los reportes." |
| REP-ITM-07 | `getObjectById` | No existe / incompleto | `null` |
| REP-ITM-08 | `getObjectById` | Existe | Objeto mapeado |
| REP-ITM-09 | `getFullObjectById` | No existe / existe | `null` / incluye `observations` |
| REP-ITM-10 | `getReturnedObjects` | Página 3 | `range(24, 35)` y total desde `count` |
| REP-ITM-11 | `getReturnedObjects` | Página 0 | Se trata como página 1 |
| REP-ITM-12 | `getReturnedObjects` | Filtros en blanco | No agrega condiciones |
| REP-ITM-13 | `getReturnedObjects` | Filtros objeto, ubicación, receptor | `ilike` en título y receptor; `or` en edificio/campus |
| REP-ITM-14 | `getReturnedObjects` | Filtro por fecha | `gte` inicio del día y `lt` día siguiente (ver hallazgo H-1) |
| REP-ITM-15 | `getReturnedObjects` | Fila sin receptor / error | Se descarta / mensaje legible |
| REP-ITM-16 | `createFoundObject` | Título, descripción, categoría, ubicación o fecha inválidos | Error de validación **sin** llamar a Supabase |
| REP-ITM-17 | `createFoundObject` | Sin sesión / error de sesión | Mensajes correspondientes |
| REP-ITM-18 | `createFoundObject` | Datos válidos | Texto recortado, opcionales vacíos → `null`, ids numéricos, `reported_by` = usuario |
| REP-ITM-19 | `createFoundObject` | Error de inserción | Propaga el mensaje |
| REP-ITM-20 | `updateObject` | Validación / éxito / error | No toca `status`; filtra por `object_id` |
| REP-ITM-21 | `markObjectReturned` | Receptor < 3 o nota < 10 caracteres | Error de validación |
| REP-ITM-22 | `markObjectReturned` | Válido / error de RPC | RPC `mark_object_returned` con valores recortados / propaga error |
| REP-ITM-23 | `registerOwnershipVerification` | Validación / éxito | Valida longitudes; devuelve id del RPC |
| REP-ITM-24 | `getRecentReturnedObjects` | Válido / incompleto | Mapeo con fechas y plazo de disputa / descarta |
| REP-ITM-25 | `openDeliveryDispute` | Motivo corto / válido / error | Validación / devuelve id / propaga error (p. ej. plazo vencido) |
| REP-ITM-26 | `getDeliveryDisputes` | Abierta y resuelta | `resolvedAt` `null` o `Date` según estado |
| REP-ITM-27 | `resolveDeliveryDispute` | Nota corta / válida | Validación / RPC con nota recortada |

### 1.5 Componentes — `src/components/dashboard`

#### `ReportsTable`

| ID | Caso | Resultado esperado |
|---|---|---|
| CMP-RPT-01 | Sin objetos | "No se encontraron reportes." |
| CMP-RPT-02 | Escritorio (≥ 720 px) | Encabezados Objeto/Categoría/Ubicación/Fecha/Acciones y datos del objeto |
| CMP-RPT-03 | Miembro | Solo acción "Ver" |
| CMP-RPT-04 | Operador | "Editar" y "Registrar entrega", sin "Eliminar" |
| CMP-RPT-05 | Administrador | "Eliminar" disponible y llama `onDelete` |
| CMP-RPT-06 | Objeto no `available` | Sin "Registrar entrega" |
| CMP-RPT-07 | Pantalla angosta (< 720 px) | Tarjetas, sin encabezados de tabla |

#### `Sidebar`

| ID | Caso | Resultado esperado |
|---|---|---|
| CMP-SDB-01 | Miembro | Solo "Visión General" y "Entregados" |
| CMP-SDB-02 | Operador | + "Registrar objeto" y "Configuración", sin "Usuarios" |
| CMP-SDB-03 | Administrador | + "Usuarios" |
| CMP-SDB-04 | Datos de usuario | Muestra nombre y rol |
| CMP-SDB-05 | Seleccionar sección | `onSelect('returned')` |
| CMP-SDB-06 | Botón cerrar menú | Solo aparece si se pasa `onClose` |
| CMP-SDB-07 | Cerrar sesión → confirmar | Pide confirmación; `onLogout` se llama una vez |
| CMP-SDB-08 | Cerrar sesión → cancelar | `onLogout` no se llama |

#### `SelectField`

| ID | Caso | Resultado esperado |
|---|---|---|
| CMP-SEL-01 | Valor seleccionado | Muestra etiqueta y opción |
| CMP-SEL-02 | Valor inexistente | Muestra "Seleccionar" |
| CMP-SEL-03 | Abrir y elegir | Lista visible, `onChange('2')`, el menú se cierra |

## 2. Resultados

```
Test Suites: 9 passed, 9 total
Tests:       110 passed, 110 total
```


## 3. Hallazgos

### Filtro de fecha en "Entregados" mezcla zonas horarias

`getReturnedObjects` (`src/adapters/supabase/item-repository.ts`, filtro
`returnedDate`) da lo siguiente:

- inicio: `'2026-10-12T00:00:00'` — texto **sin zona**, Postgres lo interpreta en la
  zona de la sesión (UTC en Supabase).
- fin: `new Date('2026-10-12T00:00:00')` + 1 día → `.toISOString()` — medianoche
  **local** convertida a UTC.
