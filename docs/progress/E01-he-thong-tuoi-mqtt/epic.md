# E01 - Hệ thống tưới tự động MQTT (ESP32 + BE + FE)

Cập nhật: 2026-12-02
Spec: không có (dùng đặc tả tổng `docs/spec.md`)
Ưu tiên: P1

## Mục tiêu
- Xây dựng trọn bộ hệ thống tưới nước tự động qua MQTT gồm Firmware ESP32, Backend (Node.js + SQLite + Socket.IO) và Web Dashboard (React) cho phép giám sát realtime, điều khiển bơm, cấu hình ngưỡng và xem lịch sử tưới.

## Phạm vi
- Làm: Khung dự án & DB SQLite, giám sát độ ẩm & Online/Offline realtime, điều khiển bơm tay & Auto/Manual + cấu hình ngưỡng từ xa + an toàn bơm, biểu đồ lịch sử & nhật ký tưới, script giả lập kiểm thử và tài liệu hướng dẫn.
- Không làm: Đăng nhập/phân quyền (Auth), hẹn giờ tưới theo lịch cố định, quản lý nhiều thiết bị trên UI.

## Danh sách task (theo thứ tự làm)
Ký hiệu: `[ ]` chưa làm | `[~]` đang làm | `[x]` xong | `[!]` vướng | `[-]` bỏ

- [ ] T001 - Khởi tạo khung dự án, DB SQLite và kết nối MQTT — `chore/khoi-tao-du-an`
- [ ] T002 - Giám sát độ ẩm và trạng thái Online/Offline realtime — `feature/giam-sat-realtime`
- [ ] T003 - Điều khiển bơm tay, Auto/Manual và cấu hình ngưỡng từ xa — `feature/dieu-khien-cau-hinh`
- [ ] T004 - Biểu đồ lịch sử độ ẩm và nhật ký tưới — `feature/bieu-do-lich-su`
- [ ] T005 - Kiểm thử tích hợp và hướng dẫn chạy/nạp mạch — `docs/kiem-thu-va-huong-dan`

## Vướng mắc / chờ quyết định
- Cần tạo cluster miễn phí trên HiveMQ Cloud để lấy thông tin kết nối thật khi chạy tích hợp.
