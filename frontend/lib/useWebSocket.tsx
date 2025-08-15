"use client";
import React, { createContext, useContext, useEffect, useRef, useState } from 'react';

let globalWebSocket: WebSocket | null = null;
const messageListeners = new Set<(message: any) => void>();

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
  const reconnectTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const reconnectAttemptsRef = useRef(0);
  const maxReconnectAttempts = 5; // 5 Reconnection attempts

  // Function to create WebSocket connection
  const checkSession = async (): Promise<boolean> => {
    try {
      const response = await fetch('/api/auth/me');
      return response.ok;
    } catch (error) {
      console.error('[WS] Error checking session:', error);
      return false;
    }
  };

  const connectWebSocket = async () => {
    // Prevent infinite reconnection attempts
    if (reconnectAttemptsRef.current >= maxReconnectAttempts) {
      console.log('[WS] Max reconnection attempts reached. Stopping reconnection.');
      return;
    }

    if (globalWebSocket && globalWebSocket.readyState !== WebSocket.CLOSED) {
      console.log('[WS] WebSocket already exists and is not closed, state:', globalWebSocket.readyState);
      return; // Already connected or connecting
    }

    // Check session before connecting
    const hasValidSession = await checkSession();
    if (!hasValidSession) {
      console.log('[WS] No valid session, skipping WebSocket connection');
      // Try again after a delay
      setTimeout(() => connectWebSocket(), 5000);
      return;
    }

    const wsUrl = 'ws://localhost:8080/ws';
    console.log('[WS] Creating new WebSocket connection to:', wsUrl);
    
    try {
      globalWebSocket = new WebSocket(wsUrl);

      globalWebSocket.onopen = () => {
        console.log('[WS] WebSocket connection established');
        // The connection is now ready to send/receive messages
        setIsConnected(true);
      };

      globalWebSocket.onmessage = (event) => {
        console.log('[WS] Raw message received:', event.data);
        let message;
        try {
          message = JSON.parse(event.data);
          console.log('[WS] Parsed message:', message);
        } catch (e) {
          console.error('[WS] Failed to parse message:', e);
          return;
        }
        
        // Update last message
        setLastMessage(message);
        console.log('[WS] Dispatching to', messageListeners.size, 'listeners');
        messageListeners.forEach((listener, idx) => {
          console.log(`[WS] Dispatching to listener #${idx}`);
          listener(message);
        });
        
        // Handle status updates
        if (message.type === 'status_update') {
          setUserStatus(prev => ({
            ...prev,
            [message.sender_id]: message.content === 'online' ? 'online' : 'offline'
          }));
        }
      };

      globalWebSocket.onclose = (event) => {
        setIsConnected(false);
        console.log('[WS] WebSocket disconnected');
        
        // Only attempt to reconnect if it wasn't a server closure
        if (event.code !== 1000) { // 1000 = normal closure
          reconnectAttemptsRef.current++;
          
          // Clear any existing timeout
          if (reconnectTimeoutRef.current) {
            clearTimeout(reconnectTimeoutRef.current);
          }
          
          // Attempt to reconnect after 3 seconds (with exponential backoff)
          const delay = Math.min(3000 * Math.pow(1.5, reconnectAttemptsRef.current - 1), 30000);
          reconnectTimeoutRef.current = setTimeout(() => {
            console.log(`[WS] Attempting to reconnect... (attempt ${reconnectAttemptsRef.current}/${maxReconnectAttempts})`);
            connectWebSocket();
          }, delay);
        } else {
          // Normal closure - don't reconnect
          console.log('[WS] WebSocket closed normally');
        }
      };

      globalWebSocket.onerror = (error) => {
        console.error('[WS] WebSocket error:', error);
      };
    } catch (error) {
      console.error('[WS] Error creating WebSocket connection:', error);
    }
  };

  // 5. WebSocket initialization and management
  useEffect(() => {
    if (initialized.current) {
      console.log('[WS] WebSocket already initialized');
      return;
    }
    
    console.log('[WS] Initializing WebSocket connection...');
    initialized.current = true;

    // Initial connection attempt
    const attemptConnection = async () => {
      await connectWebSocket();
    };
    
    attemptConnection();

    // Add component-specific listeners
    const messageListener = (message: any) => {
      console.log('[WS] Global message received:', message);
      setLastMessage(message);
    };
    messageListeners.add(messageListener);

    return () => {
      console.log('[WS] Cleaning up WebSocket listeners');
      // Cleanup listeners when component unmounts
      messageListeners.delete(messageListener);
      // Clear reconnection timeout
      if (reconnectTimeoutRef.current) {
        console.log('[WS] Clearing reconnection timeout');
        clearTimeout(reconnectTimeoutRef.current);
      }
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