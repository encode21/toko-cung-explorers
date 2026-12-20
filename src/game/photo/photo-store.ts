import { create } from "zustand";
import { useHud } from "@/state/hud-store";
import type { PhotoMode, SelfieAim } from "./photo-camera";

/** Cosmetic pose only. Images and capture state stay on the photographer's device. */
export function localSelfie(): SelfieAim | null {
  const { mode, yaw, pitch } = usePhoto.getState();
  return useHud.getState().sheet === "camera" && mode === "selfie"
    ? [Math.round(yaw * 100) / 100, Math.round(pitch * 100) / 100]
    : null;
}

interface PhotoState {
  mode: PhotoMode;
  zoom: number;
  setZoom: (zoom: number) => void;
  yaw: number;
  pitch: number;
  ready: boolean;
  busy: boolean;
  request: number;
  image: string | null;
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
  mode: "selfie",
  zoom: 1,
  yaw: 0,
  pitch: 0,
  ready: false,
  busy: false,
  request: 0,
  image: null,
  error: null,
  reset: () => {
    revoke(get().image);
    set({
      mode: "selfie",
      zoom: 1,
      yaw: 0,
      pitch: 0,
      ready: false,
      busy: false,
      image: null,
      error: null,
      request: get().request + 1,
    });
  },
  setMode: (mode) => {
    if (get().busy || get().image) return;
    set({ mode, yaw: 0, pitch: 0, ready: false, error: null });
  },
  setZoom: (zoom) => {
    if (get().busy || get().image || !Number.isFinite(zoom)) return;
    set({ zoom: Math.max(0.5, Math.min(2, zoom)), ready: false });
  },
  aim: (x, y) => {
    const s = get();
    if (s.busy || s.image) return;
    const limit = s.mode === "selfie" ? 1.15 : Math.PI;
    set({
      yaw: Math.max(-limit, Math.min(limit, s.yaw + x)),
      pitch: Math.max(-0.5, Math.min(0.6, s.pitch + y)),
      ready: false,
    });
  },
  shoot: () => {
    const s = get();
    if (!s.ready || s.busy || s.image) return;
    set({ busy: true, error: null, request: s.request + 1 });
  },
  finish: (request, blob) => {
    if (!get().busy || get().request !== request) return;
    set({
      busy: false,
      image: blob ? URL.createObjectURL(blob) : null,
      error: blob ? null : "Foto belum berhasil diambil. Coba lagi, ya.",
    });
  },
  retake: () => {
    revoke(get().image);
    set({ image: null, error: null, ready: false });
  },
}));
