"use client";
import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { useAuth } from '@/contexts/AuthContext';

type Message = {
  type: string;
  [key: string]: any;
};

type WebSocketContextType = {
  send: (message: any) => boolean;
  lastMessage: Message | null;
  isConnected: boolean;
  userStatus: { [userId: string]: string };
};

const WebSocketContext = createContext<WebSocketContextType | undefined>(undefined);

// Global variables that need to persist between re-renders
let globalWebSocket: WebSocket | null = null;
const messageListeners = new Set<(message: Message) => void>();
const messageQueue: any[] = [];
const MAX_RECONNECT_ATTEMPTS = 5;

export const WebSocketProvider = ({ children }: { children: React.ReactNode }) => {
  const [lastMessage, setLastMessage] = useState<Message | null>(null);
  const [userStatus, setUserStatus] = useState<Record<string, 'online' | 'offline'>>({});
  const [isConnected, setIsConnected] = useState(false);
  const reconnectTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const reconnectAttemptsRef = useRef(0);
  const { isAuthenticated, user } = useAuth();

  // Check if user is authenticated before connecting WebSocket
  const shouldConnect = useCallback((): boolean => {
    // Only connect if we have both auth state and user data
    return isAuthenticated && !!user?.id;
  }, [isAuthenticated, user?.id]);

  // Get WebSocket URL pointing to the backend server
  const getWebSocketUrl = useCallback((): string | null => {
    if (typeof window === 'undefined') return null;

    // 1) Allow explicit override for smoother Docker networking
    const explicit = process.env.NEXT_PUBLIC_WS_URL;
    if (explicit && explicit.startsWith('ws')) {
      return explicit;
    }

    // 2) Fallback to deriving from API URL (current behavior)
    const backendUrl = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8080';
    const wsProtocol = backendUrl.startsWith('https') ? 'wss:' : 'ws:';
    const wsHost = backendUrl.replace(/^https?:\/\//, '');
    return `${wsProtocol}//${wsHost}/ws`;
  }, []);

  const closeWebSocket = useCallback((code?: number) => {
    if (globalWebSocket) {
      // Only close if not already closing or closed
      if (globalWebSocket.readyState === WebSocket.OPEN || globalWebSocket.readyState === WebSocket.CONNECTING) {
        globalWebSocket.close(code);
      }
      globalWebSocket = null;
      setIsConnected(false);
    }
  }, []);

  const connectWebSocket = useCallback(() => {
    console.log('[WS] connectWebSocket called');
    console.log('[WS] Current auth state:', { isAuthenticated, userId: user?.id });
    
    // Clean up any existing connection
    if (globalWebSocket) {
      console.log('[WS] Existing WebSocket found, closing it');
      closeWebSocket();
    }

    // Only proceed if we should connect
    if (!shouldConnect()) {
      console.log('[WS] Not connecting - user not authenticated');
      return;
    }

    // Get WebSocket URL
    const wsUrl = getWebSocketUrl();
    if (!wsUrl) {
      console.error('[WS] Could not determine WebSocket URL');
      return;
    }
    console.log('[WS] WebSocket URL:', wsUrl);

    console.log('[WS] Connecting to:', wsUrl);

    try {
      // Create new WebSocket connection with credentials
      globalWebSocket = new WebSocket(wsUrl);

      globalWebSocket.onopen = () => {
        console.log('[WS] WebSocket connection established');
        console.log('[WS] Ready state:', globalWebSocket?.readyState);
        setIsConnected(true);
        reconnectAttemptsRef.current = 0;
        console.log('[WS] Connection ready, isConnected:', true);
        
        // Process any queued messages
        while (messageQueue.length > 0) {
          const msg = messageQueue.shift();
          send(msg);
        }
      };

      globalWebSocket.onmessage = (event) => {
        try {
          const message = JSON.parse(event.data);
          console.log('[WS] Message received:', message);
          
          // Update last message
          setLastMessage(message);
          
          // Dispatch to all listeners
          messageListeners.forEach(listener => {
            try {
              listener(message);
            } catch (error) {
              console.error('[WS] Error in message listener:', error);
            }
          });
          
          // Handle specific message types
          switch (message.type) {
            case 'private_message':
            case 'group_message':
              // These are handled by the chat components
              break;
              
            case 'eligible_users_update':
              // This will trigger a refresh of eligible users
              const updateEvent = new CustomEvent('eligibleUsersUpdate', { detail: message });
              window.dispatchEvent(updateEvent);
              break;
              
            case 'status_update':
              setUserStatus(prev => ({
                ...prev,
                [message.sender_id]: message.status || (message.content === 'online' ? 'online' : 'offline')
              }));
              break;
              
            case 'group_invite_accepted':
            case 'group_invite_declined':
              // Dispatch a custom event that can be listened to by the notifications system
              const notificationEvent = new CustomEvent('groupInviteUpdate', {
                detail: {
                  type: message.type,
                  data: message.data,
                  timestamp: new Date().toISOString()
                }
              });
              window.dispatchEvent(notificationEvent);
              
              // Also trigger a refresh of the sent invitations list
              const refreshEvent = new CustomEvent('refreshSentInvitations');
              window.dispatchEvent(refreshEvent);
              break;
              
            default:
              console.log('[WS] Unhandled message type:', message.type);
          }
        } catch (e) {
          console.error('[WS] Error processing message:', e);
        }
      };

      globalWebSocket.onclose = (event) => {
        setIsConnected(false);
        console.log('[WS] WebSocket disconnected');

        // Only attempt to reconnect if we should be connected
        if (reconnectAttemptsRef.current < MAX_RECONNECT_ATTEMPTS && shouldConnect()) {
          reconnectAttemptsRef.current++;

          // Clear any existing timeout
          if (reconnectTimeoutRef.current) {
            clearTimeout(reconnectTimeoutRef.current);
          }

          // Attempt to reconnect after 3 seconds (with exponential backoff)
          const delay = Math.min(3000 * Math.pow(1.5, reconnectAttemptsRef.current - 1), 30000);
          reconnectTimeoutRef.current = setTimeout(() => {
            console.log(`[WS] Attempting to reconnect... (attempt ${reconnectAttemptsRef.current}/${MAX_RECONNECT_ATTEMPTS})`);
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
  }, [shouldConnect]);

  // Effect to handle WebSocket connection on mount and auth changes
  useEffect(() => {
    // Only attempt to connect if we're in the browser
    if (typeof window !== 'undefined') {
      if (isAuthenticated) {
        console.log('[WS] Auth state changed, attempting to connect...');
        connectWebSocket();
      } else {
        console.log('[WS] User not authenticated, closing WebSocket');
        closeWebSocket();
      }
      
      // Cleanup function
      return () => {
        console.log('[WS] Cleaning up WebSocket connection');
        // Clear any existing reconnection timeout
        if (reconnectTimeoutRef.current) {
          clearTimeout(reconnectTimeoutRef.current);
          reconnectTimeoutRef.current = null;
        }
        
        // Close WebSocket connection
        closeWebSocket();
      };
    }
  }, [isAuthenticated, connectWebSocket]);

  // 6. Send message function
  const send = useCallback((msg: { type: string; [key: string]: any }) => {
    if (!msg || !msg.type) {
      console.error('[WS] Invalid message format - missing type');
      return false;
    }
    
    const sendMessage = () => {
      if (!globalWebSocket) return false;
      
      try {
        const message = {
          ...msg,
          timestamp: Date.now(),
          sender_id: user?.id
        };
        
        console.log('[WS] Sending message:', message);
        globalWebSocket?.send(JSON.stringify(message));
        return true;
      } catch (error) {
        console.error('[WS] Error sending message:', error);
        return false;
      }
    };

    // If connected, send immediately
    if (globalWebSocket?.readyState === WebSocket.OPEN) {
      return sendMessage();
    }
    
    // If connecting, queue the message
    if (globalWebSocket?.readyState === WebSocket.CONNECTING) {
      console.log('[WS] WebSocket connecting, queuing message');
      messageQueue.push(msg);
      return true;
    }
    
    // If not connected, try to reconnect and queue the message
    console.warn(`[WS] Cannot send ${msg.type} - WebSocket not connected`);
    
    if (shouldConnect() && !reconnectTimeoutRef.current) {
      console.log('[WS] Attempting to reconnect...');
      connectWebSocket();
      messageQueue.push(msg);
    }
    
    return false;
  }, [connectWebSocket, shouldConnect, user?.id]);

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