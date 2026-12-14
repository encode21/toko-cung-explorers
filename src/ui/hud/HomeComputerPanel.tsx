import { useEffect, useRef, useState } from "react";
import { ArrowLeft, ArrowUpRight, Check, Clapperboard, Clock3, Globe } from "lucide-react";
import { useAccount } from "@/auth/useSession";
import { HOME_CARTOON } from "@/game/home/cartoon";
import { HOME_COMPUTER_SEAT } from "@/game/home/seats";
import { useHome } from "@/game/home/store";
import { useSceneTime } from "@/game/time/scene-time";
import { useGame } from "@/state/game-store";
import { useHud } from "@/state/hud-store";
import { GameModal } from "@/ui/game-ui/GamePanel";
import { PhoneAppArtwork } from "./PhoneAppArtwork";
import "./home-computer.css";

type App = "desktop" | "notes" | "cinema";

function Desktop({ accountId }: { accountId: string | undefined }) {
  const [app, setApp] = useState<App>("desktop");
  const shortcut = useRef<"notes" | "cinema" | null>(null);
  const desktop = useRef<HTMLDivElement>(null);
  const back = useRef<HTMLButtonElement>(null);
  const storageKey = accountId ? `home-computer:note:${accountId}` : null;
  const [note, setNote] = useState(() => {
    try {
      return {
        text: storageKey ? (localStorage.getItem(storageKey) ?? "") : "",
        local: !!storageKey,
      };
    } catch {
      return { text: "", local: false };
    }
  });
  function writeNote(text: string) {
    let local = false;
    if (storageKey) {
      try {
        localStorage.setItem(storageKey, text);
        local = true;
      } catch {
        /* Keep the draft in the desktop session if device storage is unavailable. */
      }
    }
    setNote({ text, local });
  }
  useEffect(() => {
    if (app === "desktop") {
      if (shortcut.current)
        desktop.current
          ?.querySelector<HTMLButtonElement>(`[data-app="${shortcut.current}"]`)
          ?.focus();
    } else {
      shortcut.current = app;
      back.current?.focus();
    }
  }, [app]);

  if (app === "desktop")
    return (
      <div
        className="home-pc-desktop"
        ref={desktop}
        style={{ backgroundImage: `url("${HOME_CARTOON.poster}")` }}
      >
        <a
          className="home-pc-shortcut"
          data-app="browser"
          href="https://tokocung.com/"
          target="_blank"
          rel="noopener noreferrer"
          aria-label="Browser, buka tokocung.com di tab baru"
          title="Buka tokocung.com di tab baru"
        >
          <span className="home-pc-app-icon">
            <Globe aria-hidden />
          </span>
          <span>
            Browser <ArrowUpRight size={12} aria-hidden />
          </span>
        </a>
        <button className="home-pc-shortcut" data-app="notes" onClick={() => setApp("notes")}>
          <span className="home-pc-app-icon">
            <PhoneAppArtwork kind="notes" />
          </span>
          <span>Catatan</span>
        </button>
        <button className="home-pc-shortcut" data-app="cinema" onClick={() => setApp("cinema")}>
          <span className="home-pc-app-icon">
            <Clapperboard aria-hidden />
          </span>
          <span>Pemutar kartun</span>
        </button>
      </div>
    );

  return (
    <section className="home-pc-app" aria-label={app === "notes" ? "Catatan" : "Pemutar kartun"}>
      <div className="home-pc-appbar">
        <button ref={back} type="button" onClick={() => setApp("desktop")}>
          <ArrowLeft aria-hidden /> Desktop
        </button>
        <h3>{app === "notes" ? "Catatan" : HOME_CARTOON.title}</h3>
      </div>
      {app === "notes" ? (
        <div className="home-pc-notepad">
          <textarea
            aria-label="Isi catatan"
            placeholder="Tulis catatanmu di sini…"
            value={note.text}
            onChange={(event) => writeNote(event.target.value)}
            spellCheck={false}
          />
          <p role="status">
            {note.local && <Check aria-hidden />}
            {note.local
              ? "Disimpan otomatis di perangkat ini"
              : "Catatan tersedia selama komputer terbuka"}
          </p>
        </div>
      ) : (
        <video
          className="home-pc-movie"
          aria-label={HOME_CARTOON.title}
          src={HOME_CARTOON.movie}
          poster={HOME_CARTOON.poster}
          controls
          autoPlay
          muted
          playsInline
          loop
        />
      )}
    </section>
  );
}

export function HomeComputerPanel() {
  const home = useHome((s) => s.inside && !s.leaving);
  const seated = useGame(
    (s) => s.sitting && s.sittingBenchId === HOME_COMPUTER_SEAT.id && !s.pendingTeleport,
  );
  const accountId = useAccount((s) => s.user?.id);
  const time = useSceneTime((s) => s.currentTime);
  const setSheet = useHud((s) => s.setSheet);
  useEffect(() => {
    if ((!home || !seated) && useHud.getState().sheet === "home-computer") setSheet(null);
  }, [home, seated, setSheet]);
  if (!home || !seated) return null;
  return (
    <GameModal
      title="Komputer rumah"
      className="home-computer"
      bodyClassName="game-scroll-flush"
      headerAccessory={
        <time className="home-pc-clock" aria-label={`Jam game ${time}`}>
          <Clock3 aria-hidden />
          {time}
        </time>
      }
      onClose={() => setSheet(null)}
      onCloseAutoFocus={(event) => {
        event.preventDefault();
        requestAnimationFrame(() =>
          document.querySelector<HTMLButtonElement>(".context-action-button")?.focus(),
        );
      }}
    >
      <Desktop key={accountId} accountId={accountId} />
    </GameModal>
  );
}
