import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { setAccessToken, setOnSessionExpired } from '../api/client';
import { authApi } from '../api/services';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [isBootstrapping, setIsBootstrapping] = useState(true);

  useEffect(() => {
    setOnSessionExpired(() => {
      setUser(null);
    });
    return () => setOnSessionExpired(null);
  }, []);

  // Attempt silent refresh on initial mount (uses httpOnly cookie if present).
  useEffect(() => {
    let active = true;
    async function restore() {
      try {
        const refreshed = await authApi.refresh();
        if (!active) return;
        if (refreshed?.access_token) {
          setAccessToken(refreshed.access_token);
          const profile = await authApi.me();
          if (active) setUser(profile);
        }
      } catch {
        setAccessToken(null);
        if (active) setUser(null);
      } finally {
        if (active) setIsBootstrapping(false);
      }
    }
    restore();
    return () => {
      active = false;
    };
  }, []);

  const register = useCallback(async (payload) => {
    const data = await authApi.register(payload);
    setAccessToken(data.access_token);
    setUser(data.user);
    return data.user;
  }, []);

  const login = useCallback(async (payload) => {
    const data = await authApi.login(payload);
    setAccessToken(data.access_token);
    setUser(data.user);
    return data.user;
  }, []);

  const logout = useCallback(async () => {
    try {
      await authApi.logout();
    } catch {
      // Clear local memory state even if backend is unreachable.
    } finally {
      setAccessToken(null);
      setUser(null);
    }
  }, []);

  const updateProfile = useCallback(async (payload) => {
    const updated = await authApi.updateMe(payload);
    setUser(updated);
    return updated;
  }, []);

  const deleteAccount = useCallback(async (password) => {
    const result = await authApi.deleteMe(password);
    setAccessToken(null);
    setUser(null);
    return result;
  }, []);

  const value = useMemo(
    () => ({
      user,
      isAuthenticated: Boolean(user),
      isBootstrapping,
      register,
      login,
      logout,
      updateProfile,
      deleteAccount,
    }),
    [user, isBootstrapping, register, login, logout, updateProfile, deleteAccount]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider');
  }
  return ctx;
}
