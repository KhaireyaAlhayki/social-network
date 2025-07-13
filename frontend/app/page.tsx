'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import api from '../lib/axios';

export default function HomePage() {
  const router = useRouter();
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    checkAuth();
  }, []);

  const checkAuth = async () => {
    try {
      // Check if user is already logged in
      await api.get('/api/auth/me');
      // User is authenticated, redirect to dashboard
      router.push('/dashboard');
    } catch (error) {
      // User not authenticated, redirect to login
      router.push('/login');
    } finally {
      setLoading(false);
    }
  };

  // Show loading while checking auth
  return (
    <div className="min-h-screen flex items-center justify-center">
      <div className="animate-spin rounded-full h-32 w-32 border-b-2 border-primary-600"></div>
    </div>
  );
} 