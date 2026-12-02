# T001 - Khởi tạo khung dự án, DB SQLite và kết nối MQTT

Cập nhật: 2026-12-02
Epic: E01
Spec: không có
Nhánh: `chore/khoi-tao-du-an`
Phụ thuộc: không

## Mục tiêu
- Tạo bộ khung chạy được cho `backend/`, `frontend/`, `firmware/` và `.gitignore`, sẵn sàng kết nối HiveMQ Cloud và khởi tạo DB SQLite.

## Phạm vi (lát cắt dọc)
- DB: Viết migration SQLite tạo 3 bảng `devices`, `telemetry_logs`, `pump_events` (khớp `docs/db.md`) và seed mặc định thiết bị `esp32-01`.
- Backend / API: Khởi tạo Express + TypeScript + `better-sqlite3` + `mqtt` + Socket.IO, file `.env.example`, endpoint `GET /api/health`.
- Giao diện: Khởi tạo React + Vite + TypeScript + Tailwind CSS, trang khung hiển thị trạng thái kết nối tới Backend qua Socket.IO.
- Firmware: Tạo thư mục `firmware/esp32_mqtt_irrigation/` kèm `secrets.h.example` và khung sketch `.ino`.

## Xong khi (kiểm tra được bằng chạy hoặc test)
- [x] `npm run typecheck` và `npm run build` đạt ở cả `backend/` và `frontend/`.
- [x] Khởi động `backend/` tự tạo file DB SQLite với đủ 3 bảng và bản ghi `esp32-01`.
- [x] `GET /api/health` trả HTTP 200 kèm trạng thái kết nối MQTT.
- [x] `frontend/` chạy dev hiển thị được trang khung và kết nối Socket.IO với Backend.

## Ghi chú
- `.gitignore` phải chặn `node_modules/`, `dist/`, `.env`, `*.db`, `*.db-wal`, `*.db-shm`, `secrets.h`.
- Dùng `node:sqlite` tích hợp sẵn của Node.js thay cho `better-sqlite3` để tránh lỗi biên dịch C++ trên Windows.

## Kết quả (điền ở commit cuối nhánh task trước khi push/merge)
- Ngày xong: 2026-12-02
- Nhánh / PR chính: `main`
- Việc phát sinh hoặc còn tồn: Chưa kiểm chứng kết nối HiveMQ Cloud thật do chưa cấu hình `backend/.env`.
