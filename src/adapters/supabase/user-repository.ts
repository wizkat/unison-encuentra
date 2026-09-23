import type { Affiliation, Role } from '@/domain'

import { supabase } from './client'

export interface UserProfile {
  id: string
  displayName: string
  email: string
  studentId: string | null
  affiliation: Affiliation
  role: Role
}

/**
 * Todos los perfiles. La política RLS ("users read own profile,
 * desk reads all") ya restringe esto a operadores y administradores
 * — aquí solo se pide la sección de Usuarios a admins (ver
 * canManageUsers en el dominio), que es más estricto.
 */
export async function getUsers(): Promise<UserProfile[]> {
  const { data, error } = await supabase
    .from('profiles')
    .select('id, display_name, email, student_id, affiliation, role')
    .order('display_name')

  if (error) {
    console.error('[USERS] Error cargando usuarios:', error)
    throw new Error('No se pudieron cargar los usuarios.')
  }

  return (data ?? []).map((row) => ({
    id: row.id,
    displayName: row.display_name,
    email: row.email,
    studentId: row.student_id,
    affiliation: row.affiliation,
    role: row.role,
  }))
}

/**
 * Cambia el rol de un usuario. `prevent_privilege_escalation()` ya
 * exige ser administrador para tocar esta columna — esto solo
 * ejecuta el update.
 */
export async function updateUserRole(
  userId: string,
  role: Role,
): Promise<void> {
  const { error } = await supabase
    .from('profiles')
    .update({ role })
    .eq('id', userId)

  if (error) {
    console.error('[USERS] Error actualizando rol:', error)
    throw new Error(`No se pudo actualizar el rol: ${error.message}`)
  }
}
