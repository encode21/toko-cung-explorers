import type { ErrorComponentProps } from "@tanstack/react-router";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  Outlet,
  Link,
  createRootRouteWithContext,
  useRouter,
  useRouterState,
  HeadContent,
  Scripts,
} from "@tanstack/react-router";
import { useEffect, useState, type ReactNode } from "react";

import { useAccount } from "../auth/useSession";
import { StudioSplashContext, isStudioSplashRoute } from "../state/studio-splash";
import { StudioSplash } from "../ui/entry/StudioSplash";
import { inTurnedFrame } from "../lib/landscape";
import { reloadWhenOutdated } from "../lib/game-version";

import appCss from "../styles.css?url";
import { reportLovableError } from "../lib/lovable-error-reporting";
import { SITE, pageMeta, siteIconLinks } from "../lib/site-meta";
// Listens for the one-time install prompt from page load, before the landing card mounts.
import "../lib/pwa-install";

function NotFoundComponent() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="text-7xl font-bold text-foreground">404</h1>
        <h2 className="mt-4 text-xl font-semibold text-foreground">Halaman tidak ditemukan</h2>
        <p className="mt-2 text-sm text-muted-foreground">
          Halaman yang kamu cari tidak ada atau sudah dipindahkan.
        </p>
        <div className="mt-6">
          <Link
            to="/"
            className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
          >
            Kembali ke beranda
          </Link>
        </div>
      </div>
    </div>
  );
}

function ErrorComponent({ error }: ErrorComponentProps) {
  console.error(error);
  useEffect(() => {
    reportLovableError(error, { boundary: "tanstack_root_error_component" });
  }, [error]);
  useEffect(() => (import.meta.env.PROD ? reloadWhenOutdated() : undefined), []);

  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="text-xl font-semibold tracking-tight text-foreground">
          Halaman gagal dimuat
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Ada gangguan di sisi kami. Coba muat ulang atau kembali ke beranda.
        </p>
        {import.meta.env.DEV && (
          <pre className="mt-4 max-h-48 overflow-auto rounded-md border border-input bg-muted p-3 text-left text-xs text-destructive whitespace-pre-wrap">
            {error instanceof Error
              ? `${error.name}: ${error.message}\n${error.stack ?? ""}`
              : String(error)}
          </pre>
        )}
        <div className="mt-6 flex flex-wrap justify-center gap-2">
          <button
            onClick={() => window.location.reload()}
            className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
          >
            Coba lagi
          </button>
          <a
            href="/"
            className="inline-flex items-center justify-center rounded-md border border-input bg-background px-4 py-2 text-sm font-medium text-foreground transition-colors hover:bg-accent"
          >
            Ke beranda
          </a>
        </div>
      </div>
    </div>
  );
}

export const Route = createRootRouteWithContext<{ queryClient: QueryClient }>()({
  head: () => ({
    meta: [
      { charSet: "utf-8" },
      // maximum-scale + user-scalable help iOS/Android PWA keep multitouch as game input, not page zoom.
      {
        name: "viewport",
        content:
          "width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no, viewport-fit=cover",
      },
      { name: "mobile-web-app-capable", content: "yes" },
      { name: "apple-mobile-web-app-capable", content: "yes" },
      { name: "apple-mobile-web-app-status-bar-style", content: "black-translucent" },
      // YouTube embeds require a Referer (Error 153 if suppressed / missing).
      { name: "referrer", content: "strict-origin-when-cross-origin" },
      ...pageMeta({
        title: SITE.name,
        description: SITE.description,
        path: "/",
      }),
    ],
    links: [
      {
        rel: "stylesheet",
        href: appCss,
      },
      { rel: "preconnect", href: "https://fonts.googleapis.com" },
      { rel: "preconnect", href: "https://fonts.gstatic.com", crossOrigin: "anonymous" },
      {
        rel: "stylesheet",
        href: "https://fonts.googleapis.com/css2?family=Barlow+Condensed:ital,wght@0,500;0,600;0,700;0,800;1,700;1,800&family=Bebas+Neue&family=Plus+Jakarta+Sans:wght@400;500;600;700&display=swap",
      },
      ...siteIconLinks,
    ],
  }),
  shellComponent: RootShell,
  component: RootComponent,
  notFoundComponent: NotFoundComponent,
  errorComponent: ErrorComponent,
});

function RootShell({ children }: { children: ReactNode }) {
  return (
    <html lang={SITE.lang}>
      <head>
        <HeadContent />
      </head>
      <body>
        {children}
        <Scripts />
      </body>
    </html>
  );
}

function RootComponent() {
  const { queryClient } = Route.useRouteContext();
  const router = useRouter();
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const [splashDismissed, setSplashDismissed] = useState(() => !isStudioSplashRoute(pathname));
  const splashActive = !splashDismissed && isStudioSplashRoute(pathname);

  // The page around the sideways frame shows the splash, and menu and account pages work upright.
  useEffect(() => {
    if (!inTurnedFrame()) return;
    setSplashDismissed(true);
    if (pathname !== "/world") window.parent.location.replace(window.location.href);
  }, [pathname]);

  useEffect(() => {
    if (import.meta.env.DEV)
      void import("../lib/legacy-service-worker").then(({ clearLegacyWorker }) =>
        clearLegacyWorker(),
      );
  }, []);

  // Satu langganan sesi: segarkan router/cache saat pemain masuk atau keluar akun.
  useEffect(() => {
    return useAccount.subscribe((state, previous) => {
      if (state.user?.id === previous.user?.id) return;
      queryClient.clear();
      void router.invalidate();
    });
  }, [router, queryClient]);

  return (
    <QueryClientProvider client={queryClient}>
      <StudioSplashContext.Provider value={splashActive}>
        {splashActive && <StudioSplash onFinish={() => setSplashDismissed(true)} />}
        {/* Required: nested routes render here. Removing <Outlet /> breaks all child routes. */}
        <Outlet />
      </StudioSplashContext.Provider>
    </QueryClientProvider>
  );
}
