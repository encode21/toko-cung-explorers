/** @jsxImportSource @/game/jsx */
import { useEffect, useRef } from "react";
import { Html, Text } from "@react-three/drei";
import { LOW_QUALITY } from "@/game/engine/quality";
import { WORLD_HTML_LAYERS } from "@/game/engine/world-html-layers";
import { trackTitle } from "./model";
import { YOUTUBE_ENABLED } from "./music-provider";
import { setClubYoutubeHost, useClubYoutubeUi } from "./youtube-host";
export function ClubMusicScreen({
  color,
  mediaId,
  indoor = false,
}: {
  color: string;
  mediaId: string | null;
  indoor?: boolean;
}) {
  // Stable callback ref — avoids remounting YouTube on every status re-render.
  const hostCb = useRef((el: HTMLDivElement | null) => {
    setClubYoutubeHost(el);
  }).current;
  const title = trackTitle(mediaId);
  const status = useClubYoutubeUi((s) => s.status);
  const errorCode = useClubYoutubeUi((s) => s.errorCode);
  // Mobile / low-quality: smaller CSS + higher distanceFactor so the wall panel stays on the mesh
  // (world ≈ cssPx * distanceFactor/400). Desktop keeps a slightly larger screen.
  const mobile =
    typeof window !== "undefined" &&
    (LOW_QUALITY || window.matchMedia("(max-width: 900px), (pointer: coarse)").matches);
  const DF = indoor ? 4 : mobile ? 5.2 : 4.4;
  const W = indoor ? 620 : mobile ? 400 : 560;
  const H = !indoor && mobile ? 168 : 220;

  useEffect(() => () => setClubYoutubeHost(null), []);

  return (
    <>
      <mesh>
        <boxGeometry args={[6.4, 2.25, 0.16]} />
        <meshBasicMaterial color="#0b0d16" />
      </mesh>
      <Text position={[0, 1.22, 0.12]} fontSize={0.14} color={color} anchorX="center">
        {indoor ? "CUNG UNDERGROUND  /  MAMPANG" : "CUNG WORLD · NOW PLAYING"}
      </Text>
      {YOUTUBE_ENABLED ? (
        <Html
          transform
          distanceFactor={DF}
          position={[0, -0.05, 0.12]}
          pointerEvents="none"
          style={{ width: W, height: H, pointerEvents: "none", backfaceVisibility: "hidden" }}
          zIndexRange={WORLD_HTML_LAYERS.screen}
        >
          <div
            className="pointer-events-none overflow-hidden rounded border border-white/20 bg-black text-white"
            style={{ width: W, height: H }}
          >
            <div className="flex items-center justify-between gap-2 bg-[#15121f]/95 px-2 py-0.5 text-[9px] tracking-wider text-fuchsia-200/90">
              <span>LIVE</span>
              <span className="truncate text-white/70">{title}</span>
              {(status === "unavailable" || status === "failed") && (
                <span className="text-rose-300">err{errorCode != null ? ` ${errorCode}` : ""}</span>
              )}
            </div>
            <div
              className="relative bg-black"
              style={{ position: "relative", width: W, height: H - 20 }}
            >
              {indoor && (
                <div
                  aria-hidden="true"
                  style={{
                    position: "absolute",
                    inset: 0,
                    textAlign: "center",
                    lineHeight: 1,
                    paddingTop: 36,
                    fontFamily: "system-ui,sans-serif",
                    background: `radial-gradient(ellipse at 0% 100%, ${color}80, transparent 65%), radial-gradient(ellipse at 100% 0%, #354fad, transparent 70%), #0b071b`,
                  }}
                >
                  <div style={{ fontWeight: 1000, fontSize: 76, letterSpacing: 6 }}>CUNG</div>
                  <div
                    style={{
                      fontWeight: 800,
                      fontSize: 26,
                      letterSpacing: 12,
                      marginTop: 13,
                      color: "#90f8ff",
                    }}
                  >
                    UNDERGROUND
                  </div>
                </div>
              )}
              <div
                ref={hostCb}
                style={{ position: "absolute", inset: 0, minWidth: 200, minHeight: 112 }}
              />
            </div>
          </div>
        </Html>
      ) : (
        <>
          <Text
            position={[0, 0.15, 0.12]}
            fontSize={0.28}
            color="#fff3dc"
            maxWidth={5.5}
            textAlign="center"
          >
            {title}
          </Text>
          <Text position={[0, -0.55, 0.12]} fontSize={0.16} color="#bcb2cd">
            YouTube disabled
          </Text>
        </>
      )}
    </>
  );
}
