# Dunia Bromo

## Perjalanan

Pilih Bromo di Peta Dunia lalu pilih **Arah ke gerbang**. Masuk dari jalur kiri Gerbang Tol Cawang di ujung Jl. MT Haryono dengan mobil pribadi. Pemain tanpa mobil bisa menerima ajakan penumpang. Gerbang tidak menarik tarif. Jalur sebaliknya di ujung tol mengantar rombongan kembali ke Jakarta.

Dari titik masuk ada 1.040 m tol menuju Pakis dan sekitar 5,67 km jalan pegunungan lewat Tumpang dan Ngadas. Waktu berkendara bergantung pada kendaraan dan kecepatan pemain. Ford F-150 Raptor pribadi (\`cung-raptor\`) dapat melanjutkan dari Jemplang ke Lautan Pasir dan Penanjakan tanpa sewa. Kapasitas tetap empat orang termasuk pemilik yang menyetir. Setelah berjalan kaki, pilih **Ke Raptor** untuk kembali ke mobil.

Mobil lain parkir di Pos Jemplang. Untuk menyewa jip, turun lalu undang maksimal lima teman di pos. Setiap teman menyetujui bagiannya, termasuk Rp0 bila ditraktir. Sopir memeriksa daftar dan mengonfirmasi sisa Rp150.000 dikurangi kontribusi. Biaya dipotong bersama dari Kas usaha masing-masing, atau Tabungan bagi pemain tanpa warung. Satu sewa berlaku untuk satu rombongan dan satu channel.

Sopir menaiki jip lebih dulu lalu mengajak penumpang. Jalur pasir melewati savana, Bukit Teletubbies dan Pasir Berbisik. Dari parkiran kawah, jalur jalan kaki melewati Pura Luhur Poten. Jalan lain naik ke Penanjakan. Turun di puncak dan pilih **Lihat panorama**. Waktu mengikuti Jakarta. **Ke jip** mengembalikan pemain yang berjalan kaki ke dekat kendaraan. Parkir dan kosongkan jip di Jemplang untuk mengakhiri sewa. Jika sopir terputus, anggota yang tersisa bisa mengambil alih setelah 120 detik tanpa membayar lagi. Saat seluruh rombongan tidak aktif selama 120 detik, sewa dibersihkan saat aktivitas channel berikutnya.

## Pratinjau dalam game

[Gerbang Pakis](qa/bromo/pakis.png) · [Peta](qa/bromo/map.png) · [Patungan](qa/bromo/patungan.png) · [Jip di Lautan Pasir](qa/bromo/sand.png) · [Ford F-150 Raptor](qa/bromo/raptor.png) · [Penanjakan pukul 05.55](qa/bromo/sunrise.png)

## Data dan aset

Medan memakai [Copernicus GLO-30](../public/assets/bromo/LICENSE.md), diproyeksikan ke UTM 49S dengan titik 112.95319° BT, 7.94296° LS di X −5400, Z −5400. Satu unit setara satu meter. Ketinggian Y memakai offset −1.500 m. Resolusi sumber sekitar 30 m, diinterpolasi ke grid 10 m. Peta kaldera mempertahankan skala ini, sedangkan akses Malang dipadatkan. Garis jalan dibuat manual dan permukaan jalan, tangga serta area parkir disesuaikan agar dapat dimainkan. Peta ini tidak untuk navigasi lapangan.

Untuk membuat ulang medan, siapkan direktori kerja terpisah berisi empat GeoTIFF dari arsip Copernicus di AWS. Gunakan Python dengan numpy, rasterio, scipy dan pyproj.

```sh
work=$(mktemp -d)
for tile in S08_00_E112 S08_00_E113 S09_00_E112 S09_00_E113; do
  key="Copernicus_DSM_COG_10_${tile}_00_DEM"
  curl -fL "https://copernicus-dem-30m.s3.amazonaws.com/$key/$key.tif" -o "$work/$tile.tif"
done
python3 art/world/bromo_dem.py "$work"
echo "$work"
```

Jalankan di scene Blender kosong lewat Blender MCP. Sesuaikan kedua jalur absolut. Skrip menulis salinan Blender beserta ekspor ke direktori kerja.

```python
from pathlib import Path
import runpy
build = runpy.run_path("/path/to/toko-cung-explorers/art/world/bromo.py")["build"]
build(Path("/path/to/work"))
```

```sh
cp "$work/Bromo.blend" art/world/
cp "$work/roads.json" src/game/bromo/
cp "$work/height.bin" "$work/relief.webp" public/assets/bromo/
for asset in hardtop wheel poten lodge horizon-0 horizon-1; do
  node_modules/.bin/gltf-transform meshopt "$work/$asset.glb" "public/assets/bromo/$asset.glb" --level high --quantize-position 16
done
```

Blender mengekspor tinggi mesh sebagai 901 × 1.351 nilai uint16 little-endian dengan satuan 2 cm. Patch terdekat memakai segitiga yang sama untuk visual, Rapier dan pijakan ban. Aset Gunung Cung dipakai untuk pepohonan, batu, tekstur dan lentera.

## Rilis dan pengujian

Di backend `toko-cung`, jalankan migrasi `2026_12_25_100000_create_world_bromo_trips.php` sebelum mengaktifkan kode channel, mobilitas, dan `POST /api/world/bromo`. Rilis frontend setelah backend. Jangan menghapus tabel ketika masih ada sewa aktif.

```sh
node --import tsx --test tests/bromo.test.mjs tests/resume.test.mjs tests/vehicle-scene-handoff.test.mjs
WORLD_QA_BACKEND="$PWD/../toko-cung" QA_OUTPUT=/tmp/bromo-browser node scripts/check-gang-drive-browser.mjs --bromo
WORLD_QA_BACKEND="$PWD/../toko-cung" QA_OUTPUT=/tmp/bromo-ford node scripts/check-gang-drive-browser.mjs --bromo --raptor
(cd ../toko-cung && vendor/bin/phpunit --filter WorldMobilityTest tests/Feature/WorldMobilityTest.php)
```

Skenario dua pemain menggunakan database SQLite sementara. Ada lompatan posisi untuk mempersingkat pengujian jalan pegunungan, area wisata dan jalur pulang. Pengujian geometri memeriksa ketinggian, kemiringan dan lebar kendaraan sepanjang setiap rute. Simulasi 30 langkah per detik memakai kemudi dan akselerasi game. Dengan target 80 km/jam untuk MPV dan 54 km/jam untuk jip, durasinya sekitar 256 detik dari Pakis ke Jemplang, 775 detik dari pos ke parkiran kawah dan 413 detik dari parkiran ke Penanjakan.
