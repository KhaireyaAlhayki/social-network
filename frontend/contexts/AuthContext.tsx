 'use client';
 import { createContext, useContext, useEffect, useState, ReactNode } from 'react';
 import { getMe, logout as logoutApi } from '@/lib/api/auth';
 import api from '@/lib/axios';

export type User = {
  id: string;
  email: string;
  first_name: string;
  last_name: string;
  avatar_path?: string;
  is_public: boolean;
};

export type LoginCredentials = {
  email: string;
  password: string;
};

type AuthContextType = {
  user: User | null;
  loading: boolean;
  isAuthenticated: boolean;
  setUser: (user: User | null) => void;
  login: (credentials: LoginCredentials) => Promise<void>;
  logout: () => void;
};

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const loadUser = async () => {
      try {
        const userData = await getMe();
        setUser(userData);
      } catch (error) {
        setUser(null);
      } finally {
        setLoading(false);
      }
    };

    loadUser();
  }, []);

  const logout = async () => {
    try {
      // Invalidate server session
      await logoutApi();
    } catch (error) {
      // Log but continue client cleanup
      console.error('Error during logout API call:', error);
    } finally {
      // Clear client auth state regardless
      setUser(null);
      localStorage.removeItem('token');
    }
  };

  const login = async (credentials: LoginCredentials) => {
    try {
      const response = await api.post('/api/auth/login', credentials, {
        withCredentials: true,
      });
      
      // After successful login, fetch and set the user data
      const userData = await getMe();
      setUser(userData);
      
      return response.data;
    } catch (error: any) {
      if (error.response && error.response.status === 401) {
        throw new Error('Invalid email or password');
      }
      throw new Error('An error occurred during login. Please try again.');
    }
  };

  const value = {
    user,
    loading,
    isAuthenticated: !!user,
    setUser,
    login,
    logout,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
