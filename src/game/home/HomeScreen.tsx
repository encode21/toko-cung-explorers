/** @jsxImportSource @/game/jsx */
import { Suspense, useEffect, useRef } from "react";
import { useTexture } from "@react-three/drei";
import { MeshBasicMaterial, SRGBColorSpace, VideoTexture } from "three";
import { useGame } from "@/state/game-store";
import type { ScreenFace } from "./electronic-parts";
import { HOME_CARTOON } from "./cartoon";
import { HOME_SCREENS } from "./model";
import { HOME_COMPUTER_SEAT, HOME_SOFA_SEATS } from "./seats";
import { useHome } from "./store";
import { useHomeDesign } from "./design-store";
import { homeInteractions } from "./interaction-layout";

type Display = keyof typeof HOME_SCREENS;

// All TVs share the house programme and a single decoder, including duplicates in the shop.
function startProgramme() {
  const video = document.createElement("video");
  video.muted = true;
  video.playsInline = true;
  video.loop = true;
  const film = new VideoTexture(video);
  film.colorSpace = SRGBColorSpace;
  const playWhenVisible = () => {
    if (document.hidden) video.pause();
    else
      void video.play().catch(() => {
        /* The poster remains if autoplay is unavailable. */
      });
  };
  document.addEventListener("visibilitychange", playWhenVisible);
  video.src = HOME_CARTOON.movie;
  playWhenVisible();
  return {
    video,
    film,
    viewers: 0,
    stop() {
      document.removeEventListener("visibilitychange", playWhenVisible);
      video.pause();
      film.dispose();
      video.removeAttribute("src");
      video.load();
    },
  };
}
let programme: ReturnType<typeof startProgramme> | null = null;

export function ScreenPicture({ display, face }: { display: Display; face?: ScreenFace }) {
  const material = useRef<MeshBasicMaterial>(null);
  const poster = useTexture(HOME_CARTOON.poster);
  const panel = HOME_SCREENS[display];
  const [x, y, z] = panel.center;
  const screenWidth = face?.w ?? panel.width - 0.075;
  const screenHeight = face?.h ?? panel.height - 0.073;
  const scale = screenWidth / screenHeight / (16 / 9);
  const halfU = Math.min(1, scale) / 2,
    halfV = Math.min(1, 1 / scale) / 2;
  const left = 0.5 - halfU,
    right = 0.5 + halfU,
    top = 0.5 + halfV,
    bottom = 0.5 - halfV;

  useEffect(() => {
    poster.colorSpace = SRGBColorSpace;
    if (display !== "tv" || !material.current) return;
    const screen = material.current;
    const active = (programme ??= startProgramme());
    active.viewers++;
    const { video, film } = active;
    const showFilm = () => {
      screen.map = film;
      screen.needsUpdate = true;
    };
    const showPoster = () => {
      screen.map = poster;
      screen.needsUpdate = true;
    };
    video.addEventListener("playing", showFilm);
    video.addEventListener("error", showPoster);
    if (video.readyState >= 2) showFilm();
    return () => {
      video.removeEventListener("playing", showFilm);
      video.removeEventListener("error", showPoster);
      if (--active.viewers === 0) {
        active.stop();
        programme = null;
      }
      showPoster();
    };
  }, [display, poster]);

  return (
    <mesh
      name={display === "tv" ? "HomeTVPicture" : "HomeMonitorPicture"}
      position={face ? [face.x, face.y, face.z + 0.002] : [x, y, z + 0.06]}
    >
      <planeGeometry args={[screenWidth, screenHeight]}>
        <float32BufferAttribute
          attach="attributes-uv"
          args={[[left, top, right, top, left, bottom, right, bottom], 2]}
        />
      </planeGeometry>
      <meshBasicMaterial ref={material} map={poster} toneMapped={false} fog={false} />
    </mesh>
  );
}

export function HomeScreen({ display }: { display: Display }) {
  const tvOn = useHome((s) => display === "tv" && s.tvOn);
  const autoPlay = useHomeDesign((s) => display === "tv" && homeInteractions(s).tvOnSofaFloor);
  const on = useGame(
    (s) =>
      s.sitting &&
      (display === "tv"
        ? autoPlay && HOME_SOFA_SEATS.some((seat) => seat.id === s.sittingBenchId)
        : s.sittingBenchId === HOME_COMPUTER_SEAT.id),
  );
  return tvOn || on ? (
    <Suspense fallback={null}>
      <ScreenPicture display={display} />
    </Suspense>
  ) : null;
}
