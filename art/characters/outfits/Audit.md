# Audit lengan dan T-Pose · 2 Januari 2027

[Standar dan daftar uji](../../../docs/standar-outfit-t-pose.md) · [Pola pria](hasil-t-pose/Cowok/) · [Pola wanita](hasil-t-pose/Cewek/) · [Alat Blender](../../../scripts/blender/Panduan.md)

![Polo dan hoodie pria sebelum dan sesudah](hasil-t-pose/Bahu-Cowok.png)
![Polo dan hoodie wanita sebelum dan sesudah](hasil-t-pose/Bahu-Cewek.png)

## Garis bahu setelah pengepasan

Pola badan turun ke luar, sedangkan tepi lengan naik dari lubang lengan ke bisep. Penghalusan lipatan di siku ikut mengubah siluet atas. Kerangka sudah lurus dalam T-Pose. Dua video menunjukkan penghalusan setempat di bahu serta penyuntingan proporsional searah normal permukaan. Langkah yang diambil di sini mempertahankan pose bind game.

- `collection-tops.ts` menyambungkan garis pundak dan tepi atas lengan dengan satu tinggi acuan. Kelonggaran ketiak diatur terpisah. Kerah dan garis tepi mengikuti sebagian pergeseran agar ujung lipatan tetap terbaca.
- `scripts/tailor-collections.py` membatasi lipatan di arah normal permukaan dan mengurangi pengaruhnya ke tepi siluet. Blender 5.3.1 menghasilkan ulang `collection-drape.json` yang identik per byte dengan data terpasang. `trial-outfit.ts` menyesuaikan pangkal baju ke sumbu lokal kedua rig tanpa mengangkat pundak dua kali.
- [Uji kontur](../../../tests/trial-sleeves.test.mjs) menghitung tinggi tepi segitiga setiap 2 mm setelah pose diterapkan. Selisih absolut diambil dari titik terendah sekitar sendi pundak ke puncak lengan atas. Tabel memakai nilai terbesar kedua sisi pada badan dewasa reguler, dibulatkan ke 0,1 mm.

| Pola | Pria, awal → akhir (mm) | Wanita, awal → akhir (mm) |
|---|---:|---:|
| Basic Casual | 34,8 → 1,4 | 30,2 → 0,2 |
| Toko Cung Starter | 31,1 → 1,3 | 30,2 → 1,0 |
| Midnight Comet | 31,0 → 0,0 | 27,0 → 0,3 |
| Mampang ’65 | 32,2 → 0,4 | 32,9 → 0,3 |
| Bromo Sunrise | 30,5 → 0,0 | 28,6 → 0,2 |

## Pemeriksaan 2 Januari

- Gelombang lengan panjang diukur sebagai total naik dan turun di luar kemiringan bersih hingga sebelum manset. Maksimum turun dari 11,3 ke 1,9 mm. Sampel sinar dari sumbu ke kain di dekat bukaan pada 40 kombinasi saat diam, berjalan dan berlari memberi jarak positif ke kulit, paling kecil 3,18 mm pada jaket pria kurus. Pemeriksaan ini terbatas pada sampel.
- Sebanyak 57 tes outfit dan 150 tes dalam rangkaian lebih luas lulus. Uji kerangka mencakup tangan turun, siku 90°, transisi berjalan dan berlari serta pergantian baju. Uji add-on Blender mencakup 40 panel, titik ujung, pengaruh lokal, transformasi, UV dan bobot.
- Dua puluh lembar T-Pose dibuat ulang. Sepuluh lembar dan sepuluh gambar toko berubah. Lima koleksi lain memakai potongan tersendiri dan seluruh lembar hasilnya identik. Pengujian render tambahan mencakup 80 kombinasi badan dan usia, juga berjalan, berlari, melompat, duduk, berkendara dan pose membawa benda.
- Model dewasa reguler dengan lima pola memakai jumlah segitiga dan panggilan gambar yang sama sebelum dan sesudah. Median pemasangan dari 100 sampel setelah pemanasan berubah dari 7,39 menjadi 7,25 ms pada mesin lokal. Chrome desktop 844 × 390 mencatat sekitar 60 callback animasi per detik pada dua preset lari, persentil ke-95 sebesar 16,7–16,8 ms dari 120 interval per preset. Belum ada pengukuran pada perangkat seluler fisik atau dunia ramai.

---

# Audit lengan dan T-Pose · 1 Januari 2027

