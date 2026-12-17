/** @jsxImportSource @/game/jsx */
import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { Text } from "@react-three/drei";
import { CuboidCollider, RigidBody } from "@react-three/rapier";
import { Color, type PointLight, type ShaderMaterial } from "three";
import { StyledBatch } from "@/game/assets/StyledBatch";
import type { AssetPart } from "@/game/assets/parts";
import { useWorldEditor, type WorldTarget } from "@/game/editor/store";
import { LOW_QUALITY } from "@/game/engine/quality";
import { reducedMotion } from "@/game/vehicles/visual";
import { useClub, clubNow } from "./store";
import { OutdoorConcert } from "./OutdoorConcert";
import { ClubPortal } from "./ClubPortal";
import { CLUB_ROOM } from "./door-layout";
import { STAGE_Y } from "./interior-layout";
import { ClubCrew } from "./ClubCrew";
import { ClubLounge } from "./ClubLounge";
import { ClubMusicScreen } from "./ClubMusicScreen";

const COLORS = { neon: "#fa56c6", ocean: "#46e1ff", sunset: "#ff9248" };
const part = (p: AssetPart["p"], s: AssetPart["s"], color: string): AssetPart => ({
  p,
  s,
  color,
  shape: "bevel",
  finish: "metal",
});
const booth: AssetPart[] = [
  part([0, 0.55, 0], [3.85, 1.1, 1.36], "#19192c"),
  part([0, 1.12, 0], [4.16, 0.14, 1.51], "#473e58"),
  part([0, 1.26, 0], [0.76, 0.12, 0.69], "#11131c"),
  ...[-1, 1].flatMap((side) => [
    { ...part([side * 1.14, 1.24, 0], [0.9, 0.08, 0.9], "#10101c"), shape: "cylinder" as const },
    { ...part([side * 1.14, 1.29, 0], [0.27, 0.024, 0.27], "#b4c6da"), shape: "cylinder" as const },
    part([side * 2.48, 0.93, 0], [0.82, 1.86, 0.8], "#141322"),
    ...[0.51, 1.32].map((y) => ({
      ...part([side * 2.48, y, 0.41], [0.61, 0.08, 0.61], "#403d59"),
      shape: "cylinder" as const,
      rx: Math.PI / 2,
    })),
  ]),
];
function DjBooth({ accent }: { accent: string }) {
  return (
    <group position-y={STAGE_Y}>
      <StyledBatch items={booth} />
      <RigidBody type="fixed" colliders={false}>
        <CuboidCollider args={[2, 0.6, 0.71]} position={[0, 0.6, 0]} />
        {[-1, 1].map((side) => (
          <CuboidCollider key={side} args={[0.41, 0.93, 0.4]} position={[side * 2.48, 0.93, 0]} />
        ))}
      </RigidBody>
      {[0.14, 1.02].map((y) => (
        <mesh key={y} position={[0, y, 0.686]}>
          <boxGeometry args={[3.72, 0.03, 0.012]} />
          <meshBasicMaterial color={accent} toneMapped={false} />
        </mesh>
      ))}
      <Text position={[0, 0.58, 0.694]} fontSize={0.25} letterSpacing={0.08} color="#f6e8ff">
        CUNG SELECTORS
      </Text>
    </group>
  );
}

const ledVertex = `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
  }
`;

