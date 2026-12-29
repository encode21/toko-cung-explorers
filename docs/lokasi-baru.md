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

## Bioskop Cung, Cung Arcade, dan Cung Bowling

Ketiganya memakai koordinat Jakarta yang sudah tersimpan di lokasi server `city`. Saat masuk atau melanjutkan permainan, [pemilih lokasi](../src/game/engine/use-scene-travel.ts) memeriksa posisi tujuan lewat [hallAt](../src/game/entertainment/layout.ts). Di luar gedung cukup muat fasad dan penghalang gedung. Di dalam, muat hanya ruangan tujuan selama layar perpindahan tampil. Jika posisi lama terhalang perabot, gunakan `roomSpawn`. Saat keluar atau jika pemuatan gagal, gunakan `cityReturn` di trotoar. Jaga kedua titik di luar jangkauan lingkaran agar pemain tidak langsung berpindah kembali.

## Perilaku saat masuk kembali

Server memakai posisi terakhir yang berhasil disimpan. Menutup aplikasi sebelum sinkronisasi berikutnya bisa membuat posisi bergeser beberapa langkah. Saat ini `world.resume_home_after_minutes` di `config/world.php` bernilai 240. Setelah melewati batas itu, pemain kembali ke rumah sesuai aturan server. Kunjungan khusus mengikuti aturan masing-masing.

Saat pindah kanal biasa, pertahankan posisi aktif. Saat logout, bersihkan tujuan teleportasi dan status pemulihan agar akun berikutnya tidak memakai posisi pemain sebelumnya.

## Pemeriksaan sebelum rilis

- Masuk ke area lalu keluar dan masuk lagi dengan akun yang sama, termasuk dari perangkat kedua. Cek koordinat setelah berjalan dan setelah berpindah lantai.
- Uji area batas, lokasi yang tidak valid, air, kendaraan, dan perpindahan saat aset masih dimuat.
- Coba pindah kanal, berganti akun, dan masuk lagi sesudah batas waktu. Pastikan data antar-akun tetap terpisah.
- Jalankan `node --import tsx --test tests/resume.test.mjs tests/server-load.test.mjs` dan tes lokasi di proyek game. Jalankan `php artisan test --filter=WorldIntegrationTest` di layanan `toko-cung` dengan basis data pengujian.
- Periksa kontrol dan kamera dengan [panduan landscape](tampilan-landscape.md).
