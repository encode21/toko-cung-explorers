/** @jsxImportSource @/game/jsx */
import { Suspense, useEffect, useRef } from "react";
import { useTexture } from "@react-three/drei";
import { MeshBasicMaterial, SRGBColorSpace, VideoTexture } from "three";
import { useGame } from "@/state/game-store";
import { HOME_CARTOON } from "./cartoon";
import { HOME_SCREENS } from "./model";
import { HOME_COMPUTER_SEAT, HOME_SOFA_SEATS } from "./seats";
import { useHome } from "./store";
import { useHomeDesign } from "./design-store";
import { homeInteractions } from "./interaction-layout";

type Display = keyof typeof HOME_SCREENS;

function ScreenPicture({ display }: { display: Display }) {
  const material = useRef<MeshBasicMaterial>(null);
  const poster = useTexture(HOME_CARTOON.poster);
  const {
    center: [x, y, z],
    width,
    height,
  } = HOME_SCREENS[display];
  const screenWidth = width - 0.075,
    screenHeight = height - 0.073;
  // Center-crop the 16:9 artwork inside the wider physical screens.
  const halfV = ((16 / 9) * screenHeight) / screenWidth / 2;
  const top = 0.5 + halfV,
    bottom = 0.5 - halfV;

  useEffect(() => {
    poster.colorSpace = SRGBColorSpace;
    if (display !== "tv" || !material.current) return;
    const screen = material.current;
    const video = document.createElement("video");
    video.muted = true;
    video.playsInline = true;
    video.loop = true;
    const film = new VideoTexture(video);
    film.colorSpace = SRGBColorSpace;
    const showFilm = () => {
      screen.map = film;
      screen.needsUpdate = true;
    };
    const showPoster = () => {
      screen.map = poster;
      screen.needsUpdate = true;
    };
    const playWhenVisible = () => {
      if (document.hidden) video.pause();
      else
        void video.play().catch(() => {
          /* The poster stays on screen if autoplay is unavailable. */
        });
    };
    video.addEventListener("playing", showFilm);
    video.addEventListener("error", showPoster);
    document.addEventListener("visibilitychange", playWhenVisible);
    video.src = HOME_CARTOON.movie;
    playWhenVisible();
    return () => {
      document.removeEventListener("visibilitychange", playWhenVisible);
      video.removeEventListener("playing", showFilm);
      video.removeEventListener("error", showPoster);
      video.pause();
      film.dispose();
      video.removeAttribute("src");
      video.load();
      showPoster();
    };
  }, [display, poster]);

  return (
    <mesh
      name={display === "tv" ? "HomeTVPicture" : "HomeMonitorPicture"}
      position={[x, y, z + 0.06]}
    >
      <planeGeometry args={[screenWidth, screenHeight]}>
        <float32BufferAttribute
          attach="attributes-uv"
          args={[[0, top, 1, top, 0, bottom, 1, bottom], 2]}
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
