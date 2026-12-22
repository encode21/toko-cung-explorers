import { FishingHook } from "lucide-react";

export function FishingActionIcon({ pull }: { pull: boolean }) {
  if (!pull) return <FishingHook size={31} aria-hidden />;
  return (
    <svg
      aria-hidden="true"
      data-reel-icon=""
      viewBox="0 0 48 42"
      width="42"
      height="37"
      fill="none"
      stroke="currentColor"
      strokeWidth="3"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M39 1v5" />
      <circle cx="39" cy="9" r="3" />
      <path d="M12 29c6-12 17-11 25 0-8 12-19 12-25 0Z" fill="#fffaf0" />
      <path d="M12 29 3 22l1.4 7L3 36Z" fill="#ffb552" />
      <path d="M15 25q2-10 12-8l-3 4M22 22q-5 7 0 15" />
      <circle cx="28" cy="28" r="2" stroke="none" fill="currentColor" />
      <path d="M39 12v3a5 5 0 0 1-10 0v-2l3 2" />
    </svg>
  );
}
