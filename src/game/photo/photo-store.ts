import { create } from "zustand";
import { useHud } from "@/state/hud-store";
import type { PhotoMode, SelfieAim } from "./photo-camera";

/** Cosmetic pose only. Images and capture state stay on the photographer's device. */
export function localSelfie(): SelfieAim | null {
  const { mode, yaw, pitch } = usePhoto.getState();
  return useHud.getState().sheet === "camera" &&
    !useHud.getState().parkingPhoto &&
    mode === "selfie"
    ? [Math.round(yaw * 100) / 100, Math.round(pitch * 100) / 100]
    : null;
}

// Keep stick updates off the camera panel's render path.
export const usePhotoWalk = create(() => ({ x: 0, y: 0 }));

interface PhotoState {
  /** The next photo goes straight onto a Christmas card. */
  card: boolean;
  mode: PhotoMode;
  zoom: number;
  setZoom: (zoom: number) => void;
  yaw: number;
  pitch: number;
  ready: boolean;
  busy: boolean;
  request: number;
  preview: string | null;
  format: "png" | "mp4" | "webm";
  recorder: "starting" | "recording" | "stopping" | null;
  error: string | null;
  reset: () => void;
  setMode: (mode: PhotoMode) => void;
  aim: (x: number, y: number) => void;
  shoot: () => void;
  finish: (request: number, blob: Blob | null) => void;
  retake: () => void;
}
const revoke = (url: string | null) => {
  if (url) URL.revokeObjectURL(url);
};
export const usePhoto = create<PhotoState>((set, get) => ({
  card: false,
  mode: "selfie",
  zoom: 1,
  yaw: 0,
  pitch: 0,
  ready: false,
  busy: false,
  request: 0,
  preview: null,
  format: "png",
  recorder: null,
  error: null,
  reset: () => {
    revoke(get().preview);
    set({
      mode: "selfie",
      zoom: 1,
      yaw: 0,
      pitch: 0,
      ready: false,
      busy: false,
      preview: null,
      format: "png",
      recorder: null,
      error: null,
      request: get().request + 1,
    });
  },
  setMode: (mode) => {
    if (get().busy || get().preview) return;
    set({ mode, yaw: 0, pitch: 0, ready: false, error: null });
  },
  setZoom: (zoom) => {
    if (get().busy || get().preview || !Number.isFinite(zoom)) return;
    set({ zoom: Math.max(0.5, Math.min(2, zoom)), ready: false });
  },
  aim: (x, y) => {
    const s = get();
    if (s.busy || s.preview) return;
    const limit = s.mode === "selfie" && !useHud.getState().parkingPhoto ? 1.15 : Math.PI;
    set({
      yaw: Math.max(-limit, Math.min(limit, s.yaw + x)),
      pitch: Math.max(-0.5, Math.min(0.6, s.pitch + y)),
      ready: false,
    });
  },
  shoot: () => {
    const s = get();
    if (!s.ready || s.busy || s.preview || s.recorder) return;
    set({ busy: true, error: null, request: s.request + 1 });
  },
  finish: (request, blob) => {
    if (!get().busy || get().request !== request) return;
    set({
      busy: false,
      preview: blob ? URL.createObjectURL(blob) : null,
      error: blob ? null : "Foto belum berhasil diambil. Coba lagi, ya.",
    });
  },
  retake: () => {
    revoke(get().preview);
    set({ preview: null, format: "png", error: null, ready: false });
  },
}));
