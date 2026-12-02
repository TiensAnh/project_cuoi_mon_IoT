// Điểm khởi chạy chính của Backend (Express + SQLite + Socket.IO + MQTT)
import cors from "cors";
import express, { type NextFunction, type Request, type Response } from "express";
import http from "node:http";
import { Server as SocketIOServer } from "socket.io";
import { loadEnv } from "./config/env.js";
import { initDatabase } from "./db/database.js";
import { MqttBridge } from "./mqtt/mqttClient.js";
import { registerMqttHandlers } from "./mqtt/mqttHandler.js";
import { createDeviceRouter } from "./routes/device.routes.js";
import { createHealthRouter } from "./routes/health.routes.js";
import { DeviceService } from "./services/device.service.js";

// Khởi động toàn bộ dịch vụ backend
function bootstrap(): void {
  const env = loadEnv();
  const db = initDatabase(env.sqlitePath, env.defaultDeviceId);
  const deviceService = new DeviceService(db);
  const mqttBridge = new MqttBridge(env);

  const app = express();
  app.use(cors({ origin: env.corsOrigin }));
  app.use(express.json());

  const httpServer = http.createServer(app);
  const io = new SocketIOServer(httpServer, {
    cors: {
      origin: env.corsOrigin,
      methods: ["GET", "POST", "PUT"],
    },
  });

  // Gắn các route API
  app.use("/api", createHealthRouter(db, mqttBridge));
  app.use("/api", createDeviceRouter(deviceService, mqttBridge, io, env.mqttTopicPrefix));

  // Xử lý route không tồn tại
  app.use((_req: Request, res: Response) => {
    res.status(404).json({ error: "Không tìm thấy đường dẫn API." });
  });

  // Xử lý lỗi tập trung, không để lộ stack trace ra client
  app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
    console.error("[API] Lỗi không mong muốn:", err);
    res.status(500).json({ error: "Lỗi máy chủ nội bộ." });
  });

  // Đăng ký xử lý MQTT trước khi mở kết nối tới broker
  registerMqttHandlers(mqttBridge, deviceService, io, env.mqttTopicPrefix);
  mqttBridge.connect();

  // Gửi trạng thái hệ thống và snapshot thiết bị mặc định ngay khi frontend kết nối Socket.IO
  io.on("connection", (socket) => {
    console.log(`[Socket.IO] Client đã kết nối: ${socket.id}`);
    socket.emit("system:status", {
      serverTime: new Date().toISOString(),
      mqtt: mqttBridge.getStatus(),
      defaultDeviceId: env.defaultDeviceId,
    });

    const defaultDevice = deviceService.getDeviceById(env.defaultDeviceId);
    if (defaultDevice) {
      socket.emit("device:snapshot", { device: defaultDevice });
    }

    socket.on("disconnect", () => {
      console.log(`[Socket.IO] Client đã ngắt kết nối: ${socket.id}`);
    });
  });

  httpServer.listen(env.port, () => {
    console.log(`[Backend] Đang lắng nghe tại http://localhost:${env.port}`);
  });

  // Đóng kết nối an toàn khi nhận tín hiệu dừng tiến trình
  const shutdown = (): void => {
    mqttBridge.disconnect();
    db.close();
    httpServer.close(() => {
      process.exit(0);
    });
  };

  process.on("SIGINT", shutdown);
  process.on("SIGTERM", shutdown);
}

bootstrap();
