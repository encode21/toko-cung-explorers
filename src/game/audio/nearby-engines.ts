import type { RidePose } from "../vehicles/model";
import { getAudioContext } from "./audio-context";
import { audioBus, useAudioSettings, worldAudioAudible } from "./audio-manager";
import { engineLayers } from "./engine-layers";
import { reverseVoice, startEngine, startModelEngine } from "./ride-engine";
import { rideEngineParams, type RideGearbox, type RideKind } from "./ride-engine-params";
import { distanceGain } from "./world-acoustics";

type Ride = { id: string; model: string; pose: RidePose; box: RideGearbox; rpm: number };

function voice(ctx: AudioContext, kind: RideKind, model: string, speed: number) {
  const volume = ctx.createGain();
  volume.gain.value = 0;
  const stereo = ctx.createStereoPanner();
  volume.connect(stereo).connect(audioBus("vehicle"));
  const layers = engineLayers(kind);
  const own = startModelEngine(ctx, volume, kind, model);
  let motor: ReturnType<typeof startEngine> | undefined;
  const reverse = reverseVoice(ctx, volume, kind);
  return {
    kind,
    layers,
    own,
    /** The common engine, for models without a recording or while it is not available. */
    get motor() {
      const needed = own.raptor ? !own.raptor.ready : !own.gtr && (!own.race || own.race.failed);
      if (needed) return (motor ??= startEngine(ctx, volume, kind, layers));
      motor?.stop();
      return (motor = undefined);
    },
    reverse,
    speed,
    /** Smoothed acceleration. Packets carry no throttle. */
    push: 0,
    at: ctx.currentTime,
    volume,
    stereo,
    stop() {
      motor?.stop();
      (own.race ?? own.raptor ?? own.gtr)?.stop();
      reverse.stop();
      volume.disconnect();
      stereo.disconnect();
    },
  };
}

/** Separate from ambient traffic so NPCs cannot crowd out an approaching driver. */
export function createNearbyEngines() {
  const voices = new Map<string, ReturnType<typeof voice>>();
  let next = 0;
  function stop() {
    for (const v of voices.values()) v.stop();
    voices.clear();
  }
  return {
    stop,
    due(seconds: number) {
      if (seconds < next) return false;
      next = seconds + 0.05;
      if (worldAudioAudible() && useAudioSettings.getState().vehicle > 0) return true;
      stop();
      return false;
    },
    update(
      rides: Ride[],
      [x, y, z]: readonly [number, number, number],
      camera: readonly number[],
      inside: boolean,
    ) {
      const ctx = getAudioContext();
      if (!ctx) return;
      const selected = rides
        .flatMap((ride) => {
          if (ride.box.kind === "electric") return [];
          const dx = ride.pose.x - x,
            dz = ride.pose.z - z;
          const distance = Math.hypot(dx, ride.pose.y - y, dz);
          if (distance >= 60) return [];
          // Camera's right vector, relative to the listener rather than the chase camera.
          const pan = (dx * camera[0]! + dz * camera[2]!) / Math.max(distance, 3);
          return [{ ride, distance, pan }];
        })
        .sort((a, b) => a.distance - b.distance)
        .slice(0, 3);
      for (const [id, v] of voices) {
        const current = selected.find(({ ride }) => ride.id === id);
        if (!current || current.ride.box.kind !== v.kind || v.layers !== engineLayers(v.kind)) {
          v.stop();
          voices.delete(id);
        }
      }
      for (const { ride, distance, pan } of selected) {
        const v = voices.get(ride.id) ?? voice(ctx, ride.box.kind, ride.model, ride.pose.speed);
        voices.set(ride.id, v);
        const level =
          (distanceGain(distance, 60) * (inside ? 0.15 : 0.75)) / Math.sqrt(selected.length);
        const now = ctx.currentTime;
        v.stereo.pan.setTargetAtTime(pan, now, 0.06);
        v.volume.gain.setTargetAtTime(level, now, 0.08);
        const { speed } = ride.pose;
        if (now > v.at) {
          v.push += ((speed - v.speed) / (now - v.at) - v.push) * 0.25;
          v.speed = speed;
          v.at = now;
        }
        const gas = v.push * Math.sign(speed) > -1.5;
        const load = gas ? Math.max(ride.box.load, ride.rpm * 0.65) : ride.box.load;
        const params = rideEngineParams(ride.box.kind, speed, load, false, ride.rpm);
        v.reverse.mix(params, speed, now);
        v.motor?.tune(params, load, now);
        const box = { ...ride.box, rpm: ride.rpm, load };
        const motor = params.motor * (1 - 0.65 * box.lift);
        v.own.race?.tune(box, speed, false, motor, now);
        v.own.raptor?.tune(box, Number(gas), motor, now);
        v.own.gtr?.tune(box, false, Number(gas), motor, now);
      }
    },
  };
}
