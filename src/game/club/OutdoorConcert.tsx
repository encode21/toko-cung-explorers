/** @jsxImportSource @/game/jsx */
import { TimedPointLight } from "@/game/time/TimedFixtures";
import { useRef, useState } from "react";
import { useFrame } from "@react-three/fiber";
import { useGame } from "@/state/game-store";
import { ConcertBooths } from "./ConcertBooths";
import { setLocalSocialAnim } from "@/game/social/social-actions";
import { ConcertSet } from "./VenueSet";
import { ClubMusicScreen } from "./ClubMusicScreen";
import { atConcert, CONCERT_CENTER as C } from "./venue-layout";
import { clubCommand, stopDanceOnMove, useClub } from "./store";
import { FAST_TABLET, LOW_QUALITY } from "@/game/engine/quality";

/** Show plaza details on approach. Fast tablets prepare the stage ahead of time. */
const DETAIL_RANGE = LOW_QUALITY ? 38 : 52;

function serveDrink(x: number) {
  const p = useGame.getState().playerPos;
  if (p[1] < -2 || Math.hypot(p[0] - x, p[2] - 0.6) > 3) {
    useGame.getState().setToast("Dekati booth untuk mengambil es jeruk");
    return;
  }
  useGame.getState().setSitting(false);
  stopDanceOnMove();
  setLocalSocialAnim("Drink", 3200);
  useGame.getState().setToast("Es jeruk gratis dari booth komunitas · Selamat menikmati!");
}

/** Walking onto the plaza joins the existing session without replacing the city or teleporting. */
export function OutdoorConcert() {
  const nextCheck = useRef(0);
  const detailCheck = useRef(0);
  const waiting = useRef(false);
  const detailOn = useRef(false);
  const outdoor = useClub((s) => s.inside && s.outdoor);
  const mediaId = useClub((s) => s.data?.mediaId ?? null);
  const [showDetail, setShowDetail] = useState(() => {
    const p = useGame.getState().playerPos;
    const near = Math.hypot(p[0]! - C, p[2]!) < DETAIL_RANGE;
    detailOn.current = near;
    return near;
  });
  useFrame(({ clock }) => {
    if (clock.elapsedTime >= detailCheck.current) {
      detailCheck.current = clock.elapsedTime + 0.5;
      const p = useGame.getState().playerPos;
      const near = Math.hypot(p[0]! - C, p[2]!) < DETAIL_RANGE + (detailOn.current ? 5 : 0);
      if (near !== detailOn.current) {
        detailOn.current = near;
        setShowDetail(near);
      }
    }
    if (clock.elapsedTime < nextCheck.current || waiting.current) return;
    nextCheck.current = clock.elapsedTime + 5;
    const state = useClub.getState();
    if (state.busy) return;
    const nearby = atConcert(useGame.getState().playerPos);
    const action = nearby && !state.inside ? "enter" : !nearby && state.outdoor ? "exit" : null;
    if (action) {
      waiting.current = true;
      void clubCommand(action, { outdoor: true }).finally(() => {
        waiting.current = false;
      });
    }
  });
  // Lights stay mounted: changing the scene's light count recompiles every shader (freeze).
  const lights = (
    <>
      <TimedPointLight position={[C, 5, 4]} circuit="street" intensity={100} distance={23} />
      <TimedPointLight position={[C, 5, -8]} circuit="street" intensity={90} distance={21} />
    </>
  );
  const active = showDetail || outdoor;
  if (!active && !FAST_TABLET) return lights;
  return (
    <>
      {lights}
      <ConcertSet active={active} />
      {active && <ConcertBooths serveDrink={serveDrink} />}
      {outdoor && mediaId && (
        <group position={[C, 3.26, -12.91]} scale={1.36}>
          <ClubMusicScreen color="#ffdca1" mediaId={mediaId} />
        </group>
      )}
    </>
  );
}
