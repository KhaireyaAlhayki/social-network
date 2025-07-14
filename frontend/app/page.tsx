'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import api from '../lib/axios';

export default function HomePage() {
  const router = useRouter();
  useEffect(() => {
    const checkAuth = async () => {
      try {
        await api.get('/api/auth/me');
        router.push('/dashboard');
      } catch {
        router.push('/login');
      }
    };
    checkAuth();
  }, []);
  return (
    <div className="min-h-screen flex items-center justify-center">
      <div className="animate-spin rounded-full h-32 w-32 border-b-2 border-primary-600"></div>
    </div>
  );
} 