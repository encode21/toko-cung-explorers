import { Group } from "three";
import type { PetKind } from "./model";

/** Initial unscaled support while the controller chunk is in flight.
 * Sampled from the mounted rest pose at t=0. positionRider applies world scale
 * exactly once. The real hand, head or spine takes over as soon as it loads. */
export function initialPetSeat(kind: PetKind, mounted: boolean) {
  const body = new Group();
  let grip: Group | undefined,
    mountPoint: Group | undefined,
    saddleHeight = 0;
  if (mounted)
    switch (kind) {
      case "gorila":
        grip = new Group();
        grip.position.set(0.61481223, 0.78879822, 1.02053681);
        grip.rotation.y = -0.12;
        saddleHeight = 0.458;
        break;
      case "naga_merah":
        mountPoint = new Group();
        mountPoint.position.set(0, 1.04, 0.072);
        mountPoint.rotation.x = 0.105;
        saddleHeight = 0.32;
        break;
      case "naga_mecha":
        body.position.y = 0.826;
        saddleHeight = 0.315;
        break;
      case "pegasus":
        body.position.y = 0.895;
        saddleHeight = 0.352;
        break;
      case "feniks":
        body.position.y = 0.503;
        saddleHeight = 0.352;
        break;
      case "raptor":
        body.position.y = 0.758;
        saddleHeight = 0.267;
        break;
    }
  return { body, grip, mountPoint, saddleHeight };
}
