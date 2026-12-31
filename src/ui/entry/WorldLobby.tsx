import { useEffect } from "react";
import { useProfile } from "@/identity/profile-store";
import { busiestChannel } from "@/net/busiest-channel";
import { listChannels, useChannels } from "@/net/channel-store";
import { ActionButton } from "@/ui/adventure/ActionButton";
import { EntryTitleScreen } from "./EntryTitleScreen";

/** Waiting room: world.tsx joins the busiest channel by itself, so there is nothing to choose here. */
export function WorldLobby({
  loggingOut,
  exitError,
  onSignOut,
}: {
  loggingOut: boolean;
  exitError: string;
  onSignOut: () => void;
}) {
  const profile = useProfile((s) => s.profile);
  const profileError = useProfile((s) => s.error);
  const profileLoading = useProfile((s) => s.loading);
  const channels = useChannels((s) => s.channels);
  const listing = useChannels((s) => s.listing);
  const channelError = useChannels((s) => s.error);

  useEffect(() => {
    if (!profile && !profileLoading && !profileError) void useProfile.getState().load();
  }, [profile, profileLoading, profileError]);

  const ready = !!profile;
  useEffect(() => {
    if (!ready) return;
    // Recover from a stuck listing lock left by dungeon resume / handoff races.
    useChannels.setState({ listing: false });
    void listChannels();
    const timer = setInterval(() => void listChannels(), 15000);
    return () => clearInterval(timer);
  }, [ready]);

  const signOut = (
    <ActionButton
      showIcon={false}
      busy={loggingOut}
      busyLabel="Keluar…"
      className="adventure-secondary entry-title-guest"
      onClick={onSignOut}
    >
      Keluar akun
    </ActionButton>
  );

  if (!profile) {
    return (
      <EntryTitleScreen
        embedded
        status={profileError ? undefined : "Menyiapkan profil…"}
        error={profileError || exitError}
      >
        {profileError && !profileLoading && (
          <div className="entry-start-actions">
            <ActionButton
              showIcon={false}
              disabled={loggingOut}
              onClick={() => void useProfile.getState().load()}
            >
              Muat ulang profil
            </ActionButton>
            {signOut}
          </div>
        )}
      </EntryTitleScreen>
    );
  }

  const full = !listing && channels.length > 0 && !busiestChannel(channels);
  const error =
    exitError || channelError || (full ? "Dunia sedang penuh. Kami coba lagi sebentar." : "");
  return (
    <EntryTitleScreen embedded status={error ? undefined : "Memasuki dunia…"} error={error}>
      {error && (
        <div className="entry-start-actions">
          <ActionButton
            showIcon={false}
            busy={listing}
            busyLabel="Menghubungkan…"
            disabled={loggingOut}
            onClick={() => void listChannels()}
          >
            Coba lagi
          </ActionButton>
          {signOut}
        </div>
      )}
    </EntryTitleScreen>
  );
}
