import type { ReactNode } from "react";
import type { CatKind } from "@/game/pets/catCoats";
import type { DogBreed } from "@/game/pets/dogCoats";
import type { PetKind } from "@/game/pets/model";

type FixedCoat = Exclude<PetKind, CatKind | DogBreed>;

// Same 64-unit canvas as CatPortrait and DogPortrait. Draw symmetric markings
// only once so even the smallest versions keep both sides of the face aligned.
function Pair({ children }: { children: ReactNode }) {
  return (
    <>
      {children}
      <g transform="translate(64 0) scale(-1 1)">{children}</g>
    </>
  );
}

function Eyes({ x = 21, y = 33, color }: { x?: number; y?: number; color: string }) {
  return (
    <g stroke="none">
      {[x, 64 - x].map((cx) => (
        <g key={cx} transform={`translate(${cx} ${y})`}>
          <ellipse fill="#261b30" rx="5" ry="5.9" />
          <path fill={color} d="M-4 0Q0 5 4 0Q3.9 5 0 5Q-3.9 5-4 0" />
          <circle fill="#fff" cx="-1.5" cy="-2" r="1.8" />
        </g>
      ))}
    </g>
  );
}

function PointedEars({ husky = false }: { husky?: boolean }) {
  const coat = husky ? "#4c5572" : "#f2a035";
  return (
    <>
      <Pair>
        <path fill={coat} d="M8 31Q5 14 13 4Q19 6 27 17Z" />
        <path fill="#ffb6a4" d="M12 23Q10 15 14 10L22 19Z" />
      </Pair>
      <path fill={coat} d="M7 36Q9 13 32 13Q55 13 57 36C60 52 43 57 32 57S4 52 7 36Z" />
      <path
        stroke="none"
        fill="#fff9ee"
        d={
          husky
            ? "M7 37Q12 36 15 37Q19 12 30 30Q26 15 32 13Q38 15 34 30Q45 12 49 37Q52 36 57 37Q57 55 32 57Q7 55 7 37"
            : "M7 38Q17 43 25 38Q32 33 39 38Q47 43 57 38Q55 56 32 57Q9 56 7 38M18 24q1-5 6-2q2 4-6 2M46 24q-1-5-6-2q-2 4 6 2"
        }
      />
      <Eyes x={22} y={32} color={husky ? "#48c9fc" : "#ec9944"} />
      <path
        fill="#341e32"
        d="M26 39Q26 35 32 35T38 39Q32 47 26 39M23 45Q32 48 41 45Q40 53 32 53T23 45"
      />
      <path fill="#f76e82" d="M27 49Q32 46 37 49Q38 57 32 57T27 49" />
      {!husky && <path fill="#fffefa" d="M24 45h3l-1 4ZM40 45h-3l1 4Z" />}
    </>
  );
}

function Panda() {
  return (
    <>
      <Pair>
        <circle cx="14" cy="17" r="9" fill="#272338" />
        <circle cx="14" cy="17" r="5" fill="#a37684" />
      </Pair>
      <path fill="#fff4dd" d="M4 34C4 21 18 10 32 10S60 21 60 34S46 55 32 55S4 47 4 34" />
      <Pair>
        <ellipse fill="#292339" cx="20" cy="34" rx="9" ry="12" transform="rotate(36 20 34)" />
      </Pair>
      <Eyes x={21} y={32} color="#da8a41" />
      <ellipse fill="#fffefa" cx="32" cy="42" rx="11" ry="7.5" />
      <path fill="#21182b" d="M27 40Q27 37 32 37T37 40Q32 46 27 40" />
      <path fill="none" stroke="#392538" strokeWidth="2" d="M28 45Q32 48 36 45" />
    </>
  );
}

