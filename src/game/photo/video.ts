import { resumeAudioContext } from "@/game/audio/audio-context";
import { videoAudio } from "@/game/audio/audio-manager";
import { photoCrop } from "./photo-camera";
import { usePhoto } from "./photo-store";

type Session = {
  ready: boolean;
  mic?: MediaStream;
  audio?: ReturnType<typeof videoAudio>;
  stream?: MediaStream;
  recorder?: MediaRecorder;
  output?: CanvasRenderingContext2D;
  next: number;
};
let active: Session | null = null;
const failed = "Video gagal direkam. Coba lagi, ya.";

function release(session: Session) {
  if (active !== session) return;
  active = null;
  const { recorder, mic, audio, stream } = session;
  if (recorder?.state === "recording") recorder.stop();
  audio?.disconnect();
  stream?.getTracks().forEach((track) => track.stop());
  mic?.getTracks().forEach((track) => track.stop());
  usePhoto.setState({ recorder: null });
}

function fail(session: Session, error = failed) {
  if (active !== session) return;
  release(session);
  usePhoto.setState({ error });
}

export function cancelVideo() {
  if (active) release(active);
}

export function stopVideo() {
  if (active?.recorder?.state !== "recording") return;
  usePhoto.setState({ recorder: "stopping" });
  active.recorder.stop();
  active.mic?.getTracks().forEach((track) => track.stop());
}

export async function startVideo(narrate: boolean) {
  const photo = usePhoto.getState();
  if (active || photo.busy || photo.preview || !photo.ready) return;
  if (typeof MediaRecorder === "undefined" || !HTMLCanvasElement.prototype.captureStream) {
    usePhoto.setState({ error: "Peramban ini belum mendukung rekam video." });
    return;
  }
  const session: Session = { ready: false, next: 0 };
  active = session;
  usePhoto.setState({ recorder: "starting", error: null });
  try {
    const audio = resumeAudioContext();
    if (narrate) {
      const mic = await navigator.mediaDevices.getUserMedia({ audio: true });
      if (active !== session) {
        mic.getTracks().forEach((track) => track.stop());
        return;
      }
      session.mic = mic;
    }
    await audio;
    session.ready = true;
  } catch {
    fail(
      session,
      narrate ? "Mikrofon tidak tersedia. Izinkan akses atau matikan mikrofon." : failed,
    );
  }
}

function startEncoder(session: Session, width: number, height: number) {
  const canvas = document.createElement("canvas");
  const scale = Math.min(1, 1280 / Math.max(width, height));
  // H.264 encoders need even dimensions. Keep them fixed if the viewport changes.
  canvas.width = Math.max(2, 2 * Math.round((width * scale) / 2));
  canvas.height = Math.max(2, 2 * Math.round((height * scale) / 2));
  const output = canvas.getContext("2d", { alpha: false });
  if (!output) throw new Error("Canvas unavailable");
  session.output = output;
  const stream = (session.stream = canvas.captureStream(30));
  session.audio = videoAudio(session.mic);
  stream.addTrack(session.audio.track);
  const mimeType = ["video/mp4", "video/webm"].find((type) => MediaRecorder.isTypeSupported(type));
  if (!mimeType) throw new Error("Video format unavailable");
  const recorder = (session.recorder = new MediaRecorder(stream, { mimeType }));
  const chunks: Blob[] = [];
  recorder.ondataavailable = (event) => {
    if (event.data.size && active === session) chunks.push(event.data);
  };
  recorder.onerror = () => fail(session);
  recorder.onstop = () => {
    if (active !== session) return;
    if (!chunks.length) return fail(session);
    const blob = new Blob(chunks, { type: mimeType });
    release(session);
    usePhoto.setState({
      preview: URL.createObjectURL(blob),
      format: mimeType === "video/mp4" ? "mp4" : "webm",
    });
  };
  recorder.start(1000);
  usePhoto.setState({ recorder: "recording" });
}

/** Read only the viewfinder after WebGL renders. DOM controls never enter the stream. */
export function recordVideoFrame(source: HTMLCanvasElement) {
  const session = active;
  const now = performance.now();
  if (!session?.ready || now < session.next || usePhoto.getState().recorder === "stopping") return;
  session.next = now + 1000 / 30 - 1;
  try {
    const frame = document.querySelector("[data-photo-frame]");
    if (!frame) return fail(session);
    const crop = photoCrop(
      source.getBoundingClientRect(),
      frame.getBoundingClientRect(),
      source.width,
      source.height,
    );
    if (!crop) return fail(session);
    if (!session.output) startEncoder(session, crop.outputWidth, crop.outputHeight);
    const ctx = session.output!;
    ctx.drawImage(
      source,
      crop.x,
      crop.y,
      crop.width,
      crop.height,
      0,
      0,
      ctx.canvas.width,
      ctx.canvas.height,
    );
  } catch {
    fail(session);
  }
}
