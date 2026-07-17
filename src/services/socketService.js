import { io } from 'socket.io-client';

class SocketService {
  socket = null;

  connect(token) {
    const url = import.meta.env.VITE_SOCKET_URL;
    if (!url || this.socket?.connected) return this.socket;

    this.socket = io(url, {
      autoConnect: true,
      transports: ['websocket'],
      auth: { token },
    });

    return this.socket;
  }

  emit(event, payload) {
    this.socket?.emit(event, payload);
  }

  on(event, callback) {
    this.socket?.on(event, callback);
    return () => this.socket?.off(event, callback);
  }

  disconnect() {
    this.socket?.disconnect();
    this.socket = null;
  }
}

export const socketService = new SocketService();