function Gorilla() {
  return (
    <>
      <Pair>
        <ellipse fill="#91757d" cx="9" cy="35" rx="6" ry="8" />
        <path fill="#524c61" d="M4 38Q10 26 22 39L19 58Q9 54 4 45Z" />
      </Pair>
      <path fill="#262433" d="M9 35Q9 12 32 5Q55 12 55 35Q55 56 32 56Q9 56 9 35" />
      <path
        fill="#977780"
        d="M14 32Q14 21 32 24Q50 21 50 32Q50 38 44 39C50 65 14 65 20 39Q14 38 14 32"
      />
      <Pair>
        <path
          fill="#fff7eb"
          stroke="#392531"
          strokeWidth="1.7"
          d="M17 29Q24 28 29 34Q19 38 17 29"
        />
        <circle cx="23" cy="32" r="2.7" fill="#ce2842" />
        <circle cx="23" cy="32" r="1.5" fill="#1d1524" />
      </Pair>
      <ellipse fill="#735863" cx="32" cy="40" rx="10" ry="5.5" />
      <path
        fill="#271626"
        d="M25 41q0-4 6-3Q30 42 25 41M39 41q0-4-6-3Q34 42 39 41M24 51Q32 45 40 51Q32 50 24 51"
      />
    </>
  );
}

function Kirana() {
  return (
    <>
      <Pair>
        <path fill="#37c4b0" d="M12 33Q4 28 3 14Q19 16 24 25Z" />
        <path fill="#ff9f87" d="M13 29L8 19L19 23Z" />
        <path fill="#f5ab42" stroke="#aa5d2b" d="M19 23Q9 10 18 3Q16 10 27 20Z" />
        <path fill="none" stroke="#ffe59a" strokeWidth="2" d="M15 11L18 10M16 17L22 14" />
      </Pair>
      <path fill="#51d5b8" d="M8 39Q9 17 32 17T56 39Q56 56 32 56T8 39" />
      <path
        fill="#ffefd1"
        d="M10 45Q25 33 32 44Q39 33 54 45Q50 56 32 56Q14 56 10 45M32 25L36 33L32 41L28 33Z"
      />
      <path fill="#ff8660" d="M19 21Q22 14 30 15L29 10Q39 12 43 20Q35 19 30 27L28 22Z" />
      <path fill="#db6547" d="M16 27Q26 24 27 30Q20 31 16 27M48 27Q38 24 37 30Q44 31 48 27" />
      <Eyes x={21} y={37} color="#2fd7c3" />
      <path fill="#ee6e84" d="M29 45Q32 42 35 45Q32 50 29 45" />
      <path fill="none" stroke="#50273e" strokeWidth="1.6" d="M26 48Q29 51 32 48Q35 51 38 48" />
    </>
  );
}

function Pegasus() {
  return (
    <>
      <Pair>
        <path fill="#fff9ed" d="M21 26Q10 20 14 5Q17 6 26 17Z" />
        <path fill="#784846" d="M20 21Q15 17 16 11L23 18Z" />
        <path fill="#ffedc1" d="M23 57Q7 54 4 33L13 40L11 30L23 38Z" />
      </Pair>
      <path
        fill="#fff9ed"
        d="M14 28Q14 14 32 14Q50 14 50 28C50 39 42 40 43 50H21C22 40 14 39 14 28"
      />
      <path
        fill="none"
        stroke="#dfa14b"
        strokeWidth="3"
        d="M15 26Q16 19 32 19T49 26M15 26L23 47H41L49 26"
      />
      <Pair>
        <circle cx="15" cy="24" r="3.7" fill="#24bddd" stroke="#ffbd44" strokeWidth="2" />
      </Pair>
      <path fill="#f3b461" d="M19 17Q27 4 39 14L43 27L36 24L37 34Q27 27 19 17" />
      <path stroke="#ffe9ad" strokeWidth="3" fill="none" d="M27 14Q32 16 34 24" />
      <Eyes x={22} y={32} color="#ad7958" />
      <ellipse fill="#eba99d" cx="32" cy="50" rx="12" ry="9" />
      <Pair>
        <ellipse fill="#754238" cx="25" cy="50" rx="2.4" ry="3.6" />
      </Pair>
    </>
  );
}

