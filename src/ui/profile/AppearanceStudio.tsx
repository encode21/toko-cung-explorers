import { useState, type ReactNode } from "react";
import { RotateCcw, Scan, X } from "lucide-react";
import { GameModal } from "@/ui/game-ui/GamePanel";
import { WarungKasBalance } from "@/ui/hud/WarungKasBalance";
import "./appearance-studio.css";

/** Shared page frame for both avatar systems; each editor retains its own live draft. */
export function AppearanceStudio({
  preview,
  navigation,
  balance,
  sideNavigation,
  children,
  footer,
  stageAction,
  presets,
  stageTool,
  stageHint,
  onBack,
  onReset,
  busy = false,
  backLabel = "Kembali ke profil",
  title = "Buatlah karakter yang",
  subtitle = "sesuai dengan dirimu!",
}: {
  preview: ReactNode;
  navigation: ReactNode;
  balance?: ReactNode;
  sideNavigation?: ReactNode;
  children: ReactNode;
  footer?: ReactNode;
  /** Primary action beneath the preview, e.g. Simpan on Sesuaikan. */
  stageAction?: ReactNode;
  presets?: ReactNode;
  stageTool?: ReactNode;
  stageHint?: string | undefined;
  onBack: () => void;
  onReset: () => void;
  busy?: boolean;
  backLabel?: string;
  title?: ReactNode;
  subtitle?: string;
}) {
  const [resetOpen, setResetOpen] = useState(false);
  const [camera, setCamera] = useState(0);
  return (
    <div className="appearance-studio">
      <section className="appearance-stage" aria-label="Pratinjau penampilan">
        <header>
          <h3>{title}</h3>
          <p>{subtitle}</p>
        </header>
        <div className="appearance-model" key={camera}>
          {preview}
        </div>
        {presets}
        <div className="appearance-tools">
          {stageTool}
          <button
            type="button"
            aria-label="Reset kamera"
            title="Reset kamera"
            disabled={busy}
            onClick={() => setCamera((v) => v + 1)}
          >
            <Scan aria-hidden />
          </button>
          <button
            type="button"
            aria-label="Reset penampilan"
            title="Reset penampilan"
            disabled={busy}
            onClick={() => setResetOpen(true)}
          >
            <RotateCcw aria-hidden />
          </button>
        </div>
        <div className="appearance-stage-bottom">
          <p className="appearance-rotate-hint" role="status" id="appearance-stage-hint">
            {stageHint ?? "Geser karakter untuk memutar"}
          </p>
          {stageAction}
        </div>
      </section>
      <section className="appearance-catalog" aria-label="Pilihan penampilan">
        {sideNavigation && <div className="appearance-side-navigation">{sideNavigation}</div>}
        <header className="appearance-catalog-header">
          {navigation}
          {balance ?? <WarungKasBalance />}
          <button
            type="button"
            className="appearance-back"
            data-game-close
            aria-label={backLabel}
            title="Kembali"
            onClick={onBack}
            disabled={busy}
          >
            <X aria-hidden />
          </button>
        </header>
        <div className="appearance-options">{children}</div>
        {footer != null && <footer className="appearance-footer">{footer}</footer>}
      </section>
      {resetOpen && (
        <GameModal
          title="Kembali"
          className="appearance-reset-modal"
          bodyClassName="appearance-reset-body"
          onClose={() => setResetOpen(false)}
        >
          <p>
            Ingin mengembalikan penampilan yang sedang dicoba?
            <br />
            Kamu akan kembali ke penampilan terakhir yang disimpan.
          </p>
          <div className="appearance-reset-actions">
            <button type="button" onClick={() => setResetOpen(false)}>
              Tidak
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => {
                onReset();
                setResetOpen(false);
              }}
            >
              Iya
            </button>
          </div>
        </GameModal>
      )}
    </div>
  );
}
