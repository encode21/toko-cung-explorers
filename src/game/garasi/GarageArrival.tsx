/** @jsxImportSource @/game/jsx */
import { createContext, useContext, useLayoutEffect, useMemo, type ReactNode } from "react";
import { useThree } from "@react-three/fiber";
import { OptionalAsset } from "../engine/OptionalAsset";
import type { Parked } from "./garage-floor";

const ReadyBays = createContext<Set<Parked> | null>(null);

export function GarageArrival({
  cars,
  onReady,
  children,
}: {
  cars: Parked[];
  onReady: (() => void) | undefined;
  children: ReactNode;
}) {
  const scene = useThree((s) => s.scene);
  const ready = useMemo(() => new Set<Parked>(), []);
  useLayoutEffect(() => {
    if (!onReady) return;
    // This canvas draws independently of Kampung. A frame there tells us nothing about this row.
    const previous = scene.onAfterRender;
    scene.onAfterRender = function (...args) {
      previous.apply(this, args);
      if (!cars.every((car) => ready.has(car))) return;
      scene.onAfterRender = previous;
      onReady();
    };
    return () => {
      scene.onAfterRender = previous;
    };
  }, [scene, cars, ready, onReady]);
  return <ReadyBays.Provider value={onReady ? ready : null}>{children}</ReadyBays.Provider>;
}

// Suspense commits this effect with the model, never with its temporary placeholder.
// Use the actual parked object so a cached read cannot satisfy a newer one with the same ID.
function BayReady({ car, ready }: { car: Parked; ready: Set<Parked> }) {
  useLayoutEffect(() => {
    ready.add(car);
    return () => {
      ready.delete(car);
    };
  }, [car, ready]);
  return null;
}

export function GarageVehicleAsset({
  car,
  partsPending,
  fallback,
  children,
}: {
  car: Parked;
  partsPending: boolean;
  fallback: ReactNode;
  children: ReactNode;
}) {
  const ready = useContext(ReadyBays);
  const settled = ready && !partsPending && <BayReady car={car} ready={ready} />;
  return (
    <OptionalAsset
      loading={ready ? null : fallback}
      fallback={
        <>
          {fallback}
          {settled}
        </>
      }
    >
      {children}
      {settled}
    </OptionalAsset>
  );
}
