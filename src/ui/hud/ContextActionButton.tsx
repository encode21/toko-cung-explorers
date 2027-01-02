import { PetRideIcon } from "./PetRideIcon";
import { ParcelArt } from "./ParcelArt";
import { PurchaseAmount } from "@/ui/game-ui/PurchaseAmount";
import { useGameSettings, useModernHud } from "@/state/game-settings";
import { useEasyJobs, fruitSaleValue, fishSaleValue } from "@/game/easyjobs/store";
import {
  LogOut,
  Anchor,
  Ship,
  FishingHook,
  Armchair,
  BedDouble,
  AlarmClock,
  Bike,
  CarFront,
  Coffee,
  Microwave,
  Flame,
  Gift,
  Sandwich,
  IceCreamCone,
  MapPinned,
  Utensils,
  ShoppingBasket,
  Sprout,
  Timer,
  Gamepad2,
  Hand,
  LoaderCircle,
  Lightbulb,
  LightbulbOff,
  Fan,
  Refrigerator,
  AirVent,
  GlassWater,
  PcCase,
  Phone,
  Power,
  Printer,
  Video,
  WashingMachine,
  Radio,
  PowerOff,
  Monitor,
  PackageOpen,
  ReceiptText,
  Shirt,
  ShoppingCart,
  Store,
  Tv,
} from "lucide-react";
import { useContextActions } from "@/hooks/use-context-action";
import { useVehicleBoarding } from "@/game/vehicles/runtime";
import {
  contextActions,
  currentContextAction,
  performContextAction,
  useContextActionState,
  type ContextAction,
} from "@/game/interactions/context-action";
import { WorldActionAnchor } from "./WorldActionAnchor";
import { SeedControls } from "./SeedControls";
import { ContextPanel } from "./ContextPanel";
import { NpcQuestionIcon } from "./NpcQuestionIcon";
import { useTouchControls } from "@/hooks/use-touch";
import { HOME_COMPUTER_SEAT } from "@/game/home/seats";
import "./context-actions.css";

function petRideAction({ id, label }: ContextAction) {
  if (id === "pet:mount") return "mount";
  if (id === "pet:dismount") return label === "Mendarat" ? "land" : "dismount";
  return null;
}

function isShowroomVehicleAction(action: ContextAction) {
  return action.id.startsWith("showroom:vehicle:");
}

function SaleAmount({ fruit }: { fruit: boolean }) {
  const amount = useEasyJobs(fruit ? fruitSaleValue : fishSaleValue);
  return <PurchaseAmount amount={amount} />;
}
function ActionKey({
  label,
  title,
  primary = true,
}: {
  label: string;
  title: string;
  primary?: boolean;
}) {
  return (
    <span className="context-key" aria-hidden>
      {primary ? <kbd>F</kbd> : <span className="context-click">Klik</span>}
      <span>
        <b>{label}</b>
        {title && label !== title && <small>{title}</small>}
      </span>
    </span>
  );
}

function OverheadAction({
  action,
  primary,
  submitting,
  touch,
}: {
  action: ContextAction;
  primary: boolean;
  submitting: boolean;
  touch: boolean;
}) {
  const busy = action.busy || submitting;
  const vehicle = isShowroomVehicleAction(action);
  return (
    <WorldActionAnchor
      keyboardPrimary={!touch && primary}
      position={
        vehicle && action.anchor
          ? action.anchor
          : () =>
              contextActions()
                .find((candidate) => candidate.id === action.id)
                ?.anchor?.() ?? null
      }
    >
      <div data-context-action={primary || undefined} data-context-conversation data-hud-control>
        <div className="world-action-buttons">
          <button
            type="button"
            className="world-action-button"
            disabled={busy}
            aria-label={`${action.label} · ${action.title}`}
            aria-keyshortcuts={!touch && primary ? "F" : undefined}
            title={`${action.label} · ${action.title}`}
            onClick={() => void performContextAction(action.id)}
          >
            {busy ? (
              <LoaderCircle className="animate-spin" aria-hidden />
            ) : action.id.startsWith("mall:try:") ? (
              <Shirt aria-hidden />
            ) : action.id === "kebun:shop" ? (
              <Sprout aria-hidden />
            ) : action.label === "Bicara" ? (
              <NpcQuestionIcon />
            ) : action.id === "home:computer" ? (
              <Monitor aria-hidden />
            ) : action.id === "home:tv" ? (
              <Tv aria-hidden />
            ) : vehicle || action.id === "showroom:gear" || action.id.startsWith("pet:house:") ? (
              <ShoppingCart aria-hidden />
            ) : (
              <Hand aria-hidden />
            )}
            {!touch && <ActionKey primary={primary} label={action.label} title={action.title} />}
          </button>
          {action.id.startsWith("world:player:") && <ContextPanel />}
        </div>
        {action.error && (
          <p role="status" className="world-action-error">
            {action.error}
          </p>
        )}
      </div>
    </WorldActionAnchor>
  );
}

