
import type { AuthProvider, Session } from '@/ports'
import { userId } from '@/domain/ids'

const testSession: Session = {
  user: {
    id: userId('e2e-user'),
    email: 'pruebas@example.invalid',
    upn: null,
    displayName: 'Usuario de pruebas',
    studentId: null,
    affiliation: 'employee',
    role: 'admin',
    tenantId: 'e2e-test-tenant',
  },
  accessToken: 'e2e-only-token',
  expiresAt: new Date('2099-01-01T00:00:00.000Z'),
}

export class E2EAuthProvider implements AuthProvider {
  async signIn(): Promise<void> {}

  async signOut(): Promise<void> {}

  async getSession(): Promise<Session | null> {
    return testSession
  }

  onSessionChange(
    listener: (session: Session | null) => void,
  ): () => void {
    listener(testSession)
    return () => {}
  }
}
