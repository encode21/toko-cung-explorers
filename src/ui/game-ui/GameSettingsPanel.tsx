import { useRef, useState } from "react";
import { useAudioSettings } from "@/game/audio/audio-manager";
import { useMusic } from "@/game/audio/music-store";
import { useProfile } from "@/identity/profile-store";
import { sharedAvatarModel } from "@/net/avatar-model";
import { useNet } from "@/net/net-store";
import { connectionId } from "@/net/channel-store";
import { useBlade } from "@/game/arena/blade";
import { AUTO_FPS, LOW_POWER } from "@/game/engine/quality";
import { useGameSettings, type GraphicsQuality } from "@/state/game-settings";
import { localAvatarOptions, selectLocalAvatar, useLocalAvatar } from "@/state/local-avatar";
import { useTouchControls } from "@/hooks/use-touch";
import { useHud } from "@/state/hud-store";
import { FullscreenController } from "./FullscreenController";
import { DrivingSettings } from "./DrivingSettings";
import { useAccount } from "@/auth/useSession";
import { disablePush, enablePush, pushEnabled, pushSupported } from "@/lib/push";
import "./game-settings.css";

const QUALITY_OPTIONS: { value: GraphicsQuality; label: string }[] = [
  { value: "AUTO", label: "Otomatis" },
  { value: "LOW", label: "Rendah" },
  { value: "MEDIUM", label: "Sedang" },
  { value: "HIGH", label: "Tinggi" },
];
const UI_SIZE_OPTIONS = [
  { value: "compact", label: "Ringkas" },
  { value: "comfortable", label: "Nyaman" },
] as const;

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

function VolumeSlider({
  label,
  value,
  onChange,
}: {
  label: string;
  value: number;
  onChange: (value: number) => void;
}) {
  const percent = Math.round(value * 100);
  return (
    <label className="settings-slider">
      <span className="settings-slider-label">
        <span>{label}</span>
        <span>{percent}%</span>
      </span>
      <input
        type="range"
        aria-label={label}
        min={0}
        max={100}
        step={1}
        value={percent}
        onChange={(event) => onChange(Number(event.target.value) / 100)}
      />
    </label>
  );
}

/** Bencana, Top 10 mingguan, pengingat login harian. Hidden for guests and browsers without push. */
function PushSettings() {
  const guest = useAccount((s) => s.user?.guest);
  const [on, setOn] = useState(() => pushEnabled());
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState<string | null>(null);
  if (guest || !pushSupported()) return null;
  const toggle = async () => {
    setBusy(true);
    setStatus(null);
    try {
      if (on) {
        await disablePush();
        setOn(false);
      } else if (await enablePush()) setOn(true);
      else setStatus("Izin notifikasi ditolak. Aktifkan lewat pengaturan browser atau HP.");
    } catch (e) {
      setStatus(e instanceof Error ? e.message : "Gagal mengaktifkan notifikasi.");
    } finally {
      setBusy(false);
    }
  };
  return (
    <>
      <div className="settings-divider" />
      <div aria-busy={busy}>
        <SettingsSwitch label="Notifikasi" checked={on} onChange={() => !busy && void toggle()} />
      </div>
      <p className="settings-note">
        Kabar bencana warung, Top 10 mingguan, dan pengingat login harian.
      </p>
      {status && (
        <p className="settings-status" role="status">
          {status}
        </p>
      )}
    </>
  );
}

