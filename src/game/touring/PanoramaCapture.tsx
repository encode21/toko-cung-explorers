import { useThree } from "@react-three/fiber";
import { useEffect } from "react";
import { useGame } from "@/state/game-store";
import { usePanorama, endPanorama, shotDuration, clearClip } from "./panorama";

// Record the WebGL canvas only. No HUD, voice chat, microphone or screen access.
export function PanoramaCapture() {
  const canvas = useThree((s) => s.gl.domElement);
  const shot = usePanorama((s) => s.shot);
  useEffect(() => {
    if (!shot) return;
    const fail = () => {
      endPanorama();
      useGame.getState().setToast("Rekam video tidak tersedia di peramban ini.");
    };
    let stream: MediaStream | undefined;
    try {
      const mimeType = ["video/mp4", "video/webm"].find((type) =>
        MediaRecorder.isTypeSupported(type),
      );
      if (!mimeType) throw Error();
      stream = canvas.captureStream(30);
      const recorder = new MediaRecorder(stream, { mimeType });
      const chunks: Blob[] = [];
      recorder.ondataavailable = (e) => {
        if (e.data.size) chunks.push(e.data);
      };
      recorder.onerror = fail;
      recorder.onstop = () => {
        stream?.getTracks().forEach((t) => t.stop());
        if (!chunks.length || usePanorama.getState().shot) return;
        clearClip();
        const url = URL.createObjectURL(new Blob(chunks, { type: mimeType }));
        usePanorama.setState({ clip: { url, ext: mimeType.split("/")[1]! } });
      };
      recorder.start(1000);
      const timer = window.setTimeout(endPanorama, shotDuration);
      const hide = () => {
        if (document.hidden) endPanorama();
      };
      document.addEventListener("visibilitychange", hide);
      return () => {
        clearTimeout(timer);
        document.removeEventListener("visibilitychange", hide);
        if (recorder.state !== "inactive") recorder.stop();
        else stream?.getTracks().forEach((t) => t.stop());
      };
    } catch {
      stream?.getTracks().forEach((t) => t.stop());
      fail();
      return;
    }
  }, [shot, canvas]);
  useEffect(
    () => () => {
      endPanorama();
      clearClip();
    },
    [],
  );
  return null;
}
