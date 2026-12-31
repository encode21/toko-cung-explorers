import { ChevronLeft, ChevronRight } from "lucide-react";
import { useLayoutEffect, useRef, useState } from "react";
import { categories, type WardrobeCategory } from "./wardrobe-category";
import "./wardrobe-categories.css";

// Outlines stay legible on the cream catalog and on the selected gold tile.
const artwork = {
  all: (
    <>
      <rect x="3" y="3" width="9" height="9" rx="2.5" fill="#f7be73" />
      <rect x="16" y="3" width="9" height="9" rx="2.5" fill="#a9d6ce" />
      <rect x="3" y="16" width="9" height="9" rx="2.5" fill="#a7c9ed" />
      <rect x="16" y="16" width="9" height="9" rx="2.5" fill="#efa7a3" />
    </>
  ),
  hair: (
    <>
      <path d="m9 18 12-15q3 4-2 9l-8 8m8-2L7 3Q4 7 9 12l8 8" fill="#fffaf0" />
      <circle cx="14" cy="13" r="1.1" fill="currentColor" stroke="none" />
      <circle cx="7" cy="21" r="4.2" fill="#efad9a" />
      <circle cx="21" cy="21" r="4.2" fill="#efad9a" />
    </>
  ),
  set: (
    <>
      <path d="m10 3-5 2-3 5 4 2 2-2v5h12v-5l2 2 4-2-3-5-5-2q-4 6-8 0Z" fill="#ecc2dd" />
      <path d="M8 15h12l4 9H15l-1-4-1 4H4Z" fill="#a4c6ec" />
      <path d="m10 3 4 7 4-7M8 12h12" fill="none" />
    </>
  ),
  top: (
    <>
      <path d="M10 3q4 7 8 0l5 2 4 6-5 3-1-2v12H7V12l-1 2-5-3 4-6Z" fill="#9dd9c5" />
      <path d="M15 11h4v3q-2 2-4 0Z" />
    </>
  ),
  bottom: (
    <>
      <path d="M6 3h16l2 22h-8l-2-13-2 13H4Z" fill="#9bbce4" />
      <path d="M6 7h16m-12 0q0 5-5 5m13-5q0 5 5 5M4 22h8m4 0h8" fill="none" />
    </>
  ),
  footwear: (
    <>
      <path d="M3 8q4 3 8-2l6 7 6 2q3 1 3 6H3Q1 15 3 8Z" fill="#f4a089" />
      <path d="M2 18h24v4H2Z" />
      <path d="m13 9-3 2m6 1-3 2" />
    </>
  ),
  headwear: (
    <>
      <path d="M5 16C5 7 10 4 14 4s9 3 9 12Z" fill="#f6ca83" />
      <path d="M5 13h18v5H5Z" fill="#ea9c86" />
      <path d="M6 17h16q5 0 5 4-13 4-26 0 0-4 5-4Z" fill="#f6ca83" />
      <path d="m19 14-4-3v6l4-3 5 3v-6Z" />
    </>
  ),
  accessories: (
    <>
      <path d="m2 14 3-7 2-1m19 8-3-7-2-1M11 13q3-3 6 0" fill="none" />
      <circle cx="7.2" cy="16.5" r="5.5" fill="#b8ddea" />
      <circle cx="20.8" cy="16.5" r="5.5" fill="#b8ddea" />
      <path d="m6 16 2-2m12 2 2-2" stroke="#fff" />
    </>
  ),
  back: (
    <>
      <path d="M10 7V5q0-5 8-2v4" fill="none" />
      <rect x="4" y="6" width="20" height="19" rx="6" fill="#ea9c86" />
      <rect x="8" y="14" width="12" height="8" rx="2" fill="#ffe7ae" />
      <path d="M8 17h12m-8-7h4" />
    </>
  ),
  aura: (
    <>
      <path d="m19 2 2 5 6 1-4 4 .7 5.7L19 15l-5 2.7 1-5.7-4-4 6-1Z" fill="#ffd16a" />
      <path d="M10 13 3 20m9-2-7 7m12-6-4 4" />
    </>
  ),
  expression: (
    <>
      <circle cx="14" cy="14" r="11.5" fill="#ffe09b" />
      <path d="M9 11v2m8-1 3-1m-10 6q4 5 8 0" fill="none" />
      <path d="M6 15.5h2m12 0h2" stroke="#ed9077" />
    </>
  ),
};

export function WardrobeCategories({
  value,
  onChange,
}: {
  value: WardrobeCategory;
  onChange: (next: WardrobeCategory) => void;
}) {
  const strip = useRef<HTMLDivElement>(null);
  const [edges, setEdges] = useState({ start: true, end: false });

  useLayoutEffect(() => {
    const row = strip.current!;
    function sync() {
      const start = row.scrollLeft <= 1;
      const end = row.scrollLeft + row.clientWidth >= row.scrollWidth - 1;
      setEdges((old) => (old.start === start && old.end === end ? old : { start, end }));
    }
    function reveal() {
      // Fit whole buttons between the arrows, even after the panel resizes.
      const visible = Math.max(1, Math.min(categories.length, Math.floor(row.clientWidth / 64)));
      row.style.setProperty("--visible-tabs", String(visible));
      row
        .querySelector('[aria-pressed="true"]')
        ?.scrollIntoView({ block: "nearest", inline: "nearest" });
      sync();
    }
    // Wrapping a label can change the strip height. Only width affects
    // the number of columns, and layout writes must happen outside delivery.
    let width = row.clientWidth;
    let frame = 0;
    const observer = new ResizeObserver(() => {
      if (width === row.clientWidth) return;
      width = row.clientWidth;
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(reveal);
    });
    observer.observe(row);
    row.addEventListener("scroll", sync);
    reveal();
    return () => {
      observer.disconnect();
      cancelAnimationFrame(frame);
      row.removeEventListener("scroll", sync);
    };
  }, [value]);

  function page(direction: number) {
    const row = strip.current!;
    row.scrollBy({
      left: direction * row.clientWidth,
      behavior: "smooth",
    });
  }

  return (
    <nav className="appearance-categories wardrobe-categories" aria-label="Kategori kosmetik">
      <button
        type="button"
        className="wardrobe-category-arrow"
        aria-label="Kategori sebelumnya"
        disabled={edges.start}
        onClick={() => page(-1)}
      >
        <ChevronLeft aria-hidden />
      </button>
      <div className="wardrobe-category-strip" ref={strip}>
        {categories.map(({ id, label }) => (
          <button
            key={id}
            type="button"
            className="wardrobe-category"
            aria-label={label}
            aria-pressed={value === id}
            onClick={() => onChange(id)}
          >
            <svg
              viewBox="0 0 28 28"
              stroke="currentColor"
              strokeWidth="1.9"
              fill="#fffaf0"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden
            >
              {artwork[id]}
            </svg>
            <span>{label}</span>
          </button>
        ))}
      </div>
      <button
        type="button"
        className="wardrobe-category-arrow"
        aria-label="Kategori berikutnya"
        disabled={edges.end}
        onClick={() => page(1)}
      >
        <ChevronRight aria-hidden />
      </button>
    </nav>
  );
}
