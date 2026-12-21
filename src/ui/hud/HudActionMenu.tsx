import { useEffect, useRef, useState, type ReactNode } from "react";
import { HudMenuArtwork } from "./HudMenuArtwork";
import "./hud-action-menu.css";

export function HudActionMenu({
  className,
  label,
  shortcuts,
  children,
}: {
  className: string;
  label: string;
  shortcuts?: ReactNode;
  children: ReactNode;
}) {
  const [open, toggle] = useState(false);
  const menu = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const dismiss = (event: PointerEvent) => {
      if (!menu.current?.contains(event.target as Node)) toggle(false);
    };
    const escape = (event: KeyboardEvent) => {
      if (event.key === "Escape") toggle(false);
    };
    document.addEventListener("pointerdown", dismiss, true);
    document.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("pointerdown", dismiss, true);
      document.removeEventListener("keydown", escape);
    };
  }, [open]);
  return (
    <div
      className={`hud-actions ${className}`}
      ref={menu}
      data-hud-control
      onMouseDown={(e) => {
        if (e.button === 0) e.preventDefault();
      }}
    >
      {shortcuts}
      <button
        type="button"
        className="mmo-side-button"
        aria-label="Menu"
        aria-expanded={open}
        onClick={() => toggle(!open)}
      >
        <HudMenuArtwork kind="menu" />
        <span className="mmo-side-label">Menu</span>
      </button>
      {open && (
        <nav
          aria-label={label}
          onClick={(event) => {
            if ((event.target as Element).closest("button")) toggle(false);
          }}
        >
          {children}
        </nav>
      )}
    </div>
  );
}
