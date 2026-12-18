import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { User } from '../types';
import { tuitionApi } from '../services/tuitionApi';

interface AuthContextType {
  user: User | null;
  loading: boolean;
  login: (email: string, password: string) => Promise<User>;
  setAuthSession: (token: string, user: User) => void;
  refreshProfile: () => Promise<User | null>;
  logout: () => void;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  const logout = useCallback(() => {
    localStorage.removeItem('tuition_token');
    setUser(null);
  }, []);

  const refreshProfile = useCallback(async () => {
    const token = localStorage.getItem('tuition_token');
    if (!token) {
      setUser(null);
      return null;
    }
    try {
      const profile = await tuitionApi.getProfile();
      setUser(profile);
      return profile;
    } catch {
      logout();
      return null;
    }
  }, [logout]);

  useEffect(() => {
    refreshProfile().finally(() => setLoading(false));
  }, [refreshProfile]);

  const setAuthSession = (token: string, nextUser: User) => {
    localStorage.setItem('tuition_token', token);
    setUser(nextUser);
  };

  const login = async (email: string, password: string) => {
    const res = await tuitionApi.login(email, password);
    setAuthSession(res.access_token, res.user);
    return res.user;
  };

  return (
    <AuthContext.Provider
      value={{ user, loading, login, setAuthSession, refreshProfile, logout }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
};
