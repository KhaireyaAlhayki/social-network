'use client';

import React from 'react';
import { AuthProvider } from './contexts/AuthContext';
import { WebSocketProvider } from '@/lib/useWebSocket';

export function Providers({ children }: { children: React.ReactNode }) {
  const [mounted, setMounted] = React.useState(false);
  
  React.useEffect(() => {
    setMounted(true);
  }, []);

  // Don't render anything until the component is mounted
  if (!mounted) {
    return null;
  }

  return (
    <AuthProvider>
      <WebSocketProvider>
        {children}
      </WebSocketProvider>
    </AuthProvider>
  );
}
