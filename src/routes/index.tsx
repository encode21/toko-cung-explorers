import { createFileRoute } from "@tanstack/react-router";
import { pageMeta } from "@/lib/site-meta";
import { LandingScreen } from "@/ui/entry/LandingScreen";
export const Route = createFileRoute("/")({
  head: () => ({
    meta: pageMeta({
      title: "Toko Cung World — Jadi Juragan Warung di Mampang",
      path: "/",
    }),
  }),
  component: LandingScreen,
});
