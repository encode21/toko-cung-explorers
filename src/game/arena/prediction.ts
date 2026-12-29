import { beginMove, DT, motion, type ArenaMap, type Point } from "../../../relay/arena-world.mjs";

type Body = Point & { yaw: number; ack: number; held: number };
type Drive = {
  x: number;
  z: number;
  run: boolean;
  jump: boolean;
  aim: boolean;
  crouch: boolean;
  lean: number;
};
type Step = Drive & {
  /** End of the frame in ms, and the seconds it simulated. */
  at: number;
  dt: number;
  yaw: number;
  press: Record<string, boolean>;
  /** The packet that carries these presses. */
  seq: number;
};

/**
 * A snapshot shows where the relay was one round trip ago. Start from it and run the frames the
 * relay has not simulated yet, so the fighter never slides back to an old position.
 */
export function createPrediction() {
  let steps: Step[] = [];
  function run(body: Body, step: Step, press: Step["press"], map: ArenaMap, dt: number) {
    body.yaw = step.yaw;
    beginMove(body, step, press, map, true);
    motion(body, step, map, true, dt);
  }
  return {
    clear() {
      steps = [];
    },
    advance(body: Body, step: Step, map: ArenaMap) {
      steps.push(step);
      run(body, step, step.press, map, step.dt);
    },
    /** `sentAt` is when the packet the relay last used left this device. */
    replay(body: Body, map: ArenaMap, sentAt: number | undefined) {
      const newest = steps.at(-1)?.at ?? 0;
      // An open menu sends nothing. The relay then idles the fighter, so its snapshot is enough.
      if (sentAt === undefined || newest - sentAt > 1000) return this.clear();
      const seen = sentAt + body.held * DT * 1000;
      const { ack } = body;
      steps = steps.filter((s) => s.at > seen || s.seq > ack);
      let waiting: Step["press"] = {};
      for (const s of steps) {
        // A press the relay has not received yet must survive, even when its frame is skipped.
        if (s.seq > ack) waiting = { ...waiting, ...s.press };
        const dt = Math.min(s.dt, (s.at - seen) / 1000);
        if (dt <= 0) continue;
        run(body, s, waiting, map, dt);
        waiting = {};
      }
    },
  };
}
