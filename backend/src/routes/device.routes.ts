// Khai báo REST API đọc trạng thái, điều khiển bơm và cập nhật cấu hình thiết bị
import { Router, type Request, type Response } from "express";
import type { Server as SocketIOServer } from "socket.io";
import { z } from "zod";
import type { MqttBridge } from "../mqtt/mqttClient.js";
import type { DeviceService } from "../services/device.service.js";

// Schema kiểm tra mã thiết bị trong tham số đường dẫn
const deviceIdParamSchema = z
  .string()
  .regex(/^[a-zA-Z0-9_-]{1,64}$/, "Mã thiết bị không hợp lệ.");

// Schema validate lệnh bật/tắt bơm thủ công
const pumpCommandSchema = z.object({
  action: z.enum(["ON", "OFF"]),
});

// Schema validate tham số query khung thời gian lịch sử độ ẩm
const telemetryRangeSchema = z.enum(["1h", "6h", "24h"]).default("1h");

// Schema validate số lượng dòng nhật ký bơm
const eventsLimitSchema = z.coerce.number().int().min(1).max(200).default(50);

// Schema validate cấu hình ngưỡng và thời gian an toàn
const deviceConfigSchema = z
  .object({
    mode: z.enum(["AUTO", "MANUAL"]).optional(),
    dryThreshold: z.number().int().min(100).max(4095).optional(),
    wetThreshold: z.number().int().min(0).max(4000).optional(),
    maxRunSec: z.number().int().min(3).max(300).optional(),
    cooldownSec: z.number().int().min(5).max(3600).optional(),
  })
  .refine(
    (data) =>
      data.mode !== undefined ||
      data.dryThreshold !== undefined ||
      data.wetThreshold !== undefined ||
      data.maxRunSec !== undefined ||
      data.cooldownSec !== undefined,
    { message: "Cần cung cấp ít nhất một trường cấu hình." },
  );

