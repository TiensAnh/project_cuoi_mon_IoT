// Quản lý kết nối Socket.IO duy nhất giữa frontend và backend
import { io, type Socket } from "socket.io-client";
import { getBackendUrl } from "./api";

let socketInstance: Socket | null = null;

// Trả về instance Socket.IO dùng chung toàn ứng dụng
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
