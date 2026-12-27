/** The same taped carton marks a pickup, a cargo slot and the handover action. */
export function ParcelArt() {
  return (
    <svg className="parcel-art" viewBox="0 0 80 80" fill="none" aria-hidden>
      <ellipse cx="40" cy="68" rx="31" ry="6" fill="#834628" opacity=".22" />
      <g strokeLinejoin="round" strokeLinecap="round">
        <path
          d="M8 23 36 10l34 11 1 33-28 16L9 57Z"
          fill="#e68c3c"
          stroke="#fffcdd"
          strokeWidth="8"
        />
        <path
          d="M8 23 36 10l34 11 1 33-28 16L9 57Z"
          fill="#f3ac54"
          stroke="#87451f"
          strokeWidth="3"
        />
        <path d="m9 23 34 12 27-14-34-11Z" fill="#ffdf8b" />
        <path d="M43 35 70 21l1 33-28 16Z" fill="#d97a34" />
        <path d="M9 24 43 36l27-14M43 36v33" stroke="#87451f" strokeWidth="2.4" />
        <path
          d="m21 17 33 13v15l4-5 5 1V25L30 13Z"
          fill="#39b8af"
          stroke="#33746b"
          strokeWidth="1.6"
        />
        <path d="m22 17 32 11 7-3-31-11Z" fill="#8de4d2" />
        <path d="m11 27 29 10" stroke="#ffcf7a" strokeWidth="3" />
        <path d="m15 37 21 7v15l-21-7Z" fill="#fff9da" stroke="#c8853c" strokeWidth="1.3" />
        <path d="m19 43 10 3m-10 2 6 2" stroke="#ac7952" strokeWidth="2.5" />
        <path
          d="M55 21C47 12 54 4 61 9c6-9 18 1 5 12l-5 4Z"
          fill="#ff6f62"
          stroke="#a84737"
          strokeWidth="2.4"
        />
        <path d="M55 15q-1-3 2-3" stroke="#fff5ce" strokeWidth="2.8" />
        <path
          d="m9 3 2.6 6L18 11l-6.4 3L9 20l-2.5-6L1 11l5.5-2Z"
          fill="#ffcf43"
          stroke="#fff9dc"
          strokeWidth="2"
        />
      </g>
    </svg>
  );
}
