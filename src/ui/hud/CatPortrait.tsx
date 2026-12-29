import type { CatCoat, CatKind } from "../../game/pets/catCoats";

const hex = (n: number) => "#" + n.toString(16).padStart(6, "0");

// Show the whole coat for the colour picker, just the face in compact lists.
export function CatPortrait({ coat, badge }: { coat: CatCoat; badge?: CatKind }) {
  const { pattern } = coat;
  const fur = hex(coat.base),
    mark = hex(coat.mark),
    accent = hex(coat.accent);
  const calico = pattern === "calico",
    siam = pattern === "siam",
    bicolor = pattern === "bicolor";
  const striped = pattern === "tabby" || bicolor;
  const white = calico ? fur : accent;
  const points = siam || calico || pattern === "persia" ? mark : fur;
  return (
    <svg
      viewBox={badge ? "-3 -3 54 54" : "0 0 64 64"}
      aria-hidden="true"
      fill={fur}
      stroke="#41293842"
      strokeWidth="1"
      strokeLinejoin="round"
    >
      {!badge && (
        <>
          <g fill="none" strokeLinecap="round">
            <path strokeWidth="7.5" d="M46 28Q60 23 58 6" />
            <path stroke={points} strokeWidth="6" d="M46 28Q60 23 58 6" />
            {striped && (
              <path
                stroke={mark}
                strokeWidth="6"
                strokeDasharray="4 3"
                strokeLinecap="butt"
                d="M58 6Q60 23 46 28"
              />
            )}
            {calico && (
              <path stroke={white} strokeWidth="6" strokeLinecap="butt" d="M58 10L57 16" />
            )}
          </g>
          <path d="M15 34C19 22 36 20 44 21C57 22 60 34 55 43L54 50Q54 55 48 54L46 49L40 53L39 59C38 63 31 63 31 59L30 53H25L24 57C23 61 16 61 16 56Z" />
          <g stroke="none">
            {bicolor && (
              <path
                fill={white}
                d="M16 38L35 39Q48 48 56 40L54 50Q54 55 48 54L46 49L40 53L39 59Q35 64 31 59L30 53H25L24 57Q20 62 16 57Z"
              />
            )}
            {calico && <path fill={accent} d="M40 21C53 19 59 28 56 40Q47 42 44 35Z" />}
            {striped && (
              <path fill={mark} d="M44 21Q53 28 49 35L40 22ZM52 24Q57 33 54 37L50 30L46 22Z" />
            )}
            {!siam && (
              <path
                fill={white}
                d="M17 38Q22 62 36 41L27 37ZM16 54L24 55Q24 61 19 59Q16 59 16 54ZM31 56H39Q40 62 35 62Q30 62 31 56ZM47 49L54 48Q55 55 49 54Z"
              />
            )}
            {siam && (
              <path
                fill={mark}
                d="M16 46L25 50L24 57Q23 60 19 59Q16 59 16 56ZM30 51L41 47L39 59Q39 62 35 62Q31 62 31 59ZM46 47L55 42L54 50Q54 55 48 54Z"
              />
            )}
            <path fill="#38213f20" d="M16 40L48 33Q41 48 25 48L24 57Q23 61 16 58Z" />
          </g>
        </>
      )}
      <path fill={points} d="M5 25Q3 8 6 3Q10 3 21 16Z" />
      <path fill={calico ? accent : points} d="M25 17Q36 5 43 5Q45 14 41 26Z" />
      <path stroke="none" fill="#ffafbc" d="M8 21L7 7Q12 10 16 17ZM29 17L41 9L39 23Z" />
      <path d="M2 31C2 21 11 13 23 13Q43 13 46 29C49 43 34 46 23 46Q2 46 2 31Z" />
      <g stroke="none">
        {siam && (
          <path fill={mark} d="M4 32Q5 20 20 19C32 18 42 25 40 34C38 45 24 46 13 43Q4 40 4 32Z" />
        )}
        {striped && (
          <path
            fill={mark}
            d="M13 15C10 19 12 24 14 21L18 13.5ZM21 13C16 20 16 28 20 24L26 13ZM28 13.5C23 20 23 25 27 22L33 15ZM46 28L36 32Q38 36 46 32ZM46 35L36 37Q39 41 44 39ZM3 27L7 30L2 30ZM2 33L8 35L4 37Z"
          />
        )}
        {calico && (
          <>
            <path fill={mark} d="M3 26Q8 13 22 13Q16 26 3 26Z" />
            <path fill={accent} d="M22 13Q43 13 46 29Q25 28 22 13Z" />
          </>
        )}
        {(pattern === "tuxedo" || bicolor) && (
          <path fill={white} d="M5 38Q14 38 20 31Q25 39 43 39Q38 46 23 46Q8 45 5 38Z" />
        )}
        <ellipse fill={white} cx="20" cy="40" rx="7" ry="4.2" />
        {[coat.eye, coat.otherEye].map((color, i) => (
          <g key={i} transform={i ? "translate(30 31)" : "translate(11 30) scale(.82 .96)"}>
            <ellipse rx="7.4" ry="8" fill={hex(color)} stroke="#fff9ed" strokeWidth="1.3" />
            <ellipse cx="-1" rx="5.3" ry="6.4" fill="#191627" />
            <circle cx="-2.6" cy="-3" r="1.8" fill="white" />
          </g>
        ))}
        <path
          fill="none"
          stroke={pattern === "solid" && coat.base !== 0xffffff ? "#ffb1ad" : "#934656"}
          strokeWidth="1.3"
          strokeLinecap="round"
          d="M15 40Q17 43 20 39Q23 43 25 40M20 39V37"
        />
        <path fill="#ef8391" d="M17 37Q16 35 20 35Q24 35 23 37Q20 41 17 37" />
      </g>
      {badge === "nila" && (
        <g stroke="none">
          <path fill="#b6a8ea" d="M8 21L7 7Q12 10 16 17ZM29 17L41 9L39 23Z" />
          <path fill="#ffda78" d="M15 14L20 19L26 13Q24 19 20 23Q16 20 15 14" />
          <path fill="#49eedc" d="M9 18Q15 18 16 23Q11 23 9 18M26 23Q27 18 32 17Q30 22 26 23" />
          <circle cx="25" cy="46" r="4" fill="#0c93a0" stroke="#ffd374" strokeWidth="1.5" />
          <path d="M26 44A2.2 2.2 0 1 0 26 48" stroke="#fff7ac" strokeWidth="1.3" fill="none" />
        </g>
      )}
    </svg>
  );
}
