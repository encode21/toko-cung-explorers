/** Original pictograms for the appearance choices, matching the selected color palette. */
export function ExplorerLookIcon({
  kind,
  id,
  skin = "#f0c7a5",
  hair = "#46352b",
}: {
  kind: "body" | "hair" | "colors";
  id: string;
  skin?: string;
  hair?: string;
}) {
  if (kind === "colors")
    return (
      <svg viewBox="0 0 80 80" aria-hidden>
        <circle cx="27" cy="27" r="13" fill="#f8d9bf" />
        <circle cx="53" cy="27" r="13" fill="#d9a47a" />
        <circle cx="27" cy="53" r="13" fill="#b97f57" />
        <circle cx="53" cy="53" r="13" fill="#724431" />
      </svg>
    );
  if (kind === "body") {
    const child = id === "child",
      slim = id === "slim",
      heavy = id === "heavy",
      muscular = id === "muscular";
    const shoulder = heavy || muscular ? 20 : slim ? 7 : 12;
    const waist = heavy ? 18 : muscular ? 10 : slim ? 5 : id === "female" ? 8 : 10;
    return (
      <svg viewBox="0 0 80 80" aria-hidden fill="#514740">
        <g transform={child ? "translate(7 15) scale(.82)" : undefined}>
          <circle cx="40" cy="18" r={child ? 15 : 10} />
          <path
            d={`M${40 - shoulder} 31 Q40 25 ${40 + shoulder} 31 L${40 + waist} 55 H${40 - waist}Z`}
          />
          <path
            d={`M${40 - shoulder} 34 Q${20 - shoulder / 2} 43 ${28 - shoulder / 2} 50 M${40 + shoulder} 34 Q${60 + shoulder / 2} 43 ${52 + shoulder / 2} 50 M34 54 L32 69 M46 54 L48 69`}
            fill="none"
            stroke="#514740"
            strokeWidth={slim ? 4 : muscular ? 9 : 7}
            strokeLinecap="round"
          />
        </g>
      </svg>
    );
  }
  const hairPaths: Record<string, string> = {
    valeriy:
      "M40 9Q58 6 64 23Q67 30 73 31Q70 33 66 32Q68 39 75 42Q69 44 64 41Q65 50 59 57Q60 46 56 41Q53 44 49 46Q53 39 46 28Q47 45 34 48Q36 45 36 42Q32 41 29 36Q26 45 20 48L21 55Q15 50 16 41Q11 45 5 44Q11 40 13 32L8 34Q15 28 17 20Q25 5 40 9Z",
    oguri:
      "M12 68V35Q11 10 40 10Q69 10 68 35L71 65 59 69 57 32 49 42 44 27 37 41 32 29 24 37 20 67Z",
  };
  return (
    <svg viewBox="0 0 80 80" aria-hidden>
      <g fill={skin}>
        <ellipse cx="40" cy="41" rx="24" ry="27" />
        <ellipse cx="16" cy="43" rx="4" ry="6" />
        <ellipse cx="64" cy="43" rx="4" ry="6" />
      </g>
      <path fill={hair} stroke="#655654" strokeWidth="1.4" d={hairPaths[id]} />
      <path
        d="M31 45v3m18-3v3m-13 7q4 4 8 0"
        fill="none"
        stroke="#43362d"
        strokeWidth="3"
        strokeLinecap="round"
      />
    </svg>
  );
}
