'use client';

import React, { createContext, useContext, useState, useEffect, useCallback, useRef } from 'react';
import { IUser, LoginInput, RegisterInput } from '@rentease/shared';
import { getApiErrorMessage } from '../lib/api-error';
import { fetchApi } from '../lib/api';

interface AuthContextValue {
  user: IUser | null;
  accessToken: string | null;
  isLoading: boolean;
  login: (input: LoginInput) => Promise<IUser>;
  register: (input: RegisterInput) => Promise<IUser>;
  googleLogin: (credential: string) => Promise<IUser>;
  logout: () => Promise<void>;
  logoutAll: () => Promise<void>;
  refreshSession: () => Promise<boolean>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<IUser | null>(null);
  const [accessToken, setAccessToken] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const authMutationVersion = useRef(0);

  const refreshSession = useCallback(async (): Promise<boolean> => {
    const requestVersion = authMutationVersion.current;

    try {
      const res = await fetchApi('/auth/refresh', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
      });

      if (!res.ok) {
        if (requestVersion !== authMutationVersion.current) return false;
        setUser(null);
        setAccessToken(null);
        return false;
      }

      const data = await res.json();
      if (data.success && data.data) {
        if (requestVersion !== authMutationVersion.current) return false;
        setUser(data.data.user);
        setAccessToken(data.data.accessToken);
        return true;
      }
      return false;
    } catch {
      if (requestVersion === authMutationVersion.current) {
        setUser(null);
        setAccessToken(null);
      }
      return false;
    }
  }, []);

  // Initial silent refresh on app boot
  useEffect(() => {
    let mounted = true;
    async function initAuth() {
      await refreshSession();
      if (mounted) {
        setIsLoading(false);
      }
    }
    initAuth();
    return () => {
      mounted = false;
    };
  }, [refreshSession]);

  // Periodic silent refresh before 15m access token expiry (every 12 minutes)
  useEffect(() => {
    if (!accessToken) return;
    const interval = setInterval(
      () => {
        refreshSession();
      },
      12 * 60 * 1000
    );
    return () => clearInterval(interval);
  }, [accessToken, refreshSession]);

  const login = async (input: LoginInput): Promise<IUser> => {
    const res = await fetchApi('/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify(input),
    });

    const data = await res.json();
    if (!res.ok || !data.success) {
      throw new Error(data.error?.message || 'Login failed. Please check your credentials.');
    }

    authMutationVersion.current += 1;
    setUser(data.data.user);
    setAccessToken(data.data.accessToken);
    return data.data.user as IUser;
  };

  const register = async (input: RegisterInput): Promise<IUser> => {
    const res = await fetchApi('/auth/register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify(input),
    });

    const data = await res.json();
    if (!res.ok || !data.success) {
      throw new Error(getApiErrorMessage(data, 'Registration failed.'));
    }

    authMutationVersion.current += 1;
    setUser(data.data.user);
    setAccessToken(data.data.accessToken);
    return data.data.user as IUser;
  };

  const googleLogin = async (credential: string): Promise<IUser> => {
    const res = await fetchApi('/auth/google', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify({ credential }),
    });

    const data = await res.json();
    if (!res.ok || !data.success) {
      throw new Error(data.error?.message || 'Google authentication failed.');
    }

    authMutationVersion.current += 1;
    setUser(data.data.user);
    setAccessToken(data.data.accessToken);
    return data.data.user as IUser;
  };

  const logout = async (): Promise<void> => {
    try {
      await fetchApi('/auth/logout', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
        },
        credentials: 'include',
      });
    } finally {
      authMutationVersion.current += 1;
      setUser(null);
      setAccessToken(null);
    }
  };

  const logoutAll = async (): Promise<void> => {
    try {
      if (accessToken) {
        await fetchApi('/auth/logout-all', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${accessToken}`,
          },
          credentials: 'include',
        });
      }
    } finally {
      authMutationVersion.current += 1;
      setUser(null);
      setAccessToken(null);
    }
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        accessToken,
        isLoading,
        login,
        register,
        googleLogin,
        logout,
        logoutAll,
        refreshSession,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}
