// Lớp nghiệp vụ và truy cập dữ liệu cho bảng devices, telemetry_logs và pump_events
import type { DatabaseSync } from "node:sqlite";

// Chế độ vận hành của thiết bị tưới
export type DeviceMode = "AUTO" | "MANUAL";

// Loại sự kiện bơm và nguồn kích hoạt chuẩn theo docs/db.md
export type PumpEventType = "pump_on" | "pump_off" | "safety_cutoff";
export type PumpTriggerSource = "auto" | "manual" | "safety_timeout";

// Dữ liệu thiết bị chuẩn hóa trả cho API và Socket.IO
export interface DeviceState {
  id: string;
  name: string;
  mode: DeviceMode;
  dryThreshold: number;
  wetThreshold: number;
  maxRunSec: number;
  cooldownSec: number;
  isOnline: boolean;
  pumpOn: boolean;
  lastMoistureRaw: number | null;
  lastMoisturePct: number | null;
  lastSeenAt: string | null;
  updatedAt: string;
}

// Payload telemetry hợp lệ nhận từ ESP32 qua MQTT
export interface TelemetryInput {
  moistureRaw: number;
  moisturePercent: number;
  pumpOn: boolean;
  mode?: DeviceMode;
  uptimeSec?: number;
}

// Dữ liệu cập nhật cấu hình ngưỡng và chế độ vận hành
export interface DeviceConfigInput {
  mode?: DeviceMode;
  dryThreshold?: number;
  wetThreshold?: number;
  maxRunSec?: number;
  cooldownSec?: number;
}

// Dữ liệu sự kiện bơm nhận từ ESP32 qua MQTT
export interface PumpEventInput {
  eventType: PumpEventType;
  triggerSource: PumpTriggerSource;
  moistureRaw?: number | null;
  durationSec?: number | null;
  message?: string | null;
}

// Bản ghi sự kiện bơm chuẩn hóa trả cho API và Socket.IO
export interface PumpEventRecord {
  id: number;
  deviceId: string;
  eventType: PumpEventType;
  triggerSource: PumpTriggerSource;
  moistureRaw: number | null;
  durationSec: number | null;
  message: string | null;
  createdAt: string;
}

// Khung thời gian hỗ trợ truy vấn lịch sử độ ẩm
export type TelemetryRange = "1h" | "6h" | "24h";

// Điểm dữ liệu lịch sử độ ẩm trả cho biểu đồ Frontend
export interface TelemetryPoint {
  id: number;
  moistureRaw: number;
  moisturePct: number;
  pumpOn: boolean;
  recordedAt: string;
}

// Kiểu dòng thô của bảng telemetry_logs
interface TelemetryRow {
  id: number;
  moisture_raw: number;
  moisture_pct: number;
  pump_on: number;
  recorded_at: string;
}

// Kiểu dòng thô của bảng pump_events
interface PumpEventRow {
  id: number;
  device_id: string;
  event_type: PumpEventType;
  trigger_source: PumpTriggerSource;
  moisture_raw: number | null;
  duration_sec: number | null;
  message: string | null;
  created_at: string;
}

// Kiểu dòng dữ liệu thô đọc ra từ bảng devices trong SQLite
interface DeviceRow {
  id: string;
  name: string;
  mode: DeviceMode;
  dry_threshold: number;
  wet_threshold: number;
  max_run_sec: number;
  cooldown_sec: number;
  is_online: number;
  pump_on: number;
  last_moisture_raw: number | null;
  last_moisture_pct: number | null;
  last_seen_at: string | null;
  updated_at: string;
}

// Chuyển bản ghi SQLite snake_case sang đối tượng camelCase cho API
function mapDeviceRow(row: DeviceRow): DeviceState {
  return {
    id: row.id,
    name: row.name,
    mode: row.mode,
    dryThreshold: row.dry_threshold,
    wetThreshold: row.wet_threshold,
    maxRunSec: row.max_run_sec,
    cooldownSec: row.cooldown_sec,
    isOnline: row.is_online === 1,
    pumpOn: row.pump_on === 1,
    lastMoistureRaw: row.last_moisture_raw,
    lastMoisturePct: row.last_moisture_pct,
    lastSeenAt: row.last_seen_at,
    updatedAt: row.updated_at,
  };
}

