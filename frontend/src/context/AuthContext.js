import React, { createContext, useContext, useState, useEffect, useCallback, useMemo } from 'react';
import api from '../utils/api';

const AuthContext = createContext(null);

const TOKEN_KEY = 'ewi_access_token';
const REFRESH_KEY = 'ewi_refresh_token';

function storeTokens(access, refresh) {
  if (access) localStorage.setItem(TOKEN_KEY, access);
  if (refresh) localStorage.setItem(REFRESH_KEY, refresh);
}

function clearTokens() {
  localStorage.removeItem(TOKEN_KEY);
  localStorage.removeItem(REFRESH_KEY);
}

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  const checkAuth = useCallback(async () => {
    const token = localStorage.getItem(TOKEN_KEY);
    if (!token) {
      setUser(null);
      setLoading(false);
      return;
    }
    try {
      const response = await api.get('/api/auth/me');
      setUser(response.data);
    } catch (err) {
      if (err.response?.status === 401) {
        const refreshToken = localStorage.getItem(REFRESH_KEY);
        if (refreshToken) {
          try {
            const refreshRes = await api.post('/api/auth/refresh', { refresh_token: refreshToken });
            if (refreshRes.data.access_token) {
              storeTokens(refreshRes.data.access_token, null);
              const retryRes = await api.get('/api/auth/me');
              setUser(retryRes.data);
              return;
            }
          } catch {
            clearTokens();
          }
        }
        clearTokens();
        setUser(null);
      } else {
        setUser(null);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    checkAuth();
  }, [checkAuth]);

  const login = useCallback(async (email, password) => {
    const response = await api.post('/api/auth/login', { email, password });
    const data = response.data;
    if (data.access_token) {
      storeTokens(data.access_token, data.refresh_token);
      const { access_token, refresh_token, ...userData } = data;
      setUser(userData);
      return userData;
    }
    throw new Error('Login failed');
  }, []);

  const register = useCallback(async (email, password, name) => {
    const response = await api.post('/api/auth/register', { email, password, name });
    const { access_token, refresh_token, ...userData } = response.data;
    storeTokens(access_token, refresh_token);
    setUser(userData);
    return userData;
  }, []);

  const logout = useCallback(async () => {
    try {
      await api.post('/api/auth/logout', {});
    } catch {
      // Logout API might fail, still clear local state
    }
    clearTokens();
    setUser(null);
  }, []);

  const authActions = useMemo(() => ({
    login, register, logout, checkAuth
  }), [login, register, logout, checkAuth]);

  const contextValue = useMemo(() => ({
    user, loading, ...authActions
  }), [user, loading, authActions]);

  return (
    <AuthContext.Provider value={contextValue}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
