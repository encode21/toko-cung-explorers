import { Award, Check, LockKeyhole, Trophy, X } from "lucide-react";
import { GameButton } from "@/ui/game-ui/GamePanel";
import type { Snapshot } from "@/game/arena/store";
import { DT, huntLevels, kalderaAwards, stages } from "../../../../relay/arena-world.mjs";

export function KalderaBoard({ data, close }: { data: Snapshot; close: () => void }) {
  const medals = data.medals ?? [];
  const tier = medals.reduce((best, m) => Math.max(best, m.stage + 1), 0);
  return (
    <div className="battle-backdrop kaldera-board">
      <section className="game-panel battle-panel" role="dialog" aria-label="Prestasi Kaldera">
        <header>
          <Trophy size={22} /> Prestasi Kaldera
          <GameButton aria-label="Tutup prestasi" onClick={close}>
            <X size={20} />
          </GameButton>
        </header>
        <div className="battle-columns">
          <div className="battle-options">
            <strong>
              <Award size={18} /> Pencapaian · {medals.length}/
              {kalderaAwards.length * huntLevels.length}
            </strong>
            <p>Setiap tahap yang tuntas tetap tercatat meski kamu tumbang di tahap berikutnya.</p>
            <table>
              <thead>
                <tr>
                  <th>Tahap</th>
                  {huntLevels.map((l) => (
                    <th key={l.name}>{l.name}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {kalderaAwards.map((title, stage) => (
                  <tr key={title}>
                    <th>
                      {title}
                      <small>{stages[stage]}</small>
                    </th>
                    {huntLevels.map(({ name }, level) => {
                      const medal = medals.find((m) => m.level === level && m.stage === stage);
                      return (
                        <td key={name}>
                          {medal ? (
                            <>
                              <Check aria-label="Tuntas" size={16} />
                              {Math.ceil(medal.ticks * DT)} dtk
                            </>
                          ) : (
                            <LockKeyhole aria-label="Terkunci" size={14} />
                          )}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
            <strong>
              Pedang Kaldera · Tingkat {tier}/{kalderaAwards.length}
            </strong>
            <p>
              Pedang di punggungmu saat berada di World mengikuti tahap tertinggi yang kamu
              tuntaskan. Setelah bilah emas, tantang Resi Embun dan Batara Gerhana untuk dua bilah
              berikutnya.
            </p>
          </div>
          <div className="battle-options">
            <strong>
              <Trophy size={17} /> Papan peringkat
            </strong>
            <p>
              Poin tiap tahap dihitung sekali per kesulitan. Jika poin sama, total waktu terbaik
              menentukan peringkat.
            </p>
            {data.leaders?.length ? (
              <ol>
                {data.leaders.map((v, i) => (
                  <li key={i} className={v.mine ? "mine" : ""}>
                    <b>{i + 1}</b>
                    <span>
                      {v.name}
                      {v.mine && " · Kamu"}
                    </span>
                    <b>{v.points}</b>
                  </li>
                ))}
              </ol>
            ) : (
              <p>Belum ada tahap yang tuntas.</p>
            )}
          </div>
        </div>
      </section>
    </div>
  );
}
