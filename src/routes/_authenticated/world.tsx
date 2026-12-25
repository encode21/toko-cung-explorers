import { retryIntroCompletion, useIntro } from "@/state/intro-store";
import { useStudioSplashActive } from "@/state/studio-splash";
import { LandscapeOrientationGuard } from "@/ui/game-ui/LandscapeOrientationGuard";
import { useWorldEditor } from "@/game/editor/store";
import { dungeonCommand, useDungeon } from "@/game/dungeon/store";
import { useWorldViewport } from "@/hooks/use-world-viewport";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";
import { useGLTF } from "@react-three/drei";
import { EXPLORER_URL } from "@/game/avatar/explorer-rig";
import { CITY_VEHICLES, LOBBY_VEHICLES, useVehicleWarmup } from "@/game/assets/cars/vehicle-warmup";
import { GameCanvas } from "@/game/engine/GameCanvas";
import { GameUi } from "@/ui/GameUi";
import { TravelLoader } from "@/ui/hud/TravelLoader";
import { useNet } from "@/net/net-store";
import { useProfile } from "@/identity/profile-store";
import { useSession, logoutAccount } from "@/auth/useSession";
import { useChannels, renewIfDue, leaveChannel, joinChannel } from "@/net/channel-store";
import { pageMeta } from "@/lib/site-meta";
import { WorldLobby } from "@/ui/entry/WorldLobby";
import { EntryTitleScreen } from "@/ui/entry/EntryTitleScreen";
import { ActionButton } from "@/ui/adventure/ActionButton";
import { trackFunnel } from "@/lib/funnel";
import { inTurnedFrame, uprightPhone } from "@/lib/landscape";
import { nativeShell } from "@/lib/push";
import { TurnedWorld } from "@/ui/entry/TurnedWorld";
import { useGameUi } from "@/state/game-ui-store";
export const Route = createFileRoute("/_authenticated/world")({
  ssr: false,
  head: () => ({
    meta: pageMeta({
      title: "Toko Cung World — Pilih Petualanganmu",
      description: "Pilih channel dan mulai hidup di Mampang bareng tetangga.",
      path: "/world",
    }),
  }),
  component: WorldEntry,
});
/** Phones that open the world upright get it sideways, so nobody is stuck on a locked rotation. */
function WorldEntry() {
  const [turned] = useState(() => uprightPhone() && !inTurnedFrame() && !nativeShell());
  return turned ? <TurnedWorld /> : <WorldPage />;
}
function WorldPage() {
  // Start the player avatar and city vehicle downloads during the lobby so they are cached when the world opens.
  useEffect(() => {
    useGLTF.preload(EXPLORER_URL);
    for (const { url } of LOBBY_VEHICLES) useGLTF.preload(url, false);
  }, []);
  const studioSplashActive = useStudioSplashActive();
  const introPending = useIntro((s) => s.pending);
  const introAccount = useIntro((s) => s.accountId);
  useEffect(() => {
    if (!introPending) return;
    const retry = () => {
      if (!document.hidden) void retryIntroCompletion();
    };
    retry();
    const timer = window.setInterval(retry, 15000);
    window.addEventListener("online", retry);
    return () => {
      clearInterval(timer);
      window.removeEventListener("online", retry);
    };
  }, [introPending, introAccount]);
  const editorMode = useWorldEditor((s) => s.mode === "EDITOR");
  const viewportRef = useWorldViewport();
  const lease = useChannels((s) => s.lease);
  const playing = useChannels((s) => s.playing);
  const sceneReady = useChannels((s) => s.sceneReady);
  const warming = useVehicleWarmup((s) => s.scene && s.cached === false);
  const warmed = useVehicleWarmup((s) => (s.cached === false ? s.done : 0));
  const connectionError = useNet((s) => s.connectionError);
  const joining = useChannels((s) => s.busy);
  const profile = useProfile((s) => s.profile);
  const session = useSession();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  useEffect(() => {
    if (session.initialized && !session.loading && !session.user)
      void navigate({ to: "/auth", replace: true });
  }, [session.initialized, session.loading, session.user, navigate]);
  const [loggingOut, setLoggingOut] = useState(false);
  const [exitError, setExitError] = useState("");
  const [slow, setSlow] = useState(false);
  const channelId = lease?.channel;
  useEffect(() => {
    if (!studioSplashActive && profile?.id && !useChannels.getState().lease)
      void dungeonCommand("resume");
  }, [profile?.id, studioSplashActive]);
  const portrait = useGameUi((s) => s.portrait);
  const channels = useChannels((s) => s.channels);
  const resuming = useDungeon((s) => s.busy);
  const guest = !!session.user?.guest;
  const inLobby = !studioSplashActive && !!profile && !lease;
  useEffect(() => {
    if (portrait) trackFunnel("rotate");
    else if (inLobby && !uprightPhone()) trackFunnel("lobby");
  }, [portrait, inLobby]);
  // Guests go straight in once; leaving the city afterwards still shows the channel list.
  const guestEntered = useRef(false);
  useEffect(() => {
    if (guestEntered.current || !guest || !inLobby || portrait || uprightPhone()) return;
    // Read live: the dungeon resume above starts in this same commit.
    if (joining || resuming || useDungeon.getState().busy) return;
    const open = channels.find((c) => c.occupied < c.capacity);
    if (!open) return;
    guestEntered.current = true;
    void joinChannel(open.id);
  }, [guest, inLobby, portrait, joining, resuming, channels]);
  useEffect(() => {
    if (profile) useNet.getState().setName(profile.displayName);
  }, [profile]);
  // Scene ready is enough to enter play; multiplayer can finish in the background
  // (ConnectionStatus handles reconnect). Requiring `connected` left users stuck
  // on "Memuat channel" when Realtime was slow or failed after HMR.
  useEffect(() => {
    if (lease && sceneReady) useChannels.setState({ playing: true });
  }, [lease, sceneReady]);
  useEffect(() => {
    if (!playing) return;
    trackFunnel("enter");
    const timer = setTimeout(() => trackFunnel("play_1m"), 60_000);
    return () => clearTimeout(timer);
  }, [playing]);
  useEffect(() => {
    setSlow(false);
    if (!channelId || playing) return;
    const timer = setTimeout(() => setSlow(true), 8000);
    return () => clearTimeout(timer);
  }, [channelId, playing]);
  useEffect(() => {
    const timer = setInterval(renewIfDue, 5000);
    document.addEventListener("visibilitychange", renewIfDue);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", renewIfDue);
      void leaveChannel();
    };
  }, []);
  const signOut = async () => {
    setLoggingOut(true);
    setExitError("");
    try {
      await queryClient.cancelQueries();
      queryClient.clear();
      // Release channel lease before cookie clears — avoids blocking the next account.
      await leaveChannel();
      await logoutAccount();
      await navigate({ to: "/auth", replace: true });
    } catch (e) {
      setExitError(e instanceof Error ? e.message : "Gagal keluar. Coba lagi.");
    } finally {
      setLoggingOut(false);
    }
  };
  return (
    <main
      ref={viewportRef}
      className="world-viewport overflow-hidden bg-background"
      data-game-viewport
    >
      {studioSplashActive ? null : (
        <LandscapeOrientationGuard disabled={editorMode}>
          {lease && session.user && (
            <>
              <GameCanvas />
              {!editorMode && <GameUi mobileControlsEnabled={playing} />}
            </>
          )}
          {!lease && (
            <WorldLobby
              loggingOut={loggingOut}
              exitError={exitError}
              onSignOut={() => void signOut()}
            />
          )}
          {lease && !playing && (
            <div className="entry-loading-overlay" data-ui-panel>
              <EntryTitleScreen
                embedded
                status={
                  !profile
                    ? "Menyiapkan profil…"
                    : lease.channel.startsWith("DNG-")
                      ? "Memasuki Principal Dungeon…"
                      : warming
                        ? `Menyiapkan kendaraan ${warmed}/${CITY_VEHICLES.length}…`
                        : "Memuat dunia…"
                }
                error={connectionError}
              >
                {warming && (
                  <div
                    className="entry-progress"
                    role="progressbar"
                    aria-label="Menyiapkan kendaraan"
                    aria-valuemin={0}
                    aria-valuemax={CITY_VEHICLES.length}
                    aria-valuenow={warmed}
                  >
                    <span style={{ width: `${(warmed / CITY_VEHICLES.length) * 100}%` }} />
                  </div>
                )}
                {(slow || connectionError) && (
                  <div className="entry-start-actions">
                    {connectionError && (
                      <ActionButton
                        showIcon={false}
                        busy={joining}
                        busyLabel="Menghubungkan…"
                        onClick={() => void joinChannel(lease.channel)}
                      >
                        Coba lagi
                      </ActionButton>
                    )}
                    <ActionButton
                      showIcon={false}
                      className="adventure-secondary entry-title-guest"
                      onClick={() => void leaveChannel()}
                    >
                      Kembali ke channel
                    </ActionButton>
                  </div>
                )}
              </EntryTitleScreen>
            </div>
          )}
        </LandscapeOrientationGuard>
      )}
      <TravelLoader />
    </main>
  );
}
