/** @jsxImportSource @/game/jsx */
import { useRef, useMemo } from "react";
import { useFrame } from "@react-three/fiber";
import { Group, Mesh, Vector3, type Object3D } from "three";
import { Text, Billboard } from "@react-three/drei";
import { Model } from "@/game/world/Model";
import { BaseAvatarV2 } from "@/game/avatar/BaseAvatarV2";
import { readParachuteGrip } from "@/game/avatar/hand-grip";
import { useProfile } from "@/identity/profile-store";
import { DEFAULT_EXPLORER } from "@/identity/explorer";
import { basketballJump } from "./basketball-motion";
import { avatarFromSeed } from "@/identity/avatar";
import { connectionId } from "@/net/channel-store";
import { useNet } from "@/net/net-store";
import { Basketball } from "./Basketball";
import { celebrationPose, FINAL_PLAY } from "./celebration";
import { courtFrame, ownMatch, useSports } from "./sports";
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
    otherElbow: scene.getObjectByName(explorer ? "LeftElbow" : "LeftLowerArm"),
    head: scene.getObjectByName("Head"),
    leg: scene.getObjectByName(explorer ? "RightLeg" : "RightUpperLeg"),
    knee: scene.getObjectByName(explorer ? "RightKnee" : "RightLowerLeg"),
  };
}
function AthleteView({
  court,
  index,
  site,
  resultAt,
}: {
  court: number;
  index: number;
  site: Site;
  resultAt: number | undefined;
}) {
  const a = useSports((s) => s.matches.find((m) => m.court === court)?.players[index]);
  const self = a?.id === connectionId;
  const own = useProfile((s) => s.appearanceDraft ?? s.profile?.avatar);
  const remote = useNet((s) => s.roster.find((p) => p.id === a?.id));
  const tint = a?.keeper ? "#f0b529" : a?.team ? "#de4b3d" : "#1766c4";
  const foot = site.sport === "football";
  const basket = site.sport === "basketball";
  const carrying = useSports(
    (s) => (basket || foot) && s.matches.find((m) => m.court === court)?.carrier === index,
  );
  const defending = useSports(
    (s) => basket && s.matches.find((m) => m.court === court)?.serve !== a?.team,
  );
  const body = useRef<Group>(null);
  const dribble = useRef(0);
  const avatar = useMemo(() => {
    const base =
      (self ? own : remote?.avatar) ??
      avatarFromSeed(
        basket ? "court-" + index * 19 + "hoop" : (foot ? "gbk-" : "racket-") + index * 19 + "-kit",
      );
    // Use the same court kit on drafted, remote and bot avatars, without persisting it.
    const look = base.explorer ?? DEFAULT_EXPLORER;
    return {
      ...base,
      outfitColor: tint,
      explorer: {
        ...look,
        top: "tshirt",
        bottom: "shorts",
        footwear: "sneakers",
        back: "none",
        bag: "none",
        aura: "none",
        headwear: "none",
        neck: "none",
        colors: {
          ...look.colors,
          skin: base.explorer?.colors.skin ?? base.skin,
          hair: base.explorer?.colors.hair ?? base.hairColor,
          jacket: tint,
          pants: tint,
          trim: "#fff5dc",
          shoes: "#f8f6ee",
        },
      },
    };
  }, [index, tint, self, own, remote?.avatar, foot, basket]);
  const root = useRef<Group>(null),
    racket = useRef<Group>(null),
    speed = useRef(0);
  const ceremony = useRef<ReturnType<typeof celebrationPose> | null>(null);
  const hand = useMemo(() => new Vector3(), []);
  useFrame(({ clock }, dt) => {
    const g = root.current;
    if (!a || !g) return;
    if (resultAt !== undefined && body.current) {
      speed.current = 0;
      const ms = performance.now() - resultAt - FINAL_PLAY;
      if (ms < 0) return;
      const match = ownMatch(useSports.getState());
      if (!match) return;
      const pose = celebrationPose(match, a, ms / 1000);
      ceremony.current = pose;
      g.position.set(pose.x, 0, pose.z);
      g.rotation.y = 0;
      body.current.position.y = pose.lift;
      body.current.rotation.y = pose.yaw;
      return;
    }
    if (ceremony.current && body.current) {
      ceremony.current = null;
      body.current.position.y = 0;
      body.current.rotation.y = 0;
    }
    const match = (foot || basket) && useSports.getState().matches.find((m) => m.court === court);
    const frame = match ? courtFrame(match, clock.elapsedTime) : undefined;
    const pose = frame?.players[index] ?? a;
    if (basket && frame) dribble.current = frame.ball.y;
    const dist = Math.hypot(pose.x - g.position.x, pose.z - g.position.z);
    const t = dist > 2 ? 1 : 1 - Math.exp(-18 * dt);
    if (foot || basket) {
      const speedNow = dist > 2 ? 0 : Math.min(7.5, dist / Math.max(dt, 0.001));
      speed.current += (speedNow - speed.current) * t;
      g.position.set(pose.x, 0, pose.z);
    } else {
      speed.current = Math.min(7.5, dist * 16);
      g.position.x += (a.x - g.position.x) * t;
      g.position.z += (a.z - g.position.z) * t;
    }
    const facing = basket && body.current ? body.current : g;
    facing.rotation.y +=
      Math.atan2(Math.sin(pose.yaw - facing.rotation.y), Math.cos(pose.yaw - facing.rotation.y)) *
      t;
  });
  const skeleton = useRef<ReturnType<typeof joints> | null>(null);
  function sportPose(scene: Object3D) {
    const g = root.current;
    if (!a || !g) return;
    if (skeleton.current?.scene !== scene) skeleton.current = joints(scene);
    const { arm, elbow, left, leg, knee, chest, sign } = skeleton.current;
    if (resultAt !== undefined) {
      const pose = ceremony.current;
      if (!pose) return;
      const { raise, clap, hands, greet, bow } = pose;
      const applause = clap * (0.1 + hands * 0.55);
      arm?.rotation.set(-clap - greet * 0.64, -sign * applause, sign * (raise - greet * 0.34));
      left?.rotation.set(-clap, sign * applause, -sign * raise);
      elbow?.rotation.set(-0.86 * (clap + greet), 0, -sign * greet * 0.46);
      skeleton.current.otherElbow?.rotation.set(-0.86 * clap, 0, 0);
      if (chest) chest.rotation.x = bow * 0.39;
      if (skeleton.current.head) skeleton.current.head.rotation.x = bow * 0.18;
      return;
    }
    const remaining = Math.max(
      0,
      Math.abs(a.swing) - (performance.now() - useSports.getState().at) * 0.03,
    );
    const phase = 1 - remaining / 10,
      reach = remaining > 0 ? Math.sin(phase * Math.PI) : 0;
    if (basket) {
      const jump = basketballJump(a, remaining);
      if (body.current) body.current.position.y = jump;
      if (
        a.stroke === "shot" ||
        a.stroke === "layup" ||
        a.stroke === "board" ||
        a.stroke === "block"
      ) {
        const lift = 0.46 + Math.min(1, remaining / 6, (23 - remaining) / 8) * 2.39;
        arm?.rotation.set(-lift, sign * 0.13, sign * 0.16);
        left?.rotation.set(
          -lift * (a.stroke === "layup" ? 0.46 : 0.96),
          -sign * 0.13,
          -sign * 0.16,
        );
        elbow?.rotation.set(remaining > 13 ? -0.8 : -0.08, 0, 0);
        leg?.rotation.set(-jump * 0.7, 0, 0);
        knee?.rotation.set(jump * 0.95, 0, 0);
      } else if (a.stroke === "pass" || a.stroke === "steal" || a.stroke === "call") {
        arm?.rotation.set(a.stroke === "call" ? -2.8 : -1.6, sign * 0.18, sign * 0.16);
        left?.rotation.set(a.stroke === "pass" ? -1.6 : -0.55, -sign * 0.18, -sign * 0.16);
      } else if (a.stroke === "screen" || a.stroke === "box" || a.stroke === "guard") {
        arm?.rotation.set(-0.5, 0, sign * 1.28);
        left?.rotation.set(-0.5, 0, -sign * 1.28);
      } else if (carrying) {
        const lift = 0.5 + 0.7 * dribble.current;
        const side = (a.hand ?? -1) * (a.stroke === "cross" && remaining > 7 ? -1 : 1);
        const hand = side === 1 ? left : arm;
        hand?.rotation.set(-lift, 0, -side * sign * 0.26);
        if (chest) chest.rotation.x = 0.12;
      } else if (defending && speed.current < 4.5) {
        arm?.rotation.set(-0.34, 0, sign * 0.87);
        left?.rotation.set(-0.34, 0, -sign * 0.87);
        if (chest) chest.rotation.x = 0.13;
      }
      return;
    }
    if (foot) {
      if (a.call) {
        arm?.rotation.set(-2.65, 0, sign * 0.46);
        elbow?.rotation.set(-0.28, 0, 0);
        return;
      }
      if (a.order === "guard") {
        arm?.rotation.set(-0.42, 0, sign * 0.9);
        left?.rotation.set(-0.42, 0, -sign * 0.9);
        if (chest) chest.rotation.x = 0.24;
        return;
      }
      if (!reach || a.stroke === "call") return;
      if (a.stroke === "cut" || a.stroke === "tackle") {
        const cut = a.stroke === "cut";
        const sweep = Math.cos(phase * Math.PI) * reach;
        leg?.rotation.set((cut ? -0.64 : -1.16) * reach, 0, cut ? sweep * 0.96 : 0);
        knee?.rotation.set((cut ? 0.68 : 0.23) * reach, 0, 0);
        arm?.rotation.set(0.66 * reach, 0, sign * reach);
        left?.rotation.set(-0.64 * reach, 0, -sign * reach);
        if (chest) chest.rotation.set(0.25 * reach, 0, cut ? -0.48 * sweep : 0);
        return;
      }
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
      <group ref={body}>
        <BaseAvatarV2 playerAvatar avatar={avatar} speed={speed} sportPose={sportPose} />
      </group>
      {resultAt === undefined && basket && (
        <>
          <mesh position-y={0.062} rotation-x={-Math.PI / 2}>
            <circleGeometry args={[0.46, 24]} />
            <meshBasicMaterial color="#382117" transparent opacity={0.25} depthWrite={false} />
          </mesh>
          {carrying && (
            <mesh position-y={0.085} rotation-x={-Math.PI / 2}>
              <ringGeometry args={[0.68, 0.74, 36]} />
              <meshBasicMaterial color="#fc851e" toneMapped={false} />
            </mesh>
          )}
          {(self || !!a.call) && (
            <Billboard position={a.call ? [0, 2.16, 0] : [0, 0.16, 1.04]}>
              <Text fontSize={0.255} color="#fff" outlineWidth={0.04} outlineColor="#193956">
                {a.call ? "Oper!" : "Kamu"}
              </Text>
            </Billboard>
          )}
        </>
      )}
      {resultAt === undefined && foot && carrying && (
        <mesh position-y={0.086} rotation-x={-Math.PI / 2}>
          <ringGeometry args={[0.72, 0.8, 36]} />
          <meshBasicMaterial color="#fff9d7" toneMapped={false} />
        </mesh>
      )}
      {resultAt === undefined && !foot && !basket && (
        <group ref={racket} position={[0.33, 0.9, 0.15]}>
          <Racket tennis={site.sport === "tennis"} />
        </group>
      )}
      <mesh visible={resultAt === undefined} rotation-x={-Math.PI / 2} position-y={0.084}>
        <ringGeometry args={[0.42, self ? 0.65 : 0.53, 36]} />
        <meshBasicMaterial color={self ? "#ffe13b" : tint} />
      </mesh>
      {resultAt === undefined && a.id && !basket && (
        <Billboard position={[0, foot ? 2.5 : 2.18, 0]}>
          <Text
            fontSize={foot ? 0.49 : 0.32}
            color={foot && self ? "#ffe13b" : "white"}
            outlineWidth={foot ? 0.075 : 0.044}
            outlineColor={foot && self ? "#142543" : tint}
          >
            {foot && a.call
              ? a.order === "through"
                ? "Terobos!"
                : "Oper!"
              : self
                ? "Kamu"
                : (remote?.name ?? "Pemain")}
          </Text>
        </Billboard>
      )}
    </group>
  );
}
export function MatchView({ court, site }: { court: number; site: Site }) {
  const resultAt = useSports((s) => (ownMatch(s)?.court === court ? s.resultAt : undefined));
  const count = useSports(
    (s) =>
      s.matches.find((m) => m.court === court && (m.phase === "playing" || resultAt !== undefined))
        ?.players.length ?? 0,
  );
  const ball = useRef<Group>(null),
    spin = useRef<Group>(null),
    shadow = useRef<Mesh>(null);
  const foot = site.sport === "football";
  const basket = site.sport === "basketball";
  useFrame(({ clock }, dt) => {
    const match = useSports.getState().matches.find((m) => m.court === court);
    if (match?.phase !== "playing" || !ball.current || !spin.current || !shadow.current) return;
    const b = (foot || basket ? courtFrame(match, clock.elapsedTime) : match).ball;
    const p = ball.current.position,
      t = foot || basket || Math.hypot(p.x - b.x, p.z - b.z) > 3 ? 1 : 1 - Math.exp(-26 * dt);
    const dx = (b.x - p.x) * t,
      dz = (b.z - p.z) * t;
    spin.current.rotation.x += dz / (foot ? 0.37 : 0.145);
    spin.current.rotation.z -= dx / (foot ? 0.37 : 0.145);
    p.x += dx;
    p.y += (b.y - p.y) * t;
    p.z += dz;
    shadow.current.position.set(p.x, 0.076, p.z);
  });
  if (!count) return null;
  return (
    <>
      {Array.from({ length: count }, (_, i) => (
        <AthleteView key={i} index={i} court={court} site={site} resultAt={resultAt} />
      ))}
      <group ref={ball} visible={resultAt === undefined}>
        {/* Oversized so the ball reads from the chase camera; lifted so it stays on the grass. */}
        <group ref={spin} scale={foot ? 1.5 : 1} position-y={foot ? 0.12 : 0}>
          {basket ? (
            <Basketball />
          ) : (
            <Model
              groundAlign={false}
              url={foot ? "/assets/world/football.glb" : "/assets/world/tennis-ball.glb"}
            />
          )}
        </group>
        {!basket && !foot && (
          <Billboard>
            <mesh renderOrder={5}>
              <ringGeometry args={[0.15, 0.205, 24]} />
              <meshBasicMaterial color="#e6ff49" transparent depthTest={false} depthWrite={false} />
            </mesh>
          </Billboard>
        )}
      </group>
      <mesh ref={shadow} visible={resultAt === undefined} rotation-x={-Math.PI / 2}>
        <circleGeometry args={[foot ? 0.33 : 0.22, 16]} />
        <meshBasicMaterial color="#172832" transparent opacity={0.55} />
      </mesh>
    </>
  );
}
