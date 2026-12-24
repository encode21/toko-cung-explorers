import { Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { trackFunnel } from "@/lib/funnel";
import { fullscreenLandscape, uprightPhone } from "@/lib/landscape";
import { loginAsGuest, useSession } from "@/auth/useSession";
import { EntryTitleScreen } from "./EntryTitleScreen";
import { PwaInstallCard } from "./PwaInstallCard";

export function LandingScreen() {
  const { user, loading } = useSession();
  const [guestBusy, setGuestBusy] = useState(false);
  const [guestError, setGuestError] = useState("");
  const guestPending = useRef(false);
  const navigate = useNavigate();
  // New visitors only: a signed-in returning player is not acquisition.
  useEffect(() => {
    if (!loading && !user) trackFunnel("visit");
  }, [loading, user]);
  const tryAsGuest = async () => {
    if (loading || user || guestPending.current) return;
    guestPending.current = true;
    setGuestBusy(true);
    setGuestError("");
    // Before any await: the browser only allows this during the tap itself.
    const rotating = uprightPhone()
      ? fullscreenLandscape(document.documentElement).catch(() => {})
      : null;
    try {
      await loginAsGuest();
      await navigate({ to: "/world" });
    } catch (e) {
      setGuestError(e instanceof Error ? e.message : "Mode tamu belum bisa dibuka. Coba lagi.");
      await rotating;
      if (rotating && document.fullscreenElement) void document.exitFullscreen().catch(() => {});
    } finally {
      guestPending.current = false;
      setGuestBusy(false);
    }
  };
  const preparing = loading || guestBusy;
  return (
    <EntryTitleScreen
      status={loading ? "Memuat sesi pemain…" : guestBusy ? "Menyiapkan profil…" : undefined}
      error={guestError}
    >
      {!preparing && (
        <>
          <PwaInstallCard />
          <div className="entry-start-actions" aria-label="Mulai bermain">
            <Link className="adventure-button entry-title-primary" to={user ? "/world" : "/auth"}>
              {user ? "Lanjutkan bermain" : "Masuk"}
            </Link>
            {!user && (
              <button
                type="button"
                className="adventure-button adventure-secondary entry-title-guest"
                aria-describedby="entry-guest-details"
                onClick={() => void tryAsGuest()}
              >
                Coba sebagai tamu
              </button>
            )}
          </div>
          <p className="entry-title-legal">
            Dengan melanjutkan, saya menyetujui{" "}
            <a href="https://tokocung.com/privacy-policy" target="_blank" rel="noopener noreferrer">
              Syarat &amp; Ketentuan serta Kebijakan Privasi
            </a>{" "}
            Toko Cung. <Link to="/kredit">Kredit aset</Link>
          </p>
          <span id="entry-guest-details" className="sr-only">
            Tanpa akun. Progres tamu hilang dalam 24 jam.
          </span>
        </>
      )}
    </EntryTitleScreen>
  );
}
