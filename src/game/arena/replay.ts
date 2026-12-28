import { useEffect, useRef, useState } from "react";
import { useArena, type Match } from "./store";

type Frame = { at: number; room: Match };
export type Clip = { frames: Frame[]; killer: string; died: number };
const BEFORE = 2600,
  AFTER = 450,
  FALL = 900;

/** Keep the last seconds of a gun match, and hand them back once you have hit the ground. */
export function useReplay(m: Match | null, id: string) {
  const frames = useRef<Frame[]>([]);
  const fall = useRef<{ key: string; timer: number } | null>(null);
  const [clip, setClip] = useState<Clip | null>(null);
  const [fallen, setFallen] = useState(false);
  const key = m?.gun ? [m.id, m.game, m.round].join("/") : "";
  useEffect(() => {
    frames.current = [];
    return () => {
      if (fall.current) clearTimeout(fall.current.timer);
      fall.current = null;
      setClip(null);
      setFallen(false);
    };
  }, [key]);
  useEffect(() => {
    if (!m?.gun) return;
    const now = performance.now();
    const kept = frames.current.filter((f) => now - f.at < BEFORE + FALL + 200);
    frames.current = [...kept, { at: now, room: m }];
    const own = m.players.find((p) => p.id === id);
    if (!own || own.team < 0) return;
    if (own.hp > 0) {
      if (!fall.current) return;
      clearTimeout(fall.current.timer);
      fall.current = null;
      setClip(null);
      setFallen(false);
      return;
    }
    // Joining or refreshing while down leaves nothing to show.
    if (fall.current || !own.killer || !kept.some((f) => alive(f.room, id))) return;
    setFallen(true);
    const { killer } = own;
    const timer = window.setTimeout(() => {
      setFallen(false);
      setClip({
        frames: frames.current.filter((f) => f.at > now - BEFORE && f.at < now + AFTER),
        killer,
        died: now,
      });
    }, FALL);
    fall.current = { key, timer };
  }, [m, id, key]);
  const playing = !!clip;
  useEffect(() => {
    useArena.setState({ replay: playing });
    return () => useArena.setState({ replay: false });
  }, [playing]);
  return { clip, fallen, end: () => setClip(null) };
}
const alive = (room: Match, id: string) => room.players.some((p) => p.id === id && p.hp > 0);