// Dịch vụ quản lý trạng thái thiết bị, cấu hình ngưỡng, telemetry và nhật ký bơm
export class DeviceService {
  private readonly lastLogTimestampMs = new Map<string, number>();
  private readonly lastLoggedPumpState = new Map<string, boolean>();
  private readonly logIntervalMs: number;

  constructor(
    private readonly db: DatabaseSync,
    logIntervalSec = 10,
  ) {
    this.logIntervalMs = logIntervalSec * 1000;
  }

  // Lấy thông tin chi tiết một thiết bị theo mã id
  getDeviceById(deviceId: string): DeviceState | null {
    const stmt = this.db.prepare("SELECT * FROM devices WHERE id = ?");
    const row = stmt.get(deviceId) as DeviceRow | undefined;
    if (!row) {
      return null;
    }
    return mapDeviceRow(row);
  }

  // Lấy danh sách tất cả thiết bị đang quản lý
  listDevices(): DeviceState[] {
    const stmt = this.db.prepare("SELECT * FROM devices ORDER BY id ASC");
    const rows = stmt.all() as unknown as DeviceRow[];
    return rows.map(mapDeviceRow);
  }

  // Đảm bảo mã thiết bị đã có trong bảng devices trước khi cập nhật
  private ensureDeviceExists(deviceId: string, nowIso: string): void {
    const stmt = this.db.prepare(`
      INSERT OR IGNORE INTO devices (
        id, name, mode, dry_threshold, wet_threshold,
        max_run_sec, cooldown_sec, is_online, pump_on, updated_at
      ) VALUES (?, ?, 'AUTO', 2900, 1500, 15, 60, 0, 0, ?)
    `);
    stmt.run(deviceId, `Thiết bị ${deviceId}`, nowIso);
  }

  // Xử lý gói tin telemetry từ ESP32: cập nhật devices và ghi telemetry_logs theo chu kỳ
  recordTelemetry(deviceId: string, input: TelemetryInput): { device: DeviceState; logged: boolean } {
    const nowMs = Date.now();
    const nowIso = new Date(nowMs).toISOString();
    const pumpInt = input.pumpOn ? 1 : 0;

    this.ensureDeviceExists(deviceId, nowIso);

    if (input.mode) {
      const updateWithModeStmt = this.db.prepare(`
        UPDATE devices
        SET is_online = 1,
            pump_on = ?,
            mode = ?,
            last_moisture_raw = ?,
            last_moisture_pct = ?,
            last_seen_at = ?,
            updated_at = ?
        WHERE id = ?
      `);
      updateWithModeStmt.run(
        pumpInt,
        input.mode,
        input.moistureRaw,
        input.moisturePercent,
        nowIso,
        nowIso,
        deviceId,
      );
    } else {
      const updateStmt = this.db.prepare(`
        UPDATE devices
        SET is_online = 1,
            pump_on = ?,
            last_moisture_raw = ?,
            last_moisture_pct = ?,
            last_seen_at = ?,
            updated_at = ?
        WHERE id = ?
      `);
      updateStmt.run(
        pumpInt,
        input.moistureRaw,
        input.moisturePercent,
        nowIso,
        nowIso,
        deviceId,
      );
    }

    // Chỉ ghi vào telemetry_logs nếu đã quá chu kỳ throttle hoặc trạng thái bơm vừa thay đổi
    const prevLogMs = this.lastLogTimestampMs.get(deviceId) ?? 0;
    const prevPump = this.lastLoggedPumpState.get(deviceId);
    const shouldWriteLog =
      nowMs - prevLogMs >= this.logIntervalMs || prevPump !== input.pumpOn;

    if (shouldWriteLog) {
      const insertLogStmt = this.db.prepare(`
        INSERT INTO telemetry_logs (device_id, moisture_raw, moisture_pct, pump_on, recorded_at)
        VALUES (?, ?, ?, ?, ?)
      `);
      insertLogStmt.run(deviceId, input.moistureRaw, input.moisturePercent, pumpInt, nowIso);
      this.lastLogTimestampMs.set(deviceId, nowMs);
      this.lastLoggedPumpState.set(deviceId, input.pumpOn);
    }

    const updatedDevice = this.getDeviceById(deviceId);
    if (!updatedDevice) {
      throw new Error(`Không tìm thấy thiết bị ${deviceId} sau khi cập nhật telemetry.`);
    }

    return { device: updatedDevice, logged: shouldWriteLog };
  }

