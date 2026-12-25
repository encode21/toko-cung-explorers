# Tampilan Toko Cung World

**Game wajib dimainkan dalam orientasi landscape (mendatar).** Saat membuat atau mengubah tampilan, cukup gunakan landscape untuk desain, pratinjau, pengujian visual, dan tangkapan layar. Tidak perlu membuat versi portrait, mengecek tata letak portrait, atau mengambil tangkapan layar portrait.

Aturan ini berlaku untuk HUD, menu, panel, dialog, kontrol sentuh, kamera, dunia 3D, dan minigame.

## Pemeriksaan tampilan

- Pilih ukuran landscape yang sesuai dengan perubahan. Contoh ukuran HP adalah 844 × 390 atau 855 × 401 piksel. Untuk tablet, gunakan misalnya 1024 × 768 piksel.
- Pastikan teks dan tombol berada di area aman layar, mudah dibaca, dan tidak saling menutupi. Untuk formulir, pastikan kolom aktif dan tombol aksi tetap terjangkau saat papan ketik terbuka.
- Untuk perubahan kamera atau HUD, pastikan pemain bisa melihat objek utama dan arah gerak tanpa terhalang kontrol.

`/world` yang dibuka saat HP tegak ditampilkan menyamping oleh [TurnedWorld](../src/ui/entry/TurnedWorld.tsx): game berjalan di iframe seukuran landscape, jadi media query, `vw`/`vh`, dan koordinat sentuh di dalamnya tetap landscape. Komponen game tidak perlu gaya portrait.

Saat HP ditegakkan di tengah permainan landscape, pertahankan petunjuk putar perangkat dari [LandscapeOrientationGuard](../src/ui/game-ui/LandscapeOrientationGuard.tsx) agar sesi permainan tetap tersambung. Pemeriksaan khusus portrait hanya diperlukan jika diminta secara eksplisit.

Ikuti [standar desain game](../style-game.md) untuk komponen, ukuran target sentuh, warna, dan tipografi.
