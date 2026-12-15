import { useEffect, useRef } from "react";
import { timingZone, type TimingTarget } from "@/game/timing-ring";
import "./timing-ring.css";

export function TimingRing({
  target,
  start,
  clock,
  reverse = false,
  title,
  action,
}: {
  target: TimingTarget;
  start: number;
  clock: () => number;
  reverse?: boolean;
  title: string;
  action: string;
}) {
  const ring = useRef<HTMLDivElement>(null);
  const needle = useRef<HTMLDivElement>(null);
  const duration = target.expiresAt - start;
  const degrees = 360 / duration;
  const center = (target.greenAt - start) * degrees;
  const green = target.tolerance * degrees;
  const yellow = green + 160 * degrees;
  useEffect(() => {
    let frame = 0;
    function tick() {
      if (!needle.current || !ring.current) return;
      const now = clock();
      const angle = Math.max(0, Math.min(360, (now - start) * degrees));
      needle.current.style.transform = `rotate(${angle}deg)`;
      ring.current.dataset["zone"] = timingZone(target, now);
      if (now < target.expiresAt) frame = requestAnimationFrame(tick);
    }
    tick();
    return () => cancelAnimationFrame(frame);
  }, [target, start, clock, degrees]);
  return (
    <div className="timing-ring" ref={ring} role="img" aria-label={`${action} saat jarum di hijau`}>
      <div className="timing-wheel" style={{ transform: reverse ? "scaleX(-1)" : undefined }}>
        <div
          className="timing-track"
          style={{
            background: `conic-gradient(
              #ec6255 0deg ${center - yellow}deg,
              #ffca44 0deg ${center - green}deg,
              #1bb479 0deg ${center + green}deg,
              #ffca44 0deg ${center + yellow}deg,
              #ec6255 0deg)`,
          }}
        />
        <div className="timing-mark" style={{ transform: `rotate(${center}deg)` }} />
        <div className="timing-needle" ref={needle} />
      </div>
      <div className="timing-hub">
        <span>{title}</span>
        <strong>{action}</strong>
      </div>
    </div>
  );
}
