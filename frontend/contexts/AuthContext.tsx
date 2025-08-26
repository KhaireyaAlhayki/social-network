import { createContext, useContext, useEffect, useState, ReactNode } from 'react';
import { getMe } from '@/lib/api/auth';
import api from '@/lib/axios';
import { useRouter } from 'next/navigation';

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
      // Clear user data
      setUser(null);
      
      // Clear any tokens from localStorage
      localStorage.removeItem('token');
      
      // Add a small delay to ensure all cleanup is done before redirecting
      await new Promise(resolve => setTimeout(resolve, 100));
      
      // Redirect to login page
      window.location.href = '/login';
    } catch (error) {
      console.error('Error during logout:', error);
      // Still redirect even if there was an error
      window.location.href = '/login';
    }
  };

  const login = async (credentials: LoginCredentials) => {
    const response = await api.post('/api/auth/login', credentials, {
      withCredentials: true,
    });
    
    // After successful login, fetch and set the user data
    const userData = await getMe();
    setUser(userData);
    
    return response.data;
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
