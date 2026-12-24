/** @jsxImportSource @/game/jsx */
import { useRef, useState } from "react";
import { useFrame } from "@react-three/fiber";
import type { Group } from "three";
import type { AvatarAnimation } from "@/game/avatar/avatar-source";
import { LodAvatar } from "@/game/npc/LodAvatar";
import { turnToward } from "@/game/npc/behavior";
import { SpeechBubble } from "@/game/net/PlayerChatBubble";
import { PersonCollider } from "@/game/physics/PersonCollider";
import { connectionId } from "@/net/channel-store";
import { mobilityNow, useMobility } from "@/game/mobility/store";
import { ownVehicle, publishImpact, renderedVehicles } from "@/game/vehicles/runtime";
import { VEHICLE_DEFINITIONS } from "@/game/vehicles/definitions";
import type { RidePose } from "@/game/vehicles/model";
import { PATROL_WAGON } from "./patrol-car";
import {
  PATROL_IDS,
  PURSUIT_WAIT,
  pursuingCar,
  settleTicket,
  ticketPatrol,
  ticketLine,
  usePolice,
} from "./police";
import { besideDoor, officerWalk, STOP, type OfficerSpot } from "./police-stop";
import { trafficVehicles } from "./traffic-runtime";
import { useNpcImpact } from "./useNpcImpact";

type Shown = OfficerSpot & { y: number; say?: string };

/** One policeman on foot. `read` returns his place this frame, or null while he sits in the car. */
function Officer({ id, read }: { id: string; read: (dt: number) => Shown | null }) {
  const root = useRef<Group>(null);
  const body = useRef<Group>(null);
  const animation = useRef<AvatarAnimation | undefined>("Idle");
  const speed = useRef(0);
  const [out, setOut] = useState(false);
  const [say, setSay] = useState<string>();
  const { knocked } = useNpcImpact(id, root, body, out);
  useFrame((_, raw) => {
    const g = root.current;
    if (!g || knocked) return;
    const dt = Math.min(raw, 0.12);
    const p = read(dt);
    if (!!p !== out) setOut(!!p);
    if (p?.say !== say) setSay(p?.say);
    g.visible = !!p;
    if (!p) return;
    g.position.set(p.x, p.y, p.z);
    g.rotation.y = out ? turnToward(g.rotation.y, p.yaw, dt) : p.yaw;
    animation.current = p.moving ? "Walk" : "Idle";
    speed.current = p.moving ? 2.6 : 0;
  });
  return (
    <>
      <group ref={root} name={`Officer:${id}`} visible={false}>
        {out && (
          <group ref={body}>
            <LodAvatar
              lodId={`officer:${id}`}
              avatarId="npc-polisi"
              animation={animation}
              speed={speed}
            />
          </group>
        )}
        {out && say && <SpeechBubble senderId={id} text={say} height={2.3} />}
      </group>
      {out && <PersonCollider target={root} npcId={id} disabled={knocked} />}
    </>
  );
}

/** Every client derives the same walk from the pursuit in the traffic snapshot. */
function StopOfficer({ id }: { id: string }) {
  // The driver may leave while he walks back, so keep the place where the car stood.
  const stop = useRef<{ at: number; ride: RidePose } | null>(null);
  return (
    <Officer
      id={`officer-${id}`}
      read={() => {
        const car = trafficVehicles.get(id);
        if (!car?.stoppedAt || !car.pursuing) {
          stop.current = null;
          return null;
        }
        const ride = useMobility
          .getState()
          .vehicles?.find((v) =>
            v.occupants.some((s) => s.seat === 0 && s.connectionId === car.pursuing),
          );
        const pose = ride && (renderedVehicles.get(ride.id) ?? ride.pose);
        if (stop.current?.at !== car.stoppedAt)
          stop.current = pose ? { at: car.stoppedAt, ride: { ...pose } } : null;
        if (!stop.current || !ride) return null;
        const age = mobilityNow() - car.stoppedAt;
        const spot = officerWalk(
          age,
          { x: car.x, z: car.z, yaw: Math.atan2(car.dx, car.dz) },
          PATROL_WAGON,
          stop.current.ride,
          VEHICLE_DEFINITIONS[ride.model],
        );
        const mine = car.pursuing === connectionId;
        const say = spot?.talking ? ticketLine(age, mine) : undefined;
        if (mine) {
          if (usePolice.getState().line !== (say ?? "")) usePolice.setState({ line: say ?? "" });
          if (age >= STOP.fine) settleTicket();
        }
        return spot && { ...spot, y: (car.y ?? 0) + 0.02, ...(say ? { say } : {}) };
      }}
    />
  );
}

/** Ask the traffic host for a patrol car, and never keep a paid fine secret when none can come. */
function TicketRunner() {
  const sent = useRef({ id: "", at: 0 });
  useFrame(() => {
    const { ticket } = usePolice.getState();
    if (!ticket) {
      if (!pursuingCar() && usePolice.getState().line) usePolice.setState({ line: "" });
      return;
    }
    const now = performance.now();
    if (sent.current.id !== ticket.id) {
      sent.current = { id: ticket.id, at: now };
      const ride = ownVehicle();
      const patrol = ticketPatrol();
      if (ride && patrol && !pursuingCar())
        publishImpact(ride, 0, mobilityNow(), [], undefined, undefined, patrol);
    } else if (!pursuingCar() && now - sent.current.at > PURSUIT_WAIT) settleTicket();
  });
  return null;
}

export function PatrolOfficers() {
  return (
    <>
      <TicketRunner />
      {PATROL_IDS.map((id) => (
        <StopOfficer key={id} id={id} />
      ))}
    </>
  );
}

const POST = { x: -151.1, z: -669, yaw: -2.3 };
/** Walks from the kerb to the driver of the stopped local car and asks for the papers. */
export function RaziaOfficer() {
  const at = useRef({ ...POST });
  return (
    <Officer
      id="police-check"
      read={(dt) => {
        const wait = useMobility.getState().traffic?.inspection ?? null;
        const ride = ownVehicle();
        const pose = ride && renderedVehicles.get(ride.id);
        const stopped = !!pose && wait !== null && pose.z >= -687 && Math.abs(pose.speed) < 0.5;
        const goal =
          stopped && ride ? besideDoor(pose, VEHICLE_DEFINITIONS[ride.model]) : { ...POST };
        const p = at.current;
        const dx = goal.x - p.x,
          dz = goal.z - p.z,
          d = Math.hypot(dx, dz);
        const step = Math.min(d, 2.6 * dt);
        if (d > 0.01) {
          p.x += (dx / d) * step;
          p.z += (dz / d) * step;
        }
        const moving = d > 0.15;
        const atWindow = stopped && !moving;
        const police = usePolice.getState();
        if (police.atWindow !== atWindow) usePolice.setState({ atWindow });
        // The papers count for one inspection only.
        if (wait === null && police.papers) usePolice.setState({ papers: false });
        const say = !atWindow
          ? undefined
          : wait === 0
            ? "Surat lengkap. Silakan jalan."
            : police.papers
              ? "Sebentar, saya periksa."
              : "Permisi, boleh lihat SIM dan STNK?";
        return {
          x: p.x,
          y: 0.1,
          z: p.z,
          yaw: moving ? Math.atan2(dx, dz) : goal.yaw,
          moving,
          talking: atWindow,
          ...(say ? { say } : {}),
        };
      }}
    />
  );
}
