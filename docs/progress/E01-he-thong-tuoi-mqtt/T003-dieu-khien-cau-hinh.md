# T003 - Điều khiển bơm tay, Auto/Manual và cấu hình ngưỡng từ xa

Cập nhật: 2026-12-02
Epic: E01
Spec: không có
Nhánh: `feature/dieu-khien-cau-hinh`
Phụ thuộc: T002

## Mục tiêu
- Cho phép người dùng bật/tắt bơm thủ công, chuyển chế độ Auto/Manual và chỉnh ngưỡng tưới + tham số an toàn từ Web Dashboard xuống ESP32.

## Phạm vi (lát cắt dọc)
- DB: Lưu cấu hình mới vào `devices` và lưu sự kiện bơm/cảnh báo vào `pump_events`.
- Backend / API: Tạo `POST /api/devices/:id/pump` (publish `cmd/pump`), `PUT /api/devices/:id/config` (validate `wetThreshold < dryThreshold`, lưu DB, publish `cmd/config` retained), lắng nghe topic `event` để lưu `pump_events` và đẩy cảnh báo realtime qua Socket.IO.
- Giao diện: Nút bật/tắt bơm, công tắc `AUTO`/`MANUAL`, form chỉnh `dryThreshold`, `wetThreshold`, `maxRunSec`, `cooldownSec` có validate, và banner cảnh báo khi bơm tự ngắt an toàn.
- Firmware: Nhận `cmd/pump` và `cmd/config`, lưu cấu hình vào `Preferences` (flash), tách rõ logic `AUTO`/`MANUAL`, áp dụng giới hạn `maxRunSec` + thời gian nghỉ `cooldownSec` và publish `event` khi bật/tắt/tự ngắt.

## Xong khi (kiểm tra được bằng chạy hoặc test)
- [x] Gửi lệnh bật/tắt bơm từ Frontend đi qua Backend xuống đúng topic `cmd/pump` và cập nhật trạng thái khi thiết bị phản hồi.
- [x] Cập nhật cấu hình hợp lệ lưu vào DB và publish retained lên `cmd/config`; cấu hình sai (`wetThreshold >= dryThreshold`) bị Backend trả lỗi 400.
- [x] Khi nhận sự kiện `safety_cutoff` trên topic `event`, Backend lưu `pump_events` và Frontend hiển thị cảnh báo.
- [x] `npm run typecheck` và `npm run build` đạt ở cả `backend/` và `frontend/`.

## Ghi chú
- Trong chế độ `MANUAL`, ESP32 vẫn bắt buộc giữ giới hạn an toàn `maxRunSec` để chống cháy bơm/tràn nước.

## Kết quả (điền ở commit cuối nhánh task trước khi push/merge)
- Ngày xong: 2026-12-02
- Nhánh / PR chính: `main`
- Việc phát sinh hoặc còn tồn: Đã sửa thêm lỗi giật ngang khi đổi tab (`scrollbar-gutter: stable`) và cố định chiều cao Sidebar.
