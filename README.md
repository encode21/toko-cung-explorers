# Toko Cung World

Game browser 3D berlatar Mampang, Jakarta: narik ojol, kulakan di Toko Cung, buka warung dari teras sampai grosir, bertahan dari bencana, dan main bareng teman. Main langsung di **[world.tokocung.com](https://world.tokocung.com)**, tidak perlu install. Bisa masuk sebagai tamu atau daftar dengan PIN game.

Dibuat oleh tim Toko Cung, toko grosir di Jabodetabek.

![Layar awal Toko Cung World](docs/screenshot.jpg)

## How it's built

- **Stack:** TanStack Start, React, Three.js via React Three Fiber, Tailwind CSS, Drizzle migrations, Docker. Accounts, progress and Points live in the existing Toko Cung Laravel backend.
- **Multiplayer:** a self-hosted WebSocket relay (`relay/`) handles room broadcast and presence, authorised by HS256 lease tokens signed by the Laravel backend. Staff roles and collectible ownership are server-authoritative, so the client cannot spoof privileges or premium items.
- **Mobile:** thin native shells (Android TWA, iOS Capacitor) wrap the web build, so a game update is just a web deploy.
- **Tests:** 100+ `node --test` suites covering game systems in `tests/`.
- **AI-assisted:** the project started in Lovable, and most features are drafted with Codex on `codex/*` branches that land through pull requests (120+ so far). I set the architecture, game design and server rules, and review each PR before merge.

## Development

```sh
npm i
npm run dev
```

Akun, progres, dan Point disimpan oleh backend Toko Cung (tidak ada di repo ini). Deploy: [docs/deploy-explorers.md](docs/deploy-explorers.md). Tes: `node --test tests/`.

Built with TanStack Start, React, Three.js (React Three Fiber), Tailwind CSS.

## Lisensi

Source available untuk portfolio. Hak cipta © Toko Cung, tidak untuk digunakan ulang tanpa izin. Lihat [LICENSE](LICENSE).
