// Lớp nghiệp vụ và truy cập dữ liệu cho bảng devices và telemetry_logs
import type { DatabaseSync } from "node:sqlite";

// Chế độ vận hành của thiết bị tưới
export type DeviceMode = "AUTO" | "MANUAL";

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

// Dịch vụ quản lý trạng thái thiết bị và lưu lịch sử telemetry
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

    // Cập nhật trạng thái mới nhất trong bảng devices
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
}