function SoundSettings() {
  const audio = useAudioSettings();
  const { bgmVolume, sfxVolume, setBgmVolume, setSfxVolume, ensureStarted } = useMusic();
  const previousBgm = useRef(bgmVolume || 0.7);
  const previousSfx = useRef(sfxVolume || 0.85);
  const updateBgmVolume = (value: number) => {
    if (value > 0) previousBgm.current = value;
    setBgmVolume(value);
  };
  const updateSfxVolume = (value: number) => {
    if (value > 0) previousSfx.current = value;
    setSfxVolume(value);
    if (value > 0 && !audio.muted) void ensureStarted();
  };
  const toggleBgm = () => {
    if (bgmVolume > 0) previousBgm.current = bgmVolume;
    setBgmVolume(bgmVolume > 0 ? 0 : previousBgm.current);
  };
  const toggleSfx = () => {
    if (sfxVolume > 0) previousSfx.current = sfxVolume;
    setSfxVolume(sfxVolume > 0 ? 0 : previousSfx.current);
    if (!audio.muted && sfxVolume === 0) void ensureStarted();
  };
  const setVolume = (category: "master" | "ambience" | "vehicle", value: number) => {
    audio.setVolume(category, value);
    if (value > 0 && !audio.muted) void ensureStarted();
  };
  return (
    <section className="settings-card" data-settings-audio aria-label="Suara & musik">
      <h3 className="settings-card-title">Suara & musik</h3>
      <SettingsSwitch
        label="Semua suara"
        checked={!audio.muted}
        onChange={() => {
          audio.toggleMuted();
          if (audio.muted) void ensureStarted();
        }}
      />
      <SettingsSwitch label="BGM" checked={bgmVolume > 0} onChange={toggleBgm} />
      <SettingsSwitch label="Efek suara" checked={sfxVolume > 0} onChange={toggleSfx} />
      <div className="settings-divider" />
      <div className="settings-volume-list">
        <VolumeSlider
          label="Volume utama"
          value={audio.master}
          onChange={(value) => setVolume("master", value)}
        />
      </div>
      <details className="settings-audio-details">
        <summary>Volume lanjutan</summary>
        <div className="settings-volume-list">
          <VolumeSlider label="Musik (BGM)" value={bgmVolume} onChange={updateBgmVolume} />
          <VolumeSlider label="Efek (SFX)" value={sfxVolume} onChange={updateSfxVolume} />
          <VolumeSlider
            label="Suasana dunia"
            value={audio.ambience}
            onChange={(value) => setVolume("ambience", value)}
          />
          <VolumeSlider
            label="Kendaraan"
            value={audio.vehicle}
            onChange={(value) => setVolume("vehicle", value)}
          />
        </div>
      </details>
    </section>
  );
}

function AvatarSettings({ arena }: { arena: boolean }) {
  const selected = useLocalAvatar();
  const active = arena ? (sharedAvatarModel(selected) ?? null) : selected;
  return (
    <section className="settings-card" aria-label="Karakter pemain">
      <h3 className="settings-card-title">Karakter pemain</h3>
      <div className="settings-quality settings-avatar" role="group" aria-label="Pilih karakter">
        {localAvatarOptions
          .filter(([value]) => !arena || sharedAvatarModel(value) || value === null)
          .map(([value, label]) => (
            <button
              key={label}
              type="button"
              aria-pressed={active === value}
              onClick={() => selectLocalAvatar(value)}
            >
              {active === value && <span aria-hidden>✓ </span>}
              {label}
            </button>
          ))}
      </div>
      <p className="settings-note">
        Pilihan tersimpan di perangkat ini dan terlihat di World, FPS, dan Dungeon. Atur usia dan
        bentuk tubuh di Penampilan → Tubuh. Pada Aether dan Oguri Cap, pilihan Pria atau Perempuan
        juga mengganti karakter.
      </p>
    </section>
  );
}

