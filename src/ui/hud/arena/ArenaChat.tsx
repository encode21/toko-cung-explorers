import { useEffect, useRef, useState, type FormEvent } from "react";
import { MessageCircle, Send, X } from "lucide-react";
import { chatLimit } from "../../../../relay/arena-world.mjs";
import { useArena, type ChatLine, type Command, type Match } from "@/game/arena/store";
import { GameButton as Button } from "@/ui/game-ui/GamePanel";
import "./arena-chat.css";

/** How long a message stays on screen during a match. */
const FADE = 8000;

/** What was said in this room, oldest first. */
export function useRoomChat(room: string) {
  return useArena((s) => s.chat).filter((v) => v.room === room);
}
export function ChatLines({ lines }: { lines: ChatLine[] }) {
  const box = useRef<HTMLDivElement>(null);
  const last = lines.at(-1)?.id;
  useEffect(() => {
    box.current?.scrollTo(0, box.current.scrollHeight);
  }, [last]);
  return (
    <div ref={box} className="arena-chat-lines" role="log" aria-label="Pesan">
      {lines.map((v) => (
        <p key={v.id} data-side={v.side}>
          {v.team && <i>Tim</i>}
          {v.name && <b>{v.name}</b>} {v.text}
        </p>
      ))}
    </div>
  );
}
/** `team` is missing in the lobby, where everyone reads everything. */
export function ChatForm({
  send,
  team,
  setTeam,
  close,
}: {
  send: Command;
  team?: boolean;
  setTeam?: (team: boolean) => void;
  close?: () => void;
}) {
  const [text, setText] = useState("");
  const input = useRef<HTMLInputElement>(null);
  useEffect(() => input.current?.focus({ preventScroll: true }), []);
  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (text.trim()) send("chat", { text, team });
    setText("");
    close?.();
  };
  // Keeps the keyboard open and the field focused while a button is pressed.
  const hold = (e: { preventDefault: () => void }) => e.preventDefault();
  return (
    <form
      className="arena-chat-form"
      onSubmit={submit}
      onKeyDown={(e) => {
        // Letters typed here must not move the fighter or open the scoreboard.
        e.stopPropagation();
        if (e.key === "Escape") close?.();
      }}
    >
      {setTeam && (
        <Button type="button" onMouseDown={hold} onClick={() => setTeam(!team)}>
          {team ? "Tim" : "Semua"}
        </Button>
      )}
      <input
        ref={input}
        aria-label="Pesan chat"
        placeholder="Ketik pesan…"
        maxLength={chatLimit}
        autoComplete="off"
        enterKeyHint="send"
        value={text}
        onChange={(e) => setText(e.target.value)}
        onBlur={close}
      />
      <Button type="submit" aria-label="Kirim pesan" onMouseDown={hold}>
        <Send size={18} />
      </Button>
    </form>
  );
}
/** Opens on Enter, unless a field or a button has the keyboard. */
export function useChatKey(open: (all: boolean) => void) {
  const latest = useRef(open);
  latest.current = open;
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.code !== "Enter" || e.repeat) return;
      if (e.target instanceof Element && e.target.closest("button, input, textarea, a")) return;
      e.preventDefault();
      latest.current(e.shiftKey);
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, []);
}
/** Chat during a match: recent lines fade out, and the field only shows while typing. */
export function MatchChat({
  m,
  watching,
  mobile,
  send,
}: {
  m: Match;
  watching: boolean;
  mobile: boolean;
  send: Command;
}) {
  const [open, setOpen] = useState(false);
  const [team, setTeam] = useState(true);
  const lines = useRoomChat(m.id);
  useChatKey((all) => {
    setTeam(!all);
    setOpen(true);
  });
  useEffect(() => {
    if (!open) return;
    // Esc only frees the mouse here, the page never sees the key.
    const free = () => {
      if (!document.pointerLockElement) setOpen(false);
    };
    document.addEventListener("pointerlockchange", free);
    return () => document.removeEventListener("pointerlockchange", free);
  }, [open]);
  // Snapshots redraw this many times a second, so old lines need no timer.
  const shown = open
    ? lines.slice(mobile ? -2 : -8)
    : lines.filter((v) => Date.now() - v.at < FADE).slice(-4);
  return (
    <>
      {mobile && (
        <Button
          className="arena-chat-open"
          aria-label={open ? "Tutup chat" : "Chat"}
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => setOpen(!open)}
        >
          {open ? <X /> : <MessageCircle />}
        </Button>
      )}
      <div className="arena-chat" data-open={open || undefined}>
        <ChatLines lines={shown} />
        {open && (
          <ChatForm
            send={send}
            team={team}
            // A spectator only reaches other spectators, so nobody gets tips from outside.
            {...(watching ? {} : { setTeam })}
            close={() => setOpen(false)}
          />
        )}
      </div>
    </>
  );
}
