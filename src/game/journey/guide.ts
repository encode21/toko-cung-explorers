import { app, destination, ojekGuide, resolveGuideAction } from "@/game/story/guide-action";
import type { GuideAction } from "@/game/story/guide-action";
import { useStory } from "@/game/story/store";
import { useWarung } from "@/game/warung/store";
import { mapDestination } from "@/game/navigation/map-destinations";
import { PLACE_STAMPS, usePlaceStamps } from "@/game/adventure/place-stamps";
import { useGame } from "@/state/game-store";
import type { JourneyGoal } from "@/game/world-missions/store";

function warungGuide(): GuideAction {
  if (!useWarung.getState().data?.warung) return app("warung", "Buka warung terasmu dulu.");
  // City shops have their own door; a warung on the teras is reached through the Kampung gate.
  const waypoint = mapDestination("usaha-warung") ? "usaha-warung" : "gang-gate";
  return destination(waypoint, "warung", "Pergi ke warungmu.");
}

/** Nearest place whose Passport stamp is still missing. Touring stops are a long drive, so they are never suggested. */
export function nearestStamp() {
  const { earned, offered } = usePlaceStamps.getState();
  if (!earned) return null;
  const [x, , z] = useGame.getState().playerPos;
  return (
    Object.entries(PLACE_STAMPS)
      .filter(
        ([code, place]) =>
          offered.includes(code) && !earned.includes(code) && place.destination !== "venue-touring",
      )
      .flatMap(([, place]) => {
        const target = mapDestination(place.destination);
        if (!target) return [];
        const [tx, , tz] = target.position;
        return [{ name: place.name, id: target.id, distance: Math.hypot(tx - x, tz - z) }];
      })
      .sort((a, b) => a.distance - b.distance)[0] ?? null
  );
}

/** Where an activity metric from the server (missions, phases, leisure ideas) is played. */
export function metricGuide(metric: string | null | undefined): GuideAction | null {
  // Regulars use "visit:<persona>".
  switch (metric?.split(":")[0]) {
    case "ojek_trip":
    case "ojek_own":
      return ojekGuide();
    case "motor":
      return app("ojek", "Pilih motor sendiri di aplikasi Ojek.");
    case "stamp": {
      const place = nearestStamp();
      return place
        ? destination(place.id, "map", `Datangi ${place.name} untuk dapat stempel.`)
        : app("passport", "Pilih tempat yang belum distempel.");
    }
    case "serve":
    case "serve_perfect":
    case "review_5":
    case "visit":
      return warungGuide();
    case "kulakan":
    case "warung_level":
    case "debt_paid":
    case "helpers":
      return app("warung", "Kelola lewat Warungku.");
    case "npc_chat":
    case "bond":
    case "affinity":
      return app("cungchat", "Balas chat pelangganmu.");
    case "town_event":
      return destination("venue-city-hall", "community", "Temui Pak Wali Kota untuk ikut acara.");
    case "kuli_shift":
      return destination("venue-market", "map", "Cari truk karung di pasar.");
    case "fish":
    case "fish_sold":
      return destination("venue-fishing", "map", "Mancing di dermaga.");
    case "talk":
      return destination("map-store", "map", "Sapa warga di sekitar Toko Cung.");
    case "harvest":
      return destination("gang-gate", "map", "Kebunmu ada di belakang rumah.");
    case "melaut":
      return destination("venue-nelayan", "melaut", "Naik kapal dari Dermaga Nelayan.");
    case "summit":
      return destination("venue-helicopter", "map", "Terbang gratis dari Helipad ke Gunung Cung.");
    case "lap":
      return app("racing", "Balapan di Mandalika dengan motor atau mobil sendiri.");
    case "touring":
      return destination("venue-touring", "map", "Bawa motor atau mobil sendiri ke jalur Puncak.");
    case "pet_walk":
      return app("phone", "Buka Petku, lalu ajak pet jalan-jalan.");
    case "login_day":
      return app("daily-login", "Ambil hadiah login hari ini.");
    case "sources":
      return app("usaha", "Pilih usaha yang mau dijalankan.");
    case "endgame":
      return app("endgame", "Lihat puncak dan medali berikutnya.");
    default:
      return null;
  }
}

/** The action behind the main goal's button. Claims are handled by the card itself. */
export function goalGuide(goal: JourneyGoal): GuideAction | null {
  if (goal.kind !== "story") return metricGuide(goal.metric);
  const book = app("kulakan-book", "Buka Buku Mbah.");
  if (goal.target > 0 && goal.progress >= goal.target) return book;
  const story = useStory.getState().data;
  const section = story?.enabled ? story.sections.find((s) => s.id === goal.section) : undefined;
  return (section && resolveGuideAction(section)) ?? book;
}
