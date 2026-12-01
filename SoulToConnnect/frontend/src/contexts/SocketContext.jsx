import { createContext, useContext, useEffect, useState } from 'react';
import { io } from 'socket.io-client';
import { useAuth } from './AuthContext';

/* eslint-disable react-refresh/only-export-components */

const SocketContext = createContext({ socket: null, isConnected: false, connectionError: '' });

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
      transports: ['websocket', 'polling'],
      reconnection: true,
      reconnectionAttempts: 8,
    });
    nextSocket.on('connect', () => {
      setSocket(nextSocket);
      setIsConnected(true);
      setConnectionError('');
    });
    nextSocket.on('disconnect', () => setIsConnected(false));
    nextSocket.on('connect_error', (error) => {
      setIsConnected(false);
      setConnectionError(error.message || 'Real-time connection failed');
    });

    return () => {
      nextSocket.removeAllListeners();
      nextSocket.close();
      setSocket(null);
      setIsConnected(false);
    };
  }, [currentUser]);

  return <SocketContext.Provider value={{ socket, isConnected, connectionError }}>{children}</SocketContext.Provider>;
};
