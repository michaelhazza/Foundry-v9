// client/src/hooks/use-auth.ts
// Authentication hook

import { useCallback } from 'react';
import { useAuthStore, User } from '@/stores/auth.store';
import { useLocation } from 'wouter';

export function useAuth() {
  const { token, user, isAuthenticated, setAuth, clearAuth, updateUser } = useAuthStore();
  const [, setLocation] = useLocation();

  const login = useCallback(
    (token: string, user: User) => {
      setAuth(token, user);
      setLocation('/dashboard');
    },
    [setAuth, setLocation]
  );

  const logout = useCallback(() => {
    clearAuth();
    setLocation('/login');
  }, [clearAuth, setLocation]);

  const isAdmin = user?.role === 'admin';

  return {
    token,
    user,
    isAuthenticated,
    isAdmin,
    login,
    logout,
    updateUser,
  };
}
