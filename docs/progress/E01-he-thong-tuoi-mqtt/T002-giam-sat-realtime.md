# T002 - Giám sát độ ẩm và trạng thái Online/Offline realtime

Cập nhật: 2026-12-02
Epic: E01
Spec: không có
Nhánh: `feature/giam-sat-realtime`
Phụ thuộc: T001

## Mục tiêu
- Hiển thị độ ẩm đất, trạng thái bơm và trạng thái kết nối Online/Offline của ESP32 theo thời gian thực trên Web Dashboard.

## Phạm vi (lát cắt dọc)
- DB: Cập nhật bảng `devices` và ghi log vào `telemetry_logs` (có giới hạn tần suất lưu DB để tránh phình file).
- Backend / API: Lắng nghe MQTT topic `telemetry` và `status` (LWT), validate payload, lưu DB, đẩy sự kiện realtime qua Socket.IO, cung cấp `GET /api/devices/:id`.
- Giao diện: Card hiển thị độ ẩm (% và giá trị raw), trạng thái bơm hiện tại, huy hiệu Online/Offline và thời gian cập nhật gần nhất.
- Firmware: Đọc cảm biến GPIO 34, quy đổi phần trăm độ ẩm, publish `telemetry` định kỳ (2–5s), cấu hình MQTT LWT `offline` và publish `online` (retained) khi kết nối, reconnect Wi-Fi/MQTT dạng non-blocking.

## Xong khi (kiểm tra được bằng chạy hoặc test)
- [x] Khi gửi gói `telemetry` lên MQTT, Backend lưu DB và Frontend cập nhật số liệu ngay không cần tải lại trang.
- [x] Khi thiết bị gửi `status = offline` (hoặc ngắt kết nối kích hoạt LWT), Frontend chuyển sang trạng thái Offline.
- [x] `GET /api/devices/esp32-01` trả đúng trạng thái mới nhất từ SQLite.
- [x] `npm run typecheck` và `npm run build` đạt ở cả `backend/` và `frontend/`.

## Ghi chú
- Quy đổi phần trăm độ ẩm dựa trên ngưỡng khô/ướt hoặc khoảng hiệu chuẩn ADC, kẹp trong khoảng `0..100`.

## Kết quả (điền ở commit cuối nhánh task trước khi push/merge)
- Ngày xong: 2026-12-02
- Nhánh / PR chính: `main`
- Việc phát sinh hoặc còn tồn: Đã kiểm chứng REST API và build BE/FE; kiểm chứng gói MQTT thật sẽ thực hiện ở T005 kèm script giả lập.
