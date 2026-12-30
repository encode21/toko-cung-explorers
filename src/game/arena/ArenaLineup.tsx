/** @jsxImportSource @/game/jsx */
import { useFrame, useThree } from "@react-three/fiber";
import { Suspense, useMemo, useRef } from "react";
import { AdditiveBlending, Group, MathUtils, type Points } from "three";
import { avatarFromSeed } from "@/identity/avatar";
import { useProfile } from "@/identity/profile-store";
import { useNet } from "@/net/net-store";
import { Gunner } from "./Gunner";
import { ElementalDisplay } from "./DungeonOutfit";
import { lobbySquad, podiumX, roomX, useArena, type Winner } from "./store";
import { LoadingAsset } from "../engine/arrival-assets";
import { Battleground } from "./Battleground";
import { swords } from "../../../relay/arena-world.mjs";
import { CawangHangar } from "./CawangHangar";

// One background pass behind the team, with a misty horizon and a pool of light on the floor.
const stage = `
varying vec2 screen;
void main() {
  vec2 p = screen - vec2(.5, .415);
  float glow = exp(-abs(p.y)*7.0);
  float beam = exp(-abs(p.x)*9.0);
  float edge = 1.0 - 2.5*p.x*p.x;
  vec3 color = vec3(.038,.048,.103) + vec3(.09,.105,.25)*edge;
  color += vec3(.34,.39,.63)*glow*edge;
  color += vec3(.35,.207,.081)*beam*(.55 + glow);
  for (int i=1; i<=3; i++) {
    float ray = abs(p.x) - float(i)*(.11 + p.y*.17);
    color += vec3(.038,.052,.11)*exp(-abs(ray)*53.)*smoothstep(.0,.29,p.y);
  }
  if(p.y < 0.0) {
    color *= .32 + .29*glow;
    color += vec3(.28,.26,.45)*exp(-abs(p.y+.063)*22.0)*edge;
    color += vec3(.33,.18,.075)*beam*glow;
  }
  gl_FragColor = vec4(color,1.);
}`;

function Member({
  player,
  rank,
  gun,
  mine,
  still,
  room,
  spread = 1,
}: {
  player: Pick<Winner, "id" | "kit" | "outfit"> & { connection?: string };
  rank: number;
  gun: boolean;
  mine: boolean;
  still: boolean;
  room: boolean;
  spread?: number;
}) {
  const hunt = useArena((s) => s.huntPreview);
  const root = useRef<Group>(null);
  const age = useRef(0);
  const own = useProfile((s) => s.appearanceDraft ?? s.profile?.avatar);
  const other = useNet((s) => s.roster.find((v) => v.id === player.connection)?.avatar);
  const avatar = useMemo(
    () => (mine ? own : other) ?? avatarFromSeed(player.id),
    [mine, own, other, player.id],
  );
  const size = useThree((s) => s.size);
  // A spread below 1 keeps the group between the two panels of the dungeon lobby.
  const x = room ? roomX(rank) : podiumX(rank) * spread;
  const depth = 4 + Math.abs(x) * 1.8;
  const height = 2 * depth * Math.tan(MathUtils.degToRad(16));
  const width = (height * size.width) / size.height;
  const scale =
    Math.min(height * (gun ? 0.268 : 0.247), width * 0.16) *
    (rank ? 0.845 : 1) *
    (spread < 0.4 ? 0.7 : 1);
  useFrame((_, dt) => {
    const group = root.current!;
    age.current += Math.min(0.05, dt);
    const t = age.current;
    const enter = still ? 1 : MathUtils.smootherstep(t, 0, 0.74);
    group.position.set(x * width, 0, 4 - depth - (1 - enter) * 0.45);
    group.rotation.y =
      -Math.atan((x * width) / depth) +
      (gun ? (x < 0 ? 0.22 : -0.28) : 0.14) +
      (enter - 1) * (rank ? 0.54 : 1.62) +
      (still ? 0 : Math.sin(t * 0.78 + rank) * 0.1);
  });
  return (
    <group ref={root} scale={scale}>
      {gun ? (
        <Gunner avatar={avatar} kit={player.kit} outfit={player.outfit ?? 0} />
      ) : (
        <ElementalDisplay
          avatar={avatar}
          kit={player.kit}
          dungeon={hunt}
          outfit={player.outfit ?? 0}
        />
      )}
      <mesh rotation-x={-Math.PI / 2} position-y={-0.003}>
        <circleGeometry args={[0.604, 48]} />
        <meshBasicMaterial color="#08091b" transparent opacity={0.7} depthWrite={false} />
      </mesh>
      <mesh rotation-x={-Math.PI / 2}>
        <ringGeometry args={[0.58, 0.616, 48]} />
        <meshBasicMaterial
          color={!gun ? swords[player.kit]!.color : rank ? "#94adff" : "#ffcd62"}
        />
      </mesh>
    </group>
  );
}

