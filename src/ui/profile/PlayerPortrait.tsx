import { UserRound } from "lucide-react";
import type { RosterEntry } from "@/net/net-store";
import { AvatarPortrait } from "./AvatarPortrait";
import "./player-portrait.css";

/** The adjacent name identifies the portrait, including while the profile is loading. */
export function PlayerPortrait({ person }: { person: RosterEntry | undefined }) {
  return (
    <div className="player-portrait" aria-hidden="true">
      {person?.avatar ? (
        <AvatarPortrait avatar={person.avatar} character={person.character ?? null} label="" />
      ) : (
        <UserRound />
      )}
    </div>
  );
}
