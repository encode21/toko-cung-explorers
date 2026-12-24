import { useEffect, useRef, useState } from "react";
import {
  Download,
  Gift,
  House,
  Mic,
  MicOff,
  RotateCcw,
  Square,
  SwitchCamera,
  Video,
  X,
} from "lucide-react";
import { GameButton, GameIconButton, GameModal } from "@/ui/game-ui/GamePanel";
import { useHud } from "@/state/hud-store";
import { usePhoto } from "@/game/photo/photo-store";
import { ALBUM_LIMIT, keepPhoto, photoPlace } from "@/game/photo/album";
import { useProfile } from "@/identity/profile-store";
import { useGame } from "@/state/game-store";
import { cancelVideo, startVideo, stopVideo } from "@/game/photo/video";
import { christmasSeason } from "@/game/share/christmas-card";
import { ChristmasCard } from "./ChristmasCard";
import { PhotoWalk } from "./PhotoWalk";
import "./photo-camera.css";

function RecordingTime() {
  const [seconds, setSeconds] = useState(0);
  useEffect(() => {
    const start = performance.now();
    const timer = window.setInterval(
      () => setSeconds(Math.floor((performance.now() - start) / 1000)),
      500,
    );
    return () => window.clearInterval(timer);
  }, []);
  return (
    <span className="photo-duration">
      {Math.floor(seconds / 60)}:{String(seconds % 60).padStart(2, "0")}
    </span>
  );
}

