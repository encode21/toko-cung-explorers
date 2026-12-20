import { KebunArt } from "./KebunArt";

/** Food served at the mountain stalls, including the enamel mug used for coffee. */
export function BromoMenuArt({ label }: { label: string }) {
  if (label.startsWith("Jagung")) return <KebunArt id="jagung" seed={false} />;
  return (
    <svg viewBox="0 0 120 120" aria-hidden>
      <circle cx="60" cy="60" r="56" fill="#fff0ce" />
      <ellipse cx="60" cy="94" rx="38" ry="6" fill="#e8c790" />
      <g strokeLinecap="round" strokeLinejoin="round" stroke="#714632" strokeWidth="3">
        <path d="M42 33q-7-6 0-14m15 10q-8-7 0-17m14 20q-6-6 0-13" stroke="#d28e51" fill="none" />
        {label === "Kopi" ? (
          <>
            <path d="M83 51C114 38 111 81 82 79v-8c18 0 19-23 1-12Z" fill="#fffdf4" />
            <path d="M25 47h62l-3 34c-2 16-53 16-55 0Z" fill="#4bb7c5" />
            <path d="M29 74q20 16 55 1v6c-2 16-53 16-55 0Z" stroke="none" fill="#238798" />
            <ellipse cx="56" cy="47" rx="31" ry="10" fill="#fffdf4" />
            <ellipse cx="56" cy="49" rx="25" ry="6" fill="#83472c" />
            <path d="M40 48q8-4 17-2" stroke="#dfaa6e" fill="none" />
            <path d="m40 80 13-16 7 8 5-6 10 14Z" fill="#fffbdf" stroke="none" />
            <circle cx="68" cy="61" r="4" fill="#ffc240" stroke="none" />
          </>
        ) : (
          <>
            <path d="m72 62 24-39m-19 42 28-36" strokeWidth="4" />
            <ellipse cx="60" cy="61" rx="43" ry="14" fill="#efab42" />
            {label.startsWith("Bakso") ? (
              <path d="M28 61a13 13 0 1 1 26 0 13 13 0 1 1 26 0" fill="#cb9461" />
            ) : (
              <path
                d="M29 59q3-22 15 0t9-2q5-24 12 0t12-1"
                fill="none"
                stroke="#ffe693"
                strokeWidth="6"
              />
            )}
            <path d="m35 55 9-6m10 13 5-7m14 0 10-6" stroke="#61974c" strokeWidth="6" />
            <path d="M17 61q43 19 86 0-9 33-43 33T17 61Z" fill="#ee7854" />
            <path d="M23 72q38 15 74 0" stroke="#fff7d5" fill="none" strokeWidth="5" />
          </>
        )}
      </g>
    </svg>
  );
}
