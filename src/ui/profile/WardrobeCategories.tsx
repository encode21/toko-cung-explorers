import { ChevronLeft, ChevronRight } from "lucide-react";
import { useLayoutEffect, useRef, useState } from "react";
import { categories, type WardrobeCategory } from "./wardrobe-category";
import "./wardrobe-categories.css";

const artwork = {
  all: (
    <>
      <rect x="3" y="3" width="9" height="9" rx="2.5" />
      <rect x="16" y="3" width="9" height="9" rx="2.5" />
      <rect x="3" y="16" width="9" height="9" rx="2.5" />
      <rect x="16" y="16" width="9" height="9" rx="2.5" />
    </>
  ),
  hair: (
    <>
      <path d="M10 18 22 3M18 18 6 3" />
      <circle cx="7" cy="21" r="4.2" />
      <circle cx="21" cy="21" r="4.2" />
    </>
  ),
  set: (
    <path d="m10 3-5 2-3 5 4 2 2-2v5l-4 9h9l1-4 1 4h9l-4-9v-5l2 2 4-2-3-5-5-2-4 6Z M8 15h12M8 12h12" />
  ),
  top: <path d="M10 3q4 7 8 0l5 2 4 6-5 3-1-2v12H7V12l-1 2-5-3 4-6Z M15 11h3v3h-3Z" />,
  bottom: <path d="M6 3h16l2 22h-8l-2-13-2 13H4Z M6 7h16m-12 0q0 5-5 5m13-5q0 5 5 5" />,
  footwear: <path d="M3 8q4 3 8-2l6 7 6 2q3 1 3 7H3Q1 15 3 8Z M3 18h22M13 9l-3 2m6 1-3 2" />,
  headwear: <path d="M5 17C5 7 10 4 14 4s9 3 9 13q4 0 4 4-13 4-26 0 0-4 4-4Z M5 13h18M5 17h18" />,
  accessories: (
    <>
      <path d="m2 14 3-7 2-1m19 8-3-7-2-1M11 13q3-3 6 0" />
      <circle cx="7.2" cy="16.5" r="5.5" />
      <circle cx="20.8" cy="16.5" r="5.5" />
    </>
  ),
  back: (
    <path d="M14 22C5 22 3 14 2 5l8 4q4 2 4 8 0-6 4-8l8-4q-1 16-12 17Z M4 12l5 3m15-3-5 3M14 17v5" />
  ),
  aura: (
    <>
      <circle cx="19" cy="9" r="6" />
      <path d="m13 4-9 9m20 2-9 9m-1-10L3 25" />
    </>
  ),
  expression: (
    <>
      <circle cx="14" cy="14" r="11.5" />
      <path d="M9 11v2m8-1 3-1m-10 6q4 5 8 0" />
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
  const [atEnd, setAtEnd] = useState(false);

  useLayoutEffect(() => {
    const row = strip.current!;
    function sync() {
      setAtEnd(row.scrollLeft > 1 && row.scrollLeft + row.clientWidth >= row.scrollWidth - 1);
    }
    function reveal() {
      // Fit whole buttons beside the arrow, even after the panel resizes.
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

  function page() {
    const row = strip.current!;
    row.scrollTo({
      left: atEnd ? 0 : row.scrollLeft + row.clientWidth,
      behavior: "smooth",
    });
  }

  return (
    <nav className="appearance-categories wardrobe-categories" aria-label="Kategori kosmetik">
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
              strokeWidth="2.1"
              fill="none"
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
        data-previous={atEnd}
        aria-label={atEnd ? "Kategori sebelumnya" : "Kategori berikutnya"}
        onClick={page}
      >
        {atEnd ? <ChevronLeft aria-hidden /> : <ChevronRight aria-hidden />}
      </button>
    </nav>
  );
}
