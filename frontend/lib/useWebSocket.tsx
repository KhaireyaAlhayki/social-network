"use client";
import React, { createContext, useContext, useEffect, useRef, useState } from 'react';

// 1. Module-level singleton pattern
let globalWebSocket: WebSocket | null = null;
const messageListeners = new Set<(message: any) => void>();
const statusListeners = new Set<(status: Record<string, 'online' | 'offline'>) => void>();

// 2. Type definitions
type WSMessage = any;

interface WebSocketContextType {
  send: (msg: any) => void;
  lastMessage: WSMessage | null;
  userStatus: Record<string, 'online' | 'offline'>;
  isConnected: boolean;
  onMessage?: (message: any) => void; // Add this line
}

// 3. Context creation
const WebSocketContext = createContext<WebSocketContextType | undefined>(undefined);

// 4. Main provider component
export const WebSocketProvider = ({ children }: { children: React.ReactNode }) => {
  const [lastMessage, setLastMessage] = useState<WSMessage | null>(null);
  const [userStatus, setUserStatus] = useState<Record<string, 'online' | 'offline'>>({});
  const [isConnected, setIsConnected] = useState(false);
  const initialized = useRef(false);

  // 5. WebSocket initialization and management
  useEffect(() => {
    if (initialized.current) return;
    initialized.current = true;

    if (!globalWebSocket || globalWebSocket.readyState === WebSocket.CLOSED) {
      globalWebSocket = new WebSocket('ws://localhost:8080/ws');

      globalWebSocket.onopen = () => {
        setIsConnected(true);
        console.log('WebSocket connected');
      };

      globalWebSocket.onmessage = (event) => {
        const message = JSON.parse(event.data);
        
        // Update last message
        setLastMessage(message);
        messageListeners.forEach(listener => listener(message));
        
        // Handle status updates
        if (message.type === 'status_update') {
          setUserStatus(prev => ({
            ...prev,
            [message.sender_id]: message.content === 'online' ? 'online' : 'offline'
          }));
        }
      };

      globalWebSocket.onclose = () => {
        setIsConnected(false);
        console.log('WebSocket disconnected');
      };

      globalWebSocket.onerror = (error) => {
        console.error('WebSocket error:', error);
      };
    }

    // Add component-specific listeners
    const messageListener = (message: any) => setLastMessage(message);
    messageListeners.add(messageListener);

    return () => {
      // Cleanup listeners when component unmounts
      messageListeners.delete(messageListener);
    };
  }, []);

  // 6. Send message function
  const send = (msg: any) => {
    if (globalWebSocket && globalWebSocket.readyState === WebSocket.OPEN) {
      globalWebSocket.send(JSON.stringify(msg));
    } else {
      console.warn('Cannot send message - WebSocket not connected');
    }
  };

  return (
    <WebSocketContext.Provider value={{ send, lastMessage, userStatus, isConnected }}>
      {children}
    </WebSocketContext.Provider>
  );
};

// 7. Custom hook for consuming context
export const useWebSocket = () => {
  const context = useContext(WebSocketContext);
  if (!context) {
    throw new Error('useWebSocket must be used within a WebSocketProvider');
  }
  return context;
};