// Quản lý kết nối Socket.IO duy nhất toàn ứng dụng frontend
import { io, type Socket } from "socket.io-client";
import { getBackendUrl } from "../api/http";

let socketInstance: Socket | null = null;

// Trả về instance Socket.IO dùng chung
export function getSocket(): Socket {
  if (!socketInstance) {
    socketInstance = io(getBackendUrl(), {
      autoConnect: false,
      reconnection: true,
      reconnectionDelay: 2000,
    });
  }
  return socketInstance;
}
