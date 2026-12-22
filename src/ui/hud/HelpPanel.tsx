import { useMobility } from "@/game/mobility/store";
import { vehicleFor } from "@/game/vehicles/model";
import { useTouchControls } from "@/hooks/use-touch";
import { connectionId } from "@/net/channel-store";
import { PhoneAppArtwork } from "./PhoneAppArtwork";
import "./help-panel.css";

/** Control guide — warm Play Together panel (Panduan). */
export function HelpPanel() {
  const touch = useTouchControls();
  const riding = useMobility((s) => !!vehicleFor(s.vehicles ?? [], connectionId));
  const walk = {
    title: "Jalan kaki",
    rows: touch
      ? [
          { title: "Analog kiri", detail: "Jalan maju, mundur, kiri, dan kanan" },
          {
            title: "Geser kanan layar",
            detail: "Putar kamera; bisa bersamaan dengan analog",
          },
          { title: "Tombol tangan", detail: "Interaksi lewat panel konteks" },
        ]
      : [
          { title: "Klik kanan + geser", detail: "Jalan dan putar arah sekaligus" },
          { title: "WASD · Shift", detail: "Jalan dan lari" },
          { title: "Q / E", detail: "Putar kamera" },
          { title: "F · Esc", detail: "Interaksi dan tutup panel" },
          { title: "M", detail: "Buka Peta Dunia" },
          { title: "Enter", detail: "Mulai mengetik pesan. Tekan lagi untuk mengirim." },
        ],
  };
  const drive = {
    title: "Berkendara",
    rows: touch
      ? [
          { title: "Setir", detail: "Pilih Setir, Analog, atau Kiri-kanan untuk belok." },
          {
            title: "Gas dan Rem",
            detail: "Tekan Gas untuk maju. Tahan Rem saat berhenti untuk mundur.",
          },
          {
            title: "Ikon kamera",
            detail: "Ganti ke pandangan pengemudi atau kembali ke luar. Geser layar untuk menoleh.",
          },
          { title: "Kunci mobil", detail: "Ketuk untuk menyalakan atau mematikan mesin." },
          { title: "Ikon pengeras suara", detail: "Klakson" },
          { title: "Ikon mikrofon", detail: "Tahan untuk bicara ke teman satu kendaraan" },
          { title: "Ikon api", detail: "NOS, khusus mobil Sport" },
        ]
      : [
          { title: "W A S D", detail: "Gas, mundur, dan belok. Tombol panah juga bisa." },
          { title: "Spasi", detail: "Rem" },
          { title: "V", detail: "Ganti ke pandangan pengemudi atau kembali ke luar" },
          { title: "Klik kanan + geser", detail: "Menoleh dari pandangan pengemudi" },
          { title: "K", detail: "Nyalakan atau matikan mesin mobil" },
          { title: "Shift", detail: "NOS, khusus mobil Sport" },
          { title: "H", detail: "Klakson" },
          { title: "T", detail: "Tahan untuk bicara ke teman satu kendaraan" },
          { title: "F", detail: "Turun dari kendaraan" },
        ],
  };

  return (
    <div className="help-panel" data-help-panel>
      <div className="help-panel-intro">
        <span className="help-panel-badge" aria-hidden="true">
          <PhoneAppArtwork kind="help" />
        </span>
        <div>
          <span>Panduan kontrol</span>
          <strong>{touch ? "Layar sentuh" : "Keyboard & mouse"}</strong>
          <small>Ikuti input yang aktif di perangkatmu</small>
        </div>
      </div>
      <div className="help-panel-list">
        {(riding ? [drive, walk] : [walk, drive]).map((group) => (
          <section key={group.title}>
            <h3>{group.title}</h3>
            <ul aria-label={`Kontrol ${group.title.toLowerCase()}`}>
              {group.rows.map((row) => (
                <li key={row.title} className="help-panel-item">
                  <span className="help-panel-key">{row.title}</span>
                  <p>{row.detail}</p>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
    </div>
  );
}
