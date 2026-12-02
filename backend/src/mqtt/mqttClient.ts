// Quản lý kết nối MQTT Broker và cung cấp hàm subscribe/publish dùng chung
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

// Hàm callback xử lý mỗi khi nhận được bản tin từ MQTT Broker
export type MqttMessageHandler = (topic: string, payloadText: string) => void;

// Lớp bao bọc MQTT client để backend dễ dùng và dễ kiểm tra trạng thái
export class MqttBridge {
  private client: MqttClient | null = null;
  private state: MqttConnectionState = "not_configured";
  private lastError: string | null = null;
  private readonly topicPrefix: string;
  private readonly brokerConfigured: boolean;
  private readonly subscribedTopics = new Set<string>();
  private readonly messageHandlers: MqttMessageHandler[] = [];

  constructor(private readonly env: AppEnv) {
    this.topicPrefix = env.mqttTopicPrefix;
    this.brokerConfigured = env.mqttUrl.length > 0;
  }

  // Đăng ký topic cần lắng nghe (tự động subscribe lại mỗi khi reconnect)
  subscribe(topic: string): void {
    this.subscribedTopics.add(topic);
    if (this.client && this.state === "connected") {
      this.client.subscribe(topic, { qos: 1 }, (err) => {
        if (err) {
          console.error(`[MQTT] Không thể subscribe topic ${topic}:`, err.message);
        }
      });
    }
  }

  // Đăng ký callback xử lý tin nhắn MQTT đến
  onMessage(handler: MqttMessageHandler): void {
    this.messageHandlers.push(handler);
  }

  // Gửi bản tin lên MQTT Broker
  publish(topic: string, payload: string, retain = false): boolean {
    if (!this.client || this.state !== "connected") {
      return false;
    }

    this.client.publish(topic, payload, { qos: 1, retain }, (err) => {
      if (err) {
        console.error(`[MQTT] Lỗi publish topic ${topic}:`, err.message);
      }
    });
    return true;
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

    // Cập nhật trạng thái và subscribe toàn bộ topic đã đăng ký khi kết nối thành công
    this.client.on("connect", () => {
      this.state = "connected";
      this.lastError = null;
      console.log("[MQTT] Đã kết nối tới broker.");

      for (const topic of this.subscribedTopics) {
        this.client?.subscribe(topic, { qos: 1 }, (err) => {
          if (err) {
            console.error(`[MQTT] Lỗi subscribe ${topic}:`, err.message);
          } else {
            console.log(`[MQTT] Đã subscribe: ${topic}`);
          }
        });
      }
    });

    // Chuyển tiếp bản tin nhận được tới các handler đã đăng ký
    this.client.on("message", (topic, payloadBuffer) => {
      const payloadText = payloadBuffer.toString("utf-8");
      for (const handler of this.messageHandlers) {
        try {
          handler(topic, payloadText);
        } catch (error) {
          console.error("[MQTT] Lỗi trong handler xử lý tin nhắn:", error);
        }
      }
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
