# Deploy Toko Cung Explorers — CloudPanel + Docker

World 3D (`toko-cung-explorers`) di VPS:

1. **Docker Compose** — `web` di `127.0.0.1:8090` dan `realtime` di `127.0.0.1:8091`
2. **CloudPanel reverse proxy** — domain → port 8090
3. **Supabase / Lovable Cloud** — auth, profiles, realtime (di luar Docker)

## Build otomatis

[GitHub Actions](https://github.com/encode21/toko-cung-explorers/actions/workflows/frontend-images.yml) membuat image Linux amd64 setiap push ke `main`. Kedua layanan harus lolos pemeriksaan kesehatan sebelum dipublikasikan ke `ghcr.io/encode21/toko-cung-explorers`. Tag `main` dan `realtime-main` mengikuti build terbaru. Tag SHA lengkap dan `realtime-<SHA>` tersedia untuk rilis tertentu. Workflow tidak mengakses VPS.

Di GitHub, simpan `VITE_SUPABASE_URL`, `VITE_SUPABASE_PUBLISHABLE_KEY`, `VITE_SUPABASE_PROJECT_ID`, dan `VITE_REALTIME_URL` sebagai **Settings → Secrets and variables → Actions → Variables**. Nilai ini masuk ke aplikasi publik saat build. Gunakan `wss://world.tokocung.com/realtime/ws` untuk relay produksi. Setelah mengganti variabel, jalankan **Run workflow** di `main`. Rahasia server hanya disimpan di `.env` VPS.

### Catatan pembaruan untuk pemain

Setiap pembaruan frontend wajib menambahkan catatan ke [catatan-rilis.md](catatan-rilis.md) dalam perubahan yang sama. Pertahankan riwayat lama. Letakkan tanggal terbaru di atas dan gabungkan pembaruan pada hari yang sama di bawah satu tanggal. Beri tiap topik judul dan ringkasan singkat berbahasa Indonesia. Gunakan `Game-New` untuk fitur baru dan `Game-Fix` untuk perbaikan. Sertakan keduanya jika sesuai.

```md
## 22 Desember 2026

### Berkemah di Bromo

- Game-New: Kamu bisa berkemah bersama teman di Bromo.
- Game-Fix: Tombol perjalanan tetap terlihat di layar pendek.

Saat berjalan kaki, buka Menu dan pilih Camping. Geser kamera untuk mencari lokasi, lalu pilih Pasang.
```

Semua isi di bawah tanggal tampil di **Kotak Masuk → Catatan Pembaruan**. Tambahkan rincian cara memakai fitur, syarat, biaya, atau dampak perbaikan dalam paragraf teks biasa, satu paragraf per baris. Hindari tautan, format tambahan, dan keterangan internal. Kotak Masuk meminta riwayat lintas versi lewat `/game-version?history=1` saat pemain membuka catatan. Pemain tetap bisa membacanya setelah memilih **Nanti** atau memuat ulang game. Ringkasan otomatis **Info** hanya tersedia selama versi tersebut aktif jika tidak ditulis dalam arsip.

GitHub Actions membaca baris baru dari selisih file sebelum dan sesudah push ke `main`, menghapus duplikat, dan mengabaikan pesan commit. **Run workflow** membandingkan revisi aktif dengan induk pertamanya. Jika catatan belum diisi, label **Info** menampilkan hingga tiga area game yang dikenali dari berkas yang berubah. Jika areanya tidak dikenali, pemain mendapat keterangan pembaruan teknis. Nama berkas dan detail internal tetap privat.

Biarkan `src/lib/game-release-notes.json` berisi `[]` di Git. Workflow mengisinya saat build dan memeriksa bahwa `/game-version` mengirim daftar yang sama dan tidak kosong sebelum publikasi. Jalankan `node scripts/game-release-notes.mjs` untuk memeriksa pembaruan terakhir atau tambahkan SHA awal sebagai argumen untuk memeriksa beberapa perubahan sekaligus.

## Persiapan satu kali di VPS

Gunakan akun Linux yang menjalankan Compose. Untuk paket privat, jalankan `docker login ghcr.io -u NAMA_GITHUB` lalu masukkan [token classic dengan akses read:packages](https://docs.github.com/en/packages/working-with-a-github-packages-registry/working-with-the-container-registry) pada prompt. Pertahankan `.env` produksi yang ada. Pastikan `WORLD_ORIGIN`, `TOKO_CUNG_API_URL`, `WORLD_GATEWAY_SECRET`, `WORLD_REALTIME_JWT_SECRET`, dan konfigurasi Supabase server sudah sesuai.

## Pembaruan otomatis di VPS

Setelah instalasi awal kedua container sehat, aktifkan timer dari checkout produksi yang bersih di `main`. Gunakan host Linux dengan systemd, Docker Compose, Buildx, Git, Python 3, curl dan flock. Akun layanan perlu akses baca ke origin, API publik GitHub dan GHCR. Perintah berikut juga dipakai saat skrip atau unit systemd berubah.

```bash
cd /root/apps/toko-cung-explorers
install -m 0755 deploy/explorers-deploy /usr/local/sbin/explorers-deploy
install -m 0644 deploy/explorers-deploy.{service,timer} /etc/systemd/system/
systemctl daemon-reload
systemctl enable --now explorers-deploy.timer
```

Setiap 30 detik VPS memeriksa digest `main`. Untuk digest baru, layanan menunggu workflow sukses untuk SHA yang sama di ujung `origin/main`. Checkout harus bersih dan bisa maju dengan fast-forward. Perubahan pada relay, Dockerfile, dependensi atau konfigurasi layanan relay ikut memperbarui `realtime`. Perubahan web biasa membiarkan relay aktif. Untuk rilis yang membutuhkan migrasi backend, selesaikan backend sebelum push frontend atau jeda timer dahulu.

```bash
systemctl list-timers explorers-deploy.timer
journalctl -u explorers-deploy.service -n 40 --no-pager
docker compose ps
```

Jika aktivasi atau pemeriksaan gambar share gagal, layanan mencoba memulihkan image dan konfigurasi sebelumnya. Setelah pemulihan berhasil, digest gagal ditandai di `/var/lib/explorers-deploy/rejected` agar tidak dicoba berulang kali. Kirim perbaikan melalui `main`. Jika perlu kembali ke versi tertentu secara manual, hentikan timer dengan `systemctl stop explorers-deploy.timer` dan tunggu layanan selesai. Mulai kembali dengan `systemctl start explorers-deploy.timer` saat siap mengikuti rilis terbaru.

## Deploy manual setelah workflow sukses

Periksa checkout VPS bersih di `main`. Perbarui checkout terlebih dahulu agar konfigurasi Compose sesuai. Untuk rilis yang mengubah kontrak API, selesaikan backend dan migrasinya dahulu.

```bash
cd /path/to/toko-cung-explorers
git pull --ff-only origin main
docker compose up -d --pull always --no-build --wait web
curl -sI http://127.0.0.1:8090/
docker inspect --format '{{index .Config.Labels "org.opencontainers.image.revision"}}' explorers-web
```

Untuk instalasi baru atau saat relay juga berubah, ganti `web` dengan `web realtime`. Memperbarui relay memutus sambungan aktif. Untuk memasang revisi tertentu atau kembali ke versi sebelumnya, gunakan SHA lengkap dari workflow yang sukses dan periksa kecocokan konfigurasi Compose serta API.

```bash
read -r -p "SHA rilis yang dipilih " revision
EXPLORERS_TAG="${revision:?SHA wajib diisi}" docker compose up -d --pull always --no-build --wait web
```

**Wajib sebelum go-live publik:** set `WORLD_GATEWAY_SECRET` di `.env` ini **dan** di `.env` Laravel dengan nilai acak yang sama (`openssl rand -hex 32`), lalu `php artisan config:cache` di Laravel. Tanpa itu, rate limit login/daftar/tamu/PIN di Laravel berlaku untuk **semua player sekaligus** (semua request datang dari IP server game), jadi saat ramai pendaftar ke-21 per menit akan ditolak.

## CloudPanel

1. Buat site (Reverse Proxy) → `http://127.0.0.1:8090`
2. SSL Let's Encrypt
3. Opsional: sisipkan snippet dari [`cloudpanel-nginx-explorers.conf.example`](cloudpanel-nginx-explorers.conf.example) jika perlu WebSocket / long timeout untuk Realtime (biasanya cukup default Upgrade headers CloudPanel)

## Catatan

- Port **8090** dipilih agar tidak bentrok dengan Tanya (`8088`) dan nginx CloudPanel (`8080`).
- Multiplayer memakai relay sendiri jika `VITE_REALTIME_URL` diisi saat build.
- NPC AI (Lovable) opsional lewat `LOVABLE_API_KEY`.

## Local hot-reload

```bash
docker compose -f docker-compose.yml -f docker-compose.dev.yml up --build
# http://localhost:8080
```
