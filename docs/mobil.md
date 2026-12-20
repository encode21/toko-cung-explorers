# Panduan mobil Toko Cung World

**Setiap kali menambah atau mengubah mobil, baca panduan ini sebelum menyunting dan perbarui dalam perubahan yang sama.** Ini berlaku juga untuk aset, fisika, suara, efek, HUD, Garasi, Bengkel, dan validasi server.

1. Cari ID dan model yang terdampak, lalu periksa fitur lama dan data pemilik yang harus dipertahankan.
2. Perbarui tabel, aturan fitur, dan pengujian yang terpengaruh. Jika perubahan hanya menyentuh implementasi, tulis singkat bagian yang diubah dan hasil pengujiannya di bagian riwayat.
3. Jalankan `npm run check:mobil` dan uji alur terkait di bawah. Pada salinan Git lokal, pemeriksaan juga mendeteksi perubahan yang belum dikomit di berkas khusus mobil tanpa pembaruan panduan. Pemeriksaan tabel dan efek api tetap berjalan pada salinan tanpa Git. Semua pemeriksaan ini berjalan sebelum `npm run build`. Periksa hasilnya sebelum menandai pekerjaan selesai.

[Kecepatan, akselerasi, dan NOS](kecepatan-kendaraan.md) · [Tampilan dan interaksi](../style-game.md) · [Daftar uji sebelum selesai](#daftar-uji-sebelum-selesai)

## Mobil di Cung Motor

**ID** menghubungkan mobil dengan koleksi pemain. **Model** menentukan bentuk, kursi, mesin, dan titik knalpot. Jangan menyimpulkan jenis mesin dari nama ID. Contohnya, `baja-ev` sekarang adalah Mazda 3 bermesin bensin.

| Mobil | ID | Model | Kursi | Normal (km/j) | NOS (km/j) | Gigi | Jeda gas (ms) | 1 → 2 (km/j) | Titik api |
|:--|:--|:--|--:|--:|--:|--:|--:|--:|--:|
| McLaren Spider | `cung-velocity` | `cung-velocity` | 2 | 330 | 340 | 7 | 110 | 42 | 4 |
| Toyota Supra MK4 1994 | `cung-supra` | `cung-supra` | 2 | 320 | 330 | 6 | 165 | 46 | 1 |
| BMW M4 CSL 2023 | `cung-m4-csl` | `cung-m4-csl` | 2 | 307 | 317 | 8 | 135 | 35,6 | 4 |
| Honda Civic Type R | `bima` | `sedan` | 4 | 272 | 282 | 6 | 220 | 37,4 | 3 |
| Taycan | `cung-taycan` | `cung-taycan` | 4 | 260 | — | D | — | — | 0 |
| Mazda RX-7 Spirit R Type A 2002 | `cung-rx7` | `cung-rx7` | 2 | 255 | 265 | 5 | 150 | 44 | 2 |
| Rolls-Royce Dawn 2016 | `cung-imperial` | `cung-imperial` | 4 | 250 | — | 8 | 210 | 26,4 | 4 |
| GT-R R34 | `gtr` | `sport` | 2 | 249 | 259 | 6 | 230 | 43,2 | 2 |
| Cooper S Facelift | `cung-mini` | `cung-mini` | 4 | 235 | — | 7 | 160 | 36 | 2 |
| Mazda 3 Hatchback 2020 | `baja-ev` | `baja-ev` | 4 | 199 | — | 6 | 200 | 31,1 | 2 |
| Toyota Kijang Innova Zenix 2023 | `sahabat` | `family-mpv` | 4 | 180 | — | 10 | 145 | 21,3 | 1 |
| Ford F-150 Raptor | `cung-raptor` | `cung-raptor` | 4 | 174 | — | 10 | 180 | 22,7 | 2 |
| Toyota Alphard 2025 | `ningrat` | `luxury-van` | 4 | 170 | — | 7 | 165 | 27 | 1 |
| Wuling Air ev | `kancil` | `city-car` | 4 | 100 | — | D | — | — | 0 |

Lihat [sumber dan varian acuan](kecepatan-kendaraan.md#acuan-kecepatan-normal) untuk tiap mobil. Angka Alphard merupakan estimasi. GT-R memakai versi Inggris. Hanya kendaraan kelas **Sport** yang mendapat NOS. Tanda — di kolom NOS berarti fitur ini tidak tersedia.

Kecepatan **1 → 2** adalah ambang naik gigi pertama saat gas penuh. Perpindahan menunggu jarum masuk zona merah sehingga hasil per frame bisa sedikit lebih tinggi. **Jeda gas** adalah waktu sampai suara mesin kembali mengikuti beban penuh. Kedua angka merupakan setelan permainan untuk jalan di kota. Ambang gigi mobil showroom diatur dalam km/j. Saat mengubah batas maksimum, pertahankan respons awal dan pastikan semua gigi bisa dicapai sebelum NOS aktif.

Jumlah gigi mengacu pada [McLaren 765LT Spider](https://cars.mclaren.com/gl_en/legacy/765lt-spider), [BMW M4 CSL](https://www.press.bmwgroup.com/ireland/article/detail/T0392614EN/the-new-bmw-m4-csl), [Skyline GT-R R34](https://u-car.nissan.co.jp/article/skyline/), [Civic Type R](https://global.honda/en/newsroom/news/2022/4220721eng.html), [Dawn](https://www.press.bmwgroup.com/slovak/article/attachment/T0233464SK/326987#page=17), [Mazda 3](https://news.mazdausa.com/vehicles-2020-mazda3) dan [F-150 Raptor](https://media.ford.com/content/dam/fordmedia/North%20America/US/product/2021/f150/raptor/pdf/2021-Ford-F-150-Raptor-Tech-Specs.pdf#page=2). Game mengganti gigi secara otomatis, termasuk pada mobil yang acuannya bertransmisi manual.

**Dua Toyota memakai tahap virtual CVT.** Innova mengikuti [10 tahap simulasi Zenix bensin](https://pressroom.toyota.astra.co.id/cheating-mode-bikin-mobil-matik-lebih-responsif-transmisi-otomatis-kijang-innova-zenix-punya-fitur). Untuk [Alphard bertransmisi CVT](https://www.toyota.astra.co.id/corporate-information/news-promo/read/launching-di-giias-2023-ini-daftar-harga-dan-bedah-spesifikasi-all-new-alphard), game memakai tujuh tahap dengan acuan [mode sekuensial generasi sebelumnya](https://global.toyota/en/newsroom/toyota/23310520.html).

### Motor di Cung Motor

**Vespa LX 125** menggantikan Skupi di panggung skuter retro. ID kepemilikan `bebek` dan model `motorcycle` tetap, sedangkan `scooter` tetap PCX. Pemain membeli lewat Cung Motor seharga Rp250.000 dari Kas usaha. Motor ojek tetap mengikuti urutan peningkatan. Pemilik lama langsung memakai Vespa dengan cat tersimpan. Pertahankan dua kursi, ongkos 100%, transmisi otomatis dan batas 100 km/j tanpa NOS.

- [Bodi standar](../public/assets/vehicles/motorcycles/vespa-lx.glb) dan [ringan](../public/assets/vehicles/motorcycles/vespa-lx-lite.glb) memakai panel hasil adaptasi [model AXL Visual & Design](../public/assets/vehicles/motorcycles/vespa-lx.txt). Jok, lampu dan lis terpisah dari cat. Roda tetap memakai poros game. [Gambar katalog](../public/assets/vehicles/dealer/vespa-lx.png) dipakai di showroom, Ojek dan Garasi.

**Ducati Panigale V4 R** menggantikan Eclipse RS pada ID dan model `cung-eclipse` di kategori `showroom`. Harga awal Rp1.200.000 mengikuti penawaran server. Pertahankan koleksi, dua kursi, perlengkapan pengendara dan aturan jatuh. Motor yang masih berada di ruangan dengan warna pabrik lama memakai merah Ducati. Cat bodi, model dan cat velg tersedia di bengkel. Pembelian ini terpisah dari tiga tingkat motor ojek.

- [Bodi dan roda](../src/game/assets/MotorcycleBody.tsx) memakai [GLB standar](../public/assets/vehicles/motorcycles/ducati-v4r.glb) atau [versi ringan](../public/assets/vehicles/motorcycles/ducati-v4r-lite.glb). [Kredit model](../public/assets/vehicles/motorcycles/ducati-v4r.txt). Kedua berkas menyertakan lampu, cat dan poros roda `RearWheel` serta `FrontWheel`. Gunakan pusat dan radius per roda dari [definisi motor](../src/game/vehicles/motorcycles.ts). Hindari roda prosedural rangkap. Posisi badan pengendara mengikuti setang rendah dan pijakan kaki belakang. Katalog menampilkan sudut tiga perempat dengan pantulan cat merah solid. [Gambar katalog](../public/assets/vehicles/showroom/ducati-v4r.webp) dipakai di Cung Motor dan Garasi.
- [Suara V4](../public/assets/audio/engine/ducati-v4r.wav) disintesis dengan pola [Twin Pulse Ducati](https://www.ducati.com/au/en/bikes/panigale/panigale-v4-r-2024/engine) pada 0°, 90°, 290° dan 380° setiap dua putaran. [Pemutar audio](../src/game/audio/turbo-engine.ts) memadukan sembilan rentang putaran, deselerasi, lepas gas dan perpindahan gigi. Takometer memakai skala hingga 16.000 rpm. Bank V4 hanya memakai sepuluh detik pertama dari susunan audio bersama. Mesin hidup otomatis saat motor dikendarai. Efek turbo dan api mobil tetap terpisah.
- [Transmisi enam percepatan](../src/game/audio/ride-engine-params.ts) naik gigi saat gas penuh pada 110, 161, 207, 246 dan 282 km/j dengan jeda 120 ms. [Performa](kecepatan-kendaraan.md#motor-di-cung-motor) 318,4 km/j normal dan 328,4 km/j dengan NOS. Batas posisi server 91,23 m/detik. Saat rilis, perbarui katalog dan validasi server sebelum klien.
- Saat menikung, [kemiringan Ducati](../src/game/vehicles/visual.ts) mengikuti kecepatan dan arah setang hingga 50°. Bodi, pengendara dan penumpang miring bersama. Koreksi tinggi dan sudut depan menjaga kedua ban tetap di aspal. Motor kembali tegak saat berhenti atau mundur. Pengurangan gerakan menonaktifkan efek ini. Animasi jatuh tetap diutamakan.

#### Perlengkapan dan kontak trotoar

- Vespa, PCX, Sport, dan Ducati mengabaikan permukaan bertanda `sidewalk` saat maju, mundur, dan bergeser. [Trotoar kota dan distrik](../src/game/world/DistrictRoadColliders.tsx) serta [trotoar Jakarta](../src/game/world/JakartaScene.tsx) tidak memicu benturan, biaya kerusakan, atau pengendara jatuh. Objek di atasnya tetap padat. Jangan menandai pembatas bus atau bangunan sebagai trotoar.
- Etalase **Helm dan Jaket** membuka dua kategori. [Model 3D](../src/game/garasi/racing-gear.ts) dan [corak](../src/game/garasi/racing-livery.ts) dipakai di etalase, pratinjau putar, serta avatar pengemudi dan penumpang. Saat corak berubah, perbarui juga [gambar katalog](../public/assets/vehicles/gear/) dari sudut awal pratinjau.
- Empat helm memakai ID lama `hijau-ojol`, `retro-krem`, `merah-sporty`, dan `hitam-kaca`. Empat jaket memakai `hijau-ojol`, `hitam-hijau`, `oranye-kilat`, dan `biru-kurir`. Gunakan pasangan kategori dan ID untuk mencari kepemilikan. Harga dan saldo tetap mengikuti server. Pembelian langsung memasang barang setelah konfirmasi. **Helm standar** dan **Lepas jaket** mengembalikan pilihan bawaan. Cat tetap tersimpan di Garasi dan bisa diatur di Bengkel.
- Rilis konfigurasi `world-garasi.php` dan `WorldGarasi::style` bersama klien. ID perlengkapan ikut dikirim lewat data kursi. Data sesi lama tanpa ID tetap bisa dibaca. Tidak perlu migrasi basis data atau perubahan batas kecepatan.

### Kendaraan niaga, jip sewaan dan model lama

| Model | Gigi | Jeda gas (ms) |
|:--|--:|--:|
| `truck` | 5 | 300 |
| `pickup`, `angkot`, `jeepney` | 5 | 280 |
| `bajaj`, `viar` | 4 | 270 |
| `convertible` | 6 | 230 |
| `car`, `mpv`, `van`, `double-cabin`, `bromo-jeep` | 6 | 200 |

Bak kayu, bak panjang, dan box memakai `stockColor` untuk mengenali varian. Cat pilihan pemain tidak boleh mengubah performanya. Kendaraan NPC dan truk misi memakai alur gerak sendiri.

## Fitur yang perlu dijaga

### Garasi, model dan pintu

- Garasi di ponsel tetap tersedia di semua level. Di Kampung, garasi fisik mengikuti level warung pemilik, termasuk saat usaha pindah ke kota. Level 1–2 tanpa garasi, level 3 satu tempat, level 4–5 dua tempat berjajar ke belakang. Halaman depan tetap kosong saat armada pengantaran menganggur. Pemain tetap bisa memanggil kendaraan niaga miliknya lewat Garasi.
- Pintu gulung terbuka saat pemilik mendekat. Lampu hijau menandai akses yang sudah terbuka. Pemilik bisa berjalan masuk, membuka koleksi lewat ikon mobil, memilih kendaraan lalu menutup panel untuk melihatnya di tempat depan. Pilihan tampilan berlaku selama sesi. Model panggung memakai koleksi, warna dan komponen bengkel dari server. Ketika kendaraan sungguhan masuk, jalurnya dikosongkan.
- Periksa jalur pemain di kedua sisi jalan dan ruang di antara mobil terpanjang. **Panggil** tetap memeriksa ruang dan kepemilikan. Di dalam garasi, berdiri di samping tempat parkir agar pintu pengemudi muat dan sejajar dengan jalur keluar.

- Pertahankan ID, kepemilikan, warna asli, cat pilihan, setelan bengkel, kerusakan, dan posisi kursi saat model diganti. Periksa GLB standar dan ringan, gambar katalog, material, kredit aset, dan nama file untuk cache. Cocokkan tampilan di showroom, Garasi, Bengkel, dan jalan.
- Saat model dimuat, tampilkan loader di area mobil dan skeleton di panel kanan. **X** tetap aktif. **Panggil** menempatkan pintu pengemudi di dekat karakter dengan ruang untuk naik. Jika terhalang, cari arah aman. Jangan munculkan tombol **Parkir** atau pemuatan ulang profil.
- Mobil yang rutin ada di kota dipanaskan sebelum pemain masuk: unduh, kompilasi shader, dan unggah ke GPU di balik layar "Menyiapkan kendaraan". Daftarnya ada di [vehicle-warmup.ts](../src/game/assets/cars/vehicle-warmup.ts). Model GLB baru di lalu lintas, parkiran, atau misi kota harus ikut ditambahkan; jika tidak, kemunculan pertamanya bisa menahan frame setengah detik atau lebih. Mobil yang dipakai pemain di channel dipanaskan di latar, satu mesh per frame. Masuk tidak menunggu lebih dari 20 detik, dan file yang gagal diunduh dilewati. Ukur dengan `node scripts/check-vehicle-warmup-browser.mjs`.
- Saat naik dan turun, sinkronkan tangan, kaki, pintu, kursi, kamera dan suara pintu. Sembunyikan label nama dan pesan “Sedang naik/turun”. Hormati pengurangan gerakan. Pertahankan ukuran karakter.
- Uji pintu ke atas McLaren, engsel belakang Dawn dan akses penumpangnya, pintu geser belakang Alphard, serta kemudi kanan Alphard dan Innova. Kap karbon GT-R dan trim asli harus tetap terlihat setelah pengecatan.

- **Mazda RX-7 Spirit R Type A 2002** memakai ID baru `cung-rx7` dan podium dekat etalase perlengkapan. Harga awal Rp3.150.000 berasal dari katalog server. Di lorong antara podium dan etalase, hanya pintasan ke objek terdekat yang muncul. Gunakan ID yang sama untuk pembelian, [gambar katalog](../public/assets/vehicles/showroom/cung-rx7.webp), panggilan dari Garasi, cat, velg, rem dan suspensi di Bengkel.
- [GLB utama](../public/assets/vehicles/showroom/mazda-rx7.glb) dan [versi ringan](../public/assets/vehicles/showroom/mazda-rx7-lite.glb) menggabungkan bodi Spirit R dan kabin VeilSide dari [dua model berlisensi CC BY 4.0](../public/assets/vehicles/showroom/mazda-rx7.txt). Kursi nol berada di kanan, sejajar dengan setir MOMO. Koordinat pintu pengemudi di server adalah X −1,7375 dan Z −0,055. Periksa kedua pintu dan genggaman tangan dengan kedua avatar.
- **Kabin VeilSide RX-7** memakai dasbor, panel AC, radio, setir MOMO karbon, kluster instrumen dan kedua jok dari model VeilSide. Pertahankan juga bagian dasbor dan panel pintu yang memakai material `ext_smooth_plastic` di model sumber. Peta normal, tangen dan pengulangan tekstur menjaga detail anyaman dan kain pada kedua versi GLB. Lis `gt-body-vs-seal` menyambung tepi kaca Spirit R ke lapisan dalam. Panel kanan dan kiri harus ikut berputar dengan pintu masing-masing.
- [Jarum RX-7](../src/game/assets/cars/rx7-gauges.ts) berputar bersama pemberatnya pada `vs-speed-pivot` dan `vs-tach-pivot`. Jarum kecepatan berhenti pada angka terakhir di muka meter, 180 km/j. HUD tetap menunjukkan kecepatan penuh. Saat geber di tempat, hanya jarum RPM yang bergerak. Saat keluar dari kamera kabin, kedua jarum kembali ke posisi awal.

### Mengemudi, suara dan api

- **Klakson** memakai [profil per model](../src/game/audio/vehicle-horns.ts) untuk nada, resonansi dan durasi. Pemain sekitar dalam radius 40 m mendengar profil yang sama lewat siaran `horn`. Paket lama tetap memakai penanda motor atau mobil. Uji tombol H dan sentuh, mode senyap dan jarak.

- [Mesin pemain sekitar](../src/game/audio/nearby-engines.ts) memakai maksimum tiga suara terdekat dalam 60 m, terpisah dari lalu lintas NPC. Volume mengikuti jarak tiga dimensi dan meredup di dalam ruangan. Stereo mengikuti arah kamera. Pengemudi dan penumpang tetap memakai suara kabin. Kendaraan listrik, mesin mati, kendaraan parkir tanpa pengemudi dan paket kedaluwarsa tidak menghasilkan suara mesin sekitar.
- RPM 0–1 ikut dalam siaran posisi pengemudi untuk menyinkronkan geber saat diam. Hanya terima paket dari pengemudi, kanal dan revisi aktif selama satu detik. Gunakan perkiraan transmisi untuk klien lama. Data kosmetik ini tidak masuk ke posisi server.

- **Kamera belakang mobil** mengikuti [ukuran bodi](../src/game/player/chase-camera.ts), termasuk mobil showroom yang memakai GLB. Pada layar 855 × 401 dengan zoom bawaan dan jalan datar, kamera RX-7 berada sekitar 3,2 m di belakang bumper dan 2,26 m di atas jalan. Jarak menyesuaikan ukuran mobil dan rasio layar agar bumper terlihat di antara kontrol sentuh. Saat melaju atau mundur, kamera mengikuti perpindahan mobil langsung dan menghaluskan perubahan sudut. Kamera motor, kendaraan roda tiga dan truk mempertahankan jarak semula.
- **Kamera kabin** tersedia setelah pengemudi duduk di mobil, termasuk truk Garasi dan jip sewaan Bromo. Tekan **V** atau ketuk ikon kamera untuk berpindah antara pandangan luar dan kursi pengemudi. Geser layar atau tahan klik kanan sambil menggeser mouse untuk menoleh. Setelah dilepas, pandangan kembali ke depan. Mesin boleh mati. Turun atau kehilangan kursi pengemudi mengembalikan kamera luar.
- [Kamera kabin](../src/game/player/cabin-camera.ts) mengikuti bodi yang dirender, termasuk suspensi dan perubahan tinggi dari Bengkel. Saat mengubah model, ukur posisi mata dari bantalan kursi 0 dan cek kaca depan pada GLB biasa dan versi ringan. Hanya kaca kabin pada salinan lokal dan avatar pengemudi lokal yang disembunyikan. Model lama tanpa GLB memakai [setir dan panel instrumen](../src/game/assets/cars/LegacyCabin.tsx) saat dilihat dari dalam. Tandai komponen sederhana yang digantikan dengan `simpleCockpit`.
- Di kamera kabin, gunakan **A/D**, tombol panah atau mode kemudi sentuh yang dipilih di Pengaturan. [Tangan pengemudi](../src/game/assets/cars/driver-hands.ts) dan setir memakai nilai kemudi yang sama sebelum pembatas sudut roda depan berdasarkan kecepatan. Pergelangan berputar saat tangan naik. Warna kulit dan lengan mengikuti tampilan avatar. Kamera luar tetap memakai pose avatar biasa.
- Saat mengganti GLB, ukur pusat lingkar setir, kemiringan sumbu dan jari-jarinya di [COLUMNS](../src/game/assets/cars/steering-wheel.ts) dalam meter dan radian. Pastikan kedua versi GLB memiliki geometri setir yang terpisah dari kolom di dalam mesh bodi. Sesuaikan batas kedalaman jika panel ikut berputar. [CabinSteering](../src/game/assets/cars/CabinSteering.tsx) memisahkan setir pada salinan kabin lokal dan memulihkan geometri saat kembali ke kamera luar.
- Setiap kali pengemudi masuk mobil, mesin mati. Kunci atau **K** menyalakan starter sesuai mobil. Gas dan NOS menunggu mesin aktif. Penumpang tidak mendapat kontrol pengemudi.
- **Desktop** menampilkan speedometer dan status mesin atau NOS di kanan bawah. Gunakan **WASD** atau tombol panah untuk mengemudi, **Spasi** untuk rem, **K** untuk mesin, **V** untuk kamera, **H** untuk klakson, **Shift** untuk NOS khusus Sport dan **F** untuk turun. Kontrol sentuh hanya muncul pada perangkat sentuh.
- **Menu → Pengaturan → Berkendara** menyimpan [mode kemudi](../src/ui/game-ui/DrivingSettings.tsx) di perangkat untuk mobil dan motor secara terpisah. **Setir** adalah bawaan mobil, **Analog** adalah bawaan motor. **Kiri-kanan** memakai dua tombol. Jika keduanya ditekan, arah terakhir berlaku sampai jari diangkat. Analog memakai gerakan yang sama seperti saat berjalan. Dorong untuk maju, geser untuk berbelok dan tarik ke bawah untuk mundur.
- Pada mobil, kemudi dan speedometer berada di kiri, pedal dan kunci di kanan. Kamera dan klakson berjajar di tengah bawah. Masing-masing memakai ikon 18 px, lingkaran 34 px dan area sentuh 44 × 44 px. Jika kendaraan tidak punya kamera kabin, klakson berdiri sendiri. Tahan rem atau tarik analog ke bawah selama 0,35 detik setelah berhenti untuk mundur. Pedal mengambil alih gas dan rem tanpa memutus kemudi analog. Motor memakai pedal pada mode Setir dan Kiri-kanan. Truk misi dan helikopter tetap memakai kontrol masing-masing.
- [Minimap berkendara](../src/ui/minimap/DrivingMinimap.tsx) berada di kiri bawah pada desktop dan kiri atas pada layar sentuh. Peta berputar mengikuti arah kendaraan, termasuk saat kamera menoleh. Panah tetap menghadap ke atas, penanda utara bergerak di tepi dan jangkauan bertambah saat kendaraan melaju. Ketuk peta untuk membuka peta lengkap.
- [PlayerVehicles](../src/game/vehicles/PlayerVehicles.tsx) menghitung satu transmisi per kendaraan. Kirim model dan batas normal ke [createGearbox](../src/game/audio/ride-engine-params.ts). HUD, suara mesin dan api membaca gigi yang sama. Pertahankan indikator N, R, D dan gigi 1 sampai 10. NOS tidak menggeser ambang gigi.
- **Geber saat diam** berlaku untuk semua mobil bermesin pembakaran yang dikendalikan dengan pedal, termasuk kendaraan niaga dan model lama. Nyalakan mesin, lalu tahan **Gas + Rem** atau **W + Spasi**. RPM naik sementara indikator tetap N dan kecepatan tetap 0 km/j. Lepas rem sambil menahan gas untuk melaju. Lepas gas untuk kembali ke langsam. Di layar sentuh, lepaskan juga rem sebelum 0,35 detik jika tidak ingin mundur.
- [Setelan geber](../src/game/audio/ride-engine-params.ts) mengatur batas dan laju kenaikan RPM, nada serta warna suara menurut model. Mobil dengan sampel dasar bersama tetap memakai suara keluarga mesinnya. BMW M4 CSL, GT-R, Supra, RX-7, McLaren dan Raptor memakai rekaman masing-masing. Geber tidak memberi tenaga ke roda, menggeser gigi, atau mengubah akselerasi. Sepeda motor dan truk misi memakai kontrol terpisah.
- **NOS** mengikuti `vehiclePerformance(model).sport`, termasuk Roadster, Ducati Panigale V4 R dan motor Sport (`sport-bike`). Sembunyikan tombol, indikator dan spesifikasi NOS untuk kendaraan lain. Periksa juga aktivasi keyboard dan simulasi fisika. Saat gas ditekan, NOS menambah tarikan 2,5 m/detik² selama 2,2 detik. Batas kecepatan naik 10 km/j pada mobil Sport dan Ducati, serta 15 km/j pada motor Sport lama. Isi ulang berlangsung 4 detik.
- Saat NOS aktif, semburan biru dengan ujung jingga mengikuti posisi knalpot. [Garis kecepatan](../src/game/vehicles/NitroTrails.tsx) bergerak di tepi layar saat melaju. Intensitas mengikuti laju kendaraan. Rem, mesin mati atau turun menghentikan dorongan. Pengurangan gerakan menyembunyikan kedua efek.
- **Api knalpot** menyala 0,19 detik pada setiap kenaikan gigi saat maju dengan gas terbuka, untuk mobil biasa, sport dan niaga bermesin pembakaran. Tetap tampil saat audio dimatikan. Langsam, pengereman biasa, turun gigi, mundur, masuk sesi, dan teleport tidak memicu semburan. Saat geber di tempat, McLaren, Supra, RX-7 dan GT-R punya pemicu api tersendiri yang tetap aktif meski rem ditekan. Pengaturan pengurangan gerakan menyembunyikan semua api.
- Pasang [ShiftFlame](../src/game/vehicles/ShiftFlame.tsx) di dalam grup `shell` pada [VehicleModel](../src/game/traffic/VehicleModel.tsx) supaya api mengikuti suspensi. Jip sewaan Bromo memakai bodi [Hardtop](../src/game/bromo/Hardtop.tsx) sendiri, jadi pasang efek di sana. Ukur ulang [titik knalpot](../src/game/vehicles/exhaust-tips.ts) dalam meter setelah mengganti GLB. Depan mobil mengarah ke +Z. Periksa satu pipa kiri Supra, empat pipa atas McLaren, tiga pipa tengah Civic, dua pipa satu sisi GT-R dan pipa samping truk. Delapan model tanpa pipa terbuka memakai titik di bawah bumper.
- **BMW M4 CSL 2023** (`cung-m4-csl`) memakai [rekaman mesin M4](../public/assets/audio/engine/bmw-m4-csl.wav) dari video *The Crew Motorfest – 2023 BMW M4 CSL* kiriman pengguna. [Pemutar](../src/game/audio/ride-engine.ts) mulai memuat rekaman saat pemain menuju pintu. Saat mesin dinyalakan, starter dari detik 121,40–125,80 video beralih ke langsam. Menekan gas atau menggeber lebih awal memudarkan starter dan langsung mengikuti pedal.
- [Sembilan lapisan suara BMW](../src/game/audio/turbo-engine.ts) mengikuti RPM dan beban mesin. Geber saat diam memakai bagian detik 141,68–143,51, termasuk ketukan di batas 84% dan desis saat gas dilepas. Lepas rem sambil menahan gas untuk melaju tanpa desis. Tarikan dan suara lepas gas di jalan memakai bagian detik 152–225. Hentakan naik gigi berasal dari detik 162,16 dan 207,45, sedangkan geber singkat saat turun gigi berasal dari detik 483,86. Delapan gigi dan jeda 135 ms tetap mengikuti transmisi yang dipakai HUD.
- [Suara RX-7](../public/assets/audio/engine/mazda-rx7.wav) memakai idle, geber dan letupan dari `rx-7 idle + geber.mp3`. Video 600BHP Mazda RX7 memasok starter (1,65–3,68 detik), akselerasi, perpindahan gigi dan desis turbo. Starter disimpan di detik 11,64–13,67 dalam berkas audio dan diputar sekali saat kunci dinyalakan. Sembilan lapisan mengikuti RPM. Tahan rem dan gas saat diam hingga 92% skala lalu lepas gas untuk mendengar desis dan letupan pada kedua pipa.
- HUD, suara dan nyala knalpot RX-7 mengikuti satu transmisi lima gigi dengan perpindahan pada 44, 93, 148 dan 205 km/j. Saat gas dilepas dari RPM tinggi, desis mendahului letupan sekitar 0,11 detik ketika diam dan 0,07 detik ketika melaju. Titik api mengikuti kedua ujung knalpot yang bersebelahan.
- **Toyota Supra MK4 1994** (`cung-supra`) menempati podium kanan depan Cung Motor. Harga awal Rp3.500.000 mengikuti penawaran server. [GLB dan kredit](../public/assets/vehicles/showroom/toyota-supra-mk4.txt) memakai dua pintu dan kemudi kanan. Versi standar dan ringan memakai titik knalpot yang sama.
- [Suara Supra](../public/assets/audio/engine/toyota-supra-mk4.wav) memakai sembilan lapisan mesin dari video 986HP Toyota Supra MK4. Suara turbo mengacu pada video Revolusound MOD kiriman pengguna. Saat gigi berpindah, nada dan volume beralih bertahap dengan tiga ketukan lembut “stututu”. Saat naik gigi, siulan turbo menyusul jika gas tetap diinjak. Lepas gas atau tekan rem untuk meredakannya. Lepas gas dari RPM tinggi menghasilkan enam ketukan yang makin pelan.
- Untuk menggeber Supra saat diam, tahan rem dan gas hingga 90% skala. Saat gas dilepas, desis turbo mendahului dua atau tiga letupan dan kilatan di pipa kiri. Jeda awal 105 ms saat diam dan 75 ms ketika melaju. Saat diam, satu kilatan awal menyertai desis, termasuk setelah geber singkat di bawah setengah skala. Uji kembali saat suara dimatikan dan setelah berganti mobil.
- **McLaren Spider** (`cung-velocity`) memakai [sampel dari video McLaren 720S Spider](../public/assets/audio/engine/mclaren-spider.wav) yang diberikan pengguna. Setelah bunyi kunci dan starter lokal, [pemutar mesin turbo](../src/game/audio/turbo-engine.ts) memadukan suara langsam dan knalpot mengikuti RPM. Setiap kenaikan gigi memicu satu hentakan. Saat pengemudi melepas gas dari putaran sedang atau tinggi, desis turbo dan letupan diikuti dua atau tiga kilatan api di empat pipa atas. Gas yang dibuka lagi menghentikan rangkaian letupan.
- Saat pengemudi menaikkan RPM sementara speedometer menampilkan **000**, McLaren, Supra, RX-7 dan GT-R memicu satu desis *blow-off* saat gas dilepas, termasuk setelah geber singkat. Melepas rem sambil tetap menekan gas tidak memicu desis. Pada McLaren, keempat pipa langsung menyala selama 0,16 detik bersama desis dari detik ke-16 video saat RPM mulai turun. Setelah geber kuat, letupan tambahan menyusul sekitar 0,13 detik kemudian. Saat mobil melaju, desis tetap memakai sampel terpisah.
- **GT-R** punya starter, rekaman mesin, turbo dan pelepasan tekanan sendiri. Saat diam, gas dan rem bersamaan mengaktifkan two-step tanpa memindahkan gigi. Tahan kedua pedal hingga sekitar 4.600 RPM untuk melihat kilatan di kedua pipa pada tiap bunyi “tak tak”. Waktunya mengikuti sepuluh ketukan utama dalam putaran rekaman sepanjang 1,2 detik. Saat suara dimatikan, kilatan mengikuti irama mesin sintetis. Pelepasan gas dari putaran tinggi memicu satu kilatan terakhir. Pertahankan efek suara khusus tiap mobil saat mengganti mesin umum.
- **Ford F-150 Raptor** (`cung-raptor`) memakai starter mekanis lokal yang disetel khusus. Sampel [suara diesel](../public/assets/audio/engine/ford-raptor.wav) berasal dari video Ranger Raptor yang dilampirkan pengguna. Ketukan langsam diambil dari awal video dan suara knalpot saat melaju terutama dari bagian setelah menit 5:35. Saat pemain menginjak gas dari putaran rendah, hentakan awal menyatu dengan suara mesin yang mengikuti RPM. Setiap kenaikan gigi memicu satu hentakan pendek yang melembut di gigi tinggi. [Pemutar Raptor](../src/game/audio/raptor-engine.ts) memakai suara deselerasi saat gas dilepas. Geber dua pedal memakai tarikan diesel yang sama dengan saat mobil melaju. Melepas rem sambil menahan gas tidak mengulang hentakan awal. Jika rekaman belum tersedia, game memakai suara diesel sintetis. Model `double-cabin` dan `pickup` tetap memakai suara masing-masing.
- **Wuling Air ev** tetap satu percepatan dengan indikator D. Gas dan rem bersamaan saat diam tetap senyap dan jarum RPM tetap nol. Tanpa suara mesin, starter, gas buang, api, atau perpindahan gigi. Ban, rem, klakson dan benturan tetap terdengar.

### Kerusakan dan Bengkel Jaya

[Kerusakan](../src/game/vehicles/collision.ts) mengikuti kecepatan relatif tegak lurus permukaan. Saat bergesekan menyamping, kendaraan yang melaju minimal 18 km/j hanya mendapat lecet. Benda yang dapat roboh menyerap sebagian benturan. Kontak dengan pejalan kaki paling jauh meninggalkan goresan ringan.

| Kecepatan benturan | Efek pada bodi |
|:--|:--|
| Di bawah 18 km/j | Bodi utuh |
| 18 sampai kurang dari 50 km/j | Cat lecet tanpa perubahan bentuk |
| 50 sampai kurang dari 90 km/j | Panel penyok bertahap |
| Mulai 90 km/j | Panel bisa remuk dan kamera benturan mobil aktif |

[Efek bodi](../src/game/vehicles/crumple.ts) dan notifikasi bengkel menggunakan nilai `power` yang sama. Hingga 0,2 berarti lecet, mulai 0,7 berarti remuk dan nilai di antaranya berarti penyok. Pecahan dan guncangan terkuat hanya muncul pada benturan keras. Simpan benturan terkuat tanpa menjumlahkan sentuhan kecil. Saat kendaraan dipanggil ulang, terapkan bekas benturan juga setelah GLB selesai dimuat. Servis menghilangkan goresan dan mengembalikan bentuk bodi. Ambang jatuh pengendara motor tetap terpisah.

- **Bengkel Jaya** tetap di barat Toko Cung. **Bengkel Jaya Monas** berada di sisi selatan Jl. Medan Merdeka Selatan, di sebelah timur simpang Thamrin. Pintu menghadap Monas. Navigasi mobil mengarah ke pintu servis. Dua petak parkir pengunjung berada di sebelah timurnya.
- **Bengkel Jaya Mandalika** berada di ujung barat paddock. Masuk dari jalur pit ke arah utara. Tandai pintu servis di peta Mandalika.
- Samakan [posisi servis Jakarta](../src/game/world/expansion-plan.ts) dan [pit Mandalika](../src/game/mandalika/model.ts) dengan `WorldWorkshop::BAYS` di backend. Koordinat `(x, z)` ketiga cabang adalah `(-24, -20)`, `(-126, -1221.5)` dan `(-5214, 4975.5)`. Pertahankan ID peta `bengkel-jaya-selatan` untuk cabang Monas. Uji kesesuaian posisi dengan `WORLD_QA_BACKEND=../microservices/toko-cung node --import tsx --test tests/workshop.test.mjs`.
- Tampilkan toast kerusakan sekali di tengah atas selama tiga detik lalu geser keluar ke atas. Jangan tutupi kontrol dengan petunjuk bengkel permanen.
- Semua cabang harus mudah dikenali dan aksesnya bebas pohon atau tiang. Pintu membuka saat mobil mendekat. Maju ke jalur servis untuk masuk otomatis. Tampilkan mobil yang bisa diputar, fokus pada bagian yang terkena benturan, biaya server, dan sumber dana. Bayar untuk memperbaiki, **Nanti** untuk batal, **X** untuk mundur keluar. Pertahankan suara alat servis, cat, dan konfirmasi transaksi.
- **Roda warna** di Cat bodi dan Velg memilih rona dan saturasi lewat posisi lingkaran serta kecerahan lewat penggeser. **Palet** menampilkan warna cepat. Cat bodi RGB mengikuti harga dan kepemilikan server, termasuk motor. Velg gratis dan menyimpan `stock` atau warna `#rrggbb` per kendaraan. **Love** memakai lima bukaan hati dan tutup tengah berbentuk hati. Pada motor, Viar dan Engkel hanya model dan warna velg yang dapat diubah di antara opsi roda, rem dan suspensi.
- **Cat bodi** mendukung putih, RGB, warna tersimpan, dan kembali ke cat asli. Cat tidak menghilangkan penyok. **Velg** memakai material dan tekstur GLB asli sampai diwarnai. Uji ukuran roda, diameter velg dan lebar untuk depan, belakang dan semua roda. Reset ukuran hanya memengaruhi roda yang dipilih.
- **BBK** menyediakan rem bawaan, Sport dan Brembo. Kaliper punya warna sendiri dan mengikuti kemudi, cakram berputar bersama roda. Saat tinggi **Suspensi** berubah, ban tetap menyentuh jalan. Modifikasi visual tidak mengubah performa.
- **Pasang gratis** menyimpan modifikasi velg, BBK dan suspensi bersama. Batal atau keluar membuang perubahan yang belum dipasang. Buka kembali mobil untuk mengecek hasil tersimpan. Jaga HUD ringkas dan target sentuh 44 px tanpa status “Pratinjau” atau “Terpasang”.

### Mandalika Racing

- Buka **Panduan** di tab Time Trial, Drag 1v1, Peringkat atau Car Meet. Ketuk **Tandai** di Mandalika untuk mengikuti panah, jarak dan penanda kuning ke grid putih, dua kotak kuning atau pit. Buka kembali panduan untuk menghapus penanda.
- Jika keluar lintasan setelah garis start Time Trial, arahkan kendaraan kembali ke penanda kuning. Waktu dan rekaman ghost tetap berjalan. Progres gerbang ditahan sampai mobil kembali ke ruas yang sah sebelum gerbang berikutnya. Batas percobaan 10 menit, pemeriksaan posisi, koneksi dan pengemudi tetap berlaku. Drag tetap memakai batas lajur.
- Masuki jalur pit dari ujung pembatas dekat Bengkel Jaya. Berhenti di garis kuning dan tetap di kursi pengemudi. Panel menjelaskan penyebab **Daftar mobil** terkunci. Tutup panel untuk melihat pajangan mingguan di depan paddock beserta nama dan suara. Mobil pribadi tetap bisa dikendarai. [Car Meet](../src/game/mandalika/CarMeet.tsx) memuat data di sekitar pit, memperbaruinya setiap 30 detik dan menampilkan peserta bergiliran bila melebihi 56 petak.
- Buka **Balap** di Handphone atau pintasan atas saat mengemudi di Mandalika. Mode bebas, pemanggilan dari Garasi dan akses Bengkel Jaya tetap tersedia. Hanya pengemudi kendaraan pribadi kelas Jalan, Sport atau Motor yang bisa mulai. Kendaraan niaga dan sewaan tidak ikut.
- **Time Trial** memakai start menggelinding. Berhenti di grid putih menghadap timur, aktifkan mode, lalu lewati garis kotak-kotak. Lewati 16 gerbang searah jarum jam, termasuk finis. Ghost transparan mengikuti sampel putaran terbaik pribadi per kelas tanpa collider.
- **Drag 1v1** memakai dua kotak kuning 200 m sebelum garis finis sirkuit. Buka atau terima tantangan di channel dan kelas yang sama dari lajur berlawanan. Jangan bergerak selama hitung mundur lima detik. Finis 400 m dari kotak. Gelar pemenang membutuhkan dua waktu sah. Peringkat memakai waktu terbaik per pemain, mode dan kelas sejak Senin 00.00 WIB.
- **Car Meet** di pit menerima satu mobil milik sendiri dan satu suara untuk pemain lain setiap pekan. Ketuk mobil peserta untuk memutar dan memperbesar model 3D dengan warna serta setelan saat mendaftar. Lencana Paspor bisa dipasang setelah sepuluh putaran, menang drag atau mengumpulkan tiga suara pada satu mobil.
- Rilis migrasi Laravel `2026_12_31_100000_create_world_adventure` dan backend sebelum klien. [Geometri](../src/game/mandalika/track.ts) harus sesuai dengan 1.075 titik di `config/world-mandalika.json` mulai indeks 111, titik pertama tepat di garis x lokal 90,5. Uji dengan `WORLD_QA_BACKEND=../toko-cung node --import tsx --test tests/racing.test.mjs tests/mandalika.test.mjs tests/workshop.test.mjs`, `node scripts/check-adventure-browser.mjs` dan `WorldAdventureTest` serta `WorldMobilityTest`.

### Konvoi klub mobil

Buka **Handphone → Bareng → Klub mobil**. Ketua mengundang teman ke klub. Satu anggota menekan **Buka konvoi**. Anggota lain masuk ke channel yang sama dan menekan **Ikut konvoi** di HUD saat menyetir atau di tab Klub mobil. Setiap pengemudi memakai mobil pribadi kelas Jalan atau Sport. Berhenti dalam radius 13 m dari penanda Jalan Utama. Panel membedakan anggota klub, peserta konvoi dan mobil siap. Saat dua pengemudi siap bersamaan, konvoi mulai otomatis.

Ikuti panah satu putaran Jakarta dari Jalan Utama lewat Ragunan, Pancoran, Tebet, Bundaran HI, Monas, Slipi dan Blok M. Finis di Jalan Utama. Hanya titik kumpul yang mengharuskan mobil berhenti. Ketuk progres di petunjuk jalan untuk melihat anggota, kembali ke rute atau keluar.

Uji rute dari konfigurasi server dengan `WORLD_QA_BACKEND=../toko-cung node --import tsx --test tests/jakarta-driving.test.mjs`.

Server memeriksa sesi channel, pengemudi, mobil dan posisi pada setiap pembaruan. Jika berganti kendaraan atau jeda posisi melebihi lima detik, mulai lagi dari titik kumpul. Setelah 20 detik tanpa kabar, peserta yang belum finis perlu bergabung lagi. Konvoi berakhir setelah 20 menit atau saat ditutup ketua. Jalankan migrasi Laravel `2026_12_31_110000_create_world_community` sesudah migrasi Tahap 1 dan uji `WorldCommunityTest`, `WorldAdventureTest` dan `WorldMobilityTest`.

## Saat kecepatan berubah

- Perbarui `fleet` di [performance.ts](../src/game/vehicles/performance.ts), `showroomBox` di [ride-engine-params.ts](../src/game/audio/ride-engine-params.ts) serta kedua tabel Markdown. Ukur kembali 0–60 dan 0–100 dengan gas penuh pada 60 langkah per detik. Pastikan HUD dan kedua katalog membaca nilai yang sama.
- Cocokkan batas posisi di `app/Services/World/WorldVehicles.php` pada layanan `microservices/toko-cung`. Server memakai nilai tertinggi antara 35 m/detik untuk kompatibilitas dan kecepatan maksimum model (termasuk tambahan NOS hanya untuk `SPORT_MODELS`) dibagi 3,6 lalu dibulatkan ke atas hingga dua desimal. Batas posisi ini tidak menaikkan kecepatan mobil di game.
- Jalankan `WORLD_QA_BACKEND=../microservices/toko-cung npm run check:mobil` jika kedua proyek berdampingan. Uji penerimaan kecepatan NOS dan penolakan angka berlebih di `WorldMobilityTest.php`. Saat merilis kenaikan batas, terapkan validasi server lebih dahulu agar posisi kendaraan diterima.

## Berkendara di Bromo

- Saat melintas antara Cawang dan Malang, pengemudi dan penumpang melihat terowongan selama perpindahan lokasi. Saat tiba di Malang, server memilih posisi kosong dengan jarak minimal 8 m antar pusat kendaraan di lajur masuk. Satu kendaraan beserta seluruh penumpangnya memakai hasil yang sama. Tujuan Bandara tetap memakai transisi sendiri. Lihat [perjalanan Bromo](bromo.md#perjalanan).

- Di Pos Jemplang, mobil NPC dari tol memilih di antara lima petak sisi barat dan konvoi jip di antara empat petak sisi timur. NPC melewati petak yang sudah dipakai pemain dan menunggu bila semua terisi. Tujuh petak pengunjung tambahan bebas dari rute parkir NPC. Kendaraan melambat, parkir selama 24 detik, lalu keluar lewat jalur terpisah saat aman. [Jalur parkir dan posisi marka](../src/game/bromo/jemplang-parking.ts) menyisakan ruang untuk pejalan kaki, titik kedatangan pemain dan sebelas petak sewa.

- Kunjungan yang tersimpan dapat dilanjutkan setelah sewa berakhir. Posisi berjalan aman disimpan terpisah dari kendaraan. Bila terakhir berkendara, pemain masuk di samping kendaraan yang masih tersedia atau kembali ke titik aman di Bromo. **Pulang** di HUD dan peta mengarahkan pengendara pribadi ke Tol Pakis. Saat berjalan kaki, pilih **Ke Pos Jemplang** atau gunakan **Checkpoint**. Selesaikan rombongan atau sewa sebelum mengonfirmasi kepulangan di pos. Ikuti [urutan rilis Bromo](bromo.md#rilis-dan-pengujian) untuk migrasi penyimpanan server.

- Jip sewaan dan Ford F-150 Raptor pribadi mencetak tapak sesuai posisi empat roda di pasir. Jejak memudar hingga 24 detik dan terputus saat mobil melayang, pindah tempat, atau masuk aspal. Hujan menggelapkan pasir, memunculkan genangan di bagian landai dan mengganti kepulan debu dengan cipratan pasir basah.
- Di jalur AWAS BATU dan sekitar Lautan Pasir, [kontak roda](../src/game/bromo/rock-contact.ts) mengikuti bentuk batu yang terlihat. Roda bergerak sendiri-sendiri, bodi miring dan kolong terangkat saat melintasi puncak batu. Ukuran ban dan tinggi suspensi dari Bengkel tetap diterapkan pada Raptor.
- Di tepi terbuka, [gerak kendaraan](../src/game/bromo/offroad.ts) mengikuti momentum dan gravitasi. Mendarat di tanah yang bisa dilalui tidak memindahkan mobil. Setelah 0,45 detik di lereng lebih dari sekitar 32° di luar jalan atau di zona kawah, mobil kembali berhenti di ruas kosong dekat jalan terakhir. Batas luar peta memicu pemulihan langsung. Bangunan, pagar pengaman dan pembatasan akses Jemplang tetap berlaku.
- Jalan tol dan jalan gunung sampai Jemplang dipagari [guardrail](../src/game/bromo/guardrail.ts) di kedua sisi, di dalam batas `canTraverse`. Batas tanpa penghalang yang terlihat jangan dipakai sebagai penahan. Uji: `tests/toll-rails.test.mjs`.

## Tepi air kota

- Di kota tidak ada dinding tak terlihat untuk kendaraan. Melewati tepi laut atau danau taman membuat kendaraan [jatuh dan tenggelam](../src/game/vehicles/plunge.ts), layar gelap sebentar, lalu kendaraan berdiri diam di tempat aman terakhir di jalan, menjauhi air. Gratis dan tanpa penyok. Jika belum pernah lewat jalan, dipakai jalan kosong terdekat.
- Dinding `WorldBounds` hanya menahan pejalan kaki. Tinggi kendaraan tidak boleh di bawah -4 karena server dan pemain lain menolaknya.
- Mandalika, bandara dan kampung masih memakai batas berhenti lama.
- Uji: `tests/vehicle-plunge.test.mjs`, `tests/vehicle-scene-handoff.test.mjs`, `node scripts/check-vehicle-boundaries.mjs`.
- Di Cemoro Lawang, uji turunan dan tanjakan, benturan dengan pagar pada sisi lembah serta putar balik di ujung desa. Jalankan `node --import tsx --test tests/bromo*.test.mjs tests/cemoro*.test.mjs tests/vehicle-scene-handoff.test.mjs`. Pratinjau tersedia lewat `node scripts/check-bromo-scene.mjs jejak-kering jejak-hujan kontak-batu cemoro-turunan cemoro-putar`.

## Daftar uji sebelum selesai

- [ ] Cocokkan [katalog](../src/game/showroom/models.ts), [kursi dan dimensi](../src/game/vehicles/definitions.ts), [performa](../src/game/vehicles/performance.ts) dan tabel di atas. Untuk model baru, tambah uji ID, pintu, titik api dan jumlah gigi. Periksa kecocokan ID serta batas kecepatan dengan server.
- [ ] Coba panggil, naik, starter, gas penuh sampai gigi terakhir, NOS khusus Sport, rem, mundur, matikan mesin, lalu turun. Ulangi pada mobil biasa, sport, listrik, dan kendaraan yang diubah. Amati kamera belakang pada layar HP.
- [ ] Periksa HUD desktop tanpa tombol sentuh. Di HP, uji ketiga mode untuk mobil dan motor, termasuk menahan gas saat berganti arah, membuka panel saat membelok, dan memuat ulang pilihan. Cocokkan arah panah, utara dan rute saat berbelok. Periksa tombol untuk membuka peta lengkap.
- [ ] Uji ikon kamera di layar sentuh dan **V** di desktop saat berhenti dan melaju. Cek setir kiri dan kanan, pandangan samping, tanjakan, kamera luar saat servis, serta pemulihan kaca, avatar dan sudut pandang saat turun.
- [ ] Belok kiri dan kanan sejauh mungkin saat berhenti dan melaju, lalu lepas kontrol. Periksa posisi jari, putaran logo, panel yang tetap diam serta setir kembali lurus. Ikuti [panduan pengujian landscape](tampilan-landscape.md). Jalankan `node --import tsx --test tests/ride-cabin-steering.test.mjs` untuk memeriksa titik genggaman pada model standar dan ringan.
- [ ] Periksa pengemudi dan penumpang, termasuk saat pemain lain menyambung kembali di tengah perjalanan. Coba audio senyap dan pengurangan gerakan secara terpisah.
- [ ] Uji servis, ganti komponen, batal, simpan, keluar otomatis, panggil ulang dan cek lagi setelah memuat ulang game.

Jalankan dari akar proyek. Tes tabel mendeteksi ketidaksesuaian antara dokumen dan kode. Tes efek memeriksa bahwa komponen api terpasang pada bodi dan bereaksi saat transmisi naik gigi. Uji suara memakai Chrome lokal.

```sh
node --import tsx --test tests/vehicle-*.test.mjs tests/ride-*.test.mjs tests/car-*.test.mjs tests/boarding*.test.mjs tests/workshop*.test.mjs tests/motorcycle*.test.mjs tests/showroom*.test.mjs tests/stick-drive.test.mjs tests/driving-view.test.mjs
node scripts/check-ride-shift-browser.mjs
npm run build
```

Saat aset atau kursi berubah, jalankan juga `node --import tsx scripts/check-vehicle-fit.mjs` dan tes khusus model bersangkutan. Lihat [kode model GLB](../src/game/assets/cars/), [kontrol mobil](../src/ui/hud/CarControls.tsx), [Garasi](../src/ui/hud/GarasiPanel.tsx), dan [Bengkel](../src/ui/hud/WorkshopHud.tsx).


## Riwayat perubahan

- **21 Desember 2026** — [Taycan](../public/assets/vehicles/showroom/taycan.txt) dan [Cooper S Facelift](../public/assets/vehicles/showroom/mini-cooper-s.txt) masuk Cung Motor di antara podium bundar dan motor. Harga awal dari server Rp3.250.000 dan Rp1.850.000 dari Kas usaha. Keduanya memakai ID baru kategori `showroom`, empat kursi, kemudi kiri, GLB standar dan ringan, serta modifikasi Bengkel. Taycan memiliki empat pintu dan penggerak listrik senyap dengan indikator D. Penumpang belakang Cooper S memakai pintu depan di sisinya. Kedua knalpot di tengah menyala saat naik gigi. Rilis katalog, batas kecepatan dan validasi server bersama dukungan Bengkel sebelum klien. Uji `tests/showroom-cars.test.mjs`, `WorldGarasiTest` dan `WorldMobilityTest`.

- **21 Desember 2026** — Konvoi keliling Jakarta memakai delapan titik sesudah start. HUD menawarkan tombol ikut, menampilkan jumlah mobil siap dan langkah berikutnya. Server juga memeriksa lintasan antara dua pembaruan posisi agar mobil yang melintas tetap terhitung. ID dan batas kecepatan tetap.

- **20 Desember 2026** — Kamera penumpang mendukung video lokal dengan suara game dan mikrofon opsional, termasuk saat kendaraan bergerak. Pengemudi tetap mengendalikan kendaraan. Joystick kamera dan WASD hanya untuk pemain yang berjalan. Uji `node scripts/check-photo-camera.mjs` dan `npm run check:mobil`. Tidak ada perubahan server.

- **20 Desember 2026** — Tombol kamera penumpang mengikuti posisi kursi, termasuk tempat berdiri di belakang jip. HP dan tongsis hanya tampil bagi pemain lain saat Selfie. Lihat [panduan kamera](../style-game.md). Uji dengan `node scripts/check-photo-camera.mjs`, `node --import tsx scripts/check-selfie-stick.mjs` dan perjalanan dua pemain.
- **20 Desember 2026** — Pemuatan Bromo bertahap, alokasi kedatangan Malang oleh WorldVehicles dan WorldBromo, parkir Jemplang bertambah dari 6 ke 16 petak di luar sewa. NPC jalan kota, tol dan konvoi jip memberi ruang saat pemain mundur dan menunggu setelah kontak. Rilis backend sebelum klien. Uji `tests/traffic.test.mjs`, `tests/bromo-parking.test.mjs`, `WorldMobilityTest` dan `node scripts/check-gang-drive-browser.mjs --bromo --toll`.

- **20 Desember 2026** — Vespa LX 125, klakson tiap model, roda warna dan velg Love. Uji pembelian, pemanggilan ulang, cat, velg dan reset dengan `WorldOjekTest` dan `WorldMobilityTest`. Rilis konfigurasi Ojek, WorldGarasi dan WorldWorkshop sebelum klien. Tidak perlu migrasi. ID dan performa tetap.

- **20 Desember 2026** — Panduan dan penanda Mandalika, alasan pendaftaran, deretan mobil Car Meet dan kesempatan kembali ke lintasan saat Time Trial. Terowongan Cawang–Malang dua arah memakai pemuat lokasi yang sama. Tarif, ID, kecepatan kendaraan dan akses bengkel tetap.

- **20 Desember 2026** — Konvoi klub memakai posisi kendaraan dan pengecekan kursi Mandalika yang sama. HUD menampilkan titik berikutnya dan jumlah finis. ID kendaraan, performa dan NOS tetap.

- **20 Desember 2026** — Mandalika Racing menambahkan grid drag, gerbang, jam HUD, replay ghost, peringkat mingguan dan Car Meet. Server memakai lease, kursi, model, waktu dan posisi lintasan. ID, performa, NOS dan jalur servis tetap.

- **20 Desember 2026** — HUD Bromo memisahkan kepulangan dari sewa jip. Status penumpang berada di bawah profil. Tombol **Kursi** di baris atas membuka enam pilihan berukuran sama di kanan layar. Pada layar pendek, tombol turun penumpang berada di kiri pintasan Checkpoint. Pemilihan enam jip dan enam kursi, konfirmasi patungan serta pengembalian memakai aturan server yang sama. Pelataran Pos Jemplang mendapat marka petak sewa, jalur pejalan kaki dan papan keluar ke Jakarta. Jalur NPC, ID, tarif, performa dan kapasitas tetap. Uji dua pemain lulus untuk patungan, pilihan kursi, pengembalian jip, kepulangan lewat pos dan perjalanan pulang dengan Raptor.

- **20 Desember 2026** — Ducati Panigale V4 R memakai kemiringan bergaya balap saat menikung, termasuk tampilan pemain lain. Uji arah, transisi dan kontak ban pada kedua versi GLB. ID, kendali, kecepatan dan batas server tetap sama.

- **20 Desember 2026** — Bengkel Jaya dibuka di pit Mandalika dengan validasi lokasi server dan alur servis yang sama seperti di Jakarta. Mesin pemain lain kini mengikuti RPM dan posisi, termasuk ketika digas di tempat. Uji lokasi servis, perbaikan, audio stereo dan kedaluwarsa paket.

- **20 Desember 2026** — BMW M4 CSL mendapat rekaman khusus untuk starter, langsam, geber, akselerasi dan perpindahan gigi. Uji Web Audio di Chrome lulus untuk tujuh kali naik dan turun gigi, melepas pedal, mengganti mobil dan mode senyap. Uji starter memeriksa peralihan ke gas sebelum starter selesai. ID, kecepatan, rasio gigi, api knalpot dan data server tetap sama.

- **20 Desember 2026** — Kamera dan klakson pindah ke tengah bawah di layar sentuh. NOS beserta api dan garis kecepatan hanya untuk Sport. Batas server dan katalog mengikuti kategori yang sama. Benturan ringan meninggalkan lecet, benturan sedang membuat penyok, dan remuk mulai 90 km/j. Uji peralihan tahap, servis dan kontrol beberapa jari.

- **20 Desember 2026** — HUD desktop memakai keyboard dan indikator mesin atau NOS. Pengaturan berkendara menyediakan Setir, Analog dan Kiri-kanan. Minimap mengikuti arah kendaraan dan mempertahankan rute aktif. Perubahan ini mempertahankan ID kepemilikan, performa, Garasi, Bengkel dan data server.

- **20 Desember 2026** — Bengkel Jaya Selatan pindah ke seberang Monas. Lot `partner-7` kembali menjadi ruko. Cabang Monas memakai lot `workshop-monas`, dengan akses mobil di antara dua bagian trotoar. Rilis game dan backend bersama agar lokasi servis, cat dan modifikasi cocok. Tidak perlu migrasi data. Uji `WorldMobilityTest` memastikan lokasi lama tidak lagi menerima layanan.

- **20 Desember 2026** — Kamera luar mobil didekatkan dan mengikuti kemiringan jalan. Uji `tests/ride-camera.test.mjs` mencakup tampilan RX-7 pada 855 × 401, bodi mobil showroom, zoom, belokan dan tanjakan dalam orientasi landscape. Kamera kabin, kepemilikan, performa dan data server tetap sama.

- **20 Desember 2026** — Jip wisata dan mobil NPC dari Pakis kini parkir di Jemplang. Manuver di Penanjakan, sewa, kepemilikan, performa kendaraan pemain dan batas server tetap sama. Uji [parkir Jemplang](../tests/bromo-parking.test.mjs) lulus untuk enam petak, termasuk empat menit simulasi kedatangan dan keberangkatan bersamaan serta pemeriksaan jalur saat semua petak sewa terisi.

- **20 Desember 2026** — Kedua GLB RX-7 memakai kabin VeilSide yang diperbarui (`?v=2`). Kamera, pusat setir dan sambungan kaca disesuaikan. Jalankan `tests/mazda-rx7.test.mjs`, `tests/ride-cabin.test.mjs` dan `tests/ride-cabin-steering.test.mjs` untuk memeriksa material, jarum, celah di pilar depan, pintu dan genggaman tangan. Pembaruan kabin mempertahankan ID `cung-rx7`, harga, suara, api knalpot, performa, Garasi, Bengkel dan data server.

- **19 Desember 2026** — RX-7 masuk Cung Motor. Uji pembelian, pencegahan tagihan ganda, pemanggilan, Bengkel, kapasitas dua kursi dan validasi posisi pada 255 km/j atau 265 km/j dengan NOS di `WorldGarasiTest` dan `WorldMobilityTest`. Jalankan juga `tests/mazda-rx7.test.mjs`, tes kamera, tes titik knalpot dan `scripts/check-ride-shift-browser.mjs`.

- **19 Desember 2026** — Tangan pengemudi dan setir bergerak bersama di kamera kabin. Uji titik genggam, putaran dua arah dan pemulihan geometri lulus pada mobil showroom, jip Bromo dan truk, termasuk versi ringan. Posisi kamera beberapa mobil dan sudut pandang layar tegak disesuaikan. ID, kursi, fisika, kecepatan serta data server tetap sama.

- **19 Desember 2026** — Kamera kabin mengikuti posisi pengemudi dan kemiringan mobil. Uji mencakup pergantian kamera, batas pandangan, pemulihan kaca, perpindahan lokasi dan akses khusus pengemudi. Kepemilikan, kecepatan, fisika, suara serta data server tetap sama.

- **19 Desember 2026** — Kendaraan kota dipanaskan sebelum masuk dunia, dengan progress bar di layar memuat. Kemunculan pertama di Mac M3 turun dari 485–1.306 ms per frame (lite: 88–586 ms) menjadi 17–70 ms. Uji: `scripts/check-vehicle-warmup-browser.mjs`, `tests/explorer-lifecycle.test.mjs`.

- **18 Desember 2026** — Motor melintasi trotoar tanpa kerusakan. Katalog Perlengkapan menampilkan helm full-face dan jaket balap atau motocross. Uji mencakup sapuan Rapier hingga dinding, pemakaian dan pelepasan pada kedua avatar, serta beli dan ganti perlengkapan tanpa mengubah kepemilikan lama.

- **18 Desember 2026** — Ducati Panigale V4 R menggantikan Eclipse RS. Uji mencakup kepemilikan lama, dua versi GLB, posisi tangan, spesifikasi, enam gigi, suara dan kesesuaian batas kecepatan klien dengan server. Jalankan juga `tests/motorcycles.test.mjs`, `tests/showroom-catalog.test.mjs`, `WorldGarasiTest` dan `WorldMobilityTest`.

- **18 Desember 2026** — Pemulihan kunjungan Bromo memakai posisi berjalan yang sudah diperiksa saat sinkronisasi mobilitas. Pos Jemplang menyediakan pilihan pulang dengan konfirmasi sesudah rombongan selesai. Batas sewa 120 detik saat rombongan tidak aktif, kepemilikan, performa dan kapasitas kendaraan tetap sama.

- **18 Desember 2026** — Medan dan bahu jalan Cemoro Lawang diperbaiki. Jip dan Raptor mendapat jejak ban, cipratan pasir basah, gerak suspensi per roda di batu, lompatan dari tepi terbuka dan pemulihan di jalan. Pengemudi dan penumpang berbagi posisi bodi. ID kendaraan, sewa, kepemilikan, serta batas kecepatan biasa dan NOS tetap.

- **18 Desember 2026** — Di Mandalika, Garasi dapat memanggil kendaraan milik pemain di permukaan datar sepanjang akses dermaga, pit, dan sirkuit. Batas berkendara mengikuti medan pantai. Peta berkendara menampilkan lintasan Mandalika. Kepemilikan, spesifikasi dan batas kecepatan tetap. Uji geometri ada di `tests/mandalika.test.mjs`.

- **18 Desember 2026** — Peringatan batas di Bromo tidak lagi muncul di setiap tikungan. Mobil selain jip dan Raptor mendapat alasan serta arahan parkir saat mendekati jalur tertutup di Jemplang. Uji menyusuri semua rute dengan jip, MPV dan Raptor.

- **18 Desember 2026** — Jip sewaan Bromo mendapat profil geber saat diam dan satu titik api di bawah bumper belakang. Batas normal 86 km/j dan NOS 96 km/j tetap. Uji geber, api saat naik gigi, dan kesesuaian batas dengan server lulus. Simulasi MPV menuju Pakis memakan waktu 34 detik dengan target 125 km/j.

- **18 Desember 2026** — Tampilan armada parkir, pembatas fisik dan tombol interaksinya di depan warung dihapus. Paket yang menunggu diangkat dan kurir yang sedang mengantar tetap muncul. Uji mencakup jalur ke kebun dan akses garasi di kedua sisi jalan.

- **18 Desember 2026** — Garasi fisik level 3–5 mendapat pintu gulung otomatis, pembatas fisik, kamera dalam ruangan, dan tampilan koleksi 3D. Panel dan ruang garasi memakai sumber kendaraan serta model yang sama. Tes mencakup level, ukuran kendaraan, pilihan koleksi dan akses pintu di kedua sisi jalan.

- **18 Desember 2026** — Garasi rumah terhubung ke panel koleksi kendaraan dan aksi panggil yang sudah ada. Lokasinya mengikuti sisi jalan rumah di setiap Kampung.

- **18 Desember 2026** — Desis, siulan dan ketukan turbo Supra disetel ulang dari cuplikan Revolusound MOD sekitar detik 4,94, 6,71 dan 8,16. Sampel pendek berhenti setelah tiga ketukan dan siulan menempati detik 12,30–13,08 di berkas WAV. Uji Web Audio memeriksa penurunan volume di kelima perpindahan gigi. Setelan transmisi, akselerasi dan waktu nyala api tetap sama.
- **18 Desember 2026** — Suara turbo Supra diolah dari cuplikan sekitar 01:39 dan 09:56 pada video 986HP. Rekaman tambahan pada detik 11,64–12,30 memakai empat ketukan pertama untuk versi pendek. Uji Chrome memeriksa jumlah ketukan, lima perpindahan gigi ke kedua arah, lepas gas dengan dan tanpa letupan, geber di tempat, serta mode senyap.
- **18 Desember 2026** — Saat diam, McLaren menyemburkan api sejak gas dilepas setelah geber singkat. GT-R menyemburkan api berulang selama two-step. Uji mencakup sinkronisasi dengan rekaman, kedua urutan pelepasan pedal dan tampilan 3D dengan keyboard serta layar sentuh.
- **18 Desember 2026** — Toyota Supra MK4 1994 masuk Cung Motor. Uji mencakup pembelian, pemanggilan, dua kursi, geber saat diam, lima perpindahan naik, desis turbo dan api knalpot.

- **18 Desember 2026** — Geber dua pedal untuk semua mobil bermesin pembakaran. Uji 3D mencakup 19 model bermesin pembakaran dan Wuling Air ev. Uji Web Audio memeriksa desis McLaren, Supra, RX-7 dan GT-R, tarikan diesel Raptor, serta kedua urutan pelepasan pedal.
- **18 Desember 2026** — Suara McLaren Spider mengikuti rekaman 720S Spider. Pengemudi bisa menggeber dengan dua pedal. Uji di Chrome mencakup geber saat diam, enam perpindahan gigi, letupan saat gas dilepas, api knalpot dan mode senyap.

- **18 Desember 2026** — Kecepatan normal 10 mobil Cung Motor diselaraskan dengan varian acuan. Ambang pertama dan jeda gas tetap. Gigi berikutnya menjangkau kecepatan baru. Uji meliputi perpindahan gigi, api, audio khusus, NOS, tabrakan, lampu rem pemain lain dan batas posisi server. Motor, Cung Niaga, dan kendaraan lama mempertahankan batas sebelumnya.

- **18 Desember 2026** — Bandara Soekarno-Hatta menjadi adegan terpisah. Mobil pribadi masuk lewat gardu Gerbang Tol Cawang (pengemudi memilih Bromo atau Bandara sebelum gardu) dan keluar lewat gerbang barat bandara. Batas kendaraan, ringkasan peringatan tepi dan panggil mobil memakai area bandara. Uji: tests/airport.test.mjs.

- **19 Desember 2026** — Gardu tol berbayar: Cawang (ke Bromo atau Bandara), Pakis arah Jakarta dan gerbang keluar bandara masing-masing Rp50.000 dari Kas usaha atau Tabungan. Mobil pemain direm di mesin sampai server menerima pembayaran (`tollLimit(p, paid)`); penyeberangan tol dan bandara hanya berlaku untuk gardu yang sudah dibayar, lalu status bayar direset. Uji: tests/airport.test.mjs, tests/bromo.test.mjs.

- **19 Desember 2026** — Gerbang Tol Pakis arah Jakarta menahan mobil di garis mesin pada kedua lajur, karena jalan dari Jemplang masuk ke lajur yang terbuka. Pintu pulang di ujung tol menerima kedua lajur setelah tol dibayar, dan mobil yang belum bayar mendapat pesan "Bayar di Gerbang Tol Pakis dahulu". Tujuan di Cawang mengikuti tombol Arah di peta (Bromo/Bandara). Uji: tests/airport.test.mjs, tests/bromo.test.mjs.

- **19 Desember 2026** — Player.tsx mengenali bandara di tiga pengecekan wilayah (teleport tepat tanpa snap ke trotoar kota, pemulihan setelah benturan, dan penempatan awal). Sebelumnya turun dari mobil di bandara memindahkan pemain kembali ke kota.

- **19 Desember 2026** — Lompatan mobil ke bandara disimpan untuk adegan bandara (`PlayerVehicles airport`), sama seperti Bromo. Sebelumnya adegan kota memakai lompatan itu lebih dulu, sehingga adegan bandara memuat mobil dari posisi lama di Cawang dan pemain kembali ke kota.

- **19 Desember 2026** — Kendaraan bisa jatuh ke laut dan danau kota lalu kembali ke jalan. Guardrail dipasang di jalan tol dan jalan gunung Bromo. Kepemilikan, kerusakan, performa dan batas server tetap. Uji: tes di bagian Tepi air kota dan `tests/toll-rails.test.mjs`.

- **20 Desember 2026** — Jip sewaan Bromo dipakai bersama: anggota rombongan naik tanpa ajakan, memilih kursi, gantian menyetir saat berhenti, dan berdiri di belakang jip terbuka. `vehicle-mount` menerima `seat` hanya untuk `bromo-jeep`. Uji server dan klien lulus; tampilan berdiri belum dicek di browser.
- **20 Desember 2026** — Semua kendaraan pribadi, termasuk motor, bisa dipanggil di Bromo antara jalan tol dan Pos Jemplang, lalu pulang lewat Gerbang Tol Pakis. Jalur setelah pos tetap khusus jip dan Ford Raptor, dan hanya Raptor yang bisa dipanggil di sana. Penumpang dan pengemudi tidak lagi terlempar dari kursi saat HP memuat Bromo: server dan klien menahan kursi sampai 20 detik, juga saat koneksi putus sebentar. Kecepatan, kepemilikan dan kerusakan tetap. Uji: tests/vehicle-summon.test.mjs, tests/mobility-poll.test.mjs.
