/** Original pictograms for the appearance choices, matching the selected color palette. */
export function ExplorerLookIcon({
  kind,
  id,
  skin = "#f0c7a5",
  hair = "#46352b",
}: {
  kind: "body" | "hair" | "face" | "colors";
  id: string;
  skin?: string;
  hair?: string;
}) {
  if (kind === "colors")
    return (
      <svg viewBox="0 0 80 80" aria-hidden>
        <circle cx="27" cy="27" r="13" fill="#443b36" />
        <circle cx="53" cy="27" r="13" fill="#f5ceaf" />
        <circle cx="27" cy="53" r="13" fill="#b4d783" />
        <circle cx="53" cy="53" r="13" fill="#39bedc" />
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
    short: "M17 39Q12 13 39 12Q68 12 64 39L58 29 47 31 39 25 29 32 21 30Z",
    spiky:
      "M15 39L10 25 23 26 20 12 32 20 39 6 46 20 59 12 57 27 69 26 63 40 54 28 42 31 30 27 22 34Z",
    bob: "M14 63V34Q13 10 40 10Q67 10 66 34V63L54 67 55 30 45 32 39 28 27 31 25 67Z",
    buns: "M16 36Q10 14 40 13Q68 14 64 36L54 26 40 31 28 27Z",
    buzz: "M17 32Q17 11 40 11Q63 11 63 32L55 27H25Z",
    sidepart: "M16 40Q8 13 37 10Q69 10 64 39L55 25Q36 42 20 31Z",
    ponytail: "M17 38Q11 13 40 12Q65 13 64 37L54 26 43 29 31 25 23 34Z",
    twintails: "M18 38Q8 24 14 20Q39 0 66 20Q72 24 62 38L53 27 47 34 39 28 30 34 23 27Z",
    waves: "M14 68Q4 60 12 42Q14 8 40 10Q68 8 68 42Q76 60 66 68L56 62Q63 41 40 22Q17 41 24 62Z",
    braids: "M15 39Q10 10 40 10Q70 10 65 39L53 30 41 23 31 31 25 29Z",
    curtains: "M14 45Q6 9 40 10Q74 9 66 45Q46 37 40 21Q34 37 14 45",
    pixie: "M15 43Q8 16 34 11Q71 6 64 37L54 23L43 27L45 23Q29 37 14 30Z",
    curls:
      "M12 44Q3 38 11 29Q3 17 18 16Q18 5 30 9Q40 0 49 9Q62 5 63 16Q77 17 69 29Q77 38 67 44Q59 45 57 31Q46 35 40 29Q30 35 23 31Q21 45 12 44",
    hime: "M12 69V34Q12 9 40 9Q68 9 68 34V69H59V52H54V32H26V52H21V69Z",
    topknot: "M16 40Q12 18 31 14C25 -4 55 -4 49 14Q68 18 64 40L54 27Q40 18 26 27Z",
    sidetail: "M15 41Q9 10 40 10Q56 9 63 21C80 16 71 54 76 64Q61 63 63 38L52 23Q38 35 24 31Z",
    hijab:
      "M12 62V35Q12 7 40 7Q68 7 68 35V62L40 74Z M24 36Q22 23 40 22Q58 23 56 36V49Q40 70 24 49Z",
  };
  return (
    <svg viewBox="0 0 80 80" aria-hidden>
      {kind === "hair" && id === "ponytail" && (
        <ellipse cx="64" cy="41" rx="10" ry="23" fill={hair} />
      )}
      {kind === "hair" && id === "twintails" && (
        <path
          d="M20 16Q1 6 7 45L11 65Q24 52 20 16M60 16Q79 6 73 45L69 65Q56 52 60 16"
          fill={hair}
        />
      )}
      {kind === "hair" && id === "braids" && (
        <path
          d="M16 36V68M64 36V68"
          stroke={hair}
          strokeWidth="12"
          strokeLinecap="round"
          strokeDasharray="1 7"
        />
      )}
      {kind === "hair" && id === "buns" && (
        <g fill={hair}>
          <circle cx="17" cy="24" r="12" />
          <circle cx="63" cy="24" r="12" />
        </g>
      )}
      <g fill={skin}>
        <ellipse cx="40" cy="41" rx="24" ry="27" />
        <ellipse cx="16" cy="43" rx="4" ry="6" />
        <ellipse cx="64" cy="43" rx="4" ry="6" />
      </g>
      {kind === "hair" ? (
        <path
          d={hairPaths[id] ?? hairPaths["short"]}
          fill={id === "valeriy" ? "#505162" : hair}
          fillRule="evenodd"
        />
      ) : (
        <g fill="#493b32" stroke="#493b32" strokeLinecap="round">
          {id === "calm" ? (
            <path d="M25 39q5 4 10 0M46 39q5 4 10 0" fill="none" strokeWidth="2.5" />
          ) : (
            <>
              <ellipse cx="29" cy="39" rx="3" ry="4" />
              {id === "wink" ? (
                <path d="M46 39q5 4 10 0" fill="none" strokeWidth="2.5" />
              ) : (
                <ellipse cx="51" cy="39" rx="3" ry="4" />
              )}
            </>
          )}
          {id === "grin" ? (
            <>
              <path d="M28 50Q40 54 53 50Q42 69 28 50Z" />
              <path d="M31 52Q41 55 50 52" stroke="#fff8df" strokeWidth="3" fill="none" />
            </>
          ) : (
            <path
              d={id === "calm" ? "M35 54h10" : "M33 52q7 8 14 0"}
              strokeWidth="2.5"
              fill="none"
            />
          )}
        </g>
      )}
    </svg>
  );
}
