'use client';
import { createContext, useContext, useState, useEffect } from 'react';
import { apiFetch } from '@/lib/api';

const AuthContext = createContext({
  user: null, loading: true, login: async () => {}, logout: () => {},
});

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const token = typeof window !== 'undefined' ? localStorage.getItem('cssd_token') : null;
    if (!token) { setLoading(false); return; }
    apiFetch('/auth/me')
      .then((data) => setUser(data.user))
      .catch(() => {
        localStorage.removeItem('cssd_token');
        setUser(null);
      })
      .finally(() => setLoading(false));
  }, []);

  const login = async (identifier, password) => {
    const data = await apiFetch('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ identifier, password }),
    });
    localStorage.setItem('cssd_token', data.token);
    localStorage.setItem('cssd_last_login_id', data.user.login_id);
    setUser(data.user);
    return data.user;
  };

  const logout = () => {
    localStorage.removeItem('cssd_token');
    setUser(null);
  };

  return (
    <AuthContext.Provider value={{ user, loading, login, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