/** `arena` leaves out driving and the links to World panels, which cannot open there. */
export function GameSettingsPanel({ arena }: { arena?: boolean }) {
  const settings = useGameSettings();
  const touch = useTouchControls();
  const profile = useProfile((state) => state.profile);
  const bladeTier = useNet((s) => s.roster.find((p) => p.id === connectionId)?.kalderaTier);
  const { worn, toggle } = useBlade();
  const setSheet = useHud((state) => state.setSheet);
  const [copyStatus, setCopyStatus] = useState("");
  const [confirmHigh, setConfirmHigh] = useState(false);
  const copyId = async () => {
    if (!profile?.id) return;
    try {
      await navigator.clipboard.writeText(profile.id);
      setCopyStatus("ID pemain berhasil disalin.");
    } catch {
      setCopyStatus("Belum bisa menyalin. Pilih dan salin ID secara manual.");
    }
  };
  return (
    <div className="game-settings-layout" data-game-settings>
      <div className="game-settings-column">
        <AvatarSettings arena={!!arena} />
        <SoundSettings />
        <section className="settings-card" aria-label="Tampilan game">
          <h3 className="settings-card-title">Tampilan game</h3>
          <p className="settings-note">Kualitas grafis</p>
          <div className="settings-quality" role="group" aria-label="Kualitas grafis">
            {QUALITY_OPTIONS.map(({ value, label }) => (
              <button
                key={value}
                type="button"
                aria-pressed={settings.graphics === value}
                onClick={() =>
                  // Weak devices (Auto → Rendah) must opt in before the heaviest tier.
                  value === "HIGH" && LOW_POWER && settings.graphics !== "HIGH"
                    ? setConfirmHigh(true)
                    : (setConfirmHigh(false), settings.update({ graphics: value }))
                }
              >
                {label}
              </button>
            ))}
          </div>
          {confirmHigh && (
            <div role="alertdialog" aria-label="Konfirmasi grafis tinggi" className="settings-card">
              <p className="settings-note">
                Perangkat ini disarankan memakai Otomatis. Grafis Tinggi bisa membuat game berat,
                patah-patah, HP cepat panas, dan baterai lebih boros. Tetap pakai Tinggi?
              </p>
              <div className="settings-quality">
                <button type="button" onClick={() => setConfirmHigh(false)}>
                  Batal
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setConfirmHigh(false);
                    settings.update({ graphics: "HIGH" });
                  }}
                >
                  Tetap Tinggi
                </button>
              </div>
            </div>
          )}
          <p className="settings-note">Otomatis menyesuaikan resolusi dan bayangan.</p>
          <p className="settings-note">Target FPS</p>
          <div className="settings-quality" role="group" aria-label="Target FPS">
            {(["AUTO", 30, 45, 60] as const).map((value) => (
              <button
                key={value}
                type="button"
                aria-pressed={settings.frameRate === value}
                onClick={() => settings.update({ frameRate: value })}
              >
                {value === "AUTO" ? "Otomatis" : value}
              </button>
            ))}
          </div>
          <p className="settings-note">
            Otomatis menargetkan {AUTO_FPS} FPS di perangkat ini. Pilih 30 untuk hemat baterai.
          </p>
          <div className="settings-divider" />
          <p className="settings-note">Tampilan HUD</p>
          <div className="settings-quality settings-ui-size" role="group" aria-label="Tampilan HUD">
            {(["modern", "classic"] as const).map((style) => (
              <button
                key={style}
                type="button"
                aria-pressed={settings.hudStyle === style}
                onClick={() => settings.update({ hudStyle: style })}
              >
                {style === "modern" ? "HUD Baru" : "HUD Lama"}
              </button>
            ))}
          </div>
          <p className="settings-note">
            {settings.hudStyle === "modern"
              ? "Minimap muncul saat berkendara atau melacak tujuan. Buka Peta lewat Handphone."
              : "Menu di sisi layar dan minimap di kanan atas saat menjelajah."}
          </p>
          <div className="settings-divider" />
          <p className="settings-note">Ukuran UI</p>
          <div className="settings-quality settings-ui-size" role="group" aria-label="Ukuran UI">
            {UI_SIZE_OPTIONS.map(({ value, label }) => (
              <button
                key={value}
                type="button"
                aria-pressed={settings.uiSize === value}
                onClick={() => settings.update({ uiSize: value })}
              >
                {label}
              </button>
            ))}
          </div>
          <div className="settings-fullscreen">
            <FullscreenController />
          </div>
        </section>
      </div>
      <div className="game-settings-column">
        {!arena && <DrivingSettings />}
        <section className="settings-card" aria-label="Pemain">
          <h3 className="settings-card-title">Pemain</h3>
          <div className="settings-copy-row">
            <span>ID</span>
            <code className="settings-account-id">{profile?.id || "Belum tersedia"}</code>
            <button
              type="button"
              className="settings-action"
              aria-label="Salin ID pemain"
              disabled={!profile?.id}
              onClick={() => void copyId()}
            >
              Salin
            </button>
          </div>
          {copyStatus && (
            <p className="settings-status" role="status">
              {copyStatus}
            </p>
          )}
          <div className="settings-divider" />
          <div className="settings-shortcuts">
            {!arena && (
              <>
                <button
                  type="button"
                  className="settings-action"
                  onClick={() => setSheet("profile")}
                >
                  Profil karakter
                </button>
                <button type="button" className="settings-action" onClick={() => setSheet("help")}>
                  Panduan kontrol
                </button>
              </>
            )}
            <a className="settings-action" href="/kredit" target="_blank" rel="noopener noreferrer">
              Kredit aset
            </a>
          </div>
          <PushSettings />
        </section>
        <section className="settings-card" aria-label="Kontrol permainan">
          <h3 className="settings-card-title">Kontrol permainan</h3>
          <label className="settings-slider">
            <span className="settings-slider-label">
              <span>Sensitivitas kamera</span>
              <span>{settings.cameraSensitivity.toFixed(1)}×</span>
            </span>
            <input
              aria-label="Sensitivitas kamera"
              type="range"
              min="0.4"
              max="2"
              step="0.1"
              value={settings.cameraSensitivity}
              onChange={(event) => settings.update({ cameraSensitivity: +event.target.value })}
            />
          </label>
          <label className="settings-slider">
            <span className="settings-slider-label">
              <span>Sensitivitas bidik</span>
              <span>{settings.aimSensitivity.toFixed(1)}×</span>
            </span>
            <input
              aria-label="Sensitivitas bidik"
              type="range"
              min="0.4"
              max="2"
              step="0.1"
              value={settings.aimSensitivity}
              onChange={(event) => settings.update({ aimSensitivity: +event.target.value })}
            />
          </label>
          <label className="settings-slider">
            <span className="settings-slider-label">
              <span>Sensitivitas analog</span>
              <span>{settings.joystickSensitivity.toFixed(1)}×</span>
            </span>
            <input
              aria-label="Sensitivitas analog"
              type="range"
              min="0.5"
              max="1.5"
              step="0.1"
              value={settings.joystickSensitivity}
              onChange={(event) => settings.update({ joystickSensitivity: +event.target.value })}
            />
          </label>
          <div className="settings-divider" />
          <SettingsSwitch
            label="Tampilkan kartu tujuan dan pemandu"
            checked={settings.showQuest}
            onChange={() => settings.update({ showQuest: !settings.showQuest })}
          />
          <SettingsSwitch
            label="Efek Celestial Dragon pemain lain"
            checked={settings.showOtherPetVfx}
            onChange={() => settings.update({ showOtherPetVfx: !settings.showOtherPetVfx })}
          />
          {profile && (!!bladeTier || !worn) && (
            <SettingsSwitch label="Tampilkan Pedang Kaldera" checked={worn} onChange={toggle} />
          )}
          {!touch && (
            <SettingsSwitch
              label="Petunjuk berkendara (F, V, F1)"
              checked={settings.showDrivingShortcuts}
              onChange={() =>
                settings.update({ showDrivingShortcuts: !settings.showDrivingShortcuts })
              }
            />
          )}
          <SettingsSwitch
            label="Diagnostik performa"
            checked={settings.diagnostics}
            onChange={() => settings.update({ diagnostics: !settings.diagnostics })}
          />
        </section>
        {!arena && (
          <button
            type="button"
            className="settings-action settings-action-secondary"
            onClick={() => setSheet("phone")}
          >
            Kembali ke handphone
          </button>
        )}
      </div>
    </div>
  );
}
