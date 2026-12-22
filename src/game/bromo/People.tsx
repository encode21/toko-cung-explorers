/** @jsxImportSource @/game/jsx */
import { useFrame } from "@react-three/fiber";
import { Suspense, useEffect, useMemo, useRef, useState } from "react";
import { Vector3, type Group, type Object3D } from "three";
import { useGame } from "@/state/game-store";
import { avoidCamps } from "./camping";
import { mobilityNow, useMobility } from "../mobility/store";
import { readParachuteGrip } from "../avatar/hand-grip";
import { SelfiePhone, SelfieStick } from "../photo/SelfieStick";
import type { SelfieAim } from "../photo/photo-camera";
import { LodAvatar } from "../npc/LodAvatar";
import { people, personAt, personHeight, positions, type Person } from "./places";
import { useBromoTrip } from "./trip";
import { Horse } from "./HorseRide";
import { horseGround, touristAt, TOUR_RIDERS } from "./horse";
import { vent } from "./crater-relief";
import { sitOnHorse } from "./saddle";

/** Drivers, stall keepers and travellers, drawn with the game's own characters. */
export function BromoPeople() {
  const cx = useGame((s) => Math.round(s.playerPos[0] / 30) * 30),
    cz = useGame((s) => Math.round(s.playerPos[2] / 30) * 30);
  const talk = useBromoTrip((s) => s.talk);
  useEffect(() => {
    if (!talk) return;
    const timer = setTimeout(() => useBromoTrip.setState({ talk: null }), 4500);
    return () => clearTimeout(timer);
  }, [talk]);
  useEffect(() => () => useBromoTrip.setState({ talk: null }), []);
  return (
    <>
      {people
        .filter((p) => Math.hypot(p.x - cx, p.z - cz) < 115)
        .map((p) => (
          <Local key={p.id} person={p} said={talk?.id === p.id ? talk.text : undefined} />
        ))}
      {cx > -5550 && cx < -4830 && cz > -6470 && cz < -5660 && <TrailRiders />}
    </>
  );
}

const riders = [
  "npc-shopper-1",
  "npc-pedestrian-2",
  "npc-hijab-a",
  "npc-shopper-3",
  "npc-shopper-2",
];

/** Only mount nearby pairs. Keep the short tracking shots clear of crossing riders. */
function TrailRiders() {
  const [near, setNear] = useState<number[]>([]);
  const scan = useRef(0);
  const filming = useBromoTrip((s) => s.horse);
  useFrame(({ clock }) => {
    if (clock.elapsedTime < scan.current) return;
    scan.current = clock.elapsedTime + 0.5;
    const [px, , pz] = useGame.getState().playerPos;
    const now = mobilityNow() / 1000;
    const ids: number[] = [];
    for (let i = 0; i < TOUR_RIDERS; i++) {
      const { x, z } = touristAt(i, now);
      const distance = Math.hypot(x - px, z - pz);
      if (distance < 78 && (!filming || distance > 18)) ids.push(i);
    }
    if (ids.length !== near.length || ids.some((id, i) => id !== near[i])) setNear(ids);
  });
  return (
    <Suspense fallback={null}>
      {near.map((index) => (
        <TrailRider key={index} index={index} />
      ))}
    </Suspense>
  );
}

function TrailRider({ index }: { index: number }) {
  const mount = useRef<Group>(null);
  useFrame(() => {
    const at = touristAt(index, mobilityNow() / 1000);
    const camps = useMobility.getState().camping?.list;
    if (camps?.length) avoidCamps(at, camps, true);
    const { x, y, z, yaw, pitch } = camps?.length ? horseGround(at.x, at.z, at.yaw, 0.05) : at;
    mount.current!.position.set(x, y, z);
    mount.current!.rotation.set(-pitch, yaw, 0, "YXZ");
  }, -0.5);
  return (
    <group ref={mount}>
      <Horse>
        <LodAvatar
          lodId={`bromo-berkuda-${index}`}
          avatarId={riders[index % riders.length]!}
          animation="RideBike"
          sportPose={sitOnHorse}
        />
      </Horse>
    </group>
  );
}

