import { useEffect, useState } from "react";
import {
  dismissInstallCard,
  installCardDismissed,
  isStandalone,
  promptInstall,
  usePwaInstall,
} from "@/lib/pwa-install";
import { installPlatform, type InstallPlatform } from "@/lib/pwa-platform";
import "./pwa-install.css";

function ShareIcon() {
  return (
    <svg className="entry-pwa-share" viewBox="0 0 24 24" role="img" aria-label="Bagikan">
      <path
        d="M12 3v12M7.5 7.5 12 3l4.5 4.5M6 11H5v10h14V11h-1"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/** Small, non-blocking install hint on the title screen only; never shown inside the installed app. */
export function PwaInstallCard() {
  const prompt = usePwaInstall((s) => s.prompt);
  const installed = usePwaInstall((s) => s.installed);
  const [platform, setPlatform] = useState<InstallPlatform | null>(null);
  const [closed, setClosed] = useState(true);

  useEffect(() => {
    setPlatform(installPlatform(navigator.userAgent, navigator.maxTouchPoints));
    setClosed(isStandalone() || installCardDismissed());
  }, []);

  if (closed || installed || !platform || (platform === "other" && !prompt)) return null;
  const close = (done = false) => {
    dismissInstallCard(done);
    setClosed(true);
  };

  return (
    <aside className="entry-pwa-card" aria-label="Pasang Toko Cung World">
      <img className="entry-pwa-icon" src="/icon-192.png?v=2" alt="" width={44} height={44} />
      <div className="entry-pwa-body">
        <strong>Pasang di layar utama</strong>
        {platform === "other" && <p>Main layar penuh, langsung dari ikonnya.</p>}
        {platform === "ios" && (
          <p>
            Ketuk <ShareIcon /> lalu <b>Tambah ke Layar Utama</b>.
          </p>
        )}
        {platform === "ios-inapp" && (
          <p>
            Buka di <b>Safari</b> dulu (menu ⋯), lalu ketuk <ShareIcon /> →{" "}
            <b>Tambah ke Layar Utama</b>.
          </p>
        )}
        <div className="entry-pwa-actions">
          {platform === "other" && (
            <button
              type="button"
              className="entry-pwa-primary"
              onClick={() => void promptInstall()}
            >
              Pasang
            </button>
          )}
          {platform === "ios" && (
            <button type="button" className="entry-pwa-primary" onClick={() => close(true)}>
              Sudah
            </button>
          )}
          <button type="button" className="entry-pwa-later" onClick={() => close()}>
            Nanti
          </button>
        </div>
      </div>
    </aside>
  );
}
