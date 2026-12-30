# Realtime relay (pengganti Supabase Realtime)

Multiplayer World (posisi pemain, presence, chat, traffic, mission, event) sekarang bisa
lewat relay WebSocket sendiri: `relay/server.mjs` (Node + `ws`). Supabase tetap jadi
cadangan selama `VITE_REALTIME_URL` kosong.

## Kenapa
Supabase Realtime menghitung kuota pesan per detik dari pesan yang **diterima** setiap
pemain. Posisi (8×/detik per pemain) plus traffic host (sampai 25×/detik) melampaui kuota
saat room ramai, lalu channel ditutup dan muncul banner "Koneksi multiplayer terputus".
Relay sendiri tidak punya kuota; batasnya hanya CPU/bandwidth VPS (±150 KB/detik untuk
10 pemain).

## Cara kerja
- Laravel tetap menandatangani token lease HS256 (`WorldChannels::signRealtimeToken`,
  berlaku 90 detik, diperpanjang tiap 25 detik). Relay memverifikasinya dengan secret yang
  sama: `WORLD_REALTIME_JWT_SECRET`.
- Client membuka `wss://<host>/realtime/ws` dan mengirim `join` berisi topic
  `world:<channel>`, presence key, dan token di pesan pertama. Token tidak ada di URL.
  Topic harus sama dengan klaim `world_channel`.
- `bc` diteruskan ke pemain lain di room (bukan ke pengirim). `track` memperbarui
  presence, dan seluruh state presence dikirim ke room setiap kali berubah.
- Identitas selalu diambil dari token, bukan dari pesan: presence key dan pengirim
  (`id`/`from`/`host`/`driver`/`peer`) diisi `connection_id`, `userId` diisi `sub`, dan nama
  chat diisi klaim `name`. Nama berbau GM/admin/Toko Cung diganti "Pemain".
- `auth` memperpanjang token. Token baru harus untuk room dan `connection_id` yang sama.
  Kalau token lewat `exp`, socket ditutup (kode 4002), lalu room-recovery di client
  menyambung ulang.
- Rate limit 50 pesan/detik per koneksi (burst 100). Kelebihannya dibuang tanpa
  memutus koneksi. Payload maksimal 32 KB.
- `POST /realtime/v1/api/broadcast` meniru endpoint Supabase, jadi GM chat dari
  `/world-admin/players` (`WorldChannels::sendGmChat`) tidak perlu diubah. Token pemain
  (punya `connection_id`) ditolak 403.
- `GET /health` (atau `/realtime/health` lewat nginx) untuk healthcheck.
- Client: `src/net/relay.ts` (`RelayChannel`) meniru API channel Supabase yang dipakai.
  `src/net/realtime.ts` memilih relay kalau `VITE_REALTIME_URL` diisi.

## Rollout
1. Di `.env` VPS Explorers, isi `WORLD_REALTIME_JWT_SECRET` dengan nilai yang **sama** dengan Laravel.
   Atur `VITE_REALTIME_URL=wss://world.tokocung.com/realtime/ws` di variabel GitHub Actions sebelum [build dan deploy](deploy-explorers.md).
2. Tambahkan `location /realtime/` dari `docs/cloudpanel-nginx-explorers.conf.example` ke
   vhost CloudPanel, lalu reload nginx.
3. Setelah build sukses, jalankan `docker compose up -d --pull always --no-build --wait web realtime`.
   Cek: `curl -s http://127.0.0.1:8091/health` dan
   `curl -s https://world.tokocung.com/realtime/health` (melalui nginx).
4. Laravel `.env`: `WORLD_REALTIME_URL=https://world.tokocung.com` (relay melayani
   `/realtime/v1/api/broadcast`). `WORLD_REALTIME_KEY` boleh tetap terisi, karena relay
   mengabaikan header `apikey`. Lalu `php artisan config:cache`.
5. Uji dengan 2 perangkat di channel yang sama: saling terlihat bergerak, chat, traffic
   sinkron, dan "Sapa" GM dari `/world-admin/players` muncul.

Untuk kembali ke Supabase, hapus variabel Actions `VITE_REALTIME_URL`, jalankan workflow dan perbarui `web`, lalu kembalikan
`WORLD_REALTIME_URL` ke URL Supabase.

