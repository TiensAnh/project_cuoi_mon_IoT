// Khai báo endpoint kiểm tra sức khỏe hệ thống (/api/health)
import { Router, type Request, type Response } from "express";
import type { DatabaseSync } from "node:sqlite";
import type { MqttBridge } from "../mqtt/mqttClient.js";

// Tạo router kiểm tra trạng thái DB và MQTT
export function createHealthRouter(db: DatabaseSync, mqttBridge: MqttBridge): Router {
  const router = Router();

  // Trả trạng thái hoạt động của backend, SQLite và kết nối MQTT
  router.get("/health", (_req: Request, res: Response) => {
    const row = db.prepare("SELECT COUNT(*) AS count FROM devices").get() as { count: number };

    res.status(200).json({
      status: "ok",
      timestamp: new Date().toISOString(),
      database: {
        connected: true,
        deviceCount: row.count,
      },
      mqtt: mqttBridge.getStatus(),
    });
  });

  return router;
}
