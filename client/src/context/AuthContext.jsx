import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { authApi } from '../api/authApi';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => {
    try {
      const saved = localStorage.getItem('teamflow_user');
      return saved ? JSON.parse(saved) : null;
    } catch {
      return null;
    }
  });
  const [token, setToken] = useState(() => localStorage.getItem('teamflow_token'));
  const [loading, setLoading] = useState(Boolean(localStorage.getItem('teamflow_token')));

  const persistSession = useCallback((nextUser, nextToken) => {
    setUser(nextUser);
    setToken(nextToken);
    if (nextToken) {
      localStorage.setItem('teamflow_token', nextToken);
      localStorage.setItem('teamflow_user', JSON.stringify(nextUser));
    } else {
      localStorage.removeItem('teamflow_token');
      localStorage.removeItem('teamflow_user');
    }
  }, []);

  const refreshUser = useCallback(async () => {
    const storedToken = localStorage.getItem('teamflow_token');
    if (!storedToken) {
      setLoading(false);
      return null;
    }
    try {
      const { user: freshUser } = await authApi.getMe();
      setUser(freshUser);
      localStorage.setItem('teamflow_user', JSON.stringify(freshUser));
      return freshUser;
    } catch {
      persistSession(null, null);
      return null;
    } finally {
      setLoading(false);
    }
  }, [persistSession]);

  useEffect(() => {
    refreshUser();
  }, [refreshUser]);

  useEffect(() => {
    const handleUnauthorized = () => {
      persistSession(null, null);
    };
    window.addEventListener('teamflow:unauthorized', handleUnauthorized);
    return () => window.removeEventListener('teamflow:unauthorized', handleUnauthorized);
  }, [persistSession]);

  const login = async (credentials) => {
    const { user: loggedInUser, token: jwtToken } = await authApi.login(credentials);
    persistSession(loggedInUser, jwtToken);
    return loggedInUser;
  };

  const register = async (payload) => {
    const { user: newUser, token: jwtToken } = await authApi.register(payload);
    persistSession(newUser, jwtToken);
    return newUser;
  };

  const logout = async () => {
    try {
      if (token) await authApi.logout();
    } catch {
      // ignore network failure on logout
    } finally {
      persistSession(null, null);
    }
  };

  const updateCurrentUser = (updatedUser) => {
    setUser(updatedUser);
    localStorage.setItem('teamflow_user', JSON.stringify(updatedUser));
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        loading,
        isAuthenticated: Boolean(user && token),
        login,
        register,
        logout,
        refreshUser,
        updateCurrentUser,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
