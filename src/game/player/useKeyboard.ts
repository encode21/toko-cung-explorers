import type { SwimPhase } from "@/game/swimming/model";
import { toggleFlashlightItem, toggleSummitBoardItem, useMountain } from "@/game/mountain/store";
import { miniParticipant } from "@/game/minigames/store";
import { boardWithParcels } from "@/game/delivery/cargo";
import { fishingAction, useFishing } from "@/game/fishing/store";
import { performContextAction } from "@/game/interactions/context-action";
import { gameUiBlocked, useGameUi } from "@/state/game-ui-store";
import { useEffect, useRef } from "react";
import { useGame } from "@/state/game-store";
import { useHud } from "@/state/hud-store";
import { useControls } from "@/game/player/control-state";
import { usePetRide, wingedMount } from "@/game/pets/ride";
import { skipStoreIntro } from "./store-entry-camera";

export interface KeyState {
  forward: boolean;
  back: boolean;
  left: boolean;
  right: boolean;
  run: boolean;
  yawLeft: boolean;
  yawRight: boolean;
  jump: boolean;
  descend: boolean;
}

const MAP: Record<string, keyof KeyState> = {
  KeyW: "forward",
  ArrowUp: "forward",
  KeyS: "back",
  ArrowDown: "back",
  KeyA: "left",
  KeyD: "right",
  ShiftLeft: "run",
  ShiftRight: "run",
  KeyQ: "yawLeft",
  ArrowLeft: "yawLeft",
  KeyE: "yawRight",
  ArrowRight: "yawRight",
  Space: "jump",
  ControlLeft: "descend",
  ControlRight: "descend",
};

export function useKeyboard(swim: { readonly current: SwimPhase }) {
  const keys = useRef<KeyState>({
    forward: false,
    back: false,
    left: false,
    right: false,
    run: false,
    yawLeft: false,
    yawRight: false,
    jump: false,
    descend: false,
  });

  useEffect(() => {
    const typing = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement | null;
      const tag = el?.tagName;
      return (
        tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || el?.isContentEditable === true
      );
    };
    const down = (e: KeyboardEvent) => {
      if (typing(e)) return;
      const help = e.key === "?" || e.key === "F1";
      if (help && useHud.getState().sheet === "hotkeys") {
        e.preventDefault();
        if (!e.repeat) useHud.getState().setSheet(null);
        return;
      }
      // Holding the key used to enter must not dismiss the tour through key repeat.
      if (!e.repeat && MAP[e.code]) skipStoreIntro();
      if (gameUiBlocked()) return;
      const store = useGame.getState();
      if (help || e.code === "KeyM" || e.key === "Enter") {
        const hud = useHud.getState();
        if (
          e.defaultPrevented ||
          e.repeat ||
          e.isComposing ||
          e.ctrlKey ||
          e.altKey ||
          e.metaKey ||
          store.overlay !== "none" ||
          hud.sheet ||
          hud.principalPanel ||
          useFishing.getState().open
        )
          return;

        // Only use controls currently available in the world. Some scenes keep the HUD mounted but hidden.
        const driveMap = document.querySelector<HTMLElement>(".drive-map");
        if (help) {
          const trigger = driveMap ?? document.querySelector<HTMLElement>("[data-hotkeys]");
          if (!trigger?.getClientRects().length) return;
          e.preventDefault();
          hud.setSheet("hotkeys", "keyboard");
          return;
        }
        if (e.code === "KeyM") {
          const map =
            driveMap ?? document.querySelector<HTMLElement>(".mmo-minimap, [data-map-available]");
          if (!map?.getClientRects().length) return;
          e.preventDefault();
          hud.setSheet("map", "keyboard");
          return;
        }

        // Preserve native Enter on focused buttons, links and other HUD controls.
        if (
          e.target instanceof Element &&
          e.target.closest("button, a, summary, [role=button], [role=tab]")
        )
          return;
        const input = document.querySelector<HTMLInputElement>("[data-chat-input]");
        if (input?.getClientRects().length && !input.readOnly) {
          e.preventDefault();
          input.focus({ preventScroll: true });
        } else if (driveMap?.getClientRects().length) {
          e.preventDefault();
          hud.setSheet("chat", "keyboard");
        }
        return;
      }
      if (e.code === "Digit1" && !e.repeat) {
        toggleFlashlightItem();
        return;
      }
      if (e.code === "Digit2" && !e.repeat) {
        toggleSummitBoardItem();
        return;
      }
      if (e.code === "KeyL" && !e.repeat) {
        const mountain = useMountain.getState();
        if (!mountain.flashlightEquipped) mountain.equipFlashlight();
        useMountain.getState().toggleFlashlight();
        return;
      }
      if (e.code === "KeyE" && !e.repeat && boardWithParcels()) {
        e.preventDefault();
        return;
      }
      if (e.code === "KeyF") {
        if (e.repeat || e.altKey || e.ctrlKey || e.metaKey || e.isComposing) return;
        void performContextAction();
        return;
      }
      if (e.code === "KeyG") {
        if (store.nearby?.kind === "player") store.socialAct("punch");
        return;
      }
      if (e.code === "Escape") {
        store.closeOverlay();
        return;
      }
      if (e.code === "Space") {
        e.preventDefault();
        if (useFishing.getState().open) {
          if (!e.repeat) void fishingAction();
          return;
        }
        if (
          e.repeat &&
          (miniParticipant() || swim.current !== "dry" || wingedMount(usePetRide.getState().look))
        )
          return;
        keys.current.jump = true;
        useControls.getState().queueJump();
        return;
      }
      const k = MAP[e.code];
      if (k) keys.current[k] = true;
    };
    const up = (e: KeyboardEvent) => {
      if (typing(e)) return;
      if (e.code === "Space") {
        keys.current.jump = false;
        return;
      }
      const k = MAP[e.code];
      if (k) keys.current[k] = false;
    };
    const blur = () => {
      keys.current = {
        forward: false,
        back: false,
        left: false,
        right: false,
        run: false,
        yawLeft: false,
        yawRight: false,
        jump: false,
        descend: false,
      };
    };
    const unsubscribe = useGameUi.subscribe(() => {
      if (gameUiBlocked()) blur();
    });
    window.addEventListener("keydown", down);
    window.addEventListener("keyup", up);
    window.addEventListener("blur", blur);
    return () => {
      unsubscribe();
      window.removeEventListener("keydown", down);
      window.removeEventListener("keyup", up);
      window.removeEventListener("blur", blur);
    };
  }, [swim]);

  return keys;
}
