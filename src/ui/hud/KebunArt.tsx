/** The same crop mark appears on its paper seed packet and on the harvested item. */
export function KebunArt({
  id,
  seed,
  hero = false,
}: {
  id: string;
  seed: boolean;
  hero?: boolean;
}) {
  return (
    <svg
      className={"pasar-item-art" + (hero ? " pasar-hero-art" : "")}
      viewBox="0 0 120 120"
      width={54}
      height={54}
      aria-hidden
      focusable="false"
    >
      <circle cx="60" cy="60" r="54" fill={seed ? "#edf4df" : "#fff1ce"} />
      <g
        strokeWidth="3"
        strokeLinejoin="round"
        strokeLinecap="round"
        stroke="#704f3f"
        transform={seed ? "rotate(-9 60 60)" : undefined}
      >
        {seed && (
          <g>
            <rect x="27" y="14" width="66" height="92" rx="5" fill="#fff9e3" />
            <path
              d="M27 29V19Q27 14 32 14H88Q93 14 93 19V29ZM27 93H93V101Q93 106 88 106H32Q27 106 27 101Z"
              fill="#56ad6d"
            />
            <path d="M41 21H79M48 100H72" stroke="#a7d985" />
          </g>
        )}
        <g transform={seed ? "translate(18 19) scale(.7)" : undefined}>
          <CropMark id={id} />
        </g>
      </g>
    </svg>
  );
}

function CropMark({ id }: { id: string }) {
  switch (id) {
    case "wortel":
      return (
        <>
          <path
            fill="#72b847"
            d="M63 45Q42 16 62 19Q70 21 70 35Q78 7 90 18Q97 27 81 38Q110 29 102 46Q96 56 77 52Z"
          />
          <path
            fill="#f8962f"
            d="M18 96C23 77 40 45 55 39Q73 32 83 52C92 72 50 94 24 102Q17 104 18 96Z"
          />
          <path fill="#ee6523" stroke="none" d="M76 45Q81 68 25 99Q64 86 78 65Q86 54 76 45Z" />
          <path d="M51 43L59 51M36 61L46 69M63 79L55 72M26 80L32 85" stroke="#a94823" />
          <path d="M60 44Q67 42 72 48" stroke="#ffe0a3" fill="none" strokeWidth="5" />
        </>
      );
    case "tomat":
      return (
        <>
          <path fill="#ed5040" d="M58 34C105 14 121 79 85 96Q59 109 33 96C-2 76 15 18 58 34Z" />
          <path fill="#c92d2c" stroke="none" d="M23 83Q83 115 98 52Q109 86 77 97Q45 107 23 83Z" />
          <path
            fill="#6bb043"
            d="M56 32Q55 15 67 14L70 19Q62 22 62 32Q79 21 84 27L71 37L86 45Q69 48 64 43L59 56L53 42Q41 50 30 44L45 36L35 25Q46 23 56 32Z"
          />
          <path fill="none" d="M27 65Q26 57 33 53" stroke="#ffc1a7" strokeWidth="7" />
        </>
      );
    case "jagung":
      return (
        <g transform="rotate(30 60 60)">
          <path fill="#ffcb38" d="M36 74C33 -4 87 -4 84 74L60 99Z" />
          <path
            stroke="#d4892e"
            strokeWidth="2.5"
            fill="none"
            d="M40 36Q60 43 80 36M37 49Q60 56 83 49M37 62Q60 69 83 62M60 16V74M51 21Q46 42 47 70M69 20Q74 42 73 70"
          />
          <path fill="#559949" d="M61 99Q30 102 24 55Q46 63 61 81Z" />
          <path fill="#85be48" d="M50 104Q49 75 95 48Q95 88 65 100L65 106Z" />
          <path d="M55 96L77 73" stroke="#c0db63" />
          <path d="M48 32L53 26" stroke="#ffed9c" strokeWidth="6" />
        </g>
      );
    case "semangka":
      return (
        <g transform="rotate(-24 60 60)">
          <path fill="#63b450" d="M10 42H110C105 117 15 117 10 42Z" />
          <path fill="#fff6bf" d="M15 42H105C99 103 21 103 15 42Z" stroke="none" />
          <path fill="#ef5042" d="M20 42H100C95 94 25 94 20 42Z" stroke="none" />
          <path
            d="M11 42H109M36 53L38 57M49 62L51 66M60 51V55M71 62L69 66M84 53L82 57"
            strokeWidth="4"
          />
        </g>
      );
    default:
      return <path fill="#72b847" d="M32 85Q12 37 94 24Q91 99 32 85ZM32 85L67 50" />;
  }
}