function BlueDragon() {
  return (
    <>
      <Pair>
        <path fill="#15578b" d="M24 23C24 13 12 15 14 5C5 14 15 26 20 27Z" />
        <path fill="#5ce8e0" d="M13 6Q11 13 18 16Q11 16 13 6" />
        <path fill="#268bac" d="M16 26L3 21L9 32L2 33L12 40L8 44L21 47Z" />
        <path fill="#55c9d6" d="M17 31L6 25L12 33L16 37L8 35L17 41Z" />
      </Pair>
      <path fill="#226bb2" d="M12 33Q13 17 32 17T52 33Q50 54 32 55T12 33" />
      <path fill="#19477b" d="M21 21L25 10L29 14L33 5L38 15L43 12L41 22L32 26Z" />
      <path fill="#51cadb" d="M29 18L33 8L35 18L32 22Z" />
      <path fill="#ffeacb" d="M18 42H46Q44 58 32 58T18 42" />
      <Eyes x={21} y={32} color="#69f6d5" />
      <ellipse cx="32" cy="44" rx="15" ry="8.5" fill="#489cd0" />
      <Pair>
        <circle fill="#11375d" cx="26" cy="43" r="2.2" />
      </Pair>
      <path d="M24 50Q32 54 40 50" fill="none" stroke="#213d65" strokeWidth="1.7" />
    </>
  );
}

function RedDragon() {
  return (
    <>
      <Pair>
        <path
          fill="#ffc044"
          stroke="#cd7426"
          d="M21 28L15 16L8 11L15 12L14 3L19 11L22 8L21 16L28 23Z"
        />
        <path fill="#971630" d="M15 38L3 19L20 24L20 49L7 41L13 40Z" />
        <path fill="#ffb635" d="M15 32L8 24L17 27Z" />
      </Pair>
      <path fill="#cf222b" d="M10 33Q14 19 32 19T54 33Q51 48 40 48Q33 65 24 48Q13 48 10 33" />
      <path fill="#8e1129" d="M32 8L39 22L35 36H29L25 22Z" />
      <Pair>
        <path fill="#57f4df" stroke="#551632" strokeWidth="2" d="M15 30L28 37Q16 42 15 30" />
        <path fill="#032137" d="M18 32L23 34L21 39Z" />
        <path fill="#ffc541" d="M10 21Q26 25 29 36Q17 33 10 21" />
        <path fill="#fff5dc" d="M20 46H27L24 54Z" />
      </Pair>
      <path fill="#a2142b" d="M17 44Q18 37 32 39Q46 37 47 44C46 55 18 55 17 44" />
      <Pair>
        <ellipse fill="#55152d" cx="25" cy="44" rx="3" ry="1.7" />
        <path fill="none" stroke="#ffe283" strokeWidth="2" d="M23 48Q2 59 5 34" />
      </Pair>
    </>
  );
}

function CelestialDragon() {
  return (
    <>
      <g fill="none" stroke="#d18b33" strokeWidth="1.8">
        <circle cx="32" cy="30" r="22" />
        <ellipse cx="32" cy="20" rx="29" ry="4" />
      </g>
      <path fill="#fff3aa" stroke="#d18b33" d="M32 2L34 9L38 11L34 13L32 19L30 13L26 11L30 9Z" />
      <Pair>
        <path stroke="#d18b33" strokeWidth="1.7" d="M6 22V31" />
        <circle fill="#3c68de" stroke="#ffe09a" cx="6" cy="32" r="4" />
        <circle fill="white" stroke="none" cx="5" cy="31" r="1.3" />
        <path fill="#dcd6fa" d="M26 52Q12 56 9 49L15 46Q6 44 5 39Q18 38 9 25L24 30Z" />
        <path fill="#fff6ff" stroke="#bf8745" d="M23 28C24 18 1 17 21 2C12 17 34 11 29 26Z" />
        <path fill="#e9af53" d="M24 25Q7 20 7 8Q10 15 20 15L28 26Z" />
      </Pair>
      <path
        fill="#fff9fe"
        d="M13 36Q12 19 32 19T51 36C50 46 42 48 39 55Q32 63 25 55C22 48 14 46 13 36Z"
      />
      <Pair>
        <path
          fill="#424095"
          stroke="#da993e"
          strokeWidth="1.8"
          d="M11 19Q24 19 28 32Q15 28 11 19Z"
        />
        <path fill="#21baff" stroke="#222c85" strokeWidth="2" d="M16 33Q24 32 28 42Q18 42 16 33Z" />
        <ellipse
          fill="#fafbff"
          stroke="none"
          cx="22"
          cy="37"
          rx="2.6"
          ry="1.5"
          transform="rotate(40 22 37)"
        />
      </Pair>
      <path fill="#2458ce" stroke="#e2a044" strokeWidth="2" d="M32 16L38 25L32 35L26 25Z" />
      <path fill="#79f1ff" stroke="none" d="M32 20L35 25L32 30L30 25Z" />
      <path fill="#c47d79" d="M28 50Q32 48 36 50Q32 56 28 50Z" />
    </>
  );
}

