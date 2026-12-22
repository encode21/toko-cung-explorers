import { rodFinish, type FishTier } from "@/game/fishing/model";
export function RodArt({ id, tier }: { id: string; tier?: FishTier | undefined }) {
  const [shaft, lure] = rodFinish(id);
  return (
    <svg
      viewBox="0 0 100 100"
      aria-hidden="true"
      fill="none"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <circle
        cx="50"
        cy="50"
        r="50"
        fill={tier ? "transparent" : id === "bamboo" ? "#b3e777" : "#78d8e5"}
      />
      <path d="M23 53V24Q53 22 74 72" stroke="#45606c" strokeWidth="1.6" />
      <path d="M23 44v16q0 9 7 4l1-5-4 3" stroke="#33556d" strokeWidth="2" />
      <rect x="17" y="39" width="12" height="18" rx="6" fill="#fff9e7" />
      <path d="M17 48v-3a6 6 0 0 1 12 0v3" fill={lure} />
      {id === "duck" && (
        <g fill={lure}>
          <ellipse cx="23" cy="51" rx="10" ry="7" />
          <circle cx="18" cy="42" r="7" />
          <circle cx="16" cy="40" r="1.4" fill="#31291e" />
          <path d="M13 42l-6 2 6 2" fill="#ee7524" />
        </g>
      )}
      <path d="M23 24Q49 20 79 78" stroke="#453531" strokeWidth="7" />
      <path d="M23 24Q49 20 79 78" stroke={shaft} strokeWidth="4" />
      {tier && (
        <path
          d="M23 24Q49 20 79 78"
          stroke={id === "aurora" || id === "sailfish" ? lure : "#fff7b9"}
          strokeDasharray="1 13"
          strokeWidth="4"
        />
      )}
      {id === "sun" && (
        <g stroke={lure} strokeWidth="2.5">
          <circle cx="23" cy="48" r="8" fill="#ffd340" />
          <path d="M23 35v3m-13 10h3m20 0h3M14 39l2 2m16-2-2 2M14 57l2-2m16 2-2-2" />
        </g>
      )}
      <path d="M68 59l12 21" stroke="#303f51" strokeWidth="10" />
      <path d="M72 66l6 11" stroke="#546984" strokeWidth="4" />
      <circle cx="61" cy="63" r="9" fill="#fef5d6" stroke="#344658" strokeWidth="3" />
      <circle cx="61" cy="63" r="4" fill={lure} />
      <path d="M61 63l-5 10h-4" stroke="#344658" strokeWidth="3" />
    </svg>
  );
}
