import { createContext } from 'react'
import type { AuthState, User, UserRole } from '@/types'

export interface AuthContextValue {
  user: AuthState | null
  profile: User | null
  isLoading: boolean
  login: (username: string, password: string) => Promise<void>
  logout: () => Promise<void>
  refreshAuth: () => Promise<void>
  hasRole: (...roles: UserRole[]) => boolean
}

export const AuthContext = createContext<AuthContextValue | null>(null)
