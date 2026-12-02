// Firmware ESP32 hệ thống tưới tự động qua MQTT (T003: điều khiển bơm, Auto/Manual, cấu hình flash, an toàn 2 lớp)
// Thư viện cần cài trong Arduino IDE: PubSubClient, ArduinoJson
// Sao chép secrets.h.example thành secrets.h và điền thông tin Wi-Fi + HiveMQ Cloud
#include <ArduinoJson.h>
#include <Preferences.h>
#include <PubSubClient.h>
#include <WiFi.h>
#include <WiFiClientSecure.h>
#include "secrets.h"

// Khai báo chân phần cứng (giữ nguyên sơ đồ mạch hiện tại)
#define CHAN_CAM_BIEN 34
#define CHAN_RELAY 26

// Chu kỳ đọc cảm biến và thử kết nối lại (non-blocking)
const unsigned long TELEMETRY_INTERVAL_MS = 2000;
const unsigned long WIFI_RETRY_INTERVAL_MS = 10000;
const unsigned long MQTT_RETRY_INTERVAL_MS = 5000;

// Ngưỡng hiệu chuẩn ADC để quy đổi sang phần trăm độ ẩm (0-100%)
const int ADC_KHO_TOI_DA = 3600;
const int ADC_UOT_TOI_THIEU = 1200;

// Cấu hình tưới được lưu trong bộ nhớ flash (Preferences)
String cheDoHienTai = "AUTO";
int nguongKho = 2900;
int nguongUot = 1500;
unsigned int thoiGianTuoiToiDaSec = 15;
unsigned int thoiGianNghiSec = 60;

// Trạng thái vận hành của bơm và bộ đếm an toàn
bool bomDangChay = false;
unsigned long thoiDiemBatBomMs = 0;
unsigned long thoiDiemHetNghiMs = 0;
int doAmRawGanNhat = 0;

// Mốc thời gian cho vòng lặp không chặn
unsigned long lanGuiTelemetryCuoi = 0;
unsigned long lanThuWifiCuoi = 0;
unsigned long lanThuMqttCuoi = 0;

// Tên các topic MQTT
String topicTelemetry;
String topicStatus;
String topicEvent;
String topicCmdPump;
String topicCmdConfig;

Preferences preferences;
WiFiClientSecure wifiClientSecure;
PubSubClient mqttClient(wifiClientSecure);

// Đọc cấu hình tưới đã lưu trong flash khi khởi động
void taiCauHinhTuFlash() {
  preferences.begin("irrigation", true);
  cheDoHienTai = preferences.getString("mode", "AUTO");
  nguongKho = preferences.getInt("dry", 2900);
  nguongUot = preferences.getInt("wet", 1500);
  thoiGianTuoiToiDaSec = preferences.getUInt("maxRun", 15);
  thoiGianNghiSec = preferences.getUInt("cooldown", 60);
  preferences.end();

  if (nguongUot >= nguongKho) {
    nguongKho = 2900;
    nguongUot = 1500;
  }
}

// Lưu cấu hình mới vào bộ nhớ flash để không mất khi mất điện
void luuCauHinhVaoFlash() {
  preferences.begin("irrigation", false);
  preferences.putString("mode", cheDoHienTai);
  preferences.putInt("dry", nguongKho);
  preferences.putInt("wet", nguongUot);
  preferences.putUInt("maxRun", thoiGianTuoiToiDaSec);
  preferences.putUInt("cooldown", thoiGianNghiSec);
  preferences.end();
}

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

// Gửi sự kiện bật/tắt bơm hoặc cảnh báo tự ngắt an toàn lên MQTT
void guiSuKienBom(
  const char* eventType,
  const char* triggerSource,
  int durationSec,
  const char* message
) {
  if (!mqttClient.connected()) {
    return;
  }

  JsonDocument doc;
  doc["eventType"] = eventType;
  doc["triggerSource"] = triggerSource;
  doc["moistureRaw"] = doAmRawGanNhat;
  if (durationSec >= 0) {
    doc["durationSec"] = durationSec;
  }
  doc["message"] = message;

  char buffer[320];
  serializeJson(doc, buffer, sizeof(buffer));
  mqttClient.publish(topicEvent.c_str(), buffer, false);
}

