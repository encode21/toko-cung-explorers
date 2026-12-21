import { useQuery } from "@tanstack/react-query";
import { ChevronDown, RefreshCw } from "lucide-react";
import type { ReleaseDay } from "@/lib/game-release-history";
import {
  GAME_BUILD_ID,
  GAME_VERSION_PATH,
  gameNoteLabels,
  type GameNote,
  type GameUpdate,
} from "@/lib/game-version";
import { GameButton } from "@/ui/game-ui/GamePanel";

function Highlights({ notes }: { notes: GameNote[] }) {
  return notes.map(({ kind, text }, i) => (
    <p key={i}>
      <b data-kind={kind}>{gameNoteLabels[kind]}</b> {text}
    </p>
  ));
}

export function GameReleaseNotes() {
  const { data, isError, refetch } = useQuery({
    queryKey: ["game-release-history"],
    queryFn: async ({ signal }) => {
      const response = await fetch(`${GAME_VERSION_PATH}?history=1`, { cache: "no-store", signal });
      if (!response.ok) throw new Error("Release history unavailable");
      const update: GameUpdate & { history: ReleaseDay[] } = await response.json();
      if (!Array.isArray(update.history) || !Array.isArray(update.notes)) {
        throw new Error("Missing release history");
      }
      return update;
    },
    refetchOnMount: "always",
    refetchOnWindowFocus: false,
    retry: 1,
  });

  if (!data) {
    return (
      <div className="inbox-empty" role="status">
        {isError ? (
          <>
            <p>Catatan pembaruan belum bisa dimuat.</p>
            <GameButton className="inbox-action" onClick={() => void refetch()}>
              Coba Lagi
            </GameButton>
          </>
        ) : (
          "Memuat catatan pembaruan…"
        )}
      </div>
    );
  }

  const { version, notes, history } = data;
  return (
    <div className="release-history">
      {version !== GAME_BUILD_ID && (
        <div className="release-update">
          <strong>Pembaruan tersedia</strong>
          <GameButton className="inbox-action" onClick={() => window.location.reload()}>
            <RefreshCw size={16} aria-hidden />
            Perbarui Sekarang
          </GameButton>
        </div>
      )}
      {/* Automatic summaries have no corresponding entry in the written archive. */}
      {(!history.length || notes.some((note) => note.kind === "info")) && (
        <section>
          <h3>Pembaruan terbaru</h3>
          <Highlights notes={notes} />
        </section>
      )}
      {history.map(({ date, topics }, index) => (
        <details key={date} open={index === 0}>
          <summary>
            {date}
            <small>{topics.length} topik</small>
            <ChevronDown size={20} aria-hidden />
          </summary>
          {topics.map(({ title, notes, paragraphs }, i) => (
            <section key={i}>
              {title && <h3>{title}</h3>}
              <Highlights notes={notes} />
              {paragraphs.map((text, j) => (
                <p key={j}>{text}</p>
              ))}
            </section>
          ))}
        </details>
      ))}
    </div>
  );
}