export function PhotoCameraPanel({ passenger = false }: { passenger?: boolean } = {}) {
  const photo = usePhoto();
  const drag = useRef<{ id: number; x: number; y: number } | null>(null);
  const [saveError, setSaveError] = useState(false);
  const [album, setAlbum] = useState<"kept" | "full" | null>(null);
  const kept = useRef<string | null>(null);
  const [mic, setMic] = useState(false);
  const video = photo.format !== "png";
  const recording = photo.recorder === "recording";
  const pending = photo.recorder === "starting" || photo.recorder === "stopping";
  useEffect(() => {
    usePhoto.getState().reset();
    const hide = () => {
      if (!document.hidden) return;
      if (usePhoto.getState().recorder === "starting") cancelVideo();
      else stopVideo();
    };
    document.addEventListener("visibilitychange", hide);
    return () => {
      document.removeEventListener("visibilitychange", hide);
      cancelVideo();
      usePhoto.getState().reset();
      usePhoto.setState({ card: false });
    };
  }, []);
  if (photo.card && photo.preview && !video)
    return (
      <ChristmasCard photo={photo.preview} onClose={() => usePhoto.setState({ card: false })} />
    );
  let hint = passenger
    ? "Geser bingkai untuk mengatur sudut kamera"
    : "Joystick atau WASD untuk jalan · Geser bingkai untuk membidik";
  if (photo.card) hint = "Atur posisimu, lalu jepret untuk kartu Natal.";
  if (saveError) hint = "Belum tersimpan. Coba simpan lagi.";
  else if (photo.error) hint = photo.error;
  else if (photo.preview && album)
    hint =
      album === "kept"
        ? "Tersimpan! Lihat lagi di Album Foto dalam Paspor."
        : `Foto tersimpan. Album penuh (${ALBUM_LIMIT}), hapus beberapa untuk menambah.`;
  else if (photo.preview)
    hint = video ? "Video siap diputar atau disimpan." : "Foto siap! Simpan momenmu.";
  else if (photo.recorder === "starting") hint = "Menyiapkan rekaman…";
  else if (photo.recorder === "stopping") hint = "Memproses video…";
  else if (photo.busy) hint = "Memproses foto…";
  else if (recording) hint = mic ? "Merekam dengan mikrofon" : "Merekam suara game";
  return (
    <GameModal
      title="Kamera"
      className="game-photo-sheet"
      bodyClassName="photo-camera-body"
      headerAccessory={
        !photo.preview && (
          <GameIconButton
            label={mic ? "Matikan mikrofon untuk video" : "Pakai mikrofon untuk video"}
            aria-pressed={mic}
            className="photo-mic"
            disabled={!!photo.recorder || photo.busy}
            onClick={() => setMic(!mic)}
          >
            {mic ? <Mic aria-hidden /> : <MicOff aria-hidden />}
          </GameIconButton>
        )
      }
      onClose={() => {
        if (recording) return stopVideo();
        if (photo.recorder !== "stopping") useHud.getState().setSheet(passenger ? null : "phone");
      }}
      closeLabel={recording ? "Selesai merekam" : passenger ? "Tutup kamera" : "Home handphone"}
      closeIcon={passenger || recording ? <X aria-hidden /> : <House aria-hidden />}
      onCloseAutoFocus={(event) => {
        event.preventDefault();
        requestAnimationFrame(() => {
          (
            document.querySelector<HTMLElement>('[aria-label="Selfie penumpang"]') ??
            document.querySelector<HTMLElement>('[data-phone-app="camera"]') ??
            document.querySelector<HTMLElement>('[data-side-action="phone"]')
          )?.focus();
        });
      }}
    >
      <div className="photo-camera-modes" role="group" aria-label="Mode kamera">
        <button
          type="button"
          aria-pressed={photo.mode === "selfie"}
          disabled={photo.busy || pending || !!photo.preview}
          onClick={() => photo.setMode("selfie")}
        >
          Selfie
        </button>
        <button
          type="button"
          aria-pressed={photo.mode === "rear"}
          disabled={photo.busy || pending || !!photo.preview}
          onClick={() => photo.setMode("rear")}
        >
          Kamera Belakang
        </button>
      </div>
      <div
        className={`photo-camera-frame ${photo.preview ? "has-photo" : ""}`}
        data-photo-frame
        role="group"
        tabIndex={photo.preview ? -1 : 0}
        aria-label="Bingkai foto. Geser atau gunakan tombol panah untuk mengatur arah kamera."
        onPointerDown={(e) => {
          if (photo.preview || photo.busy || e.button !== 0 || drag.current) return;
          e.currentTarget.setPointerCapture(e.pointerId);
          drag.current = { id: e.pointerId, x: e.clientX, y: e.clientY };
        }}
        onPointerMove={(e) => {
          const previous = drag.current;
          if (!previous || previous.id !== e.pointerId) return;
          const rect = e.currentTarget.getBoundingClientRect();
          photo.aim(
            (-(e.clientX - previous.x) / Math.max(1, rect.width)) * 2.5,
            (e.clientY - previous.y) / Math.max(1, rect.height),
          );
          drag.current = { id: e.pointerId, x: e.clientX, y: e.clientY };
        }}
        onPointerUp={() => {
          drag.current = null;
        }}
        onPointerCancel={() => {
          drag.current = null;
        }}
        onLostPointerCapture={() => {
          drag.current = null;
        }}
        onKeyDown={(e) => {
          const steps: Record<string, [number, number]> = {
            ArrowLeft: [0.08, 0],
            ArrowRight: [-0.08, 0],
            ArrowUp: [0, 0.06],
            ArrowDown: [0, -0.06],
          };
          const step = steps[e.key];
          if (!step) return;
          e.preventDefault();
          e.stopPropagation();
          photo.aim(...step);
        }}
      >
        {photo.preview &&
          (video ? (
            <video src={photo.preview} aria-label="Pratinjau video" controls playsInline />
          ) : (
            <img src={photo.preview} alt="Hasil foto di Toko Cung" />
          ))}
        {recording && <RecordingTime />}
        <i />
        <i />
        <i />
        <i />
      </div>
      {!passenger && !photo.preview && <PhotoWalk />}
      {!photo.preview && (
        <div className="photo-camera-zoom" role="group" aria-label="Zoom kamera">
          {[0.5, 1, 2].map((zoom) => (
            <button
              key={zoom}
              type="button"
              aria-label={`Zoom ${zoom === 0.5 ? "0,5" : zoom} kali`}
              aria-pressed={photo.zoom === zoom}
              disabled={photo.busy}
              onClick={() => photo.setZoom(zoom)}
            >
              {zoom === 0.5 ? "0,5" : zoom}×
            </button>
          ))}
        </div>
      )}
      <div className="photo-camera-actions">
        {photo.preview ? (
          <>
            <GameButton
              className="photo-save"
              onClick={() => {
                try {
                  const link = document.createElement("a");
                  link.href = photo.preview!;
                  link.download = `toko-cung-${photo.mode}-${new Date().toISOString().replace(/[:.]/g, "-")}.${photo.format}`;
                  document.body.appendChild(link);
                  link.click();
                  link.remove();
                  // The download already succeeded; the album copy is a bonus and is kept once.
                  const url = photo.preview!;
                  if (video || kept.current === url) return;
                  kept.current = url;
                  const [x, , z] = useGame.getState().playerPos;
                  const account = String(useProfile.getState().profile?.id ?? "");
                  keepPhoto(url, account, photoPlace(x, z)).then(
                    (ok) => setAlbum(ok ? "kept" : "full"),
                    () => (kept.current = null),
                  );
                } catch {
                  setSaveError(true);
                }
              }}
            >
              <Download aria-hidden />
              {video ? "Simpan video" : "Simpan foto"}
            </GameButton>
            {!video && christmasSeason() && (
              <GameButton onClick={() => usePhoto.setState({ card: true })}>
                <Gift aria-hidden />
                Kartu Natal
              </GameButton>
            )}
            <GameButton
              onClick={() => {
                setSaveError(false);
                setAlbum(null);
                photo.retake();
              }}
            >
              <RotateCcw aria-hidden />
              Ambil ulang
            </GameButton>
          </>
        ) : (
          <>
            <GameIconButton
              label={photo.mode === "selfie" ? "Ganti ke kamera belakang" : "Ganti ke selfie"}
              disabled={photo.busy || pending}
              onClick={() => photo.setMode(photo.mode === "selfie" ? "rear" : "selfie")}
            >
              <SwitchCamera aria-hidden />
            </GameIconButton>
            {!photo.recorder && (
              <button
                type="button"
                className="photo-shutter"
                aria-label="Ambil foto"
                disabled={!photo.ready || photo.busy}
                onClick={photo.shoot}
              >
                <span />
              </button>
            )}
            <button
              type="button"
              className="photo-video"
              data-recording={recording}
              aria-label={recording ? "Hentikan rekaman" : "Rekam video"}
              disabled={pending || (!recording && (!photo.ready || photo.busy))}
              onClick={() => (recording ? stopVideo() : void startVideo(mic))}
            >
              {recording ? (
                <Square fill="currentColor" size={16} aria-hidden />
              ) : (
                <Video size={18} aria-hidden />
              )}
              {recording ? "Stop" : "Rekam"}
            </button>
          </>
        )}
      </div>
      <p className="photo-camera-hint" role="status" aria-live="polite">
        {hint}
      </p>
    </GameModal>
  );
}