## Verifikasi
- `npm run test:relay`: verifikasi token (valid, kedaluwarsa, signature palsu), isolasi
  room, broadcast tidak memantul ke pengirim, presence join/leave, kick saat token
  kedaluwarsa vs tetap tersambung setelah perpanjangan, rate limit, dan endpoint GM chat.
- Satu proses relay menyimpan room di memori. Untuk lebih dari satu instance perlu pub/sub
  (mis. Redis); belum diperlukan untuk satu VPS.

## Kunjungan dan pertandingan World

1. Rilis backend `toko-cung` dan jalankan migrasi `2026_12_16_150000_create_world_venue_visits` dan `2026_12_16_160000_create_world_vehicle_condition`. Pastikan POST `/api/world/venues` aktif dan token channel berisi klaim `visit` setelah membeli tiket.
2. Rilis `relay/server.mjs`, `relay/sports.mjs`, dan `relay/basketball.mjs` bersama klien yang mendukung Basket 3 lawan 3. Relay memisahkan pertandingan menurut channel, lokasi dan nomor lapangan. Simulasi berjalan 30 kali per detik dan mengirim keadaan 15 kali per detik. Restart proses menghapus pertandingan yang sedang berjalan. Saat pemain putus sambungan, bot mengambil alih dan ruang kosong ditutup.
3. Build dan rilis web dengan `VITE_REALTIME_URL` mengarah ke relay. Mode bot juga memakai simulasi relay. Saat relay tidak tersambung, pembelian tiket olahraga diblokir. Tiket berlaku sampai keluar atau ganti channel. Pemain dapat memulihkan kunjungan di channel yang sama selama lima menit sejak perpanjangan terakhir.

Jalankan `npm run test:relay` untuk menguji socket, akses bertiket, kapasitas tim dan aturan pertandingan. Jalankan `node scripts/check-venues-browser.mjs` untuk memeriksa gerbang, tampilan dan kontrol permainan di Chromium lokal.

Jika chat tersambung tetapi lapangan terus menunggu, periksa `curl -fsS http://127.0.0.1:8091/health`. Relay yang mendukung pertandingan mengembalikan `"sports":true`. Untuk memperbarui relay saja, jalankan `docker compose up -d --pull always --no-build --wait realtime` saat tidak ada pertandingan aktif. Sambungan pemain akan dibuka ulang. Tombol **Coba lagi** memperbarui sesi kunjungan tanpa membeli tiket kedua.

## Battle Arena Cawang dan Gua Kaldera

Gua Kaldera menyimpan pencapaian di SQLite pada satu layanan relay Node 22.13 atau lebih baru. Docker Compose memasang volume `kaldera` di `/app/kaldera` dan mengatur `KALDERA_DB=/app/kaldera/records.sqlite`. Di luar Compose, lokasi bawaan adalah `~/.kaldera.sqlite`. Pertahankan volume ketika mengganti kontainer dan sertakan basis data dalam cadangan. Rilis web dan relay bersamaan agar pilihan kesulitan, Ultimate dan hadiah terbaca di kedua sisi.

Dungeon menampung satu hingga lima pemain. Setelah empat tahap utama, hanya ketua tim pemenang yang dapat mengirim `challenge` untuk menghadapi Resi Embun lalu Batara Gerhana. Dua tantangan ini memakai arena singgasana dan catatan tahap kelima serta keenam. Relay menahan gerakan, serangan dan kerusakan monster sampai hitungan `rise` selesai.

Relay mencatat waktu terbaik per akun, kesulitan dan tahap saat semua musuh arena tahap itu kalah. Pemain yang masih menunggu atau sedang terputus tidak memperoleh hadiah tahap tersebut. Papan peringkat lintas channel menjumlahkan 100 × nomor tahap × pengali kesulitan (1, 2, 3), lalu membandingkan total waktu terbaik. Tingkat pedang di World mengikuti tahap tertinggi. Hanya relay yang memberi nilai `kalderaTier` di presence.

Tabel `fights` menyimpan 20 hasil tahap terbaru per akun. Nilai `hp` nol berarti menang, angka positif menunjukkan sisa persen HP bos tantangan, dan −1 berarti kalah di empat tahap utama. Tabel `kaldera_attempts` menghitung percobaan per akun, tahap dan kesulitan, termasuk setelah riwayat dipangkas. Saat pertama kali dijalankan, penghitung memakai catatan yang masih tersedia di `fights`. Pasang pembaruan relay bersama klien.

