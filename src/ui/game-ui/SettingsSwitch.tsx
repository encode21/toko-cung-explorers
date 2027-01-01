export function SettingsSwitch({
  label,
  checked,
  onChange,
}: {
  label: string;
  checked: boolean;
  onChange: () => void;
}) {
  return (
    <div className="settings-row">
      <span>{label}</span>
      <button
        type="button"
        className="settings-switch"
        role="switch"
        aria-label={label}
        aria-checked={checked}
        onClick={onChange}
      >
        <span aria-hidden>{checked ? "On" : "Off"}</span>
        <span className="settings-switch-thumb" aria-hidden />
      </button>
    </div>
  );
}
