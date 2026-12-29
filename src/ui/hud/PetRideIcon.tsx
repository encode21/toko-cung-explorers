// Compact silhouette for the 48px interaction button. The arrow stays on
// the left, clear of the rider and tail in both directions.
export function PetRideIcon({ action }: { action: "mount" | "dismount" | "land" }) {
  return (
    <svg
      data-pet-ride={action}
      viewBox="0 0 32 32"
      fill="currentColor"
      aria-hidden="true"
      focusable="false"
    >
      {action === "land" ? (
        <>
          <path
            d="M4 26H28M16 7V21M11 16L16 21L21 16"
            stroke="currentColor"
            strokeWidth="3"
            fill="none"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path d="M12 10Q8 10 1 5Q1 12 7 13L3 13Q5 17 8 17L12 13ZM20 10Q24 10 31 5Q31 12 25 13H29Q27 17 24 17L20 13Z" />
        </>
      ) : (
        <>
          <path
            d="M1.6 11.5L5.4 7.5L9.2 11.5M5.4 8V21"
            transform={action === "dismount" ? "translate(0 32) scale(1 -1)" : undefined}
            fill="none"
            stroke="currentColor"
            strokeWidth="3"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <circle cx="16.5" cy="6" r="3.6" />
          <path
            d="M13 17L15 11.8L19 15H22M14 17H18L20 22"
            fill="none"
            stroke="currentColor"
            strokeWidth="3.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            fillRule="evenodd"
            d="M12 22Q12 19 14 19H17L19 24H22L20 18Q23 17 24 13L23 8L27 10L28 8L31.5 16Q31 19 29 18L27 17L25 23L27 29H24L21 25H16L14 29H11L12 24L9 27Z M28 13a1 1 0 1 0-2 0a1 1 0 1 0 2 0"
          />
        </>
      )}
    </svg>
  );
}
