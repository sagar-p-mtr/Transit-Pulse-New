import { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { authApi } from '../services/api';

const AuthContext = createContext(null);

const TOKEN_KEY = 'transit_pulse_token';
const PROFILE_KEY = 'transit_pulse_user_profile';

export function AuthProvider({ children }) {
  const [token, setToken] = useState(localStorage.getItem(TOKEN_KEY));
  const [user, setUser] = useState(() => {
    try {
      const storedProfile = localStorage.getItem(PROFILE_KEY);
      return storedProfile ? JSON.parse(storedProfile) : null;
    } catch {
      return null;
    }
  });

  const persistUser = (profile) => {
    setUser(profile);
    if (profile) {
      localStorage.setItem(PROFILE_KEY, JSON.stringify(profile));
    } else {
      localStorage.removeItem(PROFILE_KEY);
    }
  };

  useEffect(() => {
    let cancelled = false;

    const loadProfile = async () => {
      if (!token) return;
      try {
        const profile = await authApi.me();
        if (!cancelled) {
          persistUser(profile);
        }
      } catch {
        if (!cancelled) {
          // Keep the stored profile visible if the backend is briefly unavailable.
          setUser((currentUser) => currentUser || null);
        }
      }
    };

    loadProfile();

    return () => {
      cancelled = true;
    };
  }, [token]);

  const login = async (userName, password) => {
    const response = await authApi.login(userName, password);
    localStorage.setItem(TOKEN_KEY, response.access_token);
    setToken(response.access_token);
    const profile = await authApi.me();
    persistUser(profile);
  };

  const register = async (userName, password) => authApi.register(userName, password);

  const logout = () => {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(PROFILE_KEY);
    setToken(null);
    setUser(null);
  };

  const value = useMemo(
    () => ({
      token,
      user,
      setUser,
      isAuthenticated: Boolean(token),
      login,
      register,
      logout
    }),
    [token, user]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  return useContext(AuthContext);
}
