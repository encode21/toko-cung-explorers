import { useState, type ReactNode } from "react";
import { RotateCcw, Rotate3D, X } from "lucide-react";
import { GameModal } from "@/ui/game-ui/GamePanel";
import "./appearance-studio.css";

type StudioProps = {
  mode: "customize" | "shop";
  modelName: string;
  preview: ReactNode;
  navigation: ReactNode;
  balance: ReactNode;
  sideNavigation: ReactNode;
  children: ReactNode;
  detail: ReactNode;
  stageAction: ReactNode;
  presets: ReactNode;
  stageTool: ReactNode;
  stageHint: ReactNode;
  onBack: () => void;
  onReset: () => void;
  busy: boolean;
  backLabel: string;
};

function StudioCrest() {
  return (
    <svg viewBox="0 0 52 52" aria-hidden className="studio-crest" fill="none" stroke="currentColor">
      <path d="M26 3 49 26 26 49 3 26Z" strokeWidth="1.6" />
      <path d="M26 10 31 21 42 26 31 31 26 42 21 31 10 26 21 21Z" fill="currentColor" />
      <path d="M26 20 30 26 26 32 22 26Z" fill="#314470" stroke="none" />
      <path d="M7 19 9 9 19 7M33 7 43 9 45 19M45 33 43 43 33 45M19 45 9 43 7 33" strokeWidth="2" />
    </svg>
  );
}

export function AppearanceStudio({
  mode,
  modelName,
  preview,
  navigation,
  balance,
  sideNavigation,
  children,
  detail,
  stageAction,
  presets,
  stageTool,
  stageHint,
  onBack,
  onReset,
  busy,
  backLabel,
}: StudioProps) {
  const [resetOpen, setResetOpen] = useState(false);
  return (
    <div className="appearance-studio" data-mode={mode}>
      <header className="appearance-catalog-header">
        <div className="studio-identity">
          <StudioCrest />
          {modelName}
        </div>
        {navigation}
        {sideNavigation}
        {balance}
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
      <section className="appearance-stage" aria-label="Pratinjau penampilan">
        <div className="appearance-model">
          <div className="studio-orbit" aria-hidden />
          {preview}
        </div>
        {presets}
        <div className="appearance-tools">
          <span>
            <Rotate3D aria-hidden />
            Geser untuk memutar
          </span>
          {stageTool}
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
      </section>
      <section className="appearance-catalog" aria-label="Pilihan penampilan">
        {children}
        <section className="appearance-detail" aria-label="Detail penampilan">
          <div className="studio-detail-content" aria-live="polite">
            {detail}
          </div>
          <div className="appearance-stage-bottom">
            <div role="status" id="appearance-stage-hint">
              {stageHint}
            </div>
            {stageAction}
          </div>
        </section>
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
