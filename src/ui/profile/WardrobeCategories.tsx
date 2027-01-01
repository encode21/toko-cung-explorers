import { ChevronLeft, ChevronRight } from "lucide-react";
import { useLayoutEffect, useRef, useState } from "react";
import { categories, type WardrobeCategory } from "./wardrobe-category";
import "./wardrobe-categories.css";

const wing = (
  <path
    fillRule="evenodd"
    d="M13 21Q9 24 4.6 20L10 18.4Q3.2 19.3 1.1 13.6Q5.2 14.6 9.8 14Q0 12.6.5 3Q4 7 9 8Q13.5 9.6 13 21Z M11.2 16C12.1 10.4 7 11 3.6 7C5.7 12 9.7 10.4 11.2 16Z"
  />
);

const artwork = {
  body: (
    <>
      <circle cx="14" cy="5" r="3" />
      <path d="M3 10q11 3 22 0M11 12v5l-3 9m9-14v5l3 9M11 17h6" />
    </>
  ),
  colors: (
    <>
      <path d="M14 2a12 12 0 1 0 0 24c2 0 3-1.5 2-3.5s0-4.5 3-4.5h2a5 5 0 0 0 5-5C26 7 20.5 2 14 2Z" />
      <path d="M8 11h.1M14 7.5h.1M20 11h.1M7.5 17h.1" strokeWidth="3.5" />
    </>
  ),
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
  bag: (
    <>
      <path d="M4 10h20l2 13a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2Z M9 11V8a5 5 0 1 1 10 0v3" />
      <path d="m4 11 4 6h12l4-6M14 16v3" />
    </>
  ),
  back: (
    <g fill="currentColor" stroke="none">
      {wing}
      <g transform="translate(28 0) scale(-1 1)">{wing}</g>
    </g>
  ),
  aura: (
    <g fill="currentColor" stroke="none">
      <path d="M2 26C10 20 21 20 17 15C15 12 7 16 4 13C1 9 9 6 13.5 6C3 12 12 10 17.7 11.3C29 15 16 24 2 26Z M1 23Q3 18 12.5 16Q5.5 20 1 23Z" />
      <path d="M21 .5Q22 5 28 6Q22 7 21 12Q20 7 14 6Q20 5 21 .5Z M6 0l1 3 3 1-3 1-1 3-1-3-3-1 3-1Z M23 18l1.2 3.7L28 23l-3.8 1.2L23 28l-1.2-3.8L18 23l3.8-1.3Z" />
    </g>
  ),
  expression: (
    <>
      <circle cx="14" cy="14" r="11.5" />
      <path d="M9 11v2m8-1 3-1m-10 6q4 5 8 0" />
    </>
  ),
};

export function WardrobeCategoryIcon({ id }: { id: keyof typeof artwork }) {
  return (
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
  );
}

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
            <WardrobeCategoryIcon id={id} />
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
