import { useEffect, useId, useRef, useState, type FormEvent } from "react";
import { Laugh, Send, Smile, Triangle } from "lucide-react";
import { useNet } from "@/net/net-store";
import { getActiveChannel, sendChat } from "@/net/useWorldChannel";
import { CHAT_CHANNEL_LABELS, isNearbyChatSender } from "@/net/chat-channels";
import { useHud } from "@/state/hud-store";
import { useGame } from "@/state/game-store";
import { useGamePanelLock } from "@/ui/game-ui/GamePanel";
import { CHAT_EMOTES, selectChatEmote, type ChatEmoteId } from "@/game/social/social-actions";
import { useVoice } from "@/game/voice/vehicle-voice";
import { GarageOptions, PetOptions } from "./ChatSummons";
import { PhoneAppArtwork } from "./PhoneAppArtwork";
import { useHorizontalRail } from "./use-horizontal-rail";
import { MountainHotbar } from "./MountainHotbar";
import { TalkButton } from "./VehicleVoice";
import "./chat-dock.css";

const QUICK_MESSAGES = [
  "Halo!",
  "Hahaha",
  "Ayo bermain bersama!",
  "Terima kasih!",
  "Tunggu aku!",
  "Sampai jumpa!",
];
const trayLabels = {
  pets: "Pet",
  quick: "Quick chat",
  emote: "Emote",
  garage: "Garasi",
};
type ChatTray = keyof typeof trayLabels;
const optionsLabels: Record<ChatTray, string> = {
  pets: "Petku",
  quick: "Pilihan quick chat",
  emote: "Pose karakter",
  garage: "Kendaraanku",
};

function TypingLock() {
  useGamePanelLock();
  return null;
}

function ChatGlyph() {
  return (
    <svg viewBox="0 0 28 28" aria-hidden="true">
      <path
        fill="currentColor"
        d="M5 4h18a3 3 0 0 1 3 3v13a3 3 0 0 1-3 3H12l-6 4v-4H5a3 3 0 0 1-3-3V7a3 3 0 0 1 3-3Z"
      />
      <g fill="var(--chat-icon-cutout, #36322e)">
        <circle cx="8" cy="13" r="1.7" />
        <circle cx="14" cy="13" r="1.7" />
        <circle cx="20" cy="13" r="1.7" />
      </g>
    </svg>
  );
}

/** Small silhouettes keep the pose options readable at mobile HUD size. */
function EmoteGlyph({ id }: { id: ChatEmoteId }) {
  if (id === "laugh") return <Laugh aria-hidden="true" />;
  return (
    <svg viewBox="0 0 32 32" aria-hidden="true" fill="none">
      {id === "sit" ? (
        <g stroke="currentColor" strokeWidth="3.4" strokeLinecap="round" strokeLinejoin="round">
          <circle cx="15" cy="7" r="4" fill="currentColor" stroke="none" />
          <path d="M14 14v9h10v5M18 14l3 6h5M12 23l-5 5h10" />
        </g>
      ) : id === "lie" ? (
        <g stroke="currentColor" strokeWidth="3.4" strokeLinecap="round" strokeLinejoin="round">
          <circle cx="6" cy="18" r="4" fill="currentColor" stroke="none" />
          <path d="m13 22 7-4 8 5M13 22h15M15 20l-2-7" />
        </g>
      ) : (
        <g stroke="currentColor" strokeWidth="2.5" strokeLinecap="round">
          <circle cx="16" cy="16" r="11" />
          <path d="m9 11 4 2m10-2-4 2m-7 9q4-5 8 0M4 4l3 2m20-2-2 3" />
          <circle cx="12" cy="16" r="1" fill="currentColor" />
          <circle cx="20" cy="16" r="1" fill="currentColor" />
        </g>
      )}
    </svg>
  );
}

