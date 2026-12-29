import { ArrowUp } from "lucide-react";
import { TUNNEL_EXIT_MS } from "./travel-loader";
import { useLayoutEffect, useRef } from "react";
import "./toll-tunnel.css";

// The scene underneath is disposed during the crossing. Keep the moving lights on the compositor.
export function TollTunnel({
  destination,
  exitAt,
}: {
  destination: "Malang" | "Jakarta";
  exitAt: number | undefined;
}) {
  const exit = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const light = exit.current;
    const tunnel = light?.parentElement;
    if (exitAt === undefined || !light || !tunnel) return;
    const delay = Math.max(0, exitAt - Date.now());
    const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const glow =
      !reduced &&
      light.animate(
        [
          { transform: "scale(0.18)", opacity: 0 },
          { transform: "scale(1.2)", opacity: 0.82 },
        ],
        { duration: TUNNEL_EXIT_MS, easing: "ease-out", fill: "forwards", delay },
      );
    const reveal = tunnel.animate([{ opacity: 1 }, { opacity: 0 }], {
      duration: 280,
      easing: "ease-in-out",
      fill: "forwards",
      delay: delay + TUNNEL_EXIT_MS - 280,
    });
    return () => {
      if (glow) glow.cancel();
      reveal.cancel();
    };
  }, [exitAt]);
  return (
    <>
      <div className="toll-bore" aria-hidden="true">
        <svg viewBox="0 0 240 120" className="toll-lining">
          <defs>
            <linearGradient id="toll-road" x2="0" y2="1">
              <stop stopColor="#818e98" />
              <stop offset=".5" stopColor="#414956" />
              <stop offset="1" stopColor="#161c29" />
            </linearGradient>
            <linearGradient id="toll-wall" x2="0" y2="1">
              <stop stopColor="#253242" />
              <stop offset=".47" stopColor="#a7b9bf" />
              <stop offset=".82" stopColor="#71838f" />
              <stop offset="1" stopColor="#2e404f" />
            </linearGradient>
            <g id="toll-side">
              <path fill="url(#toll-wall)" d="M0 0H38L120 60 0 105Z" />
              <path fill="#0e5363" d="M0 62L120 60 0 80Z" />
              <path fill="#70e3dc" d="M0 62L120 60 0 65Z" />
              <path fill="#263242" d="M0 90L120 60 0 105Z" />
              <path fill="#ffd064" d="M0 90L120 60 0 92Z" />
              <path fill="#ffbd48" d="M0 115.2L120 60 0 118.1Z" />
              <path fill="#fffbea" d="M54 120L120 60 58 120Z" />
            </g>
          </defs>
          <path fill="#1a2432" d="M0 0H240V120H0Z" />
          <path fill="url(#toll-road)" d="M0 104L120 60 240 104V120H0Z" />
          <use href="#toll-side" />
          <use href="#toll-side" transform="translate(240) scale(-1 1)" />
        </svg>
        <div className="toll-ribs">
          <svg viewBox="0 0 240 120">
            <defs>
              <g id="toll-rib">
                <path
                  d="M26 95V26L56 4H184L214 26V95"
                  fill="none"
                  stroke="#121d2c"
                  strokeWidth="2.5"
                  opacity=".54"
                />
                <path
                  d="M27 95V27L56 6H184L213 27V95"
                  fill="none"
                  stroke="#e6ffff"
                  strokeWidth=".55"
                  opacity=".34"
                />
                <path d="M51 11H69M171 11H189" stroke="#b0f1ff" strokeWidth="7" opacity=".16" />
                <path d="M51 11H69M171 11H189" stroke="#fffbe7" strokeWidth="2.6" />
                <path d="M30 71L45 69M210 71L195 69" stroke="#bbfff5" strokeWidth="2.4" />
                <path d="M119 88H121L121.6 99H118.4Z" fill="#eaf0f2" />
              </g>
            </defs>
            {/* A single moving layer. After one interval each arch takes its neighbour's place. */}
            {Array.from({ length: 10 }, (_, i) => (
              <use
                key={i}
                href="#toll-rib"
                transform={`translate(120 60) scale(${1.9 / 1.65 ** i}) translate(-120 -60)`}
              />
            ))}
          </svg>
        </div>
      </div>
      <div role="status" className="toll-destination">
        <ArrowUp strokeWidth={3} />
        <div>
          <span>Tol Trans Jawa</span>
          <strong>{destination}</strong>
        </div>
        <ArrowUp strokeWidth={3} />
      </div>
      <div className="toll-daylight" aria-hidden="true" />
      <div ref={exit} className="toll-exit" aria-hidden="true" />
    </>
  );
}
