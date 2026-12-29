import { useId } from "react";

/** Use the same printed front as the pouches on the Cung Pet House shelves. */
export function PetFoodArt() {
  const id = useId();
  return (
    <svg aria-hidden="true" viewBox="0 0 180 160" className="pet-food-art">
      <defs>
        <clipPath id={id + "-bag"}>
          <path d="M24 6h101l-2 9 2 2-2 2-3 24 4 80 2 15q-51 9-101 0l2-12 2-83-3-24-2-2 2-2z" />
        </clipPath>
        <linearGradient id={id + "-bowl"}>
          <stop stopColor="#dd5f1d" />
          <stop offset=".22" stopColor="#ff9933" />
          <stop offset=".48" stopColor="#ffb32c" />
          <stop offset="1" stopColor="#da5419" />
        </linearGradient>
      </defs>
      <ellipse cx="89" cy="141" rx="80" ry="9" fill="#8d4a28" opacity=".18" />
      <g transform="rotate(-4 70 80)">
        <path d="M26 15 12 118l-3 13 16 7 21-53z" fill="#045e5d" />
        <path d="M26 17 15 113l10 25 9-55z" fill="#08756b" />
        <path d="m26 17-6 91 5 30 13-67z" fill="#15484a" />
        <g clipPath={`url(#${id}-bag)`}>
          <image
            href="/assets/pets/cung-bites.svg"
            x="24"
            y="6"
            width="103"
            height="138"
            preserveAspectRatio="none"
          />
          <path
            fill="#013b3b"
            opacity=".3"
            d="m24 8 15 20-10-5 9 31-4 59 7 23-19 4zm101 4-14 18 11-6-7 29 4 56-9 31 21 1z"
          />
          <path
            fill="#fff"
            opacity=".25"
            d="m28 18 18 8-11-1 3 43zm95-1-15 13 12-7-6 30zm-97 117 10-23-3 16 28 11z"
          />
          <path fill="#043c3a" opacity=".5" d="m25 138 13-5q29 6 76 0l13 5v7H25z" />
        </g>
      </g>
      <g transform="translate(4 1)">
        <path fill="#883a1f" d="M92 136v6q38 17 78 0v-6Z" />
        <path d="M99 116q30-10 64 0l8 23q-40 16-80 0z" fill={`url(#${id}-bowl)`} />
        <ellipse cx="131" cy="116" rx="32" ry="10" fill="#ffe299" />
        <ellipse cx="131" cy="115" rx="29" ry="7" fill="#743820" />
        {[
          [109, 113],
          [118, 108],
          [127, 105],
          [136, 109],
          [145, 107],
          [153, 113],
          [143, 115],
          [134, 117],
          [124, 115],
          [116, 116],
        ].map(([x, y], i) => (
          <g key={i} transform={`translate(${x} ${y}) rotate(${i * 43})`}>
            <rect
              width="11"
              height="10"
              x="-5"
              y="-5"
              rx="4"
              fill={["#bd612a", "#94401f", "#dd7a32"][i % 3]}
            />
            <path d="m-2-2 2-1" stroke="#ffbd69" strokeWidth="1.5" strokeLinecap="round" />
          </g>
        ))}
        <path
          d="M99 116q31 14 64 0"
          fill="none"
          stroke="#ffe298"
          strokeWidth="3"
          strokeLinecap="round"
        />
        <path d="m102 125-2 8" fill="none" stroke="#ffdd8e" strokeWidth="4" strokeLinecap="round" />
        <path
          d="M124 132a3 3 0 1 0-4 4 3 3 0 1 0 5 4h13a3 3 0 1 0 5-4 3 3 0 1 0-4-4z"
          fill="#fff7d7"
        />
      </g>
    </svg>
  );
}
