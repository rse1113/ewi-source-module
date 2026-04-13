import React, { createContext, useContext, useState, useEffect, useCallback, useMemo } from 'react';
import axios from 'axios';

const AuthContext = createContext(null);

const API_URL = process.env.REACT_APP_BACKEND_URL;

const TOKEN_KEY = 'ewi_access_token';
const REFRESH_KEY = 'ewi_refresh_token';

function getStoredToken() {
  return localStorage.getItem(TOKEN_KEY);
}

function getStoredRefresh() {
  return localStorage.getItem(REFRESH_KEY);
}

function storeTokens(access, refresh) {
  if (access) localStorage.setItem(TOKEN_KEY, access);
  if (refresh) localStorage.setItem(REFRESH_KEY, refresh);
}

function clearTokens() {
  localStorage.removeItem(TOKEN_KEY);
  localStorage.removeItem(REFRESH_KEY);
}

function authHeaders() {
  const token = getStoredToken();
  if (token) {
    return { Authorization: `Bearer ${token}` };
  }
  return {};
}

// Configure axios to always send auth headers
axios.interceptors.request.use((config) => {
  const token = getStoredToken();
  if (token && !config.headers.Authorization) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  config.withCredentials = true;
  return config;
});

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  const checkAuth = useCallback(async () => {
    const token = getStoredToken();
    if (!token) {
      setUser(null);
      setLoading(false);
      return;
    }
    try {
      const response = await axios.get(`${API_URL}/api/auth/me`);
      setUser(response.data);
    } catch (err) {
      if (err.response?.status === 401) {
        const refreshToken = getStoredRefresh();
        if (refreshToken) {
          try {
            const refreshRes = await axios.post(`${API_URL}/api/auth/refresh`, {
              refresh_token: refreshToken
            });
            if (refreshRes.data.access_token) {
              storeTokens(refreshRes.data.access_token, null);
              const retryRes = await axios.get(`${API_URL}/api/auth/me`);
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
    const response = await axios.post(`${API_URL}/api/auth/login`, { email, password });
    const { access_token, refresh_token, ...userData } = response.data;
    storeTokens(access_token, refresh_token);
    setUser(userData);
    return userData;
  }, []);

  const register = useCallback(async (email, password, name) => {
    const response = await axios.post(`${API_URL}/api/auth/register`, { email, password, name });
    const { access_token, refresh_token, ...userData } = response.data;
    storeTokens(access_token, refresh_token);
    setUser(userData);
    return userData;
  }, []);

  const logout = useCallback(async () => {
    try {
      await axios.post(`${API_URL}/api/auth/logout`, {});
    } catch {
      // Logout API might fail, still clear local state
    }
    clearTokens();
    setUser(null);
  }, []);

  const authActions = useMemo(() => ({
    login,
    register,
    logout,
    checkAuth
  }), [login, register, logout, checkAuth]);

  const contextValue = useMemo(() => ({
    user,
    loading,
    ...authActions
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

export { authHeaders };
