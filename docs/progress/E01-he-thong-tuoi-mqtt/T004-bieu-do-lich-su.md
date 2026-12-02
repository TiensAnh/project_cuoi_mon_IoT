# T004 - Biểu đồ lịch sử độ ẩm và nhật ký tưới

Cập nhật: 2026-12-02
Epic: E01
Spec: không có
Nhánh: `feature/bieu-do-lich-su`
Phụ thuộc: T003

## Mục tiêu
- Hiển thị biểu đồ diễn biến độ ẩm theo thời gian và bảng nhật ký bật/tắt bơm, cảnh báo an toàn trên Web Dashboard.

## Phạm vi (lát cắt dọc)
- DB: Truy vấn lịch sử trên `telemetry_logs` và `pump_events` tận dụng index `(device_id, recorded_at)` và `(device_id, created_at)`.
- Backend / API: Tạo `GET /api/devices/:id/telemetry?range=1h|6h|24h` và `GET /api/devices/:id/events?limit=50` (validate tham số query).
- Giao diện: Biểu đồ đường độ ẩm bằng `Recharts` kèm bộ chọn khung thời gian `1h` / `6h` / `24h` và bảng nhật ký sự kiện bơm tự cập nhật khi có sự kiện mới.

## Xong khi (kiểm tra được bằng chạy hoặc test)
- [x] API `GET /api/devices/esp32-01/telemetry?range=1h` trả dữ liệu đúng khung giờ; `range` không hợp lệ trả lỗi 400.
- [x] API `GET /api/devices/esp32-01/events` trả danh sách sự kiện mới nhất trước.
- [x] Frontend vẽ được biểu đồ độ ẩm theo 3 khung giờ và hiển thị bảng nhật ký rõ nguồn kích hoạt (`auto`/`manual`/`safety_timeout`).
- [x] `npm run typecheck` và `npm run build` đạt ở cả `backend/` và `frontend/`.

## Ghi chú
- Hiển thị trạng thái trống (empty state) rõ ràng khi chưa có dữ liệu lịch sử.

## Kết quả (điền ở commit cuối nhánh task trước khi push/merge)
- Ngày xong: 2026-12-02
- Nhánh / PR chính: `main`
- Việc phát sinh hoặc còn tồn: Đã hoàn thiện thêm bố cục 2 cột cho Tab 2, nâng cấp thẻ Lịch tuần tương tác và hiệu ứng phóng nở khi chuyển tab.
