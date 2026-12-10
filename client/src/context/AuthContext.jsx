import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { apiRequest, getStoredTokens, setStoredTokens, clearStoredTokens } from '../services/api.js';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [permissions, setPermissions] = useState([]);
  const [loading, setLoading] = useState(true);

  const loadMe = useCallback(async () => {
    const { accessToken } = getStoredTokens();
    if (!accessToken) {
      setLoading(false);
      return;
    }
    try {
      const data = await apiRequest('/auth/me');
      setUser(data.user);
      setPermissions(data.permissions || []);
    } catch {
      clearStoredTokens();
      setUser(null);
      setPermissions([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadMe();
  }, [loadMe]);

  const login = async (email, password) => {
    const data = await apiRequest('/auth/login', {
      method: 'POST',
      body: { email, password }
    });
    setStoredTokens(data.accessToken, data.refreshToken);
    setUser(data.user);
    setPermissions(data.permissions || []);
    return data.user;
  };

  const register = async (payload) => {
    const data = await apiRequest('/auth/register', {
      method: 'POST',
      body: payload
    });
    setStoredTokens(data.accessToken, data.refreshToken);
    setUser(data.user);
    setPermissions(data.permissions || []);
    return data.user;
  };

  const partnerRegister = async (payload) => {
    const data = await apiRequest('/auth/partner-register', {
      method: 'POST',
      body: payload
    });
    setStoredTokens(data.accessToken, data.refreshToken);
    setUser(data.user);
    setPermissions(data.permissions || []);
    return data.user;
  };

  const logout = async () => {
    const { refreshToken } = getStoredTokens();
    try {
      await apiRequest('/auth/logout', { method: 'POST', body: { refreshToken } });
    } catch {
      // Ignore network errors on logout
    }
    clearStoredTokens();
    setUser(null);
    setPermissions([]);
  };

  const updateProfile = async (updates) => {
    const data = await apiRequest('/auth/profile', {
      method: 'PATCH',
      body: updates
    });
    setUser(data.user);
    return data.user;
  };

  const hasPermission = (perm) => permissions.includes(perm);

  return (
    <AuthContext.Provider
      value={{
        user,
        permissions,
        loading,
        isAuthenticated: !!user,
        login,
        register,
        partnerRegister,
        logout,
        updateProfile,
        refreshUser: loadMe,
        hasPermission
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
