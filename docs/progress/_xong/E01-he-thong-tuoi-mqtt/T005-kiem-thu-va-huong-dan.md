# T005 - Kiểm thử tích hợp và hướng dẫn chạy/nạp mạch

Cập nhật: 2026-12-02
Epic: E01
Spec: không có
Nhánh: `docs/kiem-thu-va-huong-dan`
Phụ thuộc: T004

## Mục tiêu
- Cung cấp công cụ giả lập ESP32 qua MQTT để kiểm thử trọn luồng hệ thống và hoàn thiện tài liệu hướng dẫn cài đặt, nạp mạch để phục vụ bảo vệ đồ án.

## Phạm vi (lát cắt dọc)
- Backend / Tooling: Thêm script giả lập thiết bị ESP32 (`backend/scripts/simulate-esp32.ts`) gửi `telemetry`, `status`, `event` và nhận `cmd/pump`, `cmd/config`.
- Tài liệu: Viết `README.md` ở gốc `smart-irrigation/` gồm kiến trúc, sơ đồ chân ESP32, hướng dẫn tạo HiveMQ Cloud, cài thư viện Arduino, cấu hình `.env`/`secrets.h` và cách chạy demo.

## Xong khi (kiểm tra được bằng chạy hoặc test)
- [x] Chạy script giả lập ESP32 kiểm chứng trọn luồng: xem độ ẩm realtime, bật/tắt bơm, đổi cấu hình, kích hoạt cảnh báo `safety_cutoff`, xem biểu đồ và nhật ký.
- [x] `README.md` có đủ các bước chạy từ đầu cho người mới mà không cần đọc code.
- [x] `npm run typecheck` và `npm run build` đạt ở cả `backend/` và `frontend/`.

## Ghi chú
- Kiểm tra lại toàn bộ repo không lộ mật khẩu Wi-Fi hay thông tin HiveMQ Cloud trước khi chốt.

## Kết quả (điền ở commit cuối nhánh task trước khi push/merge)
- Ngày xong: 2026-12-02
- Nhánh / PR chính: `main`
- Việc phát sinh hoặc còn tồn: Đã sẵn sàng script `npm run simulate` để kiểm thử ngay khi điền thông tin HiveMQ Cloud vào `backend/.env`.