Selama kunjungan arena aktif, relay menandai pemain dengan `inArena` di daftar pemain online, menghapus posisi dunia dan menghentikan siaran `state` pemain itu. Klien melepas avatar dan penanda peta di luar arena. Saat keluar, posisi dunia muncul lagi dari pembaruan pemain berikutnya. Rilis relay dan web bersama agar pemain di luar menerima perubahan ini.

Laravel mengesahkan pintu melalui `POST /api/world/venues` lalu memasukkan `visit.venue` bernilai `gun` atau `sword`, `visitId` dan `courts: 0` ke lease World. Biaya keduanya nol. Pintu Sword memerlukan kunjungan Bromo aktif di channel yang sama. Gunakan tabel kunjungan yang sudah ada. Tidak ada migrasi baru.

Relay mengelompokkan ruang berdasarkan channel dan arena. Klien mengirim perintah `arena` dan menerima `arena_state` hanya dari relay. Simulasi berjalan 30 kali per detik, snapshot pertandingan 15 kali per detik, dan klien mengirim input berkala 20 kali per detik. Tombol aksi juga bisa memicu kiriman langsung dengan jeda minimum 25 milidetik antarkiriman. Arena memprediksi gerakan lokal sementara menunggu konfirmasi input dari relay. Di Markas Cawang, snapshot memuat `ack` (input terakhir) dan `held` (jumlah langkah relay yang memakai input itu). Klien mulai dari posisi snapshot lalu memutar ulang frame yang belum disimulasikan relay lewat `src/game/arena/prediction.ts`. Rilis relay dan web dari commit yang sama karena aturan gerak dipakai keduanya. Skor, HP, jurus, proyektil dan gerakan dihitung di relay. Pemulihan slot memerlukan akun, channel, arena, dan ID kunjungan yang sama dalam 30 detik. Status pertandingan hanya hidup di proses relay. Pastikan semua pemain satu channel diarahkan ke proses yang sama.

Aturan mode FPS juga ada di relay. Capture Point memakai tiga titik di garis tengah peta. Satu pemain mengisi titik netral sampai 100% dalam 6 detik, dan tiap titik milik tim memberi 0,4 poin per detik. Mode `bomb` memakai titik kiri dan kanan sebagai lokasi A dan B, dengan waktu ronde 90 detik. Angka bom dan granat ada di `bombTimes` dan `grenade` dalam `relay/arena-world.mjs`, sedangkan level bot ada di `skill` dalam `relay/bots.mjs`. Rilis web dan relay harus dari commit yang sama karena bentuk snapshot berubah.

Granat dan bom asap memakai aksi `nade` dan `smoke`. Aksi itu mengambil granat ke tangan (`hold` 1 atau 2, dengan sisa waktu `draw`), lalu menahan `fire` mengisi `charge` hingga 1,2 detik di relay. Tombol yang dilepas mengirim `press.lob` untuk memulai `throw`. Ketukan singkat melempar dekat, dengan laju awal 6 m/s yang meningkat hingga 19 m/s saat tenaga penuh. Input kedaluwarsa tanpa aksi pelepasan mengosongkan tenaga. Ganti senjata, isi ulang, atau aksi yang sama membatalkan persiapan sebelum melepas tombol. Bot tetap memakai lemparan penuh. Asap yang terbuka ada di `smokes` pada snapshot dan dikosongkan tiap ronde. Bot tidak melihat menembus asap (`smoked`). Angkanya ada di `grenade`, `smoke` dan `toss` dalam `relay/arena-world.mjs`. Ronde pertama FPS menunggu 5 detik supaya layar pembuka map selesai sebelum pemain bisa bergerak.

Ledakan granat melukai semua orang dalam radius, termasuk teman dan pelemparnya. Tumbang karena teman atau diri sendiri tidak memberi eliminasi, badge, atau damage, dan poin Deathmatch masuk ke tim lawan. Pisau (`hold` 3, aksi `knife`) memakai waktu ayun `toss` dan tetap di tangan sampai pemain memilih yang lain. Angkanya ada di `knife`, dan damage-nya tercatat sebagai senjata 7. Aksi `one` dan `two` memilih senjata utama atau pistol secara langsung, sedangkan `swap` menukar keduanya untuk tombol di HP.