const applianceIcons: Record<string, typeof Radio> = {
  ac: AirVent,
  camera: Video,
  copier: Printer,
  fan: Fan,
  fridge: Refrigerator,
  coffee: Coffee,
  icecream: IceCreamCone,
  microwave: Microwave,
  oven: Microwave,
  stove: Flame,
  toaster: Sandwich,
  warmer: Utensils,
  monitor: Monitor,
  phone: Phone,
  stereo: Radio,
  timer: Timer,
  tower: PcCase,
  tv: Tv,
  washer: WashingMachine,
  water: GlassWater,
};

function ContextObjectIcon({ id, label, title, vehicleIcon, homeDoor }: ContextAction) {
  if (id === "easy:tackle") return <NpcQuestionIcon />;
  if (id.startsWith("world:fishing:") || id === "easy:empang") return <FishingHook aria-hidden />;
  if (id.startsWith("camp-grill:"))
    return label === "Panggang sate" ? <Flame aria-hidden /> : <Utensils aria-hidden />;
  if (id === "swim:dive" || id === "swim:rise") {
    const down = id === "swim:dive";
    return (
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.15"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden
      >
        <g transform={down ? undefined : "rotate(180 12 12)"}>
          <path d="M2 5q2.5-2 5 0t5 0 5 0 5 0M12 10v11m-5-5 5 5 5-5" />
        </g>
      </svg>
    );
  }
  if (id === "jet-ski:exit") return <LogOut aria-hidden />;
  if (id.startsWith("jet-ski:"))
    return (
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.9"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden
      >
        <path d="M2 14h13l7-3c-.8 3-3.5 6-7 6H6zM4 14l1-4 6 1 3-3 5 4M14 8l-1-3h-3M3 20q2-1.5 4 0t4 0 4 0 5 0" />
      </svg>
    );
  if (id.startsWith("speedboat:") || id.startsWith("yacht:")) return <Ship aria-hidden />;
  if (id === "boat:board") return <Anchor aria-hidden />;
  if (homeDoor) {
    return (
      <svg
        viewBox="0 0 28 28"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.3"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
        focusable="false"
      >
        <path d="M4 10.5 14 3a1.7 1.7 0 0 1 2 0l10 7.5M23.5 9v14a2 2 0 0 1-2 2H8" />
        <path d={homeDoor === "enter" ? "M2 17h15m-4-4 4 4-4 4" : "M17 17H2m4-4-4 4 4 4"} />
      </svg>
    );
  }
  if (id === "pulang:window") {
    const opening = label === "Buka";
    return (
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
        focusable="false"
      >
        <path d="M3 21h18M5 21V3h14v18" />
        {opening ? (
          <>
            <path d="m5 3 8 3v12l-8 3" />
            <path d="M5 12h8m0 0h6" />
          </>
        ) : (
          <path d="M12 3v18M5 12h14" />
        )}
      </svg>
    );
  }
  if (id === "venue-arcade" || id.startsWith("venue-bowling")) return <Gamepad2 aria-hidden />;
  if (id === "bromo:loket") return <CarFront aria-hidden />;
  if (id === "bromo:papan") return <MapPinned aria-hidden />;
  if (id.startsWith("bromo:") && label === "Lihat menu")
    return title.startsWith("Kopi") ? <Coffee aria-hidden /> : <Utensils aria-hidden />;
  if (id === "pulang:box") return <PackageOpen aria-hidden />;
  if (id === "kebun:garage") return <CarFront aria-hidden />;
  if (id.startsWith("kebun:plant:")) return <Sprout aria-hidden />;
  if (id.startsWith("kebun:grow:")) return <Timer aria-hidden />;
  if (id.startsWith("kebun:harvest:")) return <ShoppingBasket aria-hidden />;
  if (id === "pulang:bed" || id === "seribu:bed") return <BedDouble aria-hidden />;
  if (id === "seribu:lounge") return <Armchair aria-hidden />;
  if (id === "seribu:wake") return <AlarmClock aria-hidden />;
  if (id === "vehicle:mount")
    return vehicleIcon === "motorcycle" ? <Bike aria-hidden /> : <CarFront aria-hidden />;
  if (id.startsWith("world:kiosk:")) return <Store aria-hidden />;
  if (id.startsWith("world:cashier:")) return <ReceiptText aria-hidden />;
  if (id === `world:bench:${HOME_COMPUTER_SEAT.id}`) return <Monitor aria-hidden />;
  if (id.startsWith("world:bench:")) return <Armchair aria-hidden />;
  if (id === "home:wardrobe") return <Shirt aria-hidden />;
  if (id.startsWith("home:power:")) {
    const kind = id.split(":")[2];
    if (kind === "lamp" || kind === "bedside")
      return label === "Matikan" ? <LightbulbOff aria-hidden /> : <Lightbulb aria-hidden />;
    if (label === "Matikan") return <PowerOff aria-hidden />;
    const Icon = applianceIcons[kind ?? ""] ?? Power;
    return <Icon aria-hidden />;
  }
  if (id === "home:tv") return <Tv aria-hidden />;
  if (id === "natal:card") return <Gift aria-hidden />;
  return <Hand aria-hidden />;
}

