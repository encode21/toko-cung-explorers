# Dunia Bromo

## Perjalanan

Di Soekarno-Hatta, parkir di depan terminal. Pemain tetap bisa berjalan kaki ke landasan. Di konter keberangkatan, pemesan memilih tempat turun sebelum mengajak penumpang. Pilihan Malang mengantar rombongan ke terminal Abdulrachman Saleh di sisi barat jalan dekat GT Pakis. Dari sana pemain bisa memanggil kendaraan lalu melanjutkan lewat Tumpang dan Ngadas. Pilihan Bromo meneruskan perjalanan sampai Pos Jemplang. Tarif Rp500.000 per rombongan berisi satu sampai enam orang dipotong dari Kas usaha pemilik atau Tabungan jika belum punya warung.

Ketuk **Bayar tiket** saat peserta yang sudah setuju berada di konter. Pembayaran membuka garbarata A1. Setiap penumpang harus berjalan ke ujung garbarata dan mengetuk **Masuk pesawat** di pintu kiri. Posisi di bawah garbarata tidak berlaku. Sesudah sambutan pramugari, pemesan bisa memilih **Terbang**. Penumpang yang kembali ke garbarata harus masuk kabin lagi. Bila ada yang tertinggal, pemesan dapat menunggu atau memilih berangkat tanpa mereka. Tiket yang sudah lunas tetap berlaku di kanal yang sama sampai dipakai.

Jalankan migrasi Laravel `2026_12_30_100000_add_destination_to_world_charters` sebelum merilis backend dan klien. Perjalanan lama tetap menuju Jemplang. Server menyimpan tujuan saat carter dibuat, pembayaran saat check-in dan status naik setiap peserta. Hanya peserta yang naik dan masih di pintu pesawat yang mendapat posisi kedatangan. Daftar tujuan berasal dari `WorldBromo::ARRIVALS` dan labelnya ada di `charterStops`. Kedua pilihan masih memakai wilayah Malang–Bromo. Kota dengan wilayah sendiri perlu jalur muat dan pemulihan posisinya sendiri.

Pilih **Malang · Bromo** di Cawang. Setelah palang terbuka, mobil masuk ke terowongan dengan papan tujuan Malang. Saat pulang, ikuti ruas lurus setelah gerbang Pakis sampai terowongan bertanda Jakarta. Animasi mengikuti pemuatan lokasi untuk pengemudi dan penumpang. Saat pengurangan gerakan aktif, tampilan terowongan diam. Jalur Bandara dan tarif tol tetap.

Saat pembayaran, klien mulai menyiapkan aset Bromo. Objek sekitar Pakis dan wilayah pegunungan dimuat bertahap sepanjang rute. Server memeriksa lajur kedatangan Malang sebelum menempatkan mobil. Bila titik awal terisi, mobil berikutnya mendapat titik kosong berjarak minimal 8 m dari kendaraan sebelumnya. Pengemudi dan penumpang menunggu posisi yang sama sebelum bergerak.

Pilih Bromo di Peta Dunia lalu pilih **Arah ke gerbang**. Masuk dari jalur kiri Gerbang Tol Cawang di ujung Jl. MT Haryono dengan mobil pribadi. Pemain tanpa mobil bisa menerima ajakan penumpang. Mobil berhenti di mesin, kartu e-money ditempel, dan pengemudi membayar Rp50.000 dari Kas usaha (atau Tabungan tanpa warung) lewat `POST flights` `action=toll`. Palang baru terbuka setelah server menerima pembayaran; bila gagal, mundur lalu berhenti lagi di mesin. Untuk pulang, jalur arah Jakarta di Gerbang Tol Pakis menagih Rp50.000 yang sama sebelum rombongan kembali ke Jakarta. Tarif dan posisi mesin tercatat di `bromo/toll.ts` dan `WorldFlights.php`; ubah keduanya bersamaan dan rilis backend lebih dulu.