// Bật bơm và ghi nhận thời điểm bắt đầu để theo dõi giới hạn an toàn
void batBom(const char* triggerSource, const char* message) {
  if (bomDangChay) {
    return;
  }
  digitalWrite(CHAN_RELAY, HIGH);
  bomDangChay = true;
  thoiDiemBatBomMs = millis();
  Serial.println("[Pump] Da BAT bom.");
  guiSuKienBom("pump_on", triggerSource, 0, message);
}

// Tắt bơm và gửi sự kiện kèm thời lượng đã chạy
void tatBom(const char* eventType, const char* triggerSource, const char* message) {
  if (!bomDangChay) {
    return;
  }
  unsigned long daChaySec = (millis() - thoiDiemBatBomMs) / 1000;
  digitalWrite(CHAN_RELAY, LOW);
  bomDangChay = false;
  Serial.println("[Pump] Da TAT bom.");
  guiSuKienBom(eventType, triggerSource, static_cast<int>(daChaySec), message);
}

// Kiểm tra giới hạn thời gian bơm chạy liên tục ở cả chế độ AUTO và MANUAL
void kiemTraAnToanBom() {
  if (!bomDangChay) {
    return;
  }

  unsigned long daChayMs = millis() - thoiDiemBatBomMs;
  unsigned long gioiHanMs = static_cast<unsigned long>(thoiGianTuoiToiDaSec) * 1000UL;

  if (daChayMs >= gioiHanMs) {
    thoiDiemHetNghiMs = millis() + static_cast<unsigned long>(thoiGianNghiSec) * 1000UL;
    Serial.println("[Safety] Qua thoi gian toi da -> tu dong ngat bom va kich hoat cooldown.");
    tatBom(
      "safety_cutoff",
      "safety_timeout",
      "Bơm tự ngắt do đạt giới hạn thời gian chạy liên tục"
    );
  }
}

// Xử lý logic tưới tự động theo 2 ngưỡng khô/ướt khi đang ở chế độ AUTO
void xuLyTuoiTuDong(int moistureRaw) {
  if (cheDoHienTai != "AUTO") {
    return;
  }

  // Không tự bật lại bơm nếu đang trong thời gian nghỉ an toàn sau khi ngắt
  bool dangTrongCooldown = (thoiDiemHetNghiMs > 0) && (static_cast<long>(millis() - thoiDiemHetNghiMs) < 0);

  if (!bomDangChay && !dangTrongCooldown && moistureRaw >= nguongKho) {
    batBom("auto", "Đất khô vượt ngưỡng, tự động bật bơm");
  } else if (bomDangChay && moistureRaw <= nguongUot) {
    tatBom("pump_off", "auto", "Đất đạt độ ẩm mong muốn, tự động tắt bơm");
  }
}

// Xử lý bản tin điều khiển gửi từ Backend qua MQTT (cmd/pump và cmd/config)
void xuLyTinNhanMqtt(char* topic, byte* payload, unsigned int length) {
  String topicStr(topic);
  String payloadStr;
  payloadStr.reserve(length + 1);
  for (unsigned int i = 0; i < length; i++) {
    payloadStr += static_cast<char>(payload[i]);
  }

  JsonDocument doc;
  DeserializationError err = deserializeJson(doc, payloadStr);
  if (err) {
    Serial.println("[MQTT] Bo qua payload JSON loi.");
    return;
  }

  // Xử lý lệnh bật/tắt bơm thủ công
  if (topicStr == topicCmdPump) {
    const char* action = doc["action"] | "";
    if (strcmp(action, "ON") == 0) {
      batBom("manual", "Bật bơm thủ công từ Web Dashboard");
    } else if (strcmp(action, "OFF") == 0) {
      tatBom("pump_off", "manual", "Tắt bơm thủ công từ Web Dashboard");
    }
    return;
  }

  // Xử lý cập nhật cấu hình chế độ và ngưỡng từ xa
  if (topicStr == topicCmdConfig) {
    String modeMoi = doc["mode"] | cheDoHienTai;
    int dryMoi = doc["dryThreshold"] | nguongKho;
    int wetMoi = doc["wetThreshold"] | nguongUot;
    unsigned int maxRunMoi = doc["maxRunSec"] | thoiGianTuoiToiDaSec;
    unsigned int cooldownMoi = doc["cooldownSec"] | thoiGianNghiSec;

    if ((modeMoi == "AUTO" || modeMoi == "MANUAL") && wetMoi < dryMoi && maxRunMoi >= 3 && cooldownMoi >= 5) {
      cheDoHienTai = modeMoi;
      nguongKho = dryMoi;
      nguongUot = wetMoi;
      thoiGianTuoiToiDaSec = maxRunMoi;
      thoiGianNghiSec = cooldownMoi;
      luuCauHinhVaoFlash();
      Serial.println("[Config] Da cap nhat va luu cau hinh moi vao flash.");
    }
  }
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

// Kết nối MQTT Broker kèm Last Will (LWT) và đăng ký các topic điều khiển
void duyTriKetNoiMqtt() {
  if (WiFi.status() != WL_CONNECTED || mqttClient.connected()) {
    return;
  }

  unsigned long hienTai = millis();
  if (hienTai - lanThuMqttCuoi < MQTT_RETRY_INTERVAL_MS) {
    return;
  }

  lanThuMqttCuoi = hienTai;
  String clientId = String("esp32-") + DEVICE_ID + "-" + String(random(1000, 9999));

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
    mqttClient.subscribe(topicCmdPump.c_str(), 1);
    mqttClient.subscribe(topicCmdConfig.c_str(), 1);
  } else {
    Serial.print("[MQTT] Ket noi that bai, ma loi: ");
    Serial.println(mqttClient.state());
  }
}

