// Quản lý kết nối MQTT Broker và cung cấp hàm publish/subscribe dùng chung
import mqtt, { type MqttClient } from "mqtt";
import type { AppEnv } from "../config/env.js";

// Trạng thái kết nối MQTT hiện tại
export type MqttConnectionState = "not_configured" | "connecting" | "connected" | "disconnected";

// Thông tin tóm tắt kết nối MQTT (không chứa mật khẩu)
export interface MqttStatusSummary {
  state: MqttConnectionState;
  brokerConfigured: boolean;
  topicPrefix: string;
  lastError: string | null;
}

// Lớp bao bọc MQTT client để backend dễ dùng và dễ kiểm tra trạng thái
export class MqttBridge {
  private client: MqttClient | null = null;
  private state: MqttConnectionState = "not_configured";
  private lastError: string | null = null;
  private readonly topicPrefix: string;
  private readonly brokerConfigured: boolean;

  constructor(private readonly env: AppEnv) {
    this.topicPrefix = env.mqttTopicPrefix;
    this.brokerConfigured = env.mqttUrl.length > 0;
  }

  // Khởi tạo kết nối tới MQTT Broker nếu đã cấu hình MQTT_URL
  connect(): void {
    if (!this.brokerConfigured) {
      this.state = "not_configured";
      console.warn("[MQTT] Chưa cấu hình MQTT_URL trong .env, bỏ qua kết nối broker.");
      return;
    }

    this.state = "connecting";
    const clientId = `irrigation-be-${Math.random().toString(16).slice(2, 10)}`;

    this.client = mqtt.connect(this.env.mqttUrl, {
      clientId,
      username: this.env.mqttUsername || undefined,
      password: this.env.mqttPassword || undefined,
      clean: true,
      reconnectPeriod: 5000,
      connectTimeout: 10000,
    });

    // Cập nhật trạng thái khi kết nối thành công
    this.client.on("connect", () => {
      this.state = "connected";
      this.lastError = null;
      console.log("[MQTT] Đã kết nối tới broker.");
    });

    // Cập nhật trạng thái khi mất kết nối tạm thời
    this.client.on("reconnect", () => {
      this.state = "connecting";
      console.log("[MQTT] Đang thử kết nối lại tới broker...");
    });

    this.client.on("close", () => {
      if (this.state === "connected") {
        this.state = "disconnected";
      }
    });

    // Ghi nhận lỗi kết nối nhưng không in thông tin nhạy cảm
    this.client.on("error", (error) => {
      this.state = "disconnected";
      this.lastError = error.message;
      console.error("[MQTT] Lỗi kết nối:", error.message);
    });
  }

  // Lấy thông tin trạng thái MQTT để trả cho API /health và Socket.IO
  getStatus(): MqttStatusSummary {
    return {
      state: this.state,
      brokerConfigured: this.brokerConfigured,
      topicPrefix: this.topicPrefix,
      lastError: this.lastError,
    };
  }

  // Đóng kết nối MQTT gọn gàng khi tắt server
  disconnect(): void {
    if (this.client) {
      this.client.end(true);
      this.client = null;
    }
  }
}
