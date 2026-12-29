import { dogCoat, type DogBreed } from "@/game/pets/dogCoats";

const hex = (n: number) => "#" + n.toString(16).padStart(6, "0");
// Twenty colour options share one lightweight illustration per breed. Only the
// pet on the turntable needs a live WebGL context.
export function DogPortrait({ kind, index }: { kind: DogBreed; index: number }) {
  const { base, mark, accent } = dogCoat(kind, index);
  const fur = hex(base),
    patch = hex(mark),
    ear = hex(accent);
  const sam = kind === "samoyed",
    puff = kind === "poodle";
  return (
    <svg
      viewBox="0 0 64 64"
      aria-hidden="true"
      fill={fur}
      stroke="#41293832"
      strokeWidth="1"
      strokeLinejoin="round"
    >
      {sam && <path fill={ear} d="M10 29Q7 17 14 6Q21 8 28 15H36Q43 8 50 6Q57 17 54 29Z" />}
      <path
        d={
          sam
            ? "M11 30Q12 14 32 13Q52 14 53 30L59 38L54 37L57 45L49 44Q45 54 32 55Q19 54 15 44L7 45L10 37L5 38Z"
            : "M12 32Q10 10 32 11Q54 10 52 32L48 41Q44 55 32 55Q20 55 16 41Z"
        }
      />
      {!sam &&
        [-1, 1].map((i) => (
          <g key={i} transform={i === 1 ? "translate(64 0) scale(-1 1)" : undefined}>
            <path
              fill={puff ? patch : ear}
              d={
                puff
                  ? "M17 16Q6 15 7 24Q1 28 5 34Q0 43 9 45Q15 51 19 41L19 25Z"
                  : "M18 14Q12 12 4 24L10 36Q17 30 18 14Z"
              }
            />
          </g>
        ))}
      {puff ? (
        <path
          fill={ear}
          d="M13 23Q7 16 16 12Q16 5 25 7Q31 0 39 7Q47 5 48 12Q57 16 51 23Q47 29 41 25Q32 30 23 25Q17 29 13 23Z"
        />
      ) : (
        <path
          fill={patch}
          stroke="none"
          d={
            sam
              ? "M32 14Q38 34 48 36L54 37Q48 54 32 55Q16 54 10 37L16 36Q26 34 32 14"
              : "M15 37Q21 41 26 34Q32 28 38 34Q43 41 49 37Q43 55 32 55Q21 55 15 37"
          }
        />
      )}
      <g stroke="none">
        {[22, 42].map((x) => (
          <g key={x}>
            {!puff && !sam && <ellipse cx={x} cy="24" rx="3.7" ry="2.4" fill={patch} />}
            <ellipse cx={x} cy="32" rx="3.45" ry="4" fill="#241d25" />
            <circle cx={x + 1} cy="30.8" r="1.25" fill="white" />
          </g>
        ))}
      </g>
      <path d="M28 46Q27 55 32 55Q37 55 36 46" fill="#fa8798" />
      <path
        fill="none"
        stroke="#382730"
        strokeWidth="1.6"
        d="M25 44Q29 49 32 44Q35 49 39 44M32 44V41"
      />
      <path fill="#302532" d="M27 39Q26 36 32 36Q38 36 37 39Q32 46 27 39" />
    </svg>
  );
}
