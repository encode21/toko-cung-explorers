import { KasMoneyIcon } from "@/ui/game-ui/KasMoneyIcon";
import { rupiah } from "@/game/warung/model";
import { useEffect } from "react";
import { Check, LockKeyhole } from "lucide-react";
import { canClaimLogin, claimDailyLogin, loadDailyLogin, useDailyLogin } from "@/game/daily/login";
import { useHud } from "@/state/hud-store";

export function DailyLoginPanel() {
  const status = useDailyLogin((s) => s.status);
  const busy = useDailyLogin((s) => s.busy);
  const error = useDailyLogin((s) => s.error);
  useEffect(() => {
    useDailyLogin.setState({ error: "" });
    void loadDailyLogin();
  }, []);
  const kas = status?.kas;
  const promo = status?.promo;
  const promoDone = !!promo && kas?.day === 7 && kas.claimedToday;
  const claimable = canClaimLogin(status);
  function buttonText() {
    if (error) return "Coba lagi";
    if (busy) return "Mengambil…";
    if (!status) return "Memuat…";
    if (!status.enabled) return "Event tidak aktif";
    if (!kas) return "Hadiah belum tersedia";
    return kas.claimedToday ? "Sudah diklaim" : "Klaim hadiah";
  }
  return (
    <div className="daily-login-panel">
      <ol className="daily-login-calendar" aria-label="Hadiah Kas usaha selama tujuh hari">
        {Array.from({ length: 7 }, (_, index) => {
          const day = index + 1;
          const today = !!kas && day === kas.day;
          const claimed = !!kas && (day < kas.day || (today && kas.claimedToday));
          const state = claimed ? "claimed" : today && claimable ? "available" : "locked";
          return (
            <li
              key={day}
              className="daily-login-day"
              data-state={state}
              aria-current={today ? "step" : undefined}
            >
              <h4>Hari ke-{day}</h4>
              <div className="daily-login-kas" data-state={state}>
                <KasMoneyIcon className="daily-login-kas-icon" />
                <strong>{kas?.schedule[index] != null ? rupiah(kas.schedule[index]) : "—"}</strong>
              </div>
              <span>
                {claimed ? (
                  <Check aria-hidden />
                ) : state === "locked" ? (
                  <LockKeyhole aria-hidden />
                ) : null}
                {claimed ? "Diklaim" : state === "available" ? "Hari ini" : "Terkunci"}
              </span>
            </li>
          );
        })}
      </ol>
      <div className="daily-login-footer">
        {promo && kas && (
          <p className="daily-login-promo">
            {promoDone
              ? "Modal sudah di tangan. Kembangkan lewat ojek, nelayan, atau warung."
              : `Promo sampai ${new Date(`${promo.until}T12:00:00+07:00`).toLocaleDateString("id-ID", { day: "numeric", month: "long", timeZone: "Asia/Jakarta" })}, sekali per pemain.${kas.hasWarung ? "" : " Hadiah masuk ke tabungan modal."}`}
          </p>
        )}
        {!promo && kas && !kas.hasWarung && (
          <p className="daily-login-promo">Hadiah masuk ke tabungan modal.</p>
        )}
        {promoDone && !error ? (
          <button type="button" onClick={() => useHud.getState().setSheet("usaha")}>
            Pilih usaha
          </button>
        ) : (
          <button
            type="button"
            disabled={busy || (!error && !claimable)}
            aria-live="polite"
            aria-label={claimable && !error && !busy ? "Klaim hadiah hari ini" : undefined}
            onClick={() => void (error ? loadDailyLogin() : claimDailyLogin())}
          >
            {buttonText()}
          </button>
        )}
      </div>
    </div>
  );
}
