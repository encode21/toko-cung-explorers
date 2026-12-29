import type { RidePose } from "../vehicles/model";
import { getAudioContext } from "./audio-context";
import { audioBus, useAudioSettings, worldAudioAudible } from "./audio-manager";
import { engineLayers } from "./engine-layers";
import { reverseVoice, startEngine } from "./ride-engine";
import { rideEngineParams, type RideKind } from "./ride-engine-params";
import { distanceGain } from "./world-acoustics";

type Ride = { id: string; pose: RidePose; kind: RideKind; rpm: number; load: number };

function voice(ctx: AudioContext, kind: RideKind) {
  const volume = ctx.createGain();
  volume.gain.value = 0;
  const stereo = ctx.createStereoPanner();
  volume.connect(stereo).connect(audioBus("vehicle"));
  const layers = engineLayers(kind);
  const motor = startEngine(ctx, volume, kind, layers);
  const reverse = reverseVoice(ctx, volume, kind);
  return {
    kind,
    layers,
    motor,
    reverse,
    volume,
    stereo,
    stop() {
      motor.stop();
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
          if (ride.kind === "electric") return [];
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
        if (!current || current.ride.kind !== v.kind || v.layers !== engineLayers(v.kind)) {
          v.stop();
          voices.delete(id);
        }
      }
      for (const { ride, distance, pan } of selected) {
        const v = voices.get(ride.id) ?? voice(ctx, ride.kind);
        voices.set(ride.id, v);
        const level =
          (distanceGain(distance, 60) * (inside ? 0.15 : 0.75)) / Math.sqrt(selected.length);
        const now = ctx.currentTime;
        v.stereo.pan.setTargetAtTime(pan, now, 0.06);
        v.volume.gain.setTargetAtTime(level, now, 0.08);
        const load = Math.max(ride.load, ride.rpm * 0.65);
        const params = rideEngineParams(ride.kind, ride.pose.speed, load, false, ride.rpm);
        v.reverse.mix(params, ride.pose.speed, now);
        v.motor.tune(params, load, now);
      }
    },
  };
}
