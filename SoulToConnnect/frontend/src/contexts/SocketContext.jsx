import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { io } from 'socket.io-client';
import { useAuth } from './AuthContext';

/* eslint-disable react-refresh/only-export-components */

const SocketContext = createContext({
  socket: null,
  isConnected: false,
  connectionError: '',
  reconnect: () => undefined,
});

const connectionErrorMessage = (error) => {
  const message = String(error?.message || '').trim();
  const normalized = message.toLowerCase();

  if (normalized.includes('authentication') || normalized.includes('session')) {
    return message || 'Your session is no longer valid. Sign in again to use video calling.';
  }
  if (
    normalized.includes('websocket')
    || normalized.includes('transport')
    || normalized.includes('xhr poll')
    || normalized.includes('timeout')
  ) {
    return 'The real-time video service is temporarily unavailable. Reconnecting...';
  }
  return message || 'Unable to connect to the real-time video service.';
};

export const useSocket = () => useContext(SocketContext);

export const SocketProvider = ({ children }) => {
  const { currentUser } = useAuth();
  const [socket, setSocket] = useState(null);
  const [isConnected, setIsConnected] = useState(false);
  const [connectionError, setConnectionError] = useState('');

  useEffect(() => {
    const token = localStorage.getItem('token');
    if (!currentUser || !token) return undefined;

    const nextSocket = io(import.meta.env.VITE_API_URL, {
      auth: { token },
      // Start with HTTP polling, then upgrade to WebSocket. This keeps calls
      // available when a proxy, local firewall, or hosting layer blocks the
      // initial WebSocket handshake.
      transports: ['polling', 'websocket'],
      tryAllTransports: true,
      upgrade: true,
      timeout: 10000,
      reconnection: true,
      reconnectionAttempts: 20,
      reconnectionDelay: 500,
      reconnectionDelayMax: 5000,
      randomizationFactor: 0.5,
    });
    nextSocket.on('connect', () => {
      setSocket(nextSocket);
      setIsConnected(true);
      setConnectionError('');
    });
    nextSocket.on('disconnect', (reason) => {
      setIsConnected(false);
      if (reason !== 'io client disconnect') {
        setConnectionError('The video connection was interrupted. Reconnecting...');
      }
    });
    nextSocket.on('connect_error', (error) => {
      setSocket(nextSocket);
      setIsConnected(false);
      setConnectionError(connectionErrorMessage(error));
    });
    nextSocket.io.on('reconnect_attempt', () => {
      setConnectionError('Reconnecting to the real-time video service...');
    });
    nextSocket.io.on('reconnect_failed', () => {
      setConnectionError('The real-time video service could not be reached. Start the backend and retry.');
    });

    return () => {
      nextSocket.removeAllListeners();
      nextSocket.io.removeAllListeners();
      nextSocket.close();
      setSocket(null);
      setIsConnected(false);
    };
  }, [currentUser]);

  const reconnect = useCallback(() => {
    if (!socket) return;
    setConnectionError('Reconnecting to the real-time video service...');
    if (socket.connected) {
      setIsConnected(true);
      setConnectionError('');
      return;
    }
    socket.connect();
  }, [socket]);

  return (
    <SocketContext.Provider value={{ socket, isConnected, connectionError, reconnect }}>
      {children}
    </SocketContext.Provider>
  );
};