// Đọc cảm biến, chạy logic tự động cục bộ và gửi gói JSON telemetry lên MQTT
void docCamBienVaGuiTelemetry() {
  unsigned long hienTai = millis();
  if (hienTai - lanGuiTelemetryCuoi < TELEMETRY_INTERVAL_MS) {
    return;
  }

  lanGuiTelemetryCuoi = hienTai;
  doAmRawGanNhat = docDoAmRaw();
  int moisturePercent = quyDoiPhanTramDoAm(doAmRawGanNhat);

  // Logic tưới tự động vẫn chạy ngay cả khi mất Wi-Fi/MQTT
  xuLyTuoiTuDong(doAmRawGanNhat);

  if (!mqttClient.connected()) {
    return;
  }

  JsonDocument doc;
  doc["moistureRaw"] = doAmRawGanNhat;
  doc["moisturePercent"] = moisturePercent;
  doc["pumpOn"] = bomDangChay;
  doc["mode"] = cheDoHienTai;
  doc["uptimeSec"] = hienTai / 1000;

  char buffer[256];
  serializeJson(doc, buffer, sizeof(buffer));
  mqttClient.publish(topicTelemetry.c_str(), buffer, false);
}

// Khởi tạo phần cứng, đọc cấu hình từ flash, mở Wi-Fi và cấu hình MQTT TLS
void setup() {
  Serial.begin(115200);
  pinMode(CHAN_RELAY, OUTPUT);
  digitalWrite(CHAN_RELAY, LOW);

  taiCauHinhTuFlash();

  topicTelemetry = String(MQTT_TOPIC_PREFIX) + "/" + DEVICE_ID + "/telemetry";
  topicStatus = String(MQTT_TOPIC_PREFIX) + "/" + DEVICE_ID + "/status";
  topicEvent = String(MQTT_TOPIC_PREFIX) + "/" + DEVICE_ID + "/event";
  topicCmdPump = String(MQTT_TOPIC_PREFIX) + "/" + DEVICE_ID + "/cmd/pump";
  topicCmdConfig = String(MQTT_TOPIC_PREFIX) + "/" + DEVICE_ID + "/cmd/config";

  WiFi.mode(WIFI_STA);
  WiFi.begin(WIFI_SSID, WIFI_PASS);

  wifiClientSecure.setInsecure();
  mqttClient.setServer(MQTT_HOST, MQTT_PORT);
  mqttClient.setKeepAlive(15);
  mqttClient.setCallback(xuLyTinNhanMqtt);

  Serial.println("[ESP32] Da khoi dong he thong tuoi MQTT (T003).");
}

// Vòng lặp chính non-blocking: ưu tiên kiểm tra an toàn bơm liên tục
void loop() {
  kiemTraAnToanBom();
  duyTriKetNoiWifi();
  duyTriKetNoiMqtt();

  if (mqttClient.connected()) {
    mqttClient.loop();
  }

  docCamBienVaGuiTelemetry();
}
