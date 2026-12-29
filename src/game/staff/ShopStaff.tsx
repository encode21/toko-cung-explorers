/** @jsxImportSource @/game/jsx */
import { useRef, useState } from "react";
import { useFrame } from "@react-three/fiber";
import type { Group } from "three";
import { useAccount } from "@/auth/useSession";
import { useWarung } from "@/game/warung/store";
import { warungDoorFront } from "@/game/warung/storefront";
import { Billboard, Text } from "@react-three/drei";
import { LodAvatar } from "@/game/npc/LodAvatar";
import { useStaff } from "./store";
import type { StaffKind } from "./types";

const LOOK: Partial<Record<StaffKind, { avatar: string; x: number; outside: number }>> = {
  guard: { avatar: "npc-store-staff", x: -1.35, outside: 1.4 },
  courier: { avatar: "npc-courier", x: 1.35, outside: 2.8 },
};
type Where = "porch" | "lot" | "counter";
/**
 * Behind the interior counter, or outside to the right of the door: the porch is walled in, and the
 * delivery admin and parcels use the left side. The full-size village shop also stacks cartons out front.
 */
const post = (kind: StaffKind, where: Where, front: number) =>
  where === "counter"
    ? { x: LOOK[kind]!.x, z: -2.15 }
    : { x: LOOK[kind]!.outside, z: front + (where === "porch" ? 1.2 : 0.5) };

function StaffActor({
  kind,
  name,
  where,
  front,
}: {
  kind: StaffKind;
  name: string;
  where: Where;
  front: number;
}) {
  const ref = useRef<Group>(null);
  const action = useWarung((s) => (where === "counter" && kind === "guard" ? s.guardAction : null));
  const look = LOOK[kind]!;
  const at = post(kind, where, front);
  useFrame((_, dt) => {
    if (!ref.current) return;
    const x = action?.kind === "confront" ? -0.85 : action ? -2.1 : at.x;
    ref.current.position.x += (x - ref.current.position.x) * Math.min(1, dt * 6);
  });
  return (
    <group name={`StaffMember-${kind}`} ref={ref} position={[at.x, 0, at.z]}>
      <LodAvatar
        lodId={`staff:${where}:${kind}`}
        avatarId={look.avatar}
        animation={action?.kind === "confront" ? "Angry" : action ? "Wave" : "Idle"}
      />
      <Billboard position={[0, 2.15, 0]} visible={!action}>
        <Text
          fontSize={0.16}
          maxWidth={2.4}
          textAlign="center"
          color="#fff6d0"
          outlineWidth={0.02}
          outlineColor="#3a2414"
        >
          {action?.kind === "confront" ? "😠 Penjaga warung" : action ? "Melayani antrean" : name}
        </Text>
      </Billboard>
    </group>
  );
}

const FAREWELL_KEY = "tc-staff-farewell-seen";
const WAVE_SECONDS = 4;
const WALK_SECONDS = 4;
const FAREWELL_MAX_AGE_MS = 24 * 60 * 60 * 1000;
const seenFarewell = (account: string) => {
  try {
    return Number(localStorage.getItem(`${FAREWELL_KEY}:${account}`) ?? 0);
  } catch {
    return 0;
  }
};

/** One-shot goodbye: the unpaid employee waves with their message, then walks off toward the street. */
function FarewellActor({
  id,
  kind,
  text,
  where,
  front,
  onDone,
}: {
  id: number;
  kind: StaffKind;
  text: string;
  where: Where;
  front: number;
  onDone: () => void;
}) {
  const ref = useRef<Group>(null);
  const clock = useRef(0);
  const [walking, setWalking] = useState(false);
  const look = LOOK[kind]!;
  const at = post(kind, where, front);
  useFrame((_, dt) => {
    if (!ref.current) return;
    clock.current += dt;
    if (clock.current > WAVE_SECONDS && !walking) setWalking(true);
    if (clock.current > WAVE_SECONDS) ref.current.position.z += dt * 1.4;
    if (clock.current > WAVE_SECONDS + WALK_SECONDS) {
      onDone();
    }
  });
  return (
    <group name={`StaffFarewell-${id}`} ref={ref} position={[at.x, 0, at.z]}>
      <LodAvatar
        lodId={`staff-farewell:${where}:${kind}`}
        avatarId={look.avatar}
        animation={walking ? "Walk" : "Wave"}
      />
      <Billboard position={[0, 2.3, 0]} visible={!walking}>
        <Text
          fontSize={0.15}
          maxWidth={2.6}
          textAlign="center"
          color="#fff6d0"
          outlineWidth={0.02}
          outlineColor="#3a2414"
        >
          {text}
        </Text>
      </Billboard>
    </group>
  );
}

/** Hired warung staff, standing where the shop actually is. `front` is the door plane of a fitted city lot. */
export function ShopStaff({ where, front = warungDoorFront() }: { where: Where; front?: number }) {
  const account = useAccount((s) => s.user?.id);
  return account ? (
    <StaffRoster key={account} account={account} where={where} front={front} />
  ) : null;
}

function StaffRoster({ account, where, front }: { account: string; where: Where; front: number }) {
  const staff = useStaff((s) => s.data?.staff);
  const messages = useStaff((s) => s.data?.messages);
  const [seen, setSeen] = useState(() => seenFarewell(account));
  const hired = (staff ?? []).filter(
    (e) => e.business === "warung" && e.status === "active" && LOOK[e.kind],
  );
  // Play oldest first so simultaneous departures do not skip another employee's goodbye.
  const farewell = messages
    ?.filter(
      (m) =>
        m.type === "STAFF_LEFT" &&
        m.id > seen &&
        // A new device or cleared storage must not replay an old goodbye.
        Date.now() - Date.parse(m.at) < FAREWELL_MAX_AGE_MS &&
        LOOK[m.kind] &&
        !messages.some(
          (newer) => newer.type === "STAFF_LEFT" && newer.kind === m.kind && newer.id > m.id,
        ) &&
        staff?.some((e) => e.kind === m.kind && e.status === "left"),
    )
    .sort((a, b) => a.id - b.id)[0];
  if (!hired.length && !farewell) return null;
  return (
    <group name={`ShopStaff-${where}`}>
      {hired.map((member) => (
        <StaffActor
          key={member.kind}
          kind={member.kind}
          name={member.name}
          where={where}
          front={front}
        />
      ))}
      {farewell && (
        <FarewellActor
          key={farewell.id}
          id={farewell.id}
          kind={farewell.kind}
          text={farewell.text}
          where={where}
          front={front}
          onDone={() => {
            try {
              localStorage.setItem(`${FAREWELL_KEY}:${account}`, String(farewell.id));
            } catch {
              /* Private mode still tracks departures for this mounted shop. */
            }
            setSeen(farewell.id);
          }}
        />
      )}
    </group>
  );
}