// Tạo router cho tài nguyên thiết bị (/api/devices)
export function createDeviceRouter(
  deviceService: DeviceService,
  mqttBridge: MqttBridge,
  io: SocketIOServer,
  topicPrefix: string,
): Router {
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

  // Gửi lệnh bật/tắt bơm thủ công xuống ESP32 qua MQTT
  router.post("/devices/:id/pump", (req: Request, res: Response) => {
    const parsedId = deviceIdParamSchema.safeParse(req.params.id);
    if (!parsedId.success) {
      res.status(400).json({ error: parsedId.error.issues[0]?.message ?? "Mã thiết bị không hợp lệ." });
      return;
    }

    const parsedBody = pumpCommandSchema.safeParse(req.body);
    if (!parsedBody.success) {
      res.status(400).json({ error: "Lệnh bơm phải có action là 'ON' hoặc 'OFF'." });
      return;
    }

    const device = deviceService.getDeviceById(parsedId.data);
    if (!device) {
      res.status(404).json({ error: "Không tìm thấy thiết bị." });
      return;
    }

    const topic = `${topicPrefix}/${parsedId.data}/cmd/pump`;
    const payload = JSON.stringify({ action: parsedBody.data.action });
    const mqttSent = mqttBridge.publish(topic, payload, false);

    res.status(200).json({
      data: {
        deviceId: parsedId.data,
        action: parsedBody.data.action,
        mqttSent,
        device,
      },
    });
  });

  // Cập nhật chế độ Auto/Manual, ngưỡng khô/ướt và tham số an toàn, sau đó publish retained lên MQTT
  router.put("/devices/:id/config", (req: Request, res: Response) => {
    const parsedId = deviceIdParamSchema.safeParse(req.params.id);
    if (!parsedId.success) {
      res.status(400).json({ error: parsedId.error.issues[0]?.message ?? "Mã thiết bị không hợp lệ." });
      return;
    }

    const parsedBody = deviceConfigSchema.safeParse(req.body);
    if (!parsedBody.success) {
      res.status(400).json({ error: parsedBody.error.issues[0]?.message ?? "Cấu hình không hợp lệ." });
      return;
    }

    let updatedDevice;
    try {
      updatedDevice = deviceService.updateDeviceConfig(parsedId.data, parsedBody.data);
    } catch (error) {
      const message = error instanceof Error ? error.message : "Cấu hình ngưỡng không hợp lệ.";
      res.status(400).json({ error: message });
      return;
    }

    if (!updatedDevice) {
      res.status(404).json({ error: "Không tìm thấy thiết bị." });
      return;
    }

    // Publish cấu hình retained để ESP32 nhận ngay cả khi vừa khởi động lại
    const topic = `${topicPrefix}/${parsedId.data}/cmd/config`;
    const payload = JSON.stringify({
      mode: updatedDevice.mode,
      dryThreshold: updatedDevice.dryThreshold,
      wetThreshold: updatedDevice.wetThreshold,
      maxRunSec: updatedDevice.maxRunSec,
      cooldownSec: updatedDevice.cooldownSec,
    });
    const mqttSent = mqttBridge.publish(topic, payload, true);

    io.emit("device:config", {
      deviceId: parsedId.data,
      device: updatedDevice,
    });

    res.status(200).json({
      data: updatedDevice,
      mqttSent,
    });
  });

  // Lấy dữ liệu lịch sử độ ẩm theo khung thời gian 1h | 6h | 24h
  router.get("/devices/:id/telemetry", (req: Request, res: Response) => {
    const parsedId = deviceIdParamSchema.safeParse(req.params.id);
    if (!parsedId.success) {
      res.status(400).json({ error: parsedId.error.issues[0]?.message ?? "Mã thiết bị không hợp lệ." });
      return;
    }

    const parsedRange = telemetryRangeSchema.safeParse(req.query.range);
    if (!parsedRange.success) {
      res.status(400).json({ error: "Tham số range chỉ chấp nhận: 1h, 6h hoặc 24h." });
      return;
    }

    const device = deviceService.getDeviceById(parsedId.data);
    if (!device) {
      res.status(404).json({ error: "Không tìm thấy thiết bị." });
      return;
    }

    const points = deviceService.getTelemetryHistory(parsedId.data, parsedRange.data);
    res.status(200).json({
      data: points,
      range: parsedRange.data,
    });
  });

  // Lấy danh sách nhật ký bật/tắt bơm và sự kiện tự ngắt an toàn (tùy chọn lọc theo from..to ISO)
  router.get("/devices/:id/events", (req: Request, res: Response) => {
    const parsedId = deviceIdParamSchema.safeParse(req.params.id);
    if (!parsedId.success) {
      res.status(400).json({ error: parsedId.error.issues[0]?.message ?? "Mã thiết bị không hợp lệ." });
      return;
    }

    const parsedLimit = eventsLimitSchema.safeParse(req.query.limit);
    if (!parsedLimit.success) {
      res.status(400).json({ error: "Tham số limit phải là số nguyên từ 1 đến 200." });
      return;
    }

    const rawFrom = typeof req.query.from === "string" ? req.query.from : undefined;
    const rawTo = typeof req.query.to === "string" ? req.query.to : undefined;
    let fromIso: string | undefined;
    let toIso: string | undefined;

    if (rawFrom || rawTo) {
      if (!rawFrom || !rawTo) {
        res.status(400).json({ error: "Cần truyền đủ cả tham số from và to." });
        return;
      }
      const fromDate = new Date(rawFrom);
      const toDate = new Date(rawTo);
      if (Number.isNaN(fromDate.getTime()) || Number.isNaN(toDate.getTime()) || fromDate > toDate) {
        res.status(400).json({ error: "Khoảng thời gian from/to không hợp lệ." });
        return;
      }
      fromIso = fromDate.toISOString();
      toIso = toDate.toISOString();
    }

    const device = deviceService.getDeviceById(parsedId.data);
    if (!device) {
      res.status(404).json({ error: "Không tìm thấy thiết bị." });
      return;
    }

    const events = deviceService.getPumpEvents(parsedId.data, parsedLimit.data, fromIso, toIso);
    res.status(200).json({ data: events });
  });

  return router;
}
