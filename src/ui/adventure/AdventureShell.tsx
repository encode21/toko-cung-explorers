import "@/ui/entry/entry.css";
import { GameViewport } from "@/ui/game-ui/GameViewport";
import type { ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import hero from "@/assets/home-hero-explorer.jpg";

export function AdventureShell({
  children,
  chapter,
  embedded = false,
  entry = false,
  chrome = true,
  allowPortrait = false,
  className = "",
}: {
  children: ReactNode;
  chapter: string;
  embedded?: boolean;
  entry?: boolean;
  chrome?: boolean;
  allowPortrait?: boolean;
  className?: string;
}) {
  const content = (
    <div className={`adventure-shell ${entry ? "entry-shell" : ""} ${className}`}>
      <img className="adventure-backdrop" src={hero} alt="" fetchPriority="high" />
      <div className="adventure-shade" />
      {chrome && (
        <header className="adventure-header">
          <Link to="/" className="flex min-w-0 items-center gap-3" aria-label="Toko Cung World">
            <img
              src="/logo-toko-cung-world.png"
              alt="Toko Cung World"
              width={220}
              height={73}
              className="h-9 w-auto max-w-[min(14rem,55vw)] object-contain sm:h-11"
            />
          </Link>
          <span className="adventure-eyebrow hidden sm:block">{chapter}</span>
        </header>
      )}
      <div className="adventure-content">{children}</div>
      {chrome && (
        <footer className="adventure-footer">
          <span>DARI NOL JADI JURAGAN.</span>
          <span>TOKONYA BENERAN ADA · MAMPANG, JAKARTA SELATAN</span>
        </footer>
      )}
    </div>
  );
  return embedded ? content : <GameViewport allowPortrait={allowPortrait}>{content}</GameViewport>;
}
