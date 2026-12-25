import { useEffect, useState } from "react";
import { STORIES, storyChapter } from "@/game/npc/stories";
import { worldRequest } from "@/services/world/client";
import {
  closeNpcScript,
  NPC_SCRIPTS,
  rememberTalk,
  scriptOpener,
  talkedToday,
  useNpcScript,
} from "@/game/npc/scripts";
import { openNpcGiverDialogue } from "@/game/daily/quest-giver-dialogue";
import { giverOfHost } from "@/game/town-events/store";
import { rumor } from "@/game/barn/model";
import { useBarn } from "@/game/barn/store";
import { noteTalk } from "@/game/world-missions/store";
import { GAME_DAY_MS } from "@/game/time/model";
import { useProfile } from "@/identity/profile-store";
import { DEFAULT_AVATAR } from "@/identity/avatar";
import { useNet } from "@/net/net-store";
import { NpcDialogueShell } from "./NpcDialogueShell";
import { npcAppearance } from "./npc-appearance";
import "@/ui/hud/warung-panel.css";

/**
 * Scripted small talk with any NPC, in beats like a conversation: the NPC speaks (left, with the
 * reply choices), the player's pick is said by the player (right, own avatar), then the NPC answers.
 */
export function NpcScriptOverlay() {
  const id = useNpcScript((s) => s.id);
  const account = useProfile((s) => s.profile?.id);
  return id && NPC_SCRIPTS[id] ? <Conversation key={`${account}:${id}`} id={id} /> : null;
}

type Progress = { chapter: number; choice: number | null };

function Conversation({ id }: { id: string }) {
  const profile = useProfile((s) => s.profile);
  const draft = useProfile((s) => s.appearanceDraft);
  const netName = useNet((s) => s.name);
  const [picked, setPicked] = useState<number | null>(null);
  const [beat, setBeat] = useState<"open" | "choose">("open");
  const [progress, setProgress] = useState<Progress | null>(null);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const barn = useBarn((s) => s.data);
  const [gossip, setGossip] = useState(false);
  const story = STORIES[id];
  useEffect(() => {
    if (!story) return;
    let current = true;
    worldRequest<Progress>("missions", { action: "story", npc: id })
      .then((state) => {
        if (current) setProgress(state);
      })
      .catch(() => {
        if (current) setError("Cerita belum bisa dibuka. Coba lagi sebentar, ya.");
      });
    return () => {
      current = false;
    };
  }, [id, story]);

  const close = closeNpcScript;
  if (story && (!progress || error))
    return (
      <NpcDialogueShell
        name={story.name}
        role={story.role}
        avatar={npcAppearance(id, story.avatar)}
        onClose={close}
        footer={
          <button type="button" className="npc-dialogue-secondary" onClick={close}>
            Tutup
          </button>
        }
      >
        <p className="npc-dialogue-line" aria-live="polite">
          {error || "Sebentar, ya…"}
        </p>
      </NpcDialogueShell>
    );
  const chapter = progress ? progress.chapter + (progress.choice === null ? 1 : 0) : 0;
  const script = story ? storyChapter(id, chapter) : NPC_SCRIPTS[id]!;
  const day = Math.floor(Date.now() / GAME_DAY_MS);
  const earlier = !story && picked === null ? talkedToday(id, day) : null;
  const choice = progress?.choice ?? picked;
  const answer = choice === null ? null : script.options[choice]!;
  const pick = async (i: number) => {
    if (saving) return;
    if (story) {
      setSaving(true);
      try {
        const next = await worldRequest<Progress>("missions", {
          action: "answer",
          npc: id,
          chapter,
          choice: i,
        });
        if (useProfile.getState().profile?.id !== profile?.id) return;
        setProgress(next);
      } catch {
        setError("Jawaban belum bisa dikonfirmasi. Tutup lalu buka lagi obrolannya, ya.");
        return;
      } finally {
        setSaving(false);
      }
    } else {
      rememberTalk(id, day, i);
      setPicked(i);
    }
    noteTalk(id);
  };
  const jobButton = script.quest && (
    <button
      type="button"
      className="npc-dialogue-next"
      onClick={() => {
        close();
        openNpcGiverDialogue(giverOfHost(script.quest!));
      }}
    >
      Ada kerjaan?
    </button>
  );

  // Beat 2: the player's turn, on the player's side, with the reply choices.
  if (!answer && earlier === null && beat === "choose")
    return (
      <NpcDialogueShell
        name={profile?.displayName ?? netName ?? "Kamu"}
        role={`Ngobrol dengan ${script.name}`}
        avatar={draft ?? profile?.avatar ?? DEFAULT_AVATAR}
        character={profile?.equippedCharacter ?? null}
        playerAvatar
        busy={saving}
        side="right"
        onClose={close}
        footer={
          <div className="npc-dialogue-actions">
            <button
              type="button"
              className="npc-dialogue-secondary"
              disabled={saving}
              onClick={close}
            >
              Tutup
            </button>
          </div>
        }
      >
        <div className="npc-dialogue-log" aria-live="polite">
          <div className="warung-chat-options" role="group" aria-label="Pilih jawaban">
            {script.options.map((o, i) => (
              <button key={o.label} type="button" disabled={saving} onClick={() => void pick(i)}>
                {o.label}
              </button>
            ))}
          </div>
        </div>
      </NpcDialogueShell>
    );

  // Beat 1 (opener), beat 3 (reply, quoting what the player said) and the closing line come from the NPC.
  const line = answer
    ? answer.reply
    : earlier !== null
      ? script.quest
        ? "Eh, kamu lagi. Kalau mau bantu, masih ada kerjaan nih."
        : "Hehe, udah dulu ya ngobrolnya. Besok mampir lagi!"
      : scriptOpener(script, day);
  const opening = !answer && earlier === null;
  const heard = barn && rumor(barn, id, day);
  return (
    <NpcDialogueShell
      name={script.name}
      role={script.role}
      avatar={npcAppearance(id, script.avatar)}
      onClose={close}
      footer={
        <div className="npc-dialogue-actions">
          <button type="button" className="npc-dialogue-secondary" onClick={close}>
            Tutup
          </button>
          {heard && !gossip && (
            <button
              type="button"
              className="npc-dialogue-secondary"
              onClick={() => setGossip(true)}
            >
              Ada cerita aneh?
            </button>
          )}
          {opening ? (
            <button type="button" className="npc-dialogue-next" onClick={() => setBeat("choose")}>
              Jawab
            </button>
          ) : (
            jobButton
          )}
        </div>
      }
    >
      <div className="npc-dialogue-log" aria-live="polite">
        {answer && !gossip && (
          <p className="npc-dialogue-line npc-dialogue-echo">“{answer.label}”</p>
        )}
        <p className="npc-dialogue-line">{(gossip && heard) || line}</p>
        {answer && !gossip && story && chapter < story.chapters.length && (
          <p className="npc-dialogue-line npc-dialogue-echo">Cerita berlanjut besok.</p>
        )}
      </div>
    </NpcDialogueShell>
  );
}