  // Cập nhật trạng thái kết nối Online/Offline (từ gói status hoặc MQTT LWT)
  updateOnlineStatus(deviceId: string, isOnline: boolean): DeviceState {
    const nowIso = new Date().toISOString();
    const onlineInt = isOnline ? 1 : 0;

    this.ensureDeviceExists(deviceId, nowIso);

    if (isOnline) {
      const stmt = this.db.prepare(`
        UPDATE devices
        SET is_online = ?, last_seen_at = ?, updated_at = ?
        WHERE id = ?
      `);
      stmt.run(onlineInt, nowIso, nowIso, deviceId);
    } else {
      const stmt = this.db.prepare(`
        UPDATE devices
        SET is_online = ?, updated_at = ?
        WHERE id = ?
      `);
      stmt.run(onlineInt, nowIso, deviceId);
    }

    const updatedDevice = this.getDeviceById(deviceId);
    if (!updatedDevice) {
      throw new Error(`Không tìm thấy thiết bị ${deviceId} sau khi cập nhật trạng thái.`);
    }

    return updatedDevice;
  }

  // Cập nhật cấu hình chế độ Auto/Manual, ngưỡng khô/ướt và tham số an toàn vào DB
  updateDeviceConfig(deviceId: string, input: DeviceConfigInput): DeviceState | null {
    const existing = this.getDeviceById(deviceId);
    if (!existing) {
      return null;
    }

    const nextMode = input.mode ?? existing.mode;
    const nextDry = input.dryThreshold ?? existing.dryThreshold;
    const nextWet = input.wetThreshold ?? existing.wetThreshold;
    const nextMaxRun = input.maxRunSec ?? existing.maxRunSec;
    const nextCooldown = input.cooldownSec ?? existing.cooldownSec;

    if (nextWet >= nextDry) {
      throw new Error("Ngưỡng ướt phải nhỏ hơn ngưỡng khô.");
    }

    const nowIso = new Date().toISOString();
    const stmt = this.db.prepare(`
      UPDATE devices
      SET mode = ?,
          dry_threshold = ?,
          wet_threshold = ?,
          max_run_sec = ?,
          cooldown_sec = ?,
          updated_at = ?
      WHERE id = ?
    `);
    stmt.run(nextMode, nextDry, nextWet, nextMaxRun, nextCooldown, nowIso, deviceId);

    return this.getDeviceById(deviceId);
  }

  // Lưu sự kiện bật/tắt bơm hoặc tự ngắt an toàn vào pump_events và đồng bộ trạng thái bơm
  recordPumpEvent(
    deviceId: string,
    input: PumpEventInput,
  ): { event: PumpEventRecord; device: DeviceState } {
    const nowIso = new Date().toISOString();
    this.ensureDeviceExists(deviceId, nowIso);

    const insertEventStmt = this.db.prepare(`
      INSERT INTO pump_events (
        device_id, event_type, trigger_source, moisture_raw, duration_sec, message, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?)
    `);
    const result = insertEventStmt.run(
      deviceId,
      input.eventType,
      input.triggerSource,
      input.moistureRaw ?? null,
      input.durationSec ?? null,
      input.message ?? null,
      nowIso,
    );

    const nextPumpInt = input.eventType === "pump_on" ? 1 : 0;
    const updatePumpStmt = this.db.prepare(`
      UPDATE devices
      SET pump_on = ?, is_online = 1, last_seen_at = ?, updated_at = ?
      WHERE id = ?
    `);
    updatePumpStmt.run(nextPumpInt, nowIso, nowIso, deviceId);

    const updatedDevice = this.getDeviceById(deviceId);
    if (!updatedDevice) {
      throw new Error(`Không tìm thấy thiết bị ${deviceId} sau khi lưu sự kiện bơm.`);
    }

    return {
      event: {
        id: Number(result.lastInsertRowid),
        deviceId,
        eventType: input.eventType,
        triggerSource: input.triggerSource,
        moistureRaw: input.moistureRaw ?? null,
        durationSec: input.durationSec ?? null,
        message: input.message ?? null,
        createdAt: nowIso,
      },
      device: updatedDevice,
    };
  }