export function ArenaLineup({ gun, id, still }: { gun: boolean; id: string; still: boolean }) {
  const data = useArena((s) => s.data);
  const winners = data?.room?.phase === "done" ? data.room.podium : null;
  const { team, squad } = lobbySquad(data ?? { room: null }, id);
  const figures =
    winners ?? (data?.room ? squad : [{ id, kit: data?.kit ?? 0, outfit: data?.outfit ?? 0 }]);
  const dust = useRef<Points>(null);
  const glints = useMemo(() => {
    const positions = new Float32Array(128 * 3);
    for (let i = 0; i < 128; i++)
      positions.set([Math.sin(i * 2.4) * 2.8, (i * 0.37) % 2, -1 + Math.cos(i * 4.7)], i * 3);
    return positions;
  }, []);
  useFrame((_, dt) => {
    if (still || !dust.current) return;
    const p = dust.current.geometry.getAttribute("position");
    for (let i = 0; i < p.count; i++) p.setY(i, (p.getY(i) + dt * (0.09 + (i % 4) * 0.04)) % 2);
    p.needsUpdate = true;
  });
  return (
    <>
      {winners ? (
        <mesh frustumCulled={false} renderOrder={-1}>
          <planeGeometry args={[2, 2]} />
          <shaderMaterial
            depthWrite={false}
            depthTest={false}
            vertexShader="varying vec2 screen; void main() { screen = uv; gl_Position = vec4(position.xy,0.,1.); }"
            fragmentShader={stage}
          />
        </mesh>
      ) : gun ? (
        <CawangHangar red={team === 1} />
      ) : (
        <group scale={0.52} position-y={-0.028}>
          <Battleground gun={false} size={2} stage={3} dungeon />
        </group>
      )}
      {(gun || winners) && <hemisphereLight args={["#e5eaff", "#a998cc", 1.65]} />}
      <directionalLight intensity={!gun && !winners ? 1.6 : 2.9} position={[4, 6, 8]} />
      <directionalLight intensity={3.3} color="#8abaff" position={[-2, 3, -4]} />
      <pointLight intensity={2.3} position={[0, 1.4, -0.8]} color="#ffbb50" distance={3} />
      {(winners || !gun) && (
        <points ref={dust}>
          <bufferGeometry>
            <bufferAttribute attach="attributes-position" args={[glints, 3]} />
          </bufferGeometry>
          <pointsMaterial
            color="#ffcf75"
            size={0.018}
            transparent
            opacity={0.86}
            blending={AdditiveBlending}
            depthWrite={false}
          />
        </points>
      )}
      {figures.map((player, rank) => (
        <Suspense fallback={<LoadingAsset />} key={player.id}>
          <Member
            player={player}
            rank={rank}
            gun={gun}
            mine={player.id === id}
            still={still}
            room={gun && !winners && !!data?.room}
            spread={gun || winners ? 1 : figures.length > 3 ? 0.28 : 0.42}
          />
        </Suspense>
      ))}
    </>
  );
}
