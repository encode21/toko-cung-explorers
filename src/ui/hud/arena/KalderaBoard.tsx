import { Award, Check, LockKeyhole, Trophy, X } from "lucide-react";
import { GameButton } from "@/ui/game-ui/GamePanel";
import { bladeNames, bladeOrigin } from "@/game/arena/blade";
import { BladeButton } from "./BladeButton";
import type { Snapshot } from "@/game/arena/store";
import {
  DT,
  guardians,
  huntLevels,
  kalderaAwards,
  stages,
  swords,
} from "../../../../relay/arena-world.mjs";

export function KalderaBoard({ data, close }: { data: Snapshot; close: () => void }) {
  const medals = data.medals ?? [];
  const fights = data.fights ?? [];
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
              Pedang Kaldera · {tier ? bladeNames[tier - 1] : "Belum ada"} · Tingkat {tier}/
              {kalderaAwards.length}
            </strong>
            {tier > 0 && (
              <>
                <p>
                  Didapat karena {bladeOrigin(tier)} di tingkat{" "}
                  {
                    huntLevels[
                      Math.max(...medals.filter((m) => m.stage === tier - 1).map((m) => m.level))
                    ]!.name
                  }
                  .
                </p>
                <BladeButton />
              </>
            )}
            <p>
              Pedang di punggungmu saat berada di World mengikuti tahap tertinggi yang kamu
              tuntaskan. Setelah bilah emas, tantang Resi Embun dan Batara Gerhana untuk dua bilah
              berikutnya.
            </p>
            <strong>Riwayat Tk. 5 dan Tk. 6</strong>
            {fights.length ? (
              <>
                {[4, 5].map((stage) => {
                  const own = fights.filter((f) => f.stage === stage);
                  return (
                    own.length > 0 && (
                      <p key={stage}>
                        {guardians[stage - 1]} · menang {own.filter((f) => !f.hp).length} dari{" "}
                        {own.length} pertarungan terakhir
                      </p>
                    )
                  );
                })}
                <table className="kaldera-fights">
                  <tbody>
                    {fights.map((f) => (
                      <tr key={f.at}>
                        <th>
                          Tk. {f.stage + 1} · {huntLevels[f.level]!.name}
                          <small>
                            {new Date(f.at).toLocaleString("id-ID", {
                              day: "numeric",
                              month: "short",
                              hour: "2-digit",
                              minute: "2-digit",
                            })}{" "}
                            · {swords[f.kit]!.role}
                          </small>
                        </th>
                        <td>{f.hp ? "Kalah · HP bos sisa " + f.hp + "%" : "Menang"}</td>
                        <td>{Math.ceil(f.ticks * DT)} dtk</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </>
            ) : (
              <p>Belum ada pertarungan melawan Resi Embun atau Batara Gerhana.</p>
            )}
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