// The dance tiles and the two wall displays share one room clock, even when
// players enter mid-song. No per-tile meshes, textures or animation timers.
function LedPanels({ accent, radius }: { accent: string; radius: number }) {
  const uniforms = useMemo(
    () => ({ t: { value: 0 }, tint: { value: new Color(accent) } }),
    [accent],
  );
  const still = useMemo(reducedMotion, []);
  const floor = useRef<ShaderMaterial>(null);
  const panels = useRef<ShaderMaterial>(null);
  useFrame(() => {
    if (still) return;
    const t = ((clubNow() % 60000) * Math.PI) / 30000;
    if (floor.current) floor.current.uniforms["t"]!.value = t;
    if (panels.current) panels.current.uniforms["t"]!.value = t;
  });
  return (
    <>
      <mesh position={[0, 0.013, 1.68]} rotation-x={-Math.PI / 2}>
        <planeGeometry args={[radius * 2, radius * 1.44]} />
        <shaderMaterial
          ref={floor}
          uniforms={uniforms}
          vertexShader={ledVertex}
          fragmentShader={`
        varying vec2 vUv;
        uniform float t;
        uniform vec3 tint;
        void main() {
          vec2 grid = vUv * vec2(14.,10.);
          vec2 tile = floor(grid) - vec2(6.5,4.5);
          vec2 edge = abs(fract(grid) - .5);
          float d = max(edge.x,edge.y);
          float wave = .5 + .5 * cos(length(tile)*1.28 - t*13.);
          vec3 led = mix(vec3(.06,.65,1.),tint,.5 + .5*sin(tile.x*.37 + t*5.));
          vec3 panel = vec3(.018,.013,.042) + led*(.035 + .32*wave*wave);
          panel += led * .19 * smoothstep(.36,.48,d);
          gl_FragColor = vec4(mix(panel,vec3(.01,.008,.024),smoothstep(.464,.5,d)),1.);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }
      `}
        />
      </mesh>
      <mesh position={[0, 3.02, -11.055]} userData={{ tapThrough: true }}>
        <planeGeometry args={[19.6, 3.5]} />
        <shaderMaterial
          ref={panels}
          uniforms={uniforms}
          vertexShader={ledVertex}
          fragmentShader={`
        varying vec2 vUv;
        uniform float t;
        uniform vec3 tint;
        void main(){
          float x = (abs(vUv.x-.5)-.25)*4.;
          if(x<0.) discard;
          float bar = floor(x*25.);
          float level = .44+.15*sin(bar*1.72+t*14.)+.15*sin(bar*.65-t*26.)+.14*sin(bar*.48+t*8.);
          float y = abs(vUv.y-.5)*2.;
          float strip = abs(fract(x*25.)-.5);
          vec3 color = mix(tint,vec3(.04,.75,1.),x);
          float glow = exp(-strip*4.)*smoothstep(-.35,.15,level-y);
          float core = (1.-smoothstep(.12,.22,strip))*(1.-smoothstep(level-.025,level,y));
          gl_FragColor = vec4(vec3(.009,.005,.027)+color*(glow*.32+core*1.6),1.);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }
      `}
        />
      </mesh>
    </>
  );
}
function Lights({ accent }: { accent: string }) {
  const ref = useRef<PointLight>(null);
  const still = useMemo(reducedMotion, []);
  useFrame(() => {
    if (ref.current && !still) {
      const t = clubNow() / 2400;
      ref.current.position.set(3.2 * Math.sin(t), -0.6, 1.5 * Math.cos(t));
    }
  });
  return <pointLight ref={ref} color={accent} intensity={68} distance={14} />;
}
function ClubEntity({ t, accent }: { t: WorldTarget; accent: string }) {
  if (t.type === "CLUB_ENTRANCE") return <ClubPortal target={t} />;
  return (
    <group
      name={t.id}
      userData={{ entityId: t.id }}
      position={[t.position.x, t.position.y, t.position.z]}
      rotation={[t.rotation.x, t.rotation.y, t.rotation.z]}
      scale={[t.scale.x, t.scale.y, t.scale.z]}
    >
      {t.type === "DJ_BOOTH" && <DjBooth accent={accent} />}
      {t.type === "DANCE_ZONE" && <LedPanels accent={accent} radius={t.radius} />}
      {t.type === "LIGHT_CONTROLLER" && <Lights accent={accent} />}
    </group>
  );
}

export function ClubScene() {
  const inside = useClub((s) => s.inside && !s.outdoor);
  const lighting = useClub((s) => s.data?.lighting ?? "neon");
  const mediaId = useClub((s) => s.data?.mediaId ?? null);
  const targets = useWorldEditor((s) => s.targets);
  const editing = useWorldEditor((s) => s.mode === "EDITOR");
  const exit = targets.find(
    (t) => t.active && t.type === "CLUB_ENTRANCE" && t.tags.includes("club-exit"),
  );
  const accent = COLORS[lighting];
  return (
    <>
      {!inside && <OutdoorConcert />}
      {inside && (
        <group position={[0, CLUB_ROOM.floor, 0]}>
          <hemisphereLight args={["#ffe5ff", "#a2a3ed", 1.4]} />
          <pointLight position={[0, 4.4, -6.4]} color="#73baff" intensity={78} distance={14} />
          <pointLight position={[2.5, 4.03, 15.7]} color="#ffab7d" intensity={38} distance={11} />
          {!LOW_QUALITY && (
            <pointLight position={[-5, 8.9, 7.3]} color={accent} intensity={65} distance={18} />
          )}
          <ClubLounge exit={exit} accent={accent} />
          <ClubCrew />
          <group position={[0, 4.28, -8.22]}>
            <mesh position-z={-0.09}>
              <boxGeometry args={[6.58, 2.72, 0.16]} />
              <meshBasicMaterial color="#201931" />
            </mesh>
            <ClubMusicScreen indoor color={accent} mediaId={mediaId} />
          </group>
        </group>
      )}
      {inside && (
        <>
          <color attach="background" args={["#100c22"]} />
          <fog attach="fog" args={["#18132d", 15, 43]} />
        </>
      )}
      {targets
        .filter(
          (t) =>
            t.active &&
            (inside ? t.position.y < -5 : t.position.y >= -5 || editing) &&
            ["CLUB_ENTRANCE", "DJ_BOOTH", "DANCE_ZONE", "CLUB_SPAWN", "LIGHT_CONTROLLER"].includes(
              t.type,
            ),
        )
        .map((t) => (
          <ClubEntity key={t.id} t={t} accent={accent} />
        ))}
    </>
  );
}