/** Quest progress has a reachable control; ambient greetings stay above their actor. */
export function ContextActionButton() {
  const modern = useModernHud();
  const actions = useContextActions();
  const submitting = useContextActionState((s) => s.busy);
  const walkingToVehicle = useVehicleBoarding((s) => s.vehicleId !== null);
  const touch = useTouchControls();
  const showDrivingShortcuts = useGameSettings((s) => s.showDrivingShortcuts);
  if (!actions.length) return null;
  const action = currentContextAction(actions);
  if (!touch && !showDrivingShortcuts && action?.id === "vehicle:exit") return null;
  const parcel =
    action?.id.startsWith("delivery-handover:") || action?.id === "jalan:serahkan"
      ? "Serahkan"
      : action?.id.startsWith("delivery-take:") || action?.id.startsWith("delivery-piles:")
        ? action.label
        : null;
  const petRide = action && petRideAction(action);
  const shopping =
    modern && action?.id.startsWith("pasar:") && !action.id.startsWith("pasar:talk:");
  // The second choice at a stall, such as taking a parcel beside the menu, needs its own button.
  const hook = actions.find(
    (a) => a !== action && (a.id === "world:fishing:coast" || a.id === "jalan:titipan"),
  );
  const conversation = action?.anchor
    ? action
    : actions.find((candidate) => candidate.anchor && !isShowroomVehicleAction(candidate));
  const overhead = actions.filter(
    (candidate) => candidate === conversation || isShowroomVehicleAction(candidate),
  );
  const sale = action?.id === "easy:sell-fruit" || action?.id === "easy:sell-fish";
  const approachingDoor = action?.id === "vehicle:mount" && walkingToVehicle;
  const busy = action?.busy || submitting || approachingDoor;
  const label = approachingDoor
    ? "Ke pintu"
    : action?.label === "Bicara" &&
        !action.anchor &&
        (touch || action.id.startsWith("quest:") || action.id.startsWith("daily:"))
      ? "Lanjut Kerja Sambilan"
      : action?.label;
  return (
    <>
      {overhead.map((candidate) => (
        <OverheadAction
          key={candidate.id}
          action={candidate}
          primary={candidate === action}
          submitting={submitting}
          touch={touch}
        />
      ))}
      {hook && (
        <div
          className="context-action coastal-hook"
          data-parcel-action={hook.id === "jalan:titipan" || undefined}
          data-keyboard={(hook.id === "jalan:titipan" && !touch) || undefined}
          data-hud-control
        >
          <button
            type="button"
            className="context-action-button"
            aria-label={hook.label + " · " + hook.title}
            title={hook.label}
            disabled={submitting}
            onClick={() => void performContextAction(hook.id)}
          >
            {hook.id === "jalan:titipan" ? <ParcelArt /> : <FishingHook aria-hidden />}
            {hook.id === "jalan:titipan" && !touch && (
              <ActionKey primary={false} label={hook.label} title={hook.title} />
            )}
          </button>
        </div>
      )}
      {action?.id.startsWith("kebun:seed:") ? (
        <SeedControls action={action} busy={!!busy}>
          {!touch && <ActionKey label={action.label} title={action.title} />}
        </SeedControls>
      ) : (
        action &&
        !action.anchor && (
          <div
            className="context-action"
            data-context-action
            data-shopping={(shopping && touch) || undefined}
            data-parcel-action={parcel || undefined}
            data-keyboard={!touch || undefined}
            data-vehicle-context-exit={action.id === "vehicle:exit" || undefined}
            data-hud-control
          >
            <button
              type="button"
              className="context-action-button"
              data-sale={sale || undefined}
              disabled={busy}
              aria-label={action.title ? `${label} · ${action.title}` : label}
              aria-keyshortcuts={!touch ? "F" : undefined}
              onClick={() => void performContextAction(action.id)}
            >
              {busy ? (
                <LoaderCircle className="animate-spin" aria-hidden />
              ) : petRide ? (
                <PetRideIcon action={petRide} />
              ) : parcel ? (
                <ParcelArt />
              ) : sale ? (
                <SaleAmount fruit={action.id === "easy:sell-fruit"} />
              ) : (
                <ContextObjectIcon {...action} />
              )}
              {petRide ? (
                !touch && (
                  <span className="context-key" aria-hidden>
                    <kbd>F</kbd>
                  </span>
                )
              ) : (shopping || parcel) && touch ? (
                <span className="hud-action-caption" aria-hidden>
                  {parcel ?? "Belanja"}
                </span>
              ) : (
                !touch &&
                (modern || !sale) && (
                  <ActionKey
                    label={shopping ? "Belanja" : (label ?? action.label)}
                    title={action.title}
                  />
                )
              )}
            </button>
            {action.error && (
              <span role="status" className="context-action-error">
                {action.error}
              </span>
            )}
          </div>
        )
      )}
    </>
  );
}
