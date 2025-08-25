import { useState, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import toast from 'react-hot-toast';
import api from '../../../lib/axios';

export interface User {
  id: string;
  email: string;
  first_name: string;
  last_name: string;
  avatar_path?: string;
  is_public: boolean;
}

export function useAuth() {
  // Hydrate from sessionStorage to prevent loading flashes on dashboard tab switches
  const cached = (typeof window !== 'undefined') ? sessionStorage.getItem('auth_user_v1') : null;
  const initialUser = cached ? ((): User | null => { try { return JSON.parse(cached) as User; } catch { return null; } })() : null;
  const [user, setUser] = useState<User | null>(initialUser);
  const [loading, setLoading] = useState<boolean>(!initialUser);
  const router = useRouter();

  const checkAuth = useCallback(async () => {
    try {
      const response = await api.get('/api/auth/me');
      setUser(response.data);
      if (typeof window !== 'undefined') {
        sessionStorage.setItem('auth_user_v1', JSON.stringify(response.data));
      }
    } catch (error) {
      if (typeof window !== 'undefined') {
        sessionStorage.removeItem('auth_user_v1');
      }
      router.push('/login');
    } finally {
      setLoading(false);
    }
  }, [router]);

  const handleLogout = useCallback(async () => {
    try {
      await api.post('/api/auth/logout');
      setUser(null);
      if (typeof window !== 'undefined') {
        sessionStorage.removeItem('auth_user_v1');
      }
      router.push('/login');
      toast.success('Logged out successfully');
    } catch (error) {
      console.error('Logout error:', error);
      toast.error('Failed to logout');
    }
  }, [router]);

  return { user, setUser, loading, setLoading, checkAuth, handleLogout };
}