/** The composer stays available above a single horizontal tray. */
export function ChatPreview() {
  const chat = useNet((s) => s.chat);
  const name = useNet((s) => s.name) || "Pengunjung";
  const unread = useNet((s) => s.unread);
  const open = useHud((s) => s.setSheet);
  const channel = useHud((s) => s.chatChannel);
  const channelLabel = CHAT_CHANNEL_LABELS[channel];
  const [now, setNow] = useState(Date.now);
  const text = useHud((s) => s.chatDraft);
  const setText = useHud((s) => s.setChatDraft);
  const canTalk = useVoice((s) => s.connected && s.speak);
  const talking = useVoice((s) => s.talking);
  const [typing, setTyping] = useState(false);
  const [tray, setTray] = useState<ChatTray | null>(null);
  const [sending, setSending] = useState(false);
  const sendingRef = useRef(false);
  const dockRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const rail = useHorizontalRail<HTMLDivElement>(tray ?? undefined);
  const optionsRef = rail.ref;
  const trayId = useId();

  useEffect(() => {
    setNow(Date.now());
    if (!chat.some((message) => Date.now() - message.at < 10_000)) return;
    const timer = window.setInterval(() => {
      const current = Date.now();
      setNow(current);
      if (!chat.some((message) => current - message.at < 10_000)) window.clearInterval(timer);
    }, 500);
    return () => window.clearInterval(timer);
  }, [chat]);

  useEffect(() => {
    if (!tray && !typing) return;
    const outside = (event: PointerEvent) => {
      if (event.target instanceof Node && !dockRef.current?.contains(event.target)) {
        setTray(null);
        inputRef.current?.blur();
      }
    };
    document.addEventListener("pointerdown", outside);
    return () => document.removeEventListener("pointerdown", outside);
  }, [tray, typing]);

  useEffect(() => {
    const options = optionsRef.current;
    if (!options) return;
    options.scrollLeft = 0;
    const first =
      options.querySelector<HTMLButtonElement>('button[aria-pressed="true"]:enabled') ??
      options.querySelector<HTMLButtonElement>("button:enabled");
    (first ?? options).focus({ preventScroll: true });
  }, [tray, optionsRef]);

  const latest = chat
    .filter(
      (message) =>
        now - message.at < 10_000 && (channel === "world" || isNearbyChatSender(message.from)),
    )
    .at(-1);
  const showLatest = latest && !typing && !text && !talking;
  const closeTray = () => {
    dockRef.current
      ?.querySelector<HTMLButtonElement>('.mmo-chat-round[aria-expanded="true"]')
      ?.focus({ preventScroll: true });
    setTray(null);
  };
  const toggleProps = (kind: ChatTray) => ({
    type: "button" as const,
    className: "mmo-chat-round mmo-chat-" + kind + "-toggle",
    "aria-label": trayLabels[kind],
    title: trayLabels[kind],
    "aria-expanded": tray === kind,
    "aria-controls": tray === kind ? trayId : undefined,
    onClick: () => {
      inputRef.current?.blur();
      setTray((current) => (current === kind ? null : kind));
    },
  });
  const send = async (value: string, fromInput: boolean) => {
    if (!value.trim() || sendingRef.current) return;
    sendingRef.current = true;
    setSending(true);
    try {
      const result = await sendChat(getActiveChannel(), name, value);
      if (!result.ok) {
        useGame.getState().setToast(result.error);
        return;
      }
      if (fromInput) {
        if (useHud.getState().chatDraft === value) setText("");
        inputRef.current?.blur();
      }
    } finally {
      sendingRef.current = false;
      setSending(false);
    }
  };
  const submit = (event: FormEvent) => {
    event.preventDefault();
    void send(text, true);
  };
  const emote = (id: ChatEmoteId) => {
    const result = selectChatEmote(id);
    useGame.getState().setToast(result.message);
    // Removing the focused option returns keyboard control to the world (including Space to jump).
    if (result.ok) setTray(null);
  };

  return (
    <div
      ref={dockRef}
      className="mmo-chat-dock"
      data-chat-dock
      data-hud-control
      data-expanded={tray !== null}
      data-typing={typing}
      data-voice={canTalk || undefined}
      onKeyDown={(event) => {
        // Space activates HUD buttons without jumping; movement still works after a pose selection.
        if (
          event.target instanceof HTMLInputElement ||
          [" ", "Enter", "Escape"].includes(event.key) ||
          (tray && event.key.startsWith("Arrow"))
        )
          event.stopPropagation();
        if (event.key !== "Escape") return;
        event.preventDefault();
        if (tray) closeTray();
        else inputRef.current?.blur();
      }}
    >
      {typing && <TypingLock />}
      {!tray && !typing && <MountainHotbar />}
      <button {...toggleProps("pets")} data-chat-pets-toggle>
        <PhoneAppArtwork kind="pets" />
      </button>
      <button {...toggleProps("quick")} data-chat-quick-toggle>
        <ChatGlyph />
      </button>

      <form
        className="mmo-chat-capsule"
        onSubmit={submit}
        aria-label={`Chat ${channelLabel.toLowerCase()}`}
      >
        <span className="mmo-chat-channel" title={`Chat ${channelLabel}`}>
          {channelLabel}
        </span>
        <div className="mmo-chat-entry">
          <input
            ref={inputRef}
            data-chat-input
            aria-keyshortcuts="Enter"
            onKeyDown={(event) => {
              if (event.key === "Enter" && event.repeat) event.preventDefault();
            }}
            aria-label="Pesan chat"
            value={text}
            placeholder={talking ? "Bicara ke kendaraan…" : showLatest ? "" : "Ketik pesan…"}
            maxLength={200}
            autoComplete="off"
            enterKeyHint="send"
            readOnly={sending}
            onChange={(event) => setText(event.target.value)}
            onFocus={() => {
              setTyping(true);
              setTray(null);
            }}
            onBlur={() => setTyping(false)}
          />
          {showLatest && (
            <span
              className="mmo-chat-latest"
              data-chat-latest
              title={new Date(latest.at).toLocaleTimeString("id-ID", {
                hour: "2-digit",
                minute: "2-digit",
                timeZone: "Asia/Jakarta",
              })}
            >
              <strong>{latest.name}</strong> : {latest.text}
            </span>
          )}
        </div>
        {text.trim() ? (
          <button
            type="submit"
            className="mmo-chat-capsule-action"
            aria-label="Kirim pesan"
            title="Kirim pesan"
            disabled={sending}
          >
            <Send aria-hidden="true" />
          </button>
        ) : (
          <button
            type="button"
            className="mmo-chat-capsule-action"
            data-chat-preview
            aria-label="Buka riwayat chat"
            title="Buka riwayat chat"
            onClick={() => open("chat")}
          >
            <Triangle fill="currentColor" aria-hidden="true" />
            {unread > 0 && <span className="mmo-chat-unread">{unread > 99 ? "99+" : unread}</span>}
          </button>
        )}
      </form>

      <button {...toggleProps("emote")} data-chat-emote-toggle>
        <Smile aria-hidden="true" />
      </button>
      <button {...toggleProps("garage")} data-chat-garage-toggle>
        <PhoneAppArtwork kind="garasi" />
      </button>
      <TalkButton className="mmo-chat-round mmo-chat-talk" />
      {!typing && !tray && (
        <button
          type="button"
          className="hud-hotkeys"
          data-hotkeys
          aria-label="Bantuan tombol pintas"
          aria-keyshortcuts="F1 Shift+/"
          title="Tombol pintas (? atau F1)"
          onClick={() => open("hotkeys")}
        >
          <span>?</span>
        </button>
      )}

      {tray && (
        <div
          id={trayId}
          data-chat-tray={tray}
          className="mmo-chat-tray"
          role="group"
          aria-label={optionsLabels[tray]}
        >
          <div
            className="mmo-chat-options"
            tabIndex={-1}
            {...rail}
            onKeyDown={(event) => {
              if (event.key !== "ArrowRight" && event.key !== "ArrowLeft") return;
              event.preventDefault();
              const items = Array.from(
                event.currentTarget.querySelectorAll<HTMLButtonElement>("button:enabled"),
              );
              if (!items.length) return;
              const index = items.findIndex((item) => item === event.target);
              const next = event.key === "ArrowRight" ? index + 1 : (index < 0 ? 0 : index) - 1;
              items.at(next % items.length)?.focus();
            }}
          >
            <div className="mmo-chat-items">
              {tray === "pets" && <PetOptions close={() => setTray(null)} />}
              {tray === "garage" && <GarageOptions close={() => setTray(null)} />}
              {tray === "quick" &&
                QUICK_MESSAGES.map((message) => (
                  <button
                    key={message}
                    type="button"
                    className="mmo-chat-phrase"
                    disabled={sending}
                    onClick={() => void send(message, false)}
                  >
                    {message}
                  </button>
                ))}
              {tray === "emote" &&
                CHAT_EMOTES.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    className="mmo-chat-pose"
                    aria-label={item.label}
                    onClick={() => emote(item.id)}
                  >
                    <span className="mmo-chat-pose-art">
                      <EmoteGlyph id={item.id} />
                    </span>
                  </button>
                ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