Dari titik masuk ada 1.040 m tol menuju Pakis dan sekitar 5,67 km jalan pegunungan lewat Tumpang dan Ngadas. Waktu berkendara bergantung pada kendaraan dan kecepatan pemain. Ford F-150 Raptor pribadi (\`cung-raptor\`) dapat melanjutkan dari Jemplang ke Lautan Pasir dan Penanjakan tanpa sewa. Kapasitas tetap empat orang termasuk pemilik yang menyetir. Setelah berjalan kaki, pilih **Ke Raptor** untuk kembali ke mobil.

Setelah tiba, panggil Trail MX pribadi dari Garasi untuk menjelajah sampai Penanjakan. Motor dapat dipanggil jika kunjungan aktif dan tidak sedang dalam rombongan sewa. Di luar kendaraan, pilih **Tunggangi** pada pet dewasa. Ketinggian pet bersayap mengikuti permukaan medan. Pet tidak bisa dinaiki bersamaan dengan kuda wisata.

Kendaraan lain parkir di Pos Jemplang. Papan di awal jalur pasir dan kartu di layar menandai akses jip, Ford Raptor dan Trail MX. Untuk menyewa jip, turun lalu undang maksimal lima teman di pos. Setiap teman menyetujui bagiannya, termasuk Rp0 bila ditraktir. Sopir memeriksa daftar dan mengonfirmasi sisa Rp150.000 dikurangi kontribusi. Biaya dipotong bersama dari Kas usaha masing-masing, atau Tabungan bagi pemain tanpa warung. Satu sewa berlaku untuk satu rombongan dan satu channel. Sopir memilih satu dari enam jip (warna dan atap berbeda, harga sama). Harga warung dan warna jip tercatat di `places.ts` dan `WorldBromo.php`; ubah keduanya bersamaan dan rilis backend lebih dulu. Lampu depan dan belakang jip menyala otomatis saat gelap.

Setelah dibayar, setiap anggota rombongan bisa langsung naik tanpa ajakan dan memilih kursi yang kosong, termasuk kursi sopir. Saat jip berhenti, tekan **Kursi** di atas layar untuk gantian menyetir. Panel di kanan menampilkan tiga baris kursi. Kursimu ditandai **Kamu**. Nama sopir terlihat di bawah profil penumpang. Sopir yang turun atau terputus tidak mengeluarkan penumpang. Baris belakang jip beratap terbuka (Hitam dan Kuning) untuk berdiri. Hanya penyewa yang mengembalikan jip. Pemain lain yang tidak ikut patungan bisa diajak di mana saja di Bromo: sopir berhenti di dekatnya (4 m) dan memilih **Ajak ikut**. Tamu naik gratis, boleh pindah kursi penumpang tetapi tidak menyetir, tidak masuk rombongan dan bebas pulang setelah turun. Naik lagi perlu ajakan baru. Jalur pasir melewati savana, Bukit Teletubbies dan Pasir Berbisik mengikuti jalur jip asli. Dari parkiran kawah, jalur jalan kaki menuju tangga beton 68 m dan bibir kawah. Pura Luhur Poten berada di barat parkiran. Jalan ke Penanjakan menyeberangi pasir ke kaki Widodaren, lalu naik lewat Dingklik, Bukit Cinta dan Bukit King Kong. Cabang lain naik ke desa Cemoro Lawang. Turun di puncak dan pilih **Lihat panorama**. Waktu mengikuti Jakarta. **Ke jip** mengembalikan pemain yang berjalan kaki ke dekat kendaraan. Parkir dan kosongkan jip di Jemplang untuk mengakhiri sewa. Jika sopir terputus, anggota yang tersisa bisa mengambil alih setelah 120 detik tanpa membayar lagi. Saat seluruh rombongan tidak aktif selama 120 detik, sewa dibersihkan saat aktivitas channel berikutnya.

Jip wisata berkonvoi di lajur kiri antara Jemplang dan Penanjakan. Di Jemplang, jip wisata memilih satu dari empat petak sisi timur dan mobil NPC dari tol memilih satu dari lima petak sisi barat. NPC memilih petak kosong sebelum berbelok, memberi ruang saat pemain mundur dan antre di luar jika penuh. Tujuh petak bertanda P · Pengunjung khusus pemain. Sebelas petak sewa tetap terpisah. Mereka berhenti selama 24 detik lalu keluar lewat jalur terpisah saat aman. Posisinya mengikuti jam bersama, jadi semua pemain bertemu jip yang sama. Konvoi berhenti bila ada pemain atau kendaraan di depannya. Kabut paling tebal di Lautan Pasir sekitar pukul 04.30–08.30 dan hilang di Penanjakan. Di Pos Jemplang pemain bisa membeli kopi (Rp10.000) atau mi & teh (Rp20.000), duduk di bangku, menyewa jip di loket dan membaca papan informasi. Sopir dan wisatawan bisa diajak mengobrol. Warung di kawah dan Penanjakan menjual menu yang sama.

**Savana dan titik henti.** Kemah Savana (kaki Bukit Teletubbies) punya sepuluh tenda, dua api unggun yang bisa diduduki, empat warung (tambahan jagung bakar Rp15.000 dan bakso Rp25.000) dan kantong parkir. Tiga titik henti lain: lereng savana, Pasir Berbisik dan Lautan Pasir. Letaknya diatur `stops` di `track.ts`; bila berubah, perbarui juga `STALLS` di `WorldBromo.php`.

**Naik dan turun dengan kuda.** Bicara dengan penuntun di Parkir Kawah untuk naik ke kaki tangga (`kuda`) atau dengan penuntun di kaki tangga untuk kembali ke Parkir Kawah (`kuda-turun`). Tarifnya Rp50.000 per arah. Server memeriksa tarif dan jarak maksimal 8 m dari titik keberangkatan yang dipilih. Setelah pembayaran berhasil, perjalanan berlangsung 44 detik dengan enam sudut kamera. **Lewati** langsung mengantar pemain ke tujuan sesuai arah perjalanan. Uji kedua arah dengan `node scripts/check-bromo-scene.mjs kuda-1 kuda-7 kuda-turun kuda-turun-lereng kuda-turun-parkir`.

Kuda pajangan, tunggangan pemain dan 16 wisatawan berkuda memakai `horse-rider.glb` ([kredit dan lisensi](../public/assets/bromo/horse.txt)). Posisi pinggul mengikuti pelana saat kuda melangkah dan melewati lereng. Dua lajur wisatawan menyisakan jalur tengah untuk pemain dan ruang kosong di tempat naik dan turun.

**Tangga dan kawah.** Dua lajur tangga beton terdiri dari 204 anak tangga dalam tujuh bagian dengan bordes. Pagar samping, pembatas tengah dan pagar keliling kawah menahan pemain. Dari sisi aman pagar, usap area kosong di HP atau tahan klik kiri dan geser mouse. Geser ke atas untuk menengadah dan ke bawah untuk melihat dasar kawah. Kepala avatar lokal ikut bergerak. Dua wisatawan di dekat pagar sesekali mengalihkan pandangan antara asap dan dasar kawah.

Relief dinding dalam dan lubang kawah diterapkan sekali pada salinan data ketinggian saat pemuatan. Mesh, pijakan dan simulasi fisika memakai permukaan yang sama. Uji tampilan dengan `node scripts/check-bromo-scene.mjs kuda-parkir kuda-wisata kaki-tangga puncak-tangga tengok-kawah menengadah parkir-pos`.

**Rintangan jalur pasir.** `track.ts` menyebar enam jenis rintangan kira-kira setiap 130 m: gundukan, jalur keriting, jalur miring, pasir dalam, jalur licin dan batu. Papan kuning memberi tanda di kedua arah. Mobil yang terlalu kencang melayang di gundukan dan kehilangan laju saat mendarat. Kerikil (`gravel()`) mengelompok dan melebar ke luar jalan, paling rapat di kaki Batok–Bromo dan di bagian batu; sisanya pasir. Mobil bergetar, menendang kerikil dan bersuara di atasnya. Batu kecil di bagian itu bisa dilindas (`stone()`); hanya batu besar yang menahan mobil. `terrain()` adalah medan asli, `elevation()` adalah medan ditambah gundukan.

**Pinggir jalur.** `verges` di `track.ts` menaruh petak 48 m di kedua sisi jalur pasir, berselang-seling antara tanah bergelombang dan batu besar, 10–23 m dari tengah jalur. Lajur, patok dan tempat berhenti tetap rata. Petak tidak dipasang di dekat jalan aspal, parkir kawah atau tikungan yang dilewati jalur lain.

**Patok ke puncak.** Jalur pasir dari Jemplang dan bagian pasir tanjakan ke Penanjakan punya patok merah putih berkepala oranye setiap 24 m, ditambah papan **KE PUNCAK … km** setiap 480 m. Jalur Cemoro Lawang tetap memakai patok pucat. Uji tampilan dengan `node scripts/check-bromo-scene.mjs pinggir-gelombang pinggir-batu patok-puncak`.

Pembayaran memotong Kas usaha, atau Tabungan bagi pemain tanpa warung. Satu pesanan berisi lima seruput lewat tombol **Seruput**, juga saat duduk. Ucapan NPC tampil di kotak dialog layar. Data tempat, jip parkir dan pengunjung ada di `src/game/bromo/places.ts`, jalur konvoi di `convoy.ts`.

## Camping

Saat berjalan kaki di HP, ketuk **Menu → Camping**. Di desktop, pilih **Camping** langsung di HUD. Gerakkan kamera untuk membidik tanah datar di depan karakter. **Putar** mengubah arah pintu 45° setiap ketukan. Lingkaran hijau menandai tempat yang bisa dipilih. Jika ada penghalang, pilih lokasi lain. Tekan **Pasang** atau **Sewa & pasang** setelah memeriksa warna dan harga.

Setiap pemain boleh mendirikan satu tenda. Anggota rombongan mendapat warna jip gratis. Pemain tanpa sewa jip mendapat oranye gratis. Warna pilihan lain seharga Rp50.000 per warna dari Kas usaha atau Tabungan modal. Sewa berlaku sampai pulang ke Jakarta, termasuk setelah keluar lalu masuk lagi. Membatalkan atau gagal memasang tenda tidak memotong saldo.

Pemain di channel yang sama bisa mendekati salah satu dari dua kursi untuk duduk dekat api unggun atau pintu tenda untuk rebahan. Tekan **Berdiri** untuk bangun. Hanya pemilik yang bisa menekan **Menu → Bongkar Kemah** di HP atau **Bongkar** di desktop. Kemah kosong langsung hilang. Jika ada yang duduk atau rebahan, pengunjung mendapat peringatan 10 detik dan otomatis berdiri di tempat aman.

Saat pemilik offline atau kembali ke Jakarta, kemah bertahan selama ada pengunjung dalam radius 10 meter. Kendaraan yang lewat tidak dihitung. Membongkar kemah sebelum berpindah tempat membebaskan lokasi lama. Model tenda dan panggangan diambil dari [dua aset GLB sumber](../public/assets/bromo/player-camp.txt).

## Melanjutkan kunjungan

Saat masuk lagi, pemain yang masih punya kunjungan Bromo tersimpan kembali ke titik aman terakhir meskipun sudah beberapa hari. Pos Jemplang menjadi cadangan bila titik itu tidak aman. Saat pemain terakhir naik kendaraan yang masih aktif di channel yang sama, ia muncul di samping kendaraan. Jika rombongan masih aktif di channel lain, masuk lewat channel rombongan selama masa tunggu 120 detik.

Posisi berjalan mengikuti sinkronisasi mobilitas. Server menyimpan posisi pemain yang menapak paling sering sekali tiap dua detik. Lompatan, terbang, gendong, teleport dan perjalanan kuda tidak mengganti titik aman. Saat masuk, game mengecek ulang ketinggian dan lereng pada medan yang sedang dimuat. Pembaruan koneksi biasa tidak memindahkan pemain.

### Derek

Pemilik mobil bisa menekan **Derek** di HUD saat mobilnya penyok atau berada di tepi batas, asalkan sudah berhenti. Mobil dipindahkan ke petak pengunjung yang kosong di Pos Jemplang, gratis dan tanpa memperbaiki penyok. Jip sewaan tidak bisa diderek. Aturannya ada di [tow.ts](../src/game/bromo/tow.ts).

### Pulang ke Jakarta

Pilih **Pulang** di atas layar atau **Pulang ke Jakarta** di peta Bromo.

- Saat berjalan kaki, pilih **Ke Pos Jemplang**. Setelah tiba di pos, pilih **Ya, kembali ke Jakarta** untuk mengakhiri kunjungan. **Tetap di Bromo** membatalkan kepulangan. Pos juga selalu tersedia di **Checkpoint**.
- Kalau belum membayar sewa, batalkan rombongan atau keikutsertaanmu dulu. Untuk sewa aktif, bawa jip kembali ke pos dan turun bersama semua penumpang. Penyewa memilih **Kembalikan jip di pos**. Setiap anggota bisa mengonfirmasi kepulangannya sendiri.
- Dengan kendaraan pribadi, ikuti papan **Jakarta via GT Pakis** dan jalan ke Malang hingga Gerbang Tol Pakis arah Jakarta. Jika ingin pulang tanpa kendaraan, turun di pos dan pilih **Pulang**.

## Pratinjau dalam game

[Trail MX di tikungan Ngadas](qa/bromo/trail-ngadas.png) memperlihatkan jalan aspal antara Pakis dan Pos Jemplang. Periksa marka dan vegetasi di kedua sisi jalan dengan `node scripts/check-bromo-scene.mjs jalan-tumpang jalan-ngadas`.

[Terasering Ngadas](qa/bromo/ladang-ngadas.png) memakai batas [lahan pertanian](https://www.openstreetmap.org/relation/19869312), permukiman, hutan, semak, jalur tani dan alur air dari OpenStreetMap. Di jalur Malang yang dipadatkan, titik acuan lokalnya adalah [Desa Ngadas](https://www.openstreetmap.org/node/1308687433) di X −8870, Z −810. Vegetasi menandai alur air. Ukuran petak dan arah bedeng merupakan interpretasi visual dari [pertanian sayur Ngadas](https://jatim.brmp.pertanian.go.id/berita/bsip-jatim-dampingi-kegiatan-fgd-peningkatan-kapasitas-kelembagaan-petani-kentang-di-malang). [Undakan](../src/game/bromo/ngadas.ts) memotong segitiga medan mengikuti kontur dengan selang tinggi sekitar 3,45 m. Tiga baris sayur mengikuti bidang landai di antara tebing tanah. Bentuk tanah, pijakan dan kontak roda memakai segitiga yang sama. Saat lembah terlihat dari Ngadas, medan terperinci mencakup seluruh ladang, sedangkan simulasi tumbukan tetap terbatas pada sembilan petak terdekat.

Untuk memperbarui [grid 10 m](../src/game/bromo/ngadas.json), jalankan kueri di [ngadas.py](../art/world/ngadas.py) lewat Overpass, simpan respons JSON lengkap lalu jalankan `python art/world/ngadas.py ngadas.json`. Periksa dari seberang lembah dan [dari dekat](qa/bromo/terasering-ngadas.png) dengan `node scripts/check-bromo-scene.mjs ladang-ngadas terasering-ngadas`.

[Gerbang Pakis](qa/bromo/pakis.png) · [Peta](qa/bromo/map.png) · [Patungan](qa/bromo/patungan.png) · [Jip di Lautan Pasir](qa/bromo/sand.png) · [Ford F-150 Raptor](qa/bromo/raptor.png) · [Penanjakan pukul 05.55](qa/bromo/sunrise.png) · [Pura Luhur Poten](qa/bromo/poten.png) · [Tangga kawah](qa/bromo/tangga.png) · [Savana](qa/bromo/savana.png) · [Camping](qa/bromo/camping.png) · [Menu di HP](qa/bromo/menu-hp.png) · [Dingklik](qa/bromo/dingklik.png) · [Cemoro Lawang](qa/bromo/cemoro-lawang.png)

## Data dan aset

Medan memakai [Copernicus GLO-30](../public/assets/bromo/LICENSE.md), diproyeksikan ke UTM 49S dengan titik 112.95319° BT, 7.94296° LS di X −5400, Z −5400. Satu unit setara satu meter. Ketinggian Y memakai offset −1.500 m. Resolusi sumber sekitar 30 m, diinterpolasi ke grid 10 m. Peta kaldera mempertahankan skala ini, sedangkan akses Malang dipadatkan. Garis jalan setelah Jemplang, tangga kawah dan posisi landmark berasal dari OpenStreetMap (`art/world/bromo_osm.json`, ODbL). Jalur Pakis sampai Jemplang tetap dibuat manual. Permukaan jalan, tangga serta area parkir disesuaikan agar dapat dimainkan. Peta ini tidak untuk navigasi lapangan.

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
for asset in "$work"/*.glb; do
  node_modules/.bin/gltf-transform meshopt "$asset" "public/assets/bromo/$(basename "$asset")" --level high --quantize-position 16
done
```

Blender mengekspor tinggi mesh sebagai 901 × 1.351 nilai uint16 little-endian dengan satuan 2 cm. Patch terdekat memakai segitiga yang sama untuk visual, Rapier dan pijakan ban. Objek wisata ditempatkan di `src/game/bromo/Props.tsx`. Bangunan di area terbuka juga harus didaftarkan di `solids` pada `model.ts` agar kendaraan tidak menembusnya. Aset Gunung Cung dipakai untuk pepohonan, batu, tekstur dan lentera.

## Rilis dan pengujian

**Camping.** Di repo Laravel `toko-cung`, jalankan migrasi `2027_01_10_100000_create_world_bromo_camps.php` setelah migrasi kunjungan Bromo. Rilis server dan `resources/world/bromo-camping.bin.gz` sebelum klien. `WorldBromoCamps` memakai transaksi channel pada permintaan mobilitas untuk memeriksa lokasi, sewa, dan kursi. Kolom `tent_colors` ikut hilang saat kunjungan berakhir.

Jika medan, jalan atau zona terlarang berubah, buat ulang peta validasi server dari repo game. Setiap bit menunjukkan satu titik pemasangan dalam satuan meter.

```sh
node --import tsx scripts/build-bromo-camping.mjs ../toko-cung
node --import tsx --test tests/bromo-camping.test.mjs
(cd ../toko-cung && php vendor/bin/phpunit --filter 'Bromo|WorldMobilityTest')
WORLD_QA_BACKEND="$PWD/../toko-cung" QA_OUTPUT=/tmp/bromo-camping node scripts/check-gang-drive-browser.mjs --bromo --camping
```

Perubahan penyimpanan lintas sesi memerlukan [patch Laravel](../scripts/bromo-checkpoints-laravel.patch) di repo `toko-cung`. Terapkan dengan `git apply --check` lalu `git apply` dari root Laravel. Jalankan migrasi `2026_12_27_100000_add_world_bromo_checkpoints.php` setelah tabel kunjungan tersedia, sebelum mengaktifkan kode server baru. Lalu rilis klien. Kunjungan lama yang telah kedaluwarsa tanpa titik simpan tidak diaktifkan kembali. Pada server lama, klien tetap mengikuti batas pemulihan lama.

Checkpoint Bromo memerlukan migrasi `2026_12_29_100000_add_passed_to_world_bromo_visits.php` **sebelum** kode server baru aktif, lalu rilis klien. Tempat tercatat saat pemain melintas dalam radius 120 m, berjalan kaki atau naik kendaraan. Tombol Checkpoint menampilkan tempat yang sudah dilewati. Login setelah berkendara kembali ke checkpoint terakhir. Daftarnya ada di `checkpoints` (`src/game/bromo/model.ts`) dan `WorldBromo::CHECKPOINTS`, dan keduanya harus sama.

Uji login setelah beberapa hari, perpindahan channel, sewa kedaluwarsa dan keluar dari pos dengan `php vendor/bin/phpunit --filter bromo` di Laravel dan `node --import tsx --test tests/bromo-resume.test.mjs tests/resume.test.mjs` di game.

Di backend `toko-cung`, jalankan migrasi `2026_12_25_100000_create_world_bromo_trips.php` sebelum mengaktifkan kode channel, mobilitas, dan `POST /api/world/bromo`. Rilis frontend setelah backend. Jangan menghapus tabel ketika masih ada sewa aktif.

```sh
node --import tsx --test tests/bromo*.test.mjs tests/resume.test.mjs tests/vehicle-scene-handoff.test.mjs
WORLD_QA_BACKEND="$PWD/../toko-cung" QA_OUTPUT=/tmp/bromo-tol node scripts/check-gang-drive-browser.mjs --bromo --toll
WORLD_QA_BACKEND="$PWD/../toko-cung" QA_OUTPUT=/tmp/bromo-browser node scripts/check-gang-drive-browser.mjs --bromo
WORLD_QA_BACKEND="$PWD/../toko-cung" QA_OUTPUT=/tmp/bromo-pos node scripts/check-gang-drive-browser.mjs --bromo --jemplang
WORLD_QA_BACKEND="$PWD/../toko-cung" QA_OUTPUT=/tmp/bromo-ford node scripts/check-gang-drive-browser.mjs --bromo --raptor
QA_OUTPUT=/tmp/bromo-foto node scripts/check-bromo-scene.mjs   # foto tiap landmark
(cd ../toko-cung && vendor/bin/phpunit --filter WorldMobilityTest tests/Feature/WorldMobilityTest.php)
```

Skenario dua pemain menggunakan database SQLite sementara. Opsi `--jemplang` menguji pembelian kopi, saldo, patungan, kursi jip, ukuran tombol, akses ke tombol turun dan Checkpoint, pengembalian dan kepulangan melalui peta dari Penanjakan. Skenario ini melewati pengukuran kecepatan tol. Ada lompatan posisi untuk mempersingkat pengujian jalan pegunungan, area wisata dan jalur pulang. Pengujian geometri memeriksa ketinggian, kemiringan dan lebar kendaraan sepanjang setiap rute. Simulasi 30 langkah per detik memakai kemudi dan akselerasi game. Dengan target 80 km/jam untuk MPV dan 54 km/jam untuk jip, durasinya sekitar 256 detik dari Pakis ke Jemplang, 762 detik dari pos ke parkiran kawah, 653 detik dari parkiran ke Penanjakan dan 106 detik ke Cemoro Lawang.

Opsi `--toll` memeriksa kedua arah terowongan untuk sopir dan penumpang dengan lalu lintas biasa dan simulasi pembayaran. Skenario `--bromo` tanpa opsi tambahan mengukur kecepatan MPV di jalan kosong agar antrean NPC di Pakis tidak memengaruhi pengukuran 180 km/jam.

### Jip

Semua jip memakai model Jeep Wrangler Rubicon 4xe dari geyges (Sketchfab Standard: boleh di dalam game, berkas modelnya tidak boleh dibagikan ulang; kredit di `public/assets/bromo/rubicon.txt`). Pintunya dilepas supaya pemain naik tanpa menunggu. `art/world/rubicon.py` membuat `rubicon.glb` dan `rubicon-wheel.glb` untuk jip sewa, serta `jeep.glb`, `jeep-far.glb` dan `jeep-wheel.glb` yang ringan untuk jip parkir dan konvoi. Atapnya dibuat `bromo.py`. Berkas `jeep*` dikompresi seperti aset Bromo lain, sedangkan `rubicon*` dengan:

```bash
npx gltf-transform optimize in.glb out.glb --compress meshopt --simplify true --simplify-ratio 0.4 --simplify-error 0.0006 --texture-compress webp --texture-size 512 --palette false
FROM=<folder hasil optimize> node art/vehicles/emblems/debrand.mjs bromo/rubicon   # emblem JIP dan RUBIK
node --import tsx art/vehicles/thumbs/render.mjs bromo   # gambar sewa
```

### Kuda

Kuda memakai Armored Horse dari naminoff (CC BY 4.0). Aslinya patung tanpa rangka dan ekor. `art/world/horse.py` menambah keduanya dan menyamakan tinggi pelana dengan `SADDLE` di `saddle.ts`. Kompres hasilnya dengan:

```bash
npx gltf-transform optimize in.glb public/assets/bromo/horse-rider.glb --compress meshopt --simplify false --texture-compress webp --texture-size 512 --palette false
```

**Lalu lintas tol.** `toll-cars.ts` menjalankan mobil NPC dari arah Jakarta ke petak parkir Jemplang. Mobil mengikuti jam bersama untuk perjalanan masuk dan keluar pos. Kecepatan 72 km/jam di tol, 18 km/jam di Gerbang Tol Pakis, dan 40 km/jam di jalan gunung. `TollCars.tsx` hanya menggambar mobil terdekat (12, atau 6 di HP) dan menahannya bila ada pemain atau kendaraan di depan. Marka dan tekstur aspal dibuat di `shadeRoad()` (`sand-material.ts`). Uji gambar: `node scripts/check-bromo-scene.mjs tol-aspal mobil-tol mobil-gunung`.

**Suara.** Bromo hanya memakai rekaman angin gunung `ambience/bromo-wind`. Efek angin umum dinonaktifkan di Bromo, termasuk saat hujan. Gemuruh kawah, burung di ladang dan jangkrik malam diatur di `audio/city-ambience.ts`. Daftar suara per lokasi ada di `PLACE_SOUND` (`audio/ambience-levels.ts`).

## Pelataran Penanjakan 1

- `viewpoint.ts` menyimpan garis pagar, lantai rata (1260,03 m) dan bentuk tribun; `SunriseTerrace.tsx` menggambar dan memberi collider. Lantai tribun datar di tiap anak tangga dengan lereng pendek di depan anak tangga berikutnya, sehingga kaki tidak terbenam.
- `sunriseCrowd()` di `places.ts` mengatur wisatawan. `photo: "view"` memegang HP dengan dua tangan, `photo: "selfie"` memakai tongsis yang sama dengan pemain lain.
- `SeaOfMist.tsx` menggambar enam lapis kabut di kaldera, hanya saat kamera di atas 900 m. Paling tebal sekitar pukul 04.30–08.30.
- Bentuk pagar, lantai dan susunan gunung mengikuti dua foto dari pemilik. Tribun bertingkat dan letak papan nama belum dicocokkan dengan sumber.
- Uji: `node --import tsx --test tests/bromo-penanjakan.test.mjs` dan `node scripts/check-penanjakan-browser.mjs`.
