import { create } from "zustand";
export const useDungeon = create(() => ({ data: null, busy: false, transition: false, error: "" }));
export const isDungeonRoom = () => false;
export async function dungeonCommand() {
  window.resumeCalls = (window.resumeCalls ?? 0) + 1;
}