Perintah `create` untuk FPS membawa `seats`, jumlah pemain per tim dari 1 sampai 5 (bawaan 5). Ukuran ini tetap selama ruang terbuka, ditambah dua tempat penonton. Pemain yang masuk ke tim penuh mengambil tempat bot. Ketua mengirim `invite` ke pemain mana pun di channel yang sama. Pemain di luar Cawang menerima event `arena_invite` berisi nama ketua, sekali per ruang. Relay menolak event itu dari klien.

Perintah `chat` membawa `text` (maksimal 120 karakter) dan `team`. Relay mengirim event `arena_chat` hanya ke orang di ruang yang sama, dengan nama dari sesi. Saat bertanding, `team: true` hanya sampai ke tim sendiri, dan penonton hanya bisa chat dengan sesama penonton. Batasnya satu pesan per 1,5 detik setelah beberapa pesan beruntun. Pesan tidak disimpan.

Ketua ruang FPS memilih map dengan perintah `field`. Daftarnya ada di `gunMaps` dan data tabrakannya di `fields`, keduanya dalam `relay/arena-maps.mjs`. Untuk map selain `cawang`, snapshot hanya membawa nama `field` tanpa `map`, lalu klien mengisi `map` dari modul yang sama. Di map itu jet, kait dan pantulan dinding mati, sedangkan `lean` (-1 sampai 1) aktif. Input juga membawa `crouch`. Bot mencari jalan lewat `relay/routes.mjs`. Setelah mengubah `fields`, jalankan ulang `art/arena/fields.py` supaya model GLB sama dengan tabrakannya.

Kostum Gun hanya berlaku selama kunjungan di Cawang. Perintah `outfit` menerima `step` bernilai 1 atau -1 saat memilih perlengkapan di lobi. Relay menyimpan urutan ketukan, mengirim pilihan ke semua peserta dan mempertahankannya saat pemain hidup kembali. Snapshot memuat `ads` untuk posisi bidik, `crouch` untuk tinggi pandangan, dan `fired` untuk jumlah tembakan sejak pemain hidup kembali. Satu tembakan shotgun menambah hitungan sekali. Model `gun-0` hingga `gun-4` memakai bagian `Magazine` dan model `outfit-0` hingga `outfit-4` memakai `FieldCuff` untuk detail lengan di kamera FPS.

1. Rilis Laravel dengan dukungan kedua gerbang, kemudian relay beserta semua modul dalam direktori `relay/`, lalu web dengan `VITE_REALTIME_URL`. Pastikan `public/assets/arena/` terlayani bersama web.
2. Jalankan `npm run test:relay`, `node --import tsx --test tests/room-recovery.test.mjs tests/travel-loader.test.mjs tests/bromo-resume.test.mjs tests/venues.test.mjs` dan `node scripts/check-arena-browser.mjs`. Pratinjau lokal masuk ke `/tmp/arena-qa` atau direktori `ARENA_OUTPUT`. Uji browser memakai relay lokal dan klaim uji. Untuk membandingkan tampilan, adegan tiap tahap dungeon juga ditampilkan dari snapshot simulasi yang dibekukan.
3. Di staging, pakai dua akun World untuk masuk dari Markas Cawang, selesaikan pertandingan, ulangi dari Gua Kaldera untuk duel dan dungeon, putuskan koneksi satu klien, lalu periksa titik pulang serta saldo. Ulangi pada HP fisik dalam landscape dan ukur memori setelah tiga kunjungan.
4. Jika perlu pemulihan, hentikan pembuatan kunjungan arena baru di backend sambil mempertahankan keluar dan perpanjangan kunjungan. Tunggu ruang aktif selesai, kembalikan versi web dan relay yang cocok, lalu tutup sisa kunjungan arena sebelum menurunkan versi Laravel. Restart relay mengakhiri pertandingan tanpa menentukan pemenang.

Model pedang dan senjata api dibuat khusus untuk World. Buto Ijo, Raksasa Kaldera, Resi Embun dan Batara Gerhana dibuat di Blender melalui `art/arena/giants.py`. Genderuwo diolah dari `art/arena/genderuwo.glb` karya alterego.visual ([sumber dan lisensi CC BY 4.0](../public/assets/arena/LICENSE.md)). Bangun ulang dengan `sh art/arena/build.sh` dan arahkan `BLENDER` ke executable Blender bila diperlukan. Tekstur batu memakai kembali [Rock Face 03 berlisensi CC0](../public/assets/mountain/LICENSE.md).
