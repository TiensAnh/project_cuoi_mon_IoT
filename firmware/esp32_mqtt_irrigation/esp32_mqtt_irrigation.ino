// Khung firmware ESP32 cho hệ thống tưới tự động qua MQTT (T001)
// Sao chép secrets.h.example thành secrets.h trước khi biên dịch bằng Arduino IDE
#include <WiFi.h>
#include "secrets.h"

// Khai báo chân phần cứng (giữ nguyên sơ đồ mạch hiện tại)
#define CHAN_CAM_BIEN 34
#define CHAN_RELAY 26

// Khởi tạo Serial và đưa relay về trạng thái tắt an toàn khi vừa cấp nguồn
void setup() {
  Serial.begin(115200);
  pinMode(CHAN_RELAY, OUTPUT);
  digitalWrite(CHAN_RELAY, LOW);

  Serial.println("[ESP32] Khoi dong khung he thong tuoi MQTT...");
  Serial.print("[ESP32] Ma thiet bi: ");
  Serial.println(DEVICE_ID);
}

// Vòng lặp chính sẽ bổ sung đọc cảm biến, MQTT và điều khiển bơm ở T002 và T003
void loop() {
  delay(1000);
}
