// Firmware ESP32 hệ thống tưới tự động qua MQTT (T002: giám sát telemetry và LWT status)
// Thư viện cần cài trong Arduino IDE: PubSubClient, ArduinoJson
// Sao chép secrets.h.example thành secrets.h và điền thông tin Wi-Fi + HiveMQ Cloud
#include <ArduinoJson.h>
#include <PubSubClient.h>
#include <WiFi.h>
#include <WiFiClientSecure.h>
#include "secrets.h"

// Khai báo chân phần cứng (giữ nguyên sơ đồ mạch hiện tại)
#define CHAN_CAM_BIEN 34
#define CHAN_RELAY 26

// Thông số chu kỳ đọc cảm biến và thử kết nối lại (non-blocking)
const unsigned long TELEMETRY_INTERVAL_MS = 2000;
const unsigned long WIFI_RETRY_INTERVAL_MS = 10000;
const unsigned long MQTT_RETRY_INTERVAL_MS = 5000;

// Ngưỡng hiệu chuẩn tạm để quy đổi ADC sang phần trăm độ ẩm (0-100%)
const int ADC_KHO_TOI_DA = 3600;
const int ADC_UOT_TOI_THIEU = 1200;

// Trạng thái thiết bị hiện tại
bool bomDangChay = false;
String cheDoHienTai = "AUTO";

// Mốc thời gian cho vòng lặp không chặn (non-blocking)
unsigned long lanGuiTelemetryCuoi = 0;
unsigned long lanThuWifiCuoi = 0;
unsigned long lanThuMqttCuoi = 0;

// Tên các topic MQTT được ghép từ tiền tố và mã thiết bị
String topicTelemetry;
String topicStatus;

WiFiClientSecure wifiClientSecure;
PubSubClient mqttClient(wifiClientSecure);

// Đọc trung bình 5 mẫu cảm biến độ ẩm trên GPIO 34 để giảm nhiễu ADC
int docDoAmRaw() {
  long tong = 0;
  const int soMau = 5;
  for (int i = 0; i < soMau; i++) {
    tong += analogRead(CHAN_CAM_BIEN);
    delay(5);
  }
  return static_cast<int>(tong / soMau);
}

// Quy đổi giá trị ADC (cao = khô, thấp = ướt) sang phần trăm 0..100%
int quyDoiPhanTramDoAm(int giaTriRaw) {
  int phanTram = map(giaTriRaw, ADC_KHO_TOI_DA, ADC_UOT_TOI_THIEU, 0, 100);
  if (phanTram < 0) return 0;
  if (phanTram > 100) return 100;
  return phanTram;
}

// Đảm bảo Wi-Fi luôn tự kết nối lại khi mất mạng mà không chặn vòng lặp chính
void duyTriKetNoiWifi() {
  if (WiFi.status() == WL_CONNECTED) {
    return;
  }

  unsigned long hienTai = millis();
  if (hienTai - lanThuWifiCuoi < WIFI_RETRY_INTERVAL_MS) {
    return;
  }

  lanThuWifiCuoi = hienTai;
  Serial.println("[WiFi] Dang ket noi lai Wi-Fi...");
  WiFi.disconnect();
  WiFi.begin(WIFI_SSID, WIFI_PASS);
}

// Kết nối MQTT Broker kèm Last Will (LWT) để tự báo offline khi mất kết nối đột ngột
void duyTriKetNoiMqtt() {
  if (WiFi.status() != WL_CONNECTED) {
    return;
  }
  if (mqttClient.connected()) {
    return;
  }

  unsigned long hienTai = millis();
  if (hienTai - lanThuMqttCuoi < MQTT_RETRY_INTERVAL_MS) {
    return;
  }

  lanThuMqttCuoi = hienTai;
  String clientId = String("esp32-") + DEVICE_ID + "-" + String(random(1000, 9999));

  Serial.print("[MQTT] Dang ket noi broker voi clientId: ");
  Serial.println(clientId);

  // Cấu hình LWT: topic status, QoS 1, retain true, payload "offline"
  bool ketNoiThanhCong = mqttClient.connect(
    clientId.c_str(),
    MQTT_USER,
    MQTT_PASS,
    topicStatus.c_str(),
    1,
    true,
    "offline"
  );

  if (ketNoiThanhCong) {
    Serial.println("[MQTT] Ket noi thanh cong.");
    mqttClient.publish(topicStatus.c_str(), "online", true);
  } else {
    Serial.print("[MQTT] Ket noi that bai, ma loi: ");
    Serial.println(mqttClient.state());
  }
}

// Đọc cảm biến và gửi gói JSON telemetry lên MQTT theo chu kỳ
void guiTelemetryDinhKy() {
  unsigned long hienTai = millis();
  if (hienTai - lanGuiTelemetryCuoi < TELEMETRY_INTERVAL_MS) {
    return;
  }

  lanGuiTelemetryCuoi = hienTai;
  int moistureRaw = docDoAmRaw();
  int moisturePercent = quyDoiPhanTramDoAm(moistureRaw);
  unsigned long uptimeSec = hienTai / 1000;

  Serial.print("[Sensor] Raw: ");
  Serial.print(moistureRaw);
  Serial.print(" | Do am: ");
  Serial.print(moisturePercent);
  Serial.print("% | Bom: ");
  Serial.println(bomDangChay ? "BAT" : "TAT");

  if (!mqttClient.connected()) {
    return;
  }

  JsonDocument doc;
  doc["moistureRaw"] = moistureRaw;
  doc["moisturePercent"] = moisturePercent;
  doc["pumpOn"] = bomDangChay;
  doc["mode"] = cheDoHienTai;
  doc["uptimeSec"] = uptimeSec;

  char buffer[256];
  serializeJson(doc, buffer, sizeof(buffer));
  mqttClient.publish(topicTelemetry.c_str(), buffer, false);
}

// Khởi tạo chân phần cứng, Wi-Fi chế độ station và cấu hình MQTT TLS
void setup() {
  Serial.begin(115200);
  pinMode(CHAN_RELAY, OUTPUT);
  digitalWrite(CHAN_RELAY, LOW);

  topicTelemetry = String(MQTT_TOPIC_PREFIX) + "/" + DEVICE_ID + "/telemetry";
  topicStatus = String(MQTT_TOPIC_PREFIX) + "/" + DEVICE_ID + "/status";

  WiFi.mode(WIFI_STA);
  WiFi.begin(WIFI_SSID, WIFI_PASS);

  // Dùng TLS không kiểm tra chứng chỉ gốc cho môi trường đồ án (HiveMQ Cloud cổng 8883)
  wifiClientSecure.setInsecure();
  mqttClient.setServer(MQTT_HOST, MQTT_PORT);
  mqttClient.setKeepAlive(15);

  Serial.println("[ESP32] Da khoi dong he thong tuoi MQTT (T002).");
}

// Vòng lặp chính chạy hoàn toàn non-blocking
void loop() {
  duyTriKetNoiWifi();
  duyTriKetNoiMqtt();

  if (mqttClient.connected()) {
    mqttClient.loop();
  }

  guiTelemetryDinhKy();
}