[Standar dan daftar uji](../../../docs/standar-outfit-t-pose.md) · [Lembar pria](hasil-t-pose/Cowok/) · [Lembar wanita](hasil-t-pose/Cewek/)

![Bahu dan manset sebelum dan sesudah revisi](hasil-t-pose/Lengan.png)

Bandingkan [kaus pria](hasil-t-pose/Basic-Casual-Cowok.webp) dan [hoodie wanita](hasil-t-pose/Midnight-Comet-Cewek.webp) dari depan, serong, samping dan belakang. Baris atas adalah kondisi awal dan baris bawah hasil revisi. Pencahayaan dan kamera sama.

## Penyebab dan tindakan

- **Pola awal.** Lengan vertikal awal melebar lagi setelah puncak bahu dan mendekati manset. Generator Blender menambahkan kelonggaran radial lagi pada lengan dan memperbesar lipatan di siku. Adaptor pemasangan juga menggeser bagian atas lengan ke luar. Gejala terukur langsung pada titik kain sebelum pemberian material. Pada dua rig, sepuluh kasus ukuran untuk lima desain acuan gagal sebelum revisi.
- **Pola baru.** Penampang mengikuti bahu, siku dan pergelangan dalam T-Pose. Panjang, dua jari-jari, kampuh bawah dan penyempitan di pergelangan diatur terpisah. Blender menambahkan lipatan lokal. Satu konversi saat ganti pakaian memetakan penampang pada sumbu rig asli. Bagian tangan berpengaruh kecil pada tepi manset. Hasil hanya memakai satu mesh pakaian terpasang. Kerangka, bentuk badan dan klip animasi produksi tetap.
- **Detail.** Panel cetak pada ujung kaus dan kaus dalam rompi pria kini menghindari warna kulit di atlas. Dua garis polo, huruf C, bintang belakang, komet, angka 65, jam kiri, tudung, gantungan dan aksesori tetap pada model. Lebar hoodie dan varsity dibedakan dari kaus.
- **Koleksi lama.** Manset belang Gloomy berakhir sekitar 13–17 mm sebelum pusat pergelangan dalam T-Pose, sebelumnya melewati pusat itu 34–80 mm. Gelang Oasis dan Anak Hutan memiliki ruang tersendiri. Ujung rajut Awan tetap melebar secukupnya. Pada Senja, sembilan titik per sisi masih tertarik dada ketika lengan turun sehingga sampel meleset 24–27 mm. Sesudah koreksi, pengaruh dada dibatasi di sekitar ketiak dan sampel lolos batas gerak 10 mm.

## Ukuran pada model

Semua angka dalam mm untuk model dewasa reguler, memakai skala dunia game. Radius adalah jarak terjauh dari sumbu di pertengahan lengan atas. Selisih tepi mengukur seberapa miring bukaan lewat delapan sektor keliling. Angka mengambil sisi dengan nilai terbesar pada setiap karakter. Tepi pendek diukur di ujung lengan pendek, tepi panjang di ujung manset.

| Karakter dan pakaian | Radius awal | Radius akhir | Selisih awal | Selisih akhir |
|---|---:|---:|---:|---:|
| Pria · Basic Casual | 93,8 | 64,6 | 18,4 | 4,0 |
| Pria · Toko Cung Starter | 93,8 | 64,5 | 18,4 | 3,9 |
| Pria · Midnight Comet | 100,8 | 72,7 | 14,7 | 3,4 |
| Pria · Mampang ’65 | 95,6 | 68,6 | 14,0 | 3,2 |
| Pria · Bromo Sunrise | 93,8 | 64,6 | 18,4 | 4,0 |
| Wanita · Basic Casual | 88,3 | 58,9 | 20,2 | 0,1 |
| Wanita · Toko Cung Starter | 88,3 | 58,7 | 20,2 | 0,1 |
| Wanita · Midnight Comet | 96,0 | 66,5 | 6,2 | 1,8 |
| Wanita · Mampang ’65 | 91,0 | 62,6 | 5,9 | 1,7 |
| Wanita · Bromo Sunrise | 88,3 | 58,9 | 20,2 | 0,1 |

## Pengujian