function MechaDragon() {
  return (
    <>
      <path fill="#151927" d="M12 35H4L13 46L24 51L32 62L40 51L51 46L60 35H52L32 3Z" />
      <path fill="#fff9e9" d="M18 13L27 24L32 10L37 24L46 13L42 39L32 53L22 39Z" />
      <Pair>
        <path fill="#1d386a" d="M4 11L25 30L26 40L12 34Z" />
        <path fill="#497fcb" d="M4 11L25 30L13 26Z" />
        <path fill="#53f8ff" d="M13 35L25 40L26 44L19 42Z" />
        <path fill="#b4bbd4" d="M21 42L32 49L32 54L24 50Z" />
        <path fill="#408aff" d="M12 42L17 45V51L12 48Z" />
      </Pair>
      <path fill="#45dff4" stroke="#275791" strokeWidth="2" d="M32 25L38 31L32 37L26 31Z" />
    </>
  );
}

function Phoenix() {
  return (
    <>
      <path fill="#ffb316" d="M6 15L21 22L17 6L28 15L32 2L39 15L48 6L44 22L58 15L51 34H13Z" />
      <path
        fill="#282335"
        d="M6 23L18 27L15 12L28 23L32 9L37 23L49 12L46 27L58 23L50 40L55 43L44 47L47 54L38 52L32 60L26 52L17 54L20 47L9 43L14 40Z"
      />
      <path fill="#121325" d="M8 25L24 29L32 18L40 29L56 25L45 44L32 51L19 44Z" />
      <Pair>
        <path fill="#fff8b2" stroke="#ffbb2e" strokeWidth="1.8" d="M14 30L27 37Q16 42 14 30Z" />
        <path fill="#ffe14a" d="M11 42L26 50L18 50L19 54Z" />
      </Pair>
      <path fill="#5d4651" d="M25 42L32 37L39 42L32 51Z" />
      <path fill="#151321" d="M32 38L39 42L32 51Z" />
    </>
  );
}

function Raptor() {
  return (
    <>
      <path fill="#5a9bc4" d="M13 25Q14 8 20 8L30 20L31 10L40 20Z" />
      <path fill="#27395b" d="M17 42L11 52L24 49L35 58L38 40Z" />
      <path fill="#a5bfd1" d="M18 34H57Q61 55 45 55Q24 54 18 43Z" />
      <path fill="#1e2336" d="M20 36L60 37Q58 49 43 48Q24 48 20 36Z" />
      <path fill="#fff9dc" d="M30 42H37L33 51ZM38 44H44L41 51ZM49 43H55L52 49Z" />
      <path
        fill="#475d81"
        d="M10 35Q5 15 27 15Q41 14 46 28Q61 30 61 38C60 50 33 43 28 41L19 39L13 43Z"
      />
      <path fill="#7796b7" d="M34 30Q55 26 59 36Q49 31 34 34Z" />
      <circle cx="24" cy="30" r="8" fill="#ffc639" stroke="#1e2946" strokeWidth="2" />
      <ellipse cx="25" cy="30" rx="2.8" ry="7" fill="#211d31" />
      <circle cx="28" cy="29" r="1.9" fill="white" />
      <path fill="#293858" d="M10 20Q25 14 36 31Z" />
      <ellipse cx="53" cy="37" rx="3.2" ry="1.8" fill="#1b243b" />
    </>
  );
}

const portraits = {
  shiba: <PointedEars />,
  husky: <PointedEars husky />,
  panda: <Panda />,
  gorila: <Gorilla />,
  kirana: <Kirana />,
  pegasus: <Pegasus />,
  naga: <BlueDragon />,
  naga_merah: <RedDragon />,
  naga_mecha: <MechaDragon />,
  celestial: <CelestialDragon />,
  feniks: <Phoenix />,
  raptor: <Raptor />,
} satisfies Record<FixedCoat, ReactNode>;

export function PetPortrait({ kind }: { kind: FixedCoat }) {
  return (
    <svg
      viewBox="0 0 64 64"
      aria-hidden="true"
      stroke="#41293830"
      strokeWidth="1"
      strokeLinejoin="round"
      strokeLinecap="round"
    >
      {portraits[kind]}
    </svg>
  );
}