  // Lấy lịch sử độ ẩm đủ trọn khung 1h / 6h / 24h và tự gom mẫu đều (downsample) nếu quá 360 điểm
  getTelemetryHistory(deviceId: string, range: TelemetryRange): TelemetryPoint[] {
    const hoursMap: Record<TelemetryRange, number> = {
      "1h": 1,
      "6h": 6,
      "24h": 24,
    };
    const maxPoints = 360;
    const sinceIso = new Date(Date.now() - hoursMap[range] * 60 * 60 * 1000).toISOString();

    const stmt = this.db.prepare(`
      SELECT id, moisture_raw, moisture_pct, pump_on, recorded_at
      FROM telemetry_logs
      WHERE device_id = ? AND recorded_at >= ?
      ORDER BY recorded_at ASC
    `);
    const rows = stmt.all(deviceId, sinceIso) as unknown as TelemetryRow[];

    if (rows.length <= maxPoints) {
      return rows.map((row) => ({
        id: row.id,
        moistureRaw: row.moisture_raw,
        moisturePct: row.moisture_pct,
        pumpOn: row.pump_on === 1,
        recordedAt: row.recorded_at,
      }));
    }

    // Gom mẫu đều theo từng nhóm (bucket) giữ trọn toàn bộ khung thời gian 6h / 24h
    const bucketSize = rows.length / maxPoints;
    const sampled: TelemetryPoint[] = [];

    for (let i = 0; i < maxPoints; i += 1) {
      const startIdx = Math.floor(i * bucketSize);
      const endIdx = Math.min(rows.length, Math.max(startIdx + 1, Math.floor((i + 1) * bucketSize)));

      let sumRaw = 0;
      let sumPct = 0;
      let anyPumpOn = false;

      for (let j = startIdx; j < endIdx; j += 1) {
        sumRaw += rows[j].moisture_raw;
        sumPct += rows[j].moisture_pct;
        if (rows[j].pump_on === 1) {
          anyPumpOn = true;
        }
      }

      const count = endIdx - startIdx;
      const representative = rows[endIdx - 1];
      sampled.push({
        id: representative.id,
        moistureRaw: Math.round(sumRaw / count),
        moisturePct: Math.round(sumPct / count),
        pumpOn: anyPumpOn,
        recordedAt: representative.recorded_at,
      });
    }

    return sampled;
  }

  // Lấy danh sách nhật ký bật/tắt bơm mới nhất trước (hỗ trợ lọc theo khoảng thời gian from..to)
  getPumpEvents(
    deviceId: string,
    limit = 50,
    fromIso?: string,
    toIso?: string,
  ): PumpEventRecord[] {
    let rows: PumpEventRow[];

    if (fromIso && toIso) {
      const stmt = this.db.prepare(`
        SELECT id, device_id, event_type, trigger_source, moisture_raw, duration_sec, message, created_at
        FROM pump_events
        WHERE device_id = ? AND created_at >= ? AND created_at <= ?
        ORDER BY created_at DESC
        LIMIT ?
      `);
      rows = stmt.all(deviceId, fromIso, toIso, limit) as unknown as PumpEventRow[];
    } else {
      const stmt = this.db.prepare(`
        SELECT id, device_id, event_type, trigger_source, moisture_raw, duration_sec, message, created_at
        FROM pump_events
        WHERE device_id = ?
        ORDER BY created_at DESC
        LIMIT ?
      `);
      rows = stmt.all(deviceId, limit) as unknown as PumpEventRow[];
    }

    return rows.map((row) => ({
      id: row.id,
      deviceId: row.device_id,
      eventType: row.event_type,
      triggerSource: row.trigger_source,
      moistureRaw: row.moisture_raw,
      durationSec: row.duration_sec,
      message: row.message,
      createdAt: row.created_at,
    }));
  }
}