| Pemeriksaan | Hasil |
|---|---|
| Blender 5.3.1 | Berhasil. Pembuatan ulang dari sumber menghasilkan data lipatan identik per byte. Berkas Blender memuat pola lima desain untuk kedua badan dan tekstur tertanam. |
| Pemeriksaan kerangka | Lulus. Kedua GLB produksi dimuat dengan pemuat game. Urutan joint, matriks bind invers, indeks, bobot dan kerangka pakaian diperiksa saat dipasang. |
| T-Pose → turun → T-Pose → siku 90° → T-Pose | Lulus pada 10 koleksi × 2 karakter. Ketinggian bahu, siku, dan pergelangan dalam toleransi 1 mm. Arah telapak diperiksa. Titik yang sama kembali dalam batas 0,001 mm. |
| Diam → jalan → lari → diam | Lulus pada 20 kombinasi. Setiap siklus diambil 32 sampel sesudah transisi 0,15 detik. Kedua arah ayunan diuji. |
| Kaus → varsity → kaus | Lulus pada kedua karakter saat diam dan berjalan. Posisi kembali dan kerangka tetap. |
| Bahu, ukuran badan dan umur | Profil bahu seluruh koleksi dicek pada empat bentuk tubuh. Ruang pas juga dicoba pada anak wanita kurus dan anak pria berotot. |
| Ruang di dekat bukaan | Pada 5 pola × 2 karakter × 4 bentuk tubuh, uji sinar dari sumbu pada sampel kulit yang tertutup menunjukkan jarak positif. Nilai terkecil sekitar 3,18 mm pada varsity pria kurus. Pemeriksaan ini memeriksa sampel perpotongan saat diam, jalan dan lari. Cakupan terbatas pada sampel tersebut. |
| Galeri dan katalog | Dua puluh PNG T-Pose 2752 × 1280. Tampak depan, serong, samping dan belakang di kamera tetap untuk tiap kondisi. Sebanyak 17 gambar produk diperbarui. Semua 90 pilihan galeri lokal dapat dibuka. |
| Uji otomatis | Hasil `npm run check:outfit` sebanyak 57 lulus. Rangkaian lebih luas mencakup 150 uji termasuk uji pakaian, profil, kulit, render, aset dan animasi. TypeScript, ESLint berkas yang disentuh dan pemeriksaan diff lulus. |

## Performa lokal

- Di Chrome untuk satu karakter dan pakaian di luar dunia ramai, jumlah penggambaran tetap 5 pada pria dan 8 pada wanita. Jumlah segitiga sama persis sebelum dan sesudah pada 20 kombinasi, dari 17.259 hingga 28.845 termasuk rambut dan badan. Beberapa set masih melampaui pedoman 25.000 segitiga untuk seluruh avatar. Tidak ada tambahan geometri per frame atau aset acuan yang dikirim ke pemain.
- Pengukuran CPU lokal untuk memasang lima desain setelah pemanasan, 100 pemasangan per versi, menghasilkan median sekitar 7,84 ms sebelum dan 7,81 ms sesudah. Angka serupa ini menunjukkan biaya pemasangan pada mesin uji. Angka dapat berubah sesuai beban mesin.
- Ruang pas di Chrome desktop dengan layar 844 × 390, 120 interval per preset saat lari, mencatat sekitar 60 callback animasi per detik. Persentil ke-95 sekitar 16,7 ms untuk kedua preset. Belum diuji di ponsel fisik atau di dunia multiplayer yang ramai.

## Lokasi perubahan

- Aturan permanen di `AGENTS.md` proyek game dan folder kerja. Templat serta daftar uji di `docs/standar-outfit-t-pose.md`. Referensi ada di `art/characters/outfits/acuan-t-pose/`. Panduan tampilan dan catatan pemain ada di `style-game.md` dan `docs/catatan-rilis.md`.
- Pola dan pemasangan di `src/game/avatar/` dalam `collection-pattern.ts`, `collection-tops.ts`, `collection-drape.json`, `trial-outfit.ts`, `senja-outfit.ts` dan `awan-outfit.ts`.
- Generator dan perintah di `scripts/tailor-collections.mjs`, `scripts/tailor-collections.py`, `scripts/render-collections.mjs`, `scripts/pack-collection-textures.mjs` dan `package.json`. Gambar toko di `public/assets/wardrobe/`.
- Pemeriksaan permanen di `tests/trial-sleeves.test.mjs`, `tests/collection-outfit.test.mjs`, `tests/fixtures/collections/{entry,pose}.mjs` dan `tests/fixtures/wardrobe-preview/{Stage.tsx,Studio.tsx,motions.ts}`.
