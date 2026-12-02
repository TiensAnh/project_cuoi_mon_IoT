// Nút Toggle rãnh xám nhạt #F2F1EE và nút tròn phát sáng cam #FFAE52 khi bật
interface ToggleSwitchProps {
  checked: boolean;
  onChange?: (nextValue: boolean) => void;
  disabled?: boolean;
  ariaLabel: string;
}

// Công tắc gạt tái sử dụng cho trạng thái bơm và chế độ tưới
export function ToggleSwitch({
  checked,
  onChange,
  disabled = false,
  ariaLabel,
}: ToggleSwitchProps) {
  const handleClick = () => {
    if (disabled || !onChange) {
      return;
    }
    onChange(!checked);
  };

  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={ariaLabel}
      disabled={disabled}
      onClick={handleClick}
      className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full bg-[#F2F1EE] p-0.5 transition-[background-color,opacity,transform] duration-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#FFAE52] ${
        disabled ? "opacity-75" : "hover:bg-[#E7E5DE] active:scale-95"
      }`}
    >
      <span
        className={`h-5 w-5 rounded-full transition-transform duration-200 ${
          checked
            ? "translate-x-5 toggle-thumb-on"
            : "translate-x-0 bg-white shadow-[0_2px_6px_rgba(0,0,0,0.08)]"
        }`}
      />
    </button>
  );
}
