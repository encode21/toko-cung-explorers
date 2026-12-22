/** Test stand-in for livekit-client: the same calls between tabs, without a media server. */
type Handler = (...args: unknown[]) => void;
export const RoomEvent = Object.fromEntries(
  [
    "ParticipantConnected",
    "ParticipantDisconnected",
    "TrackPublished",
    "TrackUnpublished",
    "TrackSubscribed",
    "TrackUnsubscribed",
    "TrackMuted",
    "TrackUnmuted",
    "Disconnected",
  ].map((e) => [e, e]),
) as Record<string, string>;

class Remote {
  isMicrophoneEnabled = false;
  volume = 1;
  subscribed = false;
  trackPublications = new Map([
    ["mic", { setSubscribed: (on: boolean) => (this.subscribed = on) }],
  ]);
  constructor(
    public identity: string,
    public name: string,
  ) {}
  setVolume(v: number) {
    this.volume = v;
  }
}

export class Room {
  name = "";
  state = "disconnected";
  remoteParticipants = new Map<string, Remote>();
  private handlers = new Map<string, Handler[]>();
  private wire?: BroadcastChannel;
  private me = { id: "", name: "" };
  localParticipant = {
    isMicrophoneEnabled: false,
    setMicrophoneEnabled: async (on: boolean) => {
      await new Promise((done) => setTimeout(done, 60));
      this.localParticipant.isMicrophoneEnabled = on;
      this.say("here");
    },
  };
  on(event: string, handler: Handler) {
    this.handlers.set(event, [...(this.handlers.get(event) ?? []), handler]);
    return this;
  }
  private emit(event: string, ...args: unknown[]) {
    this.handlers.get(event)?.forEach((h) => h(...args));
  }
  private say(type: string) {
    this.wire?.postMessage({ type, ...this.me, mic: this.localParticipant.isMicrophoneEnabled });
  }
  async connect(_url: string, token: string) {
    const claims = JSON.parse(atob(token.split(".")[1]!.replace(/-/g, "+").replace(/_/g, "/")));
    this.me = { id: claims.sub, name: claims.name };
    this.name = claims.video.room;
    this.state = "connected";
    this.wire = new BroadcastChannel("qa-voice-" + this.name);
    this.wire.onmessage = ({ data }) => {
      let p = this.remoteParticipants.get(data.id);
      if (data.type === "bye") {
        this.remoteParticipants.delete(data.id);
        return this.emit(RoomEvent.ParticipantDisconnected!, p);
      }
      if (!p) {
        p = new Remote(data.id, data.name);
        this.remoteParticipants.set(data.id, p);
        this.emit(RoomEvent.ParticipantConnected!, p);
        this.say("here");
      }
      if (p.isMicrophoneEnabled !== data.mic) {
        p.isMicrophoneEnabled = data.mic;
        this.emit(data.mic ? RoomEvent.TrackUnmuted! : RoomEvent.TrackMuted!);
      }
    };
    (window as unknown as { qaVoice: Room }).qaVoice = this;
    this.say("here");
  }
  async disconnect() {
    this.say("bye");
    this.wire?.close();
    this.state = "disconnected";
  }
}
