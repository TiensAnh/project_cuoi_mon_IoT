// Hook xử lý gửi lệnh bơm và lưu cấu hình có chống bấm trùng và phản hồi rõ ràng
import { useCallback, useState } from "react";
import type { DeviceConfigPayload, DeviceMode, DeviceState } from "../../../shared/types/device";
import { sendPumpCommand, updateDeviceConfig } from "../api/controlApi";

interface UseDeviceControlOptions {
  deviceId: string;
  onDeviceUpdated: (device: DeviceState) => void;
}

// Hook điều khiển bơm tay, chuyển Auto/Manual và lưu form ngưỡng
export function useDeviceControl({ deviceId, onDeviceUpdated }: UseDeviceControlOptions) {
  const [pumpPending, setPumpPending] = useState<boolean>(false);
  const [modePending, setModePending] = useState<boolean>(false);
  const [savingConfig, setSavingConfig] = useState<boolean>(false);
  const [feedback, setFeedback] = useState<{ type: "success" | "error"; text: string } | null>(null);

  // Gửi lệnh bật hoặc tắt bơm thủ công
  const togglePump = useCallback(
    async (turnOn: boolean) => {
      if (pumpPending) return;
      setPumpPending(true);
      setFeedback(null);

      try {
        const result = await sendPumpCommand(deviceId, turnOn ? "ON" : "OFF");
        setFeedback({
          type: "success",
          text: result.mqttSent
            ? turnOn
              ? "Đã gửi lệnh bật bơm"
              : "Đã gửi lệnh tắt bơm"
            : "Đã ghi nhận lệnh (MQTT chưa kết nối)",
        });
      } catch (error) {
        const message = error instanceof Error ? error.message : "Không gửi được lệnh bơm.";
        setFeedback({ type: "error", text: message });
      } finally {
        setPumpPending(false);
      }
    },
    [deviceId, pumpPending],
  );

  // Chuyển nhanh giữa chế độ AUTO và MANUAL
  const switchMode = useCallback(
    async (nextMode: DeviceMode) => {
      if (modePending) return;
      setModePending(true);
      setFeedback(null);

      try {
        const result = await updateDeviceConfig(deviceId, { mode: nextMode });
        onDeviceUpdated(result.data);
        setFeedback({
          type: "success",
          text: nextMode === "AUTO" ? "Đã chuyển sang Tự động" : "Đã chuyển sang Thủ công",
        });
      } catch (error) {
        const message = error instanceof Error ? error.message : "Không đổi được chế độ tưới.";
        setFeedback({ type: "error", text: message });
      } finally {
        setModePending(false);
      }
    },
    [deviceId, modePending, onDeviceUpdated],
  );

  // Lưu toàn bộ cấu hình ngưỡng và thời gian an toàn từ Tab Cấu hình
  const saveConfig = useCallback(
    async (payload: DeviceConfigPayload): Promise<boolean> => {
      if (savingConfig) return false;
      setSavingConfig(true);
      setFeedback(null);

      try {
        const result = await updateDeviceConfig(deviceId, payload);
        onDeviceUpdated(result.data);
        setFeedback({
          type: "success",
          text: result.mqttSent ? "Đã lưu và đồng bộ cấu hình" : "Đã lưu cấu hình vào hệ thống",
        });
        return true;
      } catch (error) {
        const message = error instanceof Error ? error.message : "Không thể lưu cấu hình.";
        setFeedback({ type: "error", text: message });
        return false;
      } finally {
        setSavingConfig(false);
      }
    },
    [deviceId, onDeviceUpdated, savingConfig],
  );

  return {
    pumpPending,
    modePending,
    savingConfig,
    feedback,
    clearFeedback: () => setFeedback(null),
    togglePump,
    switchMode,
    saveConfig,
  };
}
