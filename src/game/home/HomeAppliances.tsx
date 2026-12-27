/** @jsxImportSource @/game/jsx */
import { memo, useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import type { Group, PointLight } from "three";
import { useMusic } from "@/game/audio/music-store";
import { audioBus } from "@/game/audio/audio-manager";
import { ensureAudioContext } from "@/game/audio/audio-context";
import { useHome } from "./store";
import { useHomeDesign } from "./design-store";
import { standModels } from "./stand-models";
import { deviceOn, homeInteractions, placementPose } from "./interaction-layout";
import { ElectronicDisplay } from "./ElectronicDisplay";
import { kitchenAppliances } from "./kitchen-appliances";
import { electronicParts } from "./electronic-parts";
import { vanityBulbs } from "./storage-dressing";
import type { Placement } from "./design";
import { lampFixtures } from "./lamp-parts";
import { LampGlow } from "./LampGlow";
import { HOME_ORIGIN } from "./model";

function Equalizer({ y, z }: { y: number; z: number }) {
  const bars = useRef<Group>(null);
  useFrame(({ clock }) => {
    bars.current?.children.forEach((bar, i) => {
      bar.scale.y = 0.18 + 0.82 * Math.abs(Math.sin(clock.elapsedTime * (4 + i * 0.7) + i));
    });
  });
  return (
    <group ref={bars} name="HomeEqualizer" position={[0, y, z]}>
      {Array.from({ length: 9 }, (_, i) => (
        <mesh key={i} position={[(i - 4) * 0.04, 0, 0]}>
          <boxGeometry args={[0.027, 0.093, 0.006]} />
          <meshBasicMaterial color={i % 3 ? "#79ffcf" : "#ffcc55"} toneMapped={false} />
        </mesh>
      ))}
    </group>
  );
}

export function PoweredDetails({ itemId }: { itemId: string }) {
  const lamp = lampFixtures[itemId];
  if (lamp) return <LampGlow fixture={lamp} />;
  const appliance = kitchenAppliances[itemId];
  if (appliance)
    return (
      <group name="HomeKitchenPower">
        {appliance.lights?.map(([x, y, z, w, h, color], i) => (
          <mesh key={"light" + i} position={[x, y, z]}>
            <planeGeometry args={[w, h]} />
            <meshBasicMaterial color={color} toneMapped={false} />
          </mesh>
        ))}
        {appliance.burners?.map(([x, y, z, d, color], i) => (
          <mesh key={"burner" + i} position={[x, y, z]} rotation-x={-Math.PI / 2}>
            <torusGeometry args={[d / 2, 0.012, 5, 24]} />
            <meshBasicMaterial color={color} toneMapped={false} />
          </mesh>
        ))}
      </group>
    );
  if (electronicParts[itemId]) return <ElectronicDisplay itemId={itemId} />;
  if (itemId === "fan") return null;
  if (itemId === "stereo") return <Equalizer y={0.62} z={0.275} />;
  if (itemId === "jukebox") return <Equalizer y={0.62} z={0.23} />;
  if (itemId === "sonora") return <Equalizer y={0.17} z={0.249} />;
  if (itemId === "riascahaya")
    return (
      <group name="HomeLampGlow">
        {vanityBulbs.map(([x, y], index) => (
          <mesh key={index} position={[x, y, -0.122]}>
            <sphereGeometry args={[0.037, 10, 6]} />
            <meshBasicMaterial color="#fffde3" toneMapped={false} />
          </mesh>
        ))}
      </group>
    );
  if (itemId === "fridge")
    return (
      <group name="HomeCooling" position={[0.217, 1.707, 0.38]}>
        <mesh>
          <boxGeometry args={[0.188, 0.063, 0.008]} />
          <meshBasicMaterial color="#166d89" />
        </mesh>
        {[0, 1, 2].map((i) => (
          <mesh key={i} rotation-z={(i * Math.PI) / 3} position={[-0.057, 0, 0.006]}>
            <boxGeometry args={[0.051, 0.008, 0.003]} />
            <meshBasicMaterial color="#f0fffe" toneMapped={false} />
          </mesh>
        ))}
        {[0, 1, 2].map((i) => (
          <mesh key={i} position={[i * 0.031, 0, 0.006]}>
            <boxGeometry args={[0.021, 0.03, 0.003]} />
            <meshBasicMaterial color="#6afff9" toneMapped={false} />
          </mesh>
        ))}
      </group>
    );
  const tall = itemId === "lamp",
    lux = itemId === "sorot";
  return (
    <group
      name="HomeLampGlow"
      position={tall ? [0, 1.385, 0] : lux ? [0.213, 0.992, -0.053] : [-0.063, 0.98, -0.03]}
    >
      <mesh scale={tall ? [0.305, 0.283, 0.305] : [0.176, 0.144, 0.176]}>
        {lux ? (
          <cylinderGeometry args={[0.914, 0.914, 1.69, 16]} />
        ) : (
          <sphereGeometry args={[1, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2]} />
        )}
        <meshBasicMaterial color="#fff2aa" toneMapped={false} />
      </mesh>
      <mesh position-y={lux ? -0.118 : -0.025}>
        <sphereGeometry args={[tall ? 0.144 : 0.07, 12, 8]} />
        <meshBasicMaterial color="#fffce1" toneMapped={false} />
      </mesh>
    </group>
  );
}

// Keep at most two unshadowed lights on mobile. Every shade still glows.
type Device = Pick<
  ReturnType<typeof homeInteractions>["devices"][number],
  "id" | "device" | "position"
>;
function RoomLights({ lamps, display }: { lamps: Device[]; display: Placement[] }) {
  const lights = useRef<Array<PointLight | null>>([]);
  const moving = useHomeDesign((s) => (s.editing ? s.moving : null));
  const level = useHomeDesign((s) => s.level);
  // Work from the same preview as the meshes, including children of a dragged table.
  // Interaction anchors stay at floor height so high wall switches remain reachable.
  const sources = useMemo(() => {
    const shown = new Map(display.map((p) => [p.id, p]));
    if (moving) shown.set(moving.id, moving);
    return lamps.map(({ id, device, position }) => {
      const p = shown.get(id);
      const fixture = p && (standModels[p.itemId]?.light ?? lampFixtures[p.itemId]);
      const [x, y, z] = fixture?.source ?? [0, device === "lamp" ? 1.26 : 0.86, 0];
      const anchor = p ? placementPose(p, level).point(x, y + (p.height ?? 0), z) : position;
      return {
        anchor,
        tint: fixture?.tint ?? "#ffbe65",
        power: fixture?.effects.power ?? (device === "lamp" ? 5 : 2.35),
      };
    });
  }, [lamps, display, moving, level]);
  useFrame(({ camera }) => {
    const distance = ({ anchor: [x, y, z] }: (typeof sources)[number]) =>
      (camera.position.x - x) ** 2 + (camera.position.y - y) ** 2 + (camera.position.z - z) ** 2;
    if (sources.length > 2) sources.sort((a, b) => distance(a) - distance(b));
    lights.current.forEach((light, i) => {
      const source = sources[i];
      if (!light || !source) return;
      const [x, y, z] = source.anchor;
      light.position.set(x - HOME_ORIGIN[0], y - HOME_ORIGIN[1], z - HOME_ORIGIN[2]);
      light.intensity = source.power;
      light.color.set(source.tint);
    });
  });
  return (
    <>
      {lamps.slice(0, 2).map((_, i) => (
        <pointLight
          key={i}
          ref={(light) => {
            lights.current[i] = light;
          }}
          name="HomeLocalLight"
          color="#ffbe65"
          distance={3.6}
          decay={1.7}
        />
      ))}
    </>
  );
}

// One seamless loop per sound, even when several identical appliances are running.
const loops = new Map<boolean, AudioBuffer>();
function deviceLoop(ctx: AudioContext, stereo: boolean) {
  const cached = loops.get(stereo);
  if (cached) return cached;
  const sampleRate = 22050;
  const buffer = ctx.createBuffer(1, sampleRate * (stereo ? 8 : 1), sampleRate);
  const samples = buffer.getChannelData(0);
  const melody = [64, 67, 71, 69, 67, 64, 62, 60, 57, 60, 64, 67, 65, 64, 62, 55];
  const bass = [48, 45, 41, 43];
  for (let i = 0; i < samples.length; i++) {
    const t = i / sampleRate,
      phase = Math.PI * 2 * t;
    if (!stereo) {
      samples[i] = 0.012 * Math.sin(phase * 90) + 0.006 * Math.sin(phase * 180);
      continue;
    }
    const beat = t % 0.5;
    const note = 440 * 2 ** ((melody[Math.floor(t * 2)]! - 69) / 12);
    const root = 440 * 2 ** ((bass[Math.floor(t / 2)]! - 69) / 12);
    const env = Math.sin(Math.PI * beat * 2) * Math.exp(-beat * 4);
    samples[i] =
      env *
      (0.12 * Math.sin(beat * note * Math.PI * 2) + 0.084 * Math.sin(beat * root * Math.PI * 2));
  }
  loops.set(stereo, buffer);
  return buffer;
}

function ApplianceSound({ stereo }: { stereo: boolean }) {
  useEffect(() => {
    if (!window.AudioContext && !("webkitAudioContext" in window)) return;
    const ctx = ensureAudioContext();
    const source = ctx.createBufferSource(),
      gain = ctx.createGain();
    source.buffer = deviceLoop(ctx, stereo);
    source.loop = true;
    gain.gain.value = stereo ? useMusic.getState().bgmVolume : 1;
    const unsubscribe = stereo
      ? useMusic.subscribe(({ bgmVolume }) => {
          gain.gain.setTargetAtTime(bgmVolume, ctx.currentTime, 0.03);
        })
      : undefined;
    source.connect(gain);
    gain.connect(audioBus(stereo ? "music" : "ambience"));
    source.start();
    return () => {
      unsubscribe?.();
      source.stop();
      source.disconnect();
      gain.disconnect();
    };
  }, [stereo]);
  return null;
}

export const HomeAppliances = memo(function HomeAppliances({ display }: { display: Placement[] }) {
  const powered = useHome((s) => s.powered);
  const devices = useHomeDesign((s) => homeInteractions(s).devices);
  const on = devices.filter((d) => deviceOn(powered, d.id, d.defaultOn));
  const lamps: Device[] = on.filter((d) => d.device === "lamp" || d.device === "bedside");
  const preview = useHomeDesign((s) =>
    s.moving && standModels[s.moving.itemId]?.light ? s.moving.id : null,
  );
  // The first preview is outside the committed layout. Share the room light budget while dragging it.
  if (preview && !devices.some((d) => d.id === preview))
    lamps.push({ id: preview, device: "lamp", position: HOME_ORIGIN });
  return (
    <>
      {!!lamps.length && <RoomLights lamps={lamps} display={display} />}
      {on.some((d) => d.device === "stereo") && <ApplianceSound stereo />}
      {on.some((d) => ["fridge", "ac", "washer"].includes(d.device)) && (
        <ApplianceSound stereo={false} />
      )}
    </>
  );
});
