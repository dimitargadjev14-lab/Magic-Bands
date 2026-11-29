'use client';
import { createContext, useContext, useState } from 'react';
import type { ReactNode } from 'react';
import { createAuthStore } from '../store/auth.store';
import type { AuthRepository } from '../api/auth.repository';

type AuthContextValue = { repository: AuthRepository; store: ReturnType<typeof createAuthStore> };
const AuthContext = createContext<AuthContextValue | null>(null);
export function AuthProvider({
  repository,
  children,
}: {
  repository: AuthRepository;
  children: ReactNode;
}) {
  const [store] = useState(createAuthStore);
  return <AuthContext.Provider value={{ repository, store }}>{children}</AuthContext.Provider>;
}
export function useAuthContext() {
  const value = useContext(AuthContext);
  if (!value) throw new Error('AuthProvider is required');
  return value;
}
