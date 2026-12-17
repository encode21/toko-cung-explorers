/** @jsxImportSource @/game/jsx */
import { useRef, useMemo } from "react";
import { useFrame } from "@react-three/fiber";
import { Group, Mesh, Vector3, type Object3D } from "three";
import { Text, Billboard } from "@react-three/drei";
import { Model } from "@/game/world/Model";
import { BaseAvatarV2 } from "@/game/avatar/BaseAvatarV2";
import { readParachuteGrip } from "@/game/avatar/hand-grip";
import { useProfile } from "@/identity/profile-store";
import { avatarFromSeed } from "@/identity/avatar";
import { connectionId } from "@/net/channel-store";
import { useNet } from "@/net/net-store";
import { Basketball } from "./Basketball";
import { footballFrame, useSports } from "./sports";
import { type Site } from "./layout";

export function Racket({ tennis }: { tennis: boolean }) {
  return (
    <Model
      url={tennis ? "/assets/world/tennis-racket.glb" : "/assets/world/padel-racket.glb"}
      groundAlign={false}
    />
  );
}

function joints(scene: Object3D) {
  const explorer = !!scene.getObjectByName("RightElbow");
  return {
    scene,
    sign: explorer ? 1 : -1,
    chest: scene.getObjectByName(explorer ? "Body" : "Chest"),
    arm: scene.getObjectByName(explorer ? "RightArm" : "RightUpperArm"),
    elbow: scene.getObjectByName(explorer ? "RightElbow" : "RightLowerArm"),
    left: scene.getObjectByName(explorer ? "LeftArm" : "LeftUpperArm"),
    leg: scene.getObjectByName(explorer ? "RightLeg" : "RightUpperLeg"),
    knee: scene.getObjectByName(explorer ? "RightKnee" : "RightLowerLeg"),
  };
}
function AthleteView({ court, index, site }: { court: number; index: number; site: Site }) {
  const a = useSports((s) => s.matches.find((m) => m.court === court)?.players[index]);
  const self = a?.id === connectionId;
  const own = useProfile((s) => s.appearanceDraft ?? s.profile?.avatar);
  const remote = useNet((s) => s.roster.find((p) => p.id === a?.id));
  const tint = a?.team ? "#de4b3d" : "#1766c4";
  const avatar = useMemo(
    () => ({
      ...((self ? own : remote?.avatar) ?? avatarFromSeed("sport" + index)),
      outfitColor: a?.keeper ? "#f0b529" : tint,
    }),
    [index, tint, self, own, remote?.avatar, a?.keeper],
  );
  const root = useRef<Group>(null),
    racket = useRef<Group>(null),
    speed = useRef(0);
  const hand = useMemo(() => new Vector3(), []);
  const foot = site.sport === "football";
  const basket = site.sport === "basketball";
  useFrame(({ clock }, dt) => {
    const g = root.current;
    if (!a || !g) return;
    const match = foot && useSports.getState().matches.find((m) => m.court === court);
    const pose = match ? footballFrame(match, clock.elapsedTime).players[index]! : a;
    const dist = Math.hypot(pose.x - g.position.x, pose.z - g.position.z);
    const t = dist > 2 ? 1 : 1 - Math.exp(-18 * dt);
    if (foot) {
      const speedNow = dist > 2 ? 0 : Math.min(7.5, dist / Math.max(dt, 0.001));
      speed.current += (speedNow - speed.current) * t;
      g.position.set(pose.x, 0, pose.z);
    } else {
      speed.current = Math.min(7.5, dist * 16);
      g.position.x += (a.x - g.position.x) * t;
      g.position.z += (a.z - g.position.z) * t;
    }
    g.rotation.y +=
      Math.atan2(Math.sin(pose.yaw - g.rotation.y), Math.cos(pose.yaw - g.rotation.y)) * t;
  });
  const skeleton = useRef<ReturnType<typeof joints> | null>(null);
  function sportPose(scene: Object3D) {
    const g = root.current;
    if (!a || !g) return;
    if (skeleton.current?.scene !== scene) skeleton.current = joints(scene);
    const { arm, elbow, left, leg, knee, chest, sign } = skeleton.current;
    const remaining = Math.max(
      0,
      Math.abs(a.swing) - (performance.now() - useSports.getState().at) * 0.03,
    );
    const phase = 1 - remaining / 10,
      reach = remaining > 0 ? Math.sin(phase * Math.PI) : 0;
    if (basket) {
      const holding = a.stroke !== "shot";
      const lift = holding ? 1.18 : 0.16 + Math.min(1, remaining / 9) * 2.53;
      arm?.rotation.set(-lift, sign * 0.26, sign * 0.07);
      left?.rotation.set(-lift, -sign * 0.26, -sign * 0.07);
      elbow?.rotation.set(holding ? -0.52 : 0, 0, 0);
      return;
    }
    if (foot) {
      if (!reach) return;
      if (a.keeper) {
        arm?.rotation.set(-1.18 * reach, 0, sign * reach);
        left?.rotation.set(-1.18 * reach, 0, -sign * reach);
      } else {
        const follow = a.stroke === "pass" ? 0.78 : 1.34;
        leg?.rotation.set(-follow * reach, 0, sign * 0.06);
        knee?.rotation.set(0.46 * reach * (1 - phase), 0, 0);
        arm?.rotation.set(0.59 * reach, 0, sign * 0.55 * reach);
        left?.rotation.set(-0.67 * reach, 0, -sign * 0.53 * reach);
      }
      return;
    }
    const high = a.stroke === "smash" || (a.stroke === "serve" && site.sport === "tennis");
    const across = (a.swing < 0 ? -1 : 1) * Math.cos(phase * Math.PI) * reach;
    arm?.rotation.set(
      -0.38 - reach * (high ? 2.3 : 1.1),
      sign * across * 0.95,
      sign * (0.31 + across),
    );
    elbow?.rotation.set(-0.61 + 0.48 * reach, 0, 0);
    left?.rotation.set(-0.38 - reach * 0.5, 0, -sign * (0.25 + reach * 0.68));
    if (chest) chest.rotation.y = sign * across * 0.8;
    if (racket.current) {
      if (readParachuteGrip(scene, "Right", g, hand)) racket.current.position.copy(hand);
      racket.current.rotation.set(
        high ? 0.92 - 0.9 * reach : 0.97 + 0.75 * reach,
        sign * across,
        -sign * (0.92 + across * 1.9 - reach * 0.74),
      );
    }
  }
  if (!a) return null;
  return (
    <group ref={root}>
      <BaseAvatarV2 playerAvatar={!!a.id} avatar={avatar} speed={speed} sportPose={sportPose} />
      {!foot && !basket && (
        <group ref={racket} position={[0.33, 0.9, 0.15]}>
          <Racket tennis={site.sport === "tennis"} />
        </group>
      )}
      <mesh rotation-x={-Math.PI / 2} position-y={0.084}>
        <ringGeometry args={[0.42, self ? 0.65 : 0.53, 24]} />
        <meshBasicMaterial color={self ? "#ffe13b" : tint} />
      </mesh>
      {a.id && !basket && (
        <Billboard position={[0, 2.18, 0]}>
          <Text fontSize={0.32} color="white" outlineWidth={0.044} outlineColor={tint}>
            {self ? "Kamu" : (remote?.name ?? "Pemain")}
          </Text>
        </Billboard>
      )}
    </group>
  );
}
export function MatchView({ court, site }: { court: number; site: Site }) {
  const count = useSports(
    (s) => s.matches.find((m) => m.court === court && m.phase === "playing")?.players.length ?? 0,
  );
  const ball = useRef<Group>(null),
    spin = useRef<Group>(null),
    shadow = useRef<Mesh>(null);
  const foot = site.sport === "football";
  const basket = site.sport === "basketball";
  useFrame(({ clock }, dt) => {
    const match = useSports.getState().matches.find((m) => m.court === court);
    if (!match || !ball.current || !spin.current || !shadow.current) return;
    const b = (foot ? footballFrame(match, clock.elapsedTime) : match).ball;
    const p = ball.current.position,
      t = foot || Math.hypot(p.x - b.x, p.z - b.z) > 3 ? 1 : 1 - Math.exp(-26 * dt);
    const dx = (b.x - p.x) * t,
      dz = (b.z - p.z) * t;
    spin.current.rotation.x += dz / (foot ? 0.25 : 0.145);
    spin.current.rotation.z -= dx / (foot ? 0.25 : 0.145);
    p.x += dx;
    p.y += (b.y - p.y) * t;
    p.z += dz;
    shadow.current.position.set(p.x, 0.076, p.z);
  });
  if (!count) return null;
  return (
    <>
      {Array.from({ length: count }, (_, i) => (
        <AthleteView key={i} index={i} court={court} site={site} />
      ))}
      <group ref={ball}>
        <group ref={spin}>
          {basket ? (
            <Basketball />
          ) : (
            <Model
              groundAlign={false}
              url={foot ? "/assets/world/football.glb" : "/assets/world/tennis-ball.glb"}
            />
          )}
        </group>
        {!basket && (
          <Billboard>
            <mesh renderOrder={5}>
              <ringGeometry args={foot ? [0.27, 0.36, 24] : [0.15, 0.205, 24]} />
              <meshBasicMaterial
                color={foot ? "#fffbe5" : "#e6ff49"}
                transparent
                depthTest={false}
                depthWrite={false}
              />
            </mesh>
          </Billboard>
        )}
      </group>
      <mesh ref={shadow} rotation-x={-Math.PI / 2}>
        <circleGeometry args={[0.22, 16]} />
        <meshBasicMaterial color="#172832" transparent opacity={0.55} />
      </mesh>
    </>
  );
}