const palm = new Vector3();
/** Arms held up over the idle clip. Both character rigs share the joint order, not the names. */
function raisePhone(scene: Object3D, hands: ("Right" | "Left")[]) {
  const explorer = !!scene.getObjectByName("RightElbow");
  for (const side of hands) {
    const inward = side === "Right" ? 1 : -1;
    scene
      .getObjectByName(side + (explorer ? "Arm" : "UpperArm"))
      ?.rotation.set(-1.25, 0, (explorer ? 0.3 : -0.3) * inward);
    scene.getObjectByName(side + (explorer ? "Elbow" : "LowerArm"))?.rotation.set(-0.42, 0, 0);
  }
}
/** Held between both raised hands, whichever level of detail is drawn. */
function Phone() {
  const root = useRef<Group>(null);
  useFrame(() => {
    const phone = root.current!,
      person = phone.parent!;
    phone.visible =
      readParachuteGrip(person, "Left", person, palm) &&
      readParachuteGrip(person, "Right", person, phone.position);
    phone.position.lerp(palm, 0.5);
    phone.position.y += 0.08;
    phone.position.z += 0.08;
  });
  return (
    <group ref={root}>
      <group rotation-z={Math.PI / 2}>
        <SelfiePhone />
      </group>
    </group>
  );
}
const straight = { current: [0, 0] as SelfieAim };

function Local({ person, said }: { person: Person; said: string | undefined }) {
  const root = useRef<Group>(null);
  const speed = useRef(0);
  const pause = useRef(0);
  useEffect(
    () => () => {
      positions.delete(person.id);
    },
    [person.id],
  );
  // The two visitors on the rim glance between the vent and the plume.
  // Both the nearby rig and its distant replacement expose a Head bone.
  const tilt = useRef(0);
  const lookout = useMemo(() => {
    const { photo } = person;
    if (photo)
      return (scene: Object3D) =>
        raisePhone(scene, photo === "selfie" ? ["Right"] : ["Right", "Left"]);
    if (Math.hypot(person.x - vent.x, person.z - vent.z) > 235) return;
    return (scene: Object3D) => {
      const head = scene.getObjectByName("Head");
      if (head) head.rotation.x = tilt.current;
    };
  }, [person]);
  const seen = useRef(false);
  useFrame(({ clock }, delta) => {
    if (!root.current) return;
    const [px, , pz] = useGame.getState().playerPos;
    const now = mobilityNow() / 1000;
    // Stop to talk, then carry on from the shared timetable.
    if (said && !seen.current) pause.current = now;
    seen.current = !!said;
    const at = personAt(person, said ? pause.current : now);
    avoidCamps(at, useMobility.getState().camping?.list, !!person.to);
    if (lookout) {
      const target = said ? 0 : 0.15 + 0.34 * Math.sin(clock.elapsedTime * 0.46 + person.x);
      tilt.current += (target - tilt.current) * (1 - Math.exp(-5 * delta));
    }
    speed.current = said ? 0 : at.speed;
    root.current.position.set(at.x, personHeight(person, at.x, at.z), at.z);
    root.current.rotation.y =
      said && !person.pose && !person.photo ? Math.atan2(px - at.x, pz - at.z) : at.yaw;
    positions.set(person.id, at);
  });
  return (
    <group ref={root}>
      <group name="CharacterVisual">
        <LodAvatar
          lodId={person.id}
          avatarId={person.avatar}
          speed={speed}
          {...(lookout && { sportPose: lookout })}
          animation={person.pose ?? (said ? "Talk" : undefined)}
        />
      </group>
      {person.photo === "view" && <Phone />}
      {person.photo === "selfie" && <SelfieStick aim={straight} />}
    </group>
  );
}
