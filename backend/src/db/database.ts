// Khởi tạo kết nối SQLite, chạy migration và seed thiết bị mặc định
import fs from "node:fs";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";
import { fileURLToPath } from "node:url";

const currentFilePath = fileURLToPath(import.meta.url);
const currentDirPath = path.dirname(currentFilePath);

// Mở cơ sở dữ liệu SQLite, chạy migration khởi tạo và tạo thiết bị mặc định nếu chưa có
export function initDatabase(sqlitePath: string, defaultDeviceId: string): DatabaseSync {
  const dbDir = path.dirname(sqlitePath);
  if (!fs.existsSync(dbDir)) {
    fs.mkdirSync(dbDir, { recursive: true });
  }

  const db = new DatabaseSync(sqlitePath);
  db.exec("PRAGMA foreign_keys = ON;");
  db.exec("PRAGMA journal_mode = WAL;");

  // Tìm file migration 001_init.sql ở cả môi trường dev (src) và build (dist)
  const localMigrationPath = path.join(currentDirPath, "migrations", "001_init.sql");
  const fallbackMigrationPath = path.resolve(
    currentDirPath,
    "..",
    "..",
    "src",
    "db",
    "migrations",
    "001_init.sql",
  );
  const migrationPath = fs.existsSync(localMigrationPath)
    ? localMigrationPath
    : fallbackMigrationPath;

  const migrationSql = fs.readFileSync(migrationPath, "utf-8");
  db.exec(migrationSql);

  seedDefaultDevice(db, defaultDeviceId);
  return db;
}

// Tạo sẵn bản ghi thiết bị mặc định nếu bảng devices chưa có mã này
function seedDefaultDevice(db: DatabaseSync, deviceId: string): void {
  const nowIso = new Date().toISOString();
  const insertStmt = db.prepare(`
    INSERT OR IGNORE INTO devices (
      id,
      name,
      mode,
      dry_threshold,
      wet_threshold,
      max_run_sec,
      cooldown_sec,
      is_online,
      pump_on,
      updated_at
    ) VALUES (?, ?, 'AUTO', 2900, 1500, 15, 60, 0, 0, ?)
  `);

  insertStmt.run(deviceId, "Vườn tưới ESP32 #1", nowIso);
}
