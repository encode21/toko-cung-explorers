import { create } from "zustand";
export const useChannels = create(() => ({
  lease: null,
  playing: false,
  sceneReady: false,
  busy: false,
  listing: false,
  error: "",
  channels: [
    { id: "CHANNEL-01", occupied: 25, capacity: 25 },
    { id: "CHANNEL-02", occupied: 0, capacity: 25 },
  ],
}));
export async function renewChannel() {}
export async function leaveChannel() {
  useChannels.setState({ lease: null, playing: false, sceneReady: false });
}
export async function joinChannel(channel = "CHANNEL-01") {
  window.joined = [...(window.joined ?? []), channel];
  useChannels.setState({ lease: { channel }, playing: true, sceneReady: true });
}
export const connectionId = "test-connection";
export function renewIfDue() {}
export async function listChannels() {}
