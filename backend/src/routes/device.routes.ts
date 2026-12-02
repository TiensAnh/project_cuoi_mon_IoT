// Khai báo các endpoint REST API đọc trạng thái thiết bị (/api/devices)
import { Router, type Request, type Response } from "express";
import { z } from "zod";
import type { DeviceService } from "../services/device.service.js";

// Schema kiểm tra mã thiết bị trong tham số đường dẫn
const deviceIdParamSchema = z
  .string()
  .regex(/^[a-zA-Z0-9_-]{1,64}$/, "Mã thiết bị không hợp lệ.");

// Tạo router cho tài nguyên thiết bị
export function createDeviceRouter(deviceService: DeviceService): Router {
  const router = Router();

  // Lấy danh sách tất cả thiết bị
  router.get("/devices", (_req: Request, res: Response) => {
    const devices = deviceService.listDevices();
    res.status(200).json({ data: devices });
  });

  // Lấy trạng thái mới nhất của một thiết bị theo id
  router.get("/devices/:id", (req: Request, res: Response) => {
    const parsedId = deviceIdParamSchema.safeParse(req.params.id);
    if (!parsedId.success) {
      res.status(400).json({ error: parsedId.error.issues[0]?.message ?? "Mã thiết bị không hợp lệ." });
      return;
    }

    const device = deviceService.getDeviceById(parsedId.data);
    if (!device) {
      res.status(404).json({ error: "Không tìm thấy thiết bị." });
      return;
    }

    res.status(200).json({ data: device });
  });

  return router;
}
