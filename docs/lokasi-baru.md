# Lokasi baru dan posisi terakhir pemain

Setiap lokasi baru harus menyimpan posisi terakhir **per akun**. Saat pemain masuk lagi, pulihkan lokasi yang bisa dimasuki dengan aman. Untuk kunjungan yang membutuhkan tiket, sewa, atau izin, periksa kembali hak masuk di server sebelum memulihkan posisi.

Contoh penerapan ada di [Kepulauan Seribu](kepulauan-seribu.md).

## Saat menambahkan lokasi

1. Tetapkan ID, batas koordinat dunia, tinggi tanah, lantai dan permukaan air, titik kedatangan, jalur pulang, serta titik aman cadangan. Pakai model koordinat yang sama untuk peta, interaksi, tabrakan dan pemulihan posisi.
2. Daftarkan area di pemilih lokasi game dan di `WorldGame::scene` pada layanan `toko-cung`. Untuk area bebas yang bisa dibangun dari koordinat, tambahkan ID di `WorldGame::resume` dan tipe `ChannelLease.resume.scene` di [contracts.ts](../src/services/world/contracts.ts). Untuk lokasi yang membutuhkan izin, gunakan alur kunjungan atau checkpoint dari server.
3. Kirim posisi avatar yang sudah ditempatkan melalui [GameCoreRuntime](../src/game/core/GameCoreRuntime.tsx). Tunggu sampai pemain aktif dan teleportasi selesai. [Jadwal pengiriman](../src/game/core/pose-schedule.ts) memprioritaskan kedatangan dan membatasi frekuensi pembaruan. Perintah `pose` yang diterima server memperbarui `world_player_presence.position` dan `updated_at` berdasarkan `user_id`.
4. Tambahkan penanganan di [applyResume](../src/game/player/resume.ts). Validasi tiga angka posisi, batas peta, ketinggian, dan ruang bagi karakter. Pakai koordinat pusat kapsul pemain. Selesaikan pemuatan area sebelum menempatkan pemain. Jangan menimpa spawn prolog, dungeon, atau kunjungan aktif yang diatur server.
5. Pilih posisi aman terdekat saat titik terakhir berada di kendaraan, kursi, air, atau benda yang dapat berpindah. Hindari mengambil alih kursi atau memulihkan sewa yang sudah berakhir. Alihkan koordinat rusak ke titik cadangan lokasi.
6. Tambahkan catatan lokasi, tes, dan [catatan rilis](catatan-rilis.md). Jalankan perubahan server dan game bersama saat rilis. Pastikan pemain versi lama tetap mendapat titik masuk yang aman.
7. Untuk bangunan dengan lingkaran kuning, ikuti [standar pintu otomatis](../style-game.md#pintu-bangunan-dan-lingkaran-kuning). Uji langkah menuju ambang tanpa menekan tombol aksi di desktop dan perangkat sentuh. Pastikan posisi pulang dan posisi yang dipulihkan tidak memicu masuk ulang.

## Touring Jakarta–Malang

Jalan dari Cilandak, Puncak, Ciwidey dan Situ Patenggang, cabang Batu serta pantai selatan dan Kota Malang memakai lingkungan luar Jakarta. Ruas Puncak menuju tenggara dan ruas Ciwidey–Situ menuju barat daya seperti arah aslinya. Relief dan kebun teh diproyeksikan bersama jalannya. Jalan Pakis ke timur tersambung di (8450, 7284), setara dengan (−8495, 2180) di Bromo. Perjalanan melalui simpang itu mempertahankan kendaraan, kamera dan kendali. Aturan Bromo berlaku setelah simpang.

Di Situ Patenggang, pemain yang terjun dari dermaga bisa berenang ke tepian dan naik lewat air dangkal. Jika jatuh menembus dasar danau, pemain kembali ke jalur kering di samping dermaga tengah (−1998, 276, 8354). Titik masuk ulang tetap mengikuti tempat istirahat terakhir.

Server menyimpan `world_player_presence.tour_stop` per penumpang aktif saat kendaraan melintas. Masuk lagi, termasuk keesokan hari, memakai `scene=touring` dengan koordinat bahu parkir dari [daftar tempat istirahat](../src/game/touring/model.ts). Klien hanya menerima titik yang dikenal. Cadangan sebelum pemberhentian pertama atau saat data rusak adalah GBK di (−388, 0,83, −282). Keluar ke Jakarta atau masuk Bromo mengakhiri penyimpanan touring. Kursi dan kendaraan lama tidak dipulihkan oleh penanda ini.

Jalankan migrasi `2027_01_21_100000_add_world_touring` dan pasang layanan server lebih dulu. Setelah mengubah garis jalan atau titik istirahat, jalankan `node --import tsx scripts/export-touring.mjs ../toko-cung/config/world-touring.json`. Periksa `tests/touring.test.mjs`, `tests/resume.test.mjs`, `WorldMobilityTest`, `WorldCommunityTest` dan `WorldIntegrationTest`. Sumber geografis dan lisensi ada di [kredit touring](../public/assets/touring/LICENSE.md).

## Bioskop Cung, Cung Arcade, dan Cung Bowling

Ketiganya memakai koordinat Jakarta yang sudah tersimpan di lokasi server `city`. Saat masuk atau melanjutkan permainan, [pemilih lokasi](../src/game/engine/use-scene-travel.ts) memeriksa posisi tujuan lewat [hallAt](../src/game/entertainment/layout.ts). Di luar gedung cukup muat fasad dan penghalang gedung. Di dalam, muat hanya ruangan tujuan selama layar perpindahan tampil. Jika posisi lama terhalang perabot, gunakan `roomSpawn`. Saat keluar atau jika pemuatan gagal, gunakan `cityReturn` di trotoar. Jaga kedua titik di luar jangkauan lingkaran agar pemain tidak langsung berpindah kembali.

## Cung Pet House

Lokasi bebas `pets` memakai bekas Kopi Tetangga di sebelah Toko Cung. Lingkaran masuk ada di (-23,15 / 0,895 / 6,885). Pintu geser terbuka saat pemain mendekat. Berjalan kaki ke lingkaran kuning untuk melewati pintu secara otomatis, baik di desktop maupun perangkat sentuh. Atrium satu lantai berpusat di (4600 / 0 / 4600) dengan radius dinding 17,6 m dan plafon 9,2 m. Pemain kembali lewat pintu selatan. Server menyimpan posisi per akun melalui pose biasa. Klien memulihkan posisi berjalan di lantai yang aman. Titik di dalam pajangan, di udara, atau di luar ruangan kembali ke (4600 / 0,83 / 4611,65). Jalankan pembaruan layanan lebih dulu agar posisi, pembelian pet, dan makanan di area yang diperluas dikenali hingga radius 19 m.

Rilis layanan dengan migrasi `2027_01_16_100000_expand_world_pet_collection` sebelum klien. Harga dan kepemilikan berasal dari layanan. Oyen memakai ID lama dan tetap tersedia lewat sistem adopsi.

Atrium memuat pajangan dan model hanya saat pemain masuk. Gunakan `zones`, `eggX`, dan `retailDisplays` di `src/game/pets/layout.ts` untuk menyelaraskan posisi model, interaksi dan lorong. Setiap telur membuka jenis pet yang sesuai. Lima habitat dan toko berbagi enam sisi atrium. Sisi ketujuh untuk pintu geser menuju kota, dengan lingkaran keluar di (4600 / 0,83 / 4614,6) dan ambang di (4600 / 0,83 / 4616,5). Pemain yang keluar di lorong aman depan dua rak bisa kembali ke posisi belanja terakhir. Rak di sebelah kanan pintu membuka Makanan atau Perabot, sedangkan meja Mira membuka katalog. Lingkaran keluar tetap bebas dari aksi belanja.

Jalankan migrasi layanan `2027_01_18_100000_create_world_pet_food_purchases.php` sesudah migrasi koleksi dan sebelum merilis klien toko. Aksi `pets.buyFood` memeriksa lokasi, akun, harga satuan dan jumlah 1–99. Ulangi permintaan yang terputus dengan `requestId` yang sama. Jika `foodStock` belum tersedia, pembelian makanan dinonaktifkan. Semua pet peliharaan memakai stok bersama. Saat `useStock` aktif dan stok sudah habis di perangkat lain, muat ulang tanpa mendebit uang. Saat stok terlihat kosong, pemain tetap bisa membayar satu porsi seperti biasa. Adopsi Oyen tidak berubah.

Perabot memakai katalog harga dan aksi `home.buy` yang sama dengan Atur rumah. Pembelian menambah inventori tanpa mengubah penempatan di rumah. Cek posisi interaksi dan geometri dengan `node --import tsx --test tests/pet-house.test.mjs`.

## Perilaku saat masuk kembali

Server memakai posisi terakhir yang berhasil disimpan. Menutup aplikasi sebelum sinkronisasi berikutnya bisa membuat posisi bergeser beberapa langkah. Saat ini `world.resume_home_after_minutes` di `config/world.php` bernilai 240. Setelah melewati batas itu, pemain kembali ke rumah sesuai aturan server. Kunjungan khusus mengikuti aturan masing-masing.

Saat pindah kanal biasa, pertahankan posisi aktif. Saat logout, bersihkan tujuan teleportasi dan status pemulihan agar akun berikutnya tidak memakai posisi pemain sebelumnya.

## Pemeriksaan sebelum rilis

- Masuk ke area lalu keluar dan masuk lagi dengan akun yang sama, termasuk dari perangkat kedua. Cek koordinat setelah berjalan dan setelah berpindah lantai.
- Uji area batas, lokasi yang tidak valid, air, kendaraan, dan perpindahan saat aset masih dimuat.
- Coba pindah kanal, berganti akun, dan masuk lagi sesudah batas waktu. Pastikan data antar-akun tetap terpisah.
- Jalankan `node --import tsx --test tests/resume.test.mjs tests/server-load.test.mjs` dan tes lokasi di proyek game. Jalankan `php artisan test --filter=WorldIntegrationTest` di layanan `toko-cung` dengan basis data pengujian.
- Periksa kontrol dan kamera dengan [panduan landscape](tampilan-landscape.md).
