# Jakarta di HP 4 GB dan pembanding Unity Android

> **Target sejak 30 Desember 2026 adalah HP dengan RAM 8 GB ke atas**, sesuai pasar pekerja kantor. HP 4 GB tetap bisa mencoba dengan pengaturan hemat di halaman ini, tetapi tidak lagi menjadi syarat rilis. HP tidak diblokir berdasarkan RAM karena Safari di iPhone tidak melaporkan angkanya. Rute 25 menit di bawah ini dipakai untuk menguji HP 8 GB.

[Buka laporan lengkap dengan gambar dan unduhan data](hp-4gb.html)

## Pemuatan bertahap dan panggilan gambar

**Saat 15 NPC dan 3 mobil pemain melintas bersamaan, median panggilan gambar turun sekitar 27%.** Rata-rata setelah semua model siap tetap di batas 30 FPS. Ini pengujian Chrome desktop dengan profil HP 4 GB pada 28 Desember 2026. Belum ada pengukuran di HP fisik.

Ada dua skenario, masing-masing dijalankan sekali sebelum dan sekali sesudah perubahan. Pada skenario serentak, jumlah NPC langsung naik dari 0 ke 15. Pada skenario bergelombang, jumlahnya naik dari 0 ke 6, 12, lalu 15. Civic merah, Innova dan GT-R pemain tetap ada di setiap tahap. Versi awal sudah memakai enam GLB NPC ringan. Semua sesi memakai Chrome 159, Apple M3 Pro, 844 × 390, DPR 1, delapan inti yang dilaporkan, grafis Rendah, tanpa bayangan, AUTO 30 FPS dan kamera yang sama.

### Saat 15 NPC masuk serentak

| Ukuran | Sebelum | Sesudah |
| --- | ---: | ---: |
| FPS rata-rata selama tiga detik pertama | 28,8 | 30,0 |
| Jeda terpanjang saat masuk | 142,5 ms | 72,2 ms |
| P95 antarframe saat masuk | 35,9 ms | 38,1 ms |
| Waktu sampai 15 bodi NPC lengkap terdeteksi | 0,49 dtk | 1,23 dtk |
| Median panggilan gambar saat 18 mobil sudah tampil | 1.466 | 1.075 |
| FPS rata-rata saat 18 mobil sudah tampil | 30,0 | 30,0 |
| P95 antarframe saat 18 mobil sudah tampil | 34,7 ms | 36,4 ms |
| Geometri tersimpan di akhir putaran pertama | 1.023 | 874 |

Jeda terburuk berkurang 49%, tetapi p95 sedikit naik. Antrean menyebarkan pekerjaan ke beberapa frame. Selama menunggu, mobil memakai bentuk sementara. Posisi dan tabrakannya tetap aktif. Waktu sampai semua model lengkap dihitung dari akumulasi waktu frame sampai skrip mendeteksi 15 bodi NPC dan 3 bodi pemain sekaligus.

### Memori saat jalan ramai

Puncak terukur selama 12 detik pertama setelah 15 NPC dan 3 mobil pemain tampil lengkap, dalam MiB.

| Skenario dan ukuran | Sebelum | Sesudah |
| --- | ---: | ---: |
| Serentak · heap JavaScript | 183,3 | 175,5 |
| Serentak · RSS proses render | 524,8 | 987,7 |
| Serentak · RSS proses GPU | 231,9 | 314,2 |
| Bergelombang · heap JavaScript | 189,6 | 188,1 |
| Bergelombang · RSS proses render | 523,9 | 565,1 |
| Bergelombang · RSS proses GPU | 224,0 | 202,5 |

**Belum ada bukti RAM total turun.** Heap JavaScript turun sedikit, sedangkan puncak memori fisik proses render Chrome (RSS) naik. Bahkan sebelum NPC masuk, RSS render pada uji serentak sudah berbeda jauh, 544,1 dan 919,1 MiB. Heap termasuk dalam memori proses dan sebagian memori dapat dipakai bersama. Ketiga ukuran ini tidak bisa langsung dijumlahkan. Profil 4 GB mengaktifkan jalur grafis HP di Chrome desktop tanpa membatasi RAM fisiknya.

Setelah NPC keluar dan game diberi waktu 65 detik untuk melepas aset, puncak heap pada uji serentak berubah dari 128,9 ke 133,0 MiB dan pada uji bergelombang dari 132,1 ke 128,4 MiB. Ketiga mobil pemain tetap ada.

### Saat NPC masuk bergelombang

Jeda terpanjang saat 6 NPC pertama masuk turun dari 101,8 ke 49,8 ms. Saat jumlah NPC naik dari 12 ke 15, jeda terpanjang turun dari 83,0 ke 50,7 ms. Pada beban penuh, median panggilan gambar turun dari 1.465 ke 1.074 dan rata-rata tetap 30 FPS di kedua putaran.

### Perubahan pada kendaraan

Satu URL bodi warga hanya masuk antrean sekali. Model yang dipanggil pemain didahulukan sesudah unggahan aktif. Game menyiapkan hingga delapan mesh per frame untuk mobil warga yang ringkas. Dua model warga yang sering muncul tetap disiapkan di lobi. Saat model lain menunggu, game bisa membaca satu berkas berikutnya lebih awal.

Panel yang memakai material sama digabung saat pembuatan GLB khusus NPC. Pintu warga tetap tertutup. Roda, kaliper, lampu dan cat tetap terpisah sesuai fungsinya. Jumlah mesh Civic turun dari 46 ke 26, Innova dari 54 ke 33, Mazda 3 dari 55 ke 35, GT-R dari 104 ke 61, RX-7 dari 99 ke 75 dan Supra dari 48 ke 36. Enam berkas turun dari 3,27 ke 3,01 MB. Keenam tangkapan layar mobil pemain sebelum dan sesudah identik dalam uji satu mobil. Patroli, garasi dan modifikasi pemain tidak memakai berkas NPC.

### Cara mengulang perbandingan

```sh
QA_TRAFFIC=burst QA_OUTPUT=/tmp/tcw-burst node scripts/check-city-refresh-browser.mjs
QA_TRAFFIC=1 QA_OUTPUT=/tmp/tcw-staged node scripts/check-city-refresh-browser.mjs
```

Jalankan bergantian. Simpan hasil tiap versi ke folder terpisah. Setiap putaran terukur berlangsung 12 detik setelah model siap, dengan satu pengulangan pada beban penuh. Pengukuran puncak hanya mencakup waktu sampel yang dicatat. Kamera mengikuti lintasan uji, tanpa seluruh AI persimpangan, HUD, avatar pemain dan koneksi multipemain produksi.

## Simulasi jalan ramai

Bagian berikut menyimpan dua sesi awal sebelum penggabungan panel dan perubahan antrean. Gunakan bagian paling atas untuk perbandingan pada revisi yang sama.

**Tiga mobil pemain dan 15 NPC tampil bersamaan pada rata-rata 30 FPS** di dua sesi Chrome setelah semua model siap. Selang antarframe p95 pada empat putaran terpadat berada di 34,7–36,5 ms. Hasil ini berlaku pada simulasi desktop, dengan batas FPS yang dipakai web di profil HP 4 GB.

Tanggal pengujian 28 Desember 2026. Tiga mobil pemain melaju di Jalan Utama, yaitu Civic, Innova dan GT-R. Kamera mengikuti Civic merah. Mobil warga lewat searah dan dari arah berlawanan. Gelombang pertama memakai Mazda 3, Innova dan Civic. Setelah jumlahnya mencapai 12, satu Supra, satu GT-R dan satu RX-7 ikut masuk. Tiga mobil sport sekaligus adalah beban uji yang sengaja dibuat berat.

Tabel menunjukkan rentang FPS dan p95 dari kedua sesi bertahap. Tiap angka memori adalah puncak sampel tertinggi pada tahap itu, dari dua sesi.

| Tahap, selalu dengan 3 mobil pemain | FPS rata-rata | p95 (ms) | RSS render (MiB) | RSS GPU (MiB) | Heap JS (MiB) |
| --- | ---: | ---: | ---: | ---: | ---: |
| Tanpa NPC | 30,0 | 35,0–35,1 | 735,4 | 266,5 | 160,9 |
| 6 NPC | 30,0 | 49,0–50,1 | 748,0 | 242,1 | 171,0 |
| 12 NPC | 30,0 | 34,5–34,9 | 766,4 | 243,5 | 182,6 |
| Saat 3 mobil sport masuk | 29,7–30,0 | 35,3–37,3 | 572,8 | 226,8 | 185,0 |
| 15 NPC | 30,0 | 35,0–35,1 | 581,4 | 233,5 | 196,3 |
| 15 NPC, ulang | 30,0 | 34,7–36,5 | 580,7 | 231,3 | 207,3 |
| 65 detik setelah NPC pergi | 29,9–30,0 | 34,6–35,7 | 431,1 | 162,2 | 132,1 |

### Rincian waktu antarframe

Setiap sesi dimulai di Chrome baru. Setiap penambahan kendaraan diukur selama tiga detik. Sesudah model siap, kamera menempuh rute 12 detik yang sama. Uji paling ramai diulang sekali tanpa melepas mobil. Kemudian seluruh NPC dilepas dan kamera mengulang rute dengan tiga mobil pemain setelah 65 detik. Skrip mencatat waktu setelah Three.js mengirim gambar dan memeriksa bodi yang benar-benar digambar.

Nilai p95 sebesar 40 ms berarti 95% selang antarframe paling lama 40 ms. Angka tinggi menandakan gerakan sesekali tersendat meskipun FPS rata-rata mendekati 30.

**Jeda saat kendaraan masuk.** Pada percobaan awal terpisah, kenaikan langsung dari 6 ke 15 NPC mencatat satu jeda 381,4 ms dan rata-rata 27,1 FPS selama tiga detik. Pada dua sesi dengan tahapan 6, 12, lalu 15 NPC, jeda terpanjang saat tiga mobil sport masuk adalah 79,1 dan 76,6 ms. Urutan ini belum cukup untuk memastikan sumber jeda. Dalam kedua sesi bertahap, p95 saat 6 NPC melintas mencapai 49,0–50,1 ms, melebihi sasaran 40 ms meskipun rata-rata tetap 30 FPS.

**Beban gambar.** Median per frame naik dari sekitar 723 ribu menjadi 1,25 juta segitiga, dan dari 465 menjadi sekitar 1.465 panggilan gambar. Dari tahap 12 ke 15 NPC, jumlah tekstur naik dari 119 ke 184. Uji lanjutan di Android sebaiknya merekam kemunculan beberapa mobil berbeda untuk pertama kalinya, lalu mengulang ruas yang sama saat aset sudah tersedia.

### Cara membaca memori

Pada putaran terpadat, heap JavaScript memuncak di 207,3 MiB. Setelah tidak ada NPC selama 65 detik, puncak heap pada putaran kembali berada di 131,1–132,1 MiB. Kedua sesi kembali ke 729 geometri dan 118 tekstur, sama seperti sebelum NPC masuk. Angka ini hanya mencakup satu siklus pelepasan per sesi.

Skrip mengambil sampel sekitar dua kali per detik. RSS menunjukkan halaman memori yang sedang berada di RAM menurut `ps`, dipisahkan antara seluruh proses renderer milik Chrome pengujian dan proses GPU. Heap adalah memori JavaScript terpakai yang dilaporkan V8 untuk tab uji. **Jangan jumlahkan ketiganya.** Heap berada di dalam proses renderer, halaman dapat dipakai bersama dan tiap puncak dapat terjadi pada waktu berbeda. RSS juga bisa turun saat sistem operasi mengelola halaman memori.

### Batas simulasi dan cara mengulangnya

Chrome desktop di Apple M3 Pro memakai layar sentuh simulasi 844 × 390, DPR 1, delapan inti yang dilaporkan, `deviceMemory=4`, grafis Rendah, kamera 58°, pukul 14.30, tanpa bayangan dan pembatas AUTO 30 FPS. Pengaturan RAM hanya memilih jalur render 4 GB. CPU, GPU, pendinginan dan kapasitas RAM tetap milik komputer.

Uji memakai peta kota, model pemain dan NPC, pemuatan kendaraan dan fisika Rapier dari game. Gerak mengikuti lintasan uji sepanjang 39 meter yang diulang agar kamera selalu melihat lalu lintas padat. Sesi ini tidak menjalankan seluruh AI persimpangan, avatar pemain, HUD atau koneksi multipemain. Hasil ini belum membuktikan 30 FPS selama 25 menit di Android.

Jalankan dari akar proyek pada macOS atau Linux dengan Chrome terpasang.

```sh
QA_TRAFFIC=1 QA_OUTPUT=/tmp/tcw-traffic-road node scripts/check-city-refresh-browser.mjs
```

[Skrip pengukuran](../../scripts/traffic-profile.mjs) menulis `results.json` dan gambar untuk 6, 12 dan 15 NPC. Kolom `frames` mengikuti urutan `frameColumns`. Gunakan folder keluaran berbeda untuk menyimpan tiap sesi.

## Hasil web pada 28 Desember 2026

Pada simulasi HP, jumlah segitiga per frame turun 19–36% di empat lokasi. Waktu antarframe p95 di Chrome desktop tetap sekitar 16,7–16,8 ms. Hasil ini menunjukkan berkurangnya pekerjaan menggambar kota. Target 30 FPS selama 25 menit di HP 4 GB masih perlu dibuktikan pada perangkat fisik.

Pembanding awal memakai commit `63f501cb`. Kedua pengukuran memakai adegan kota, kamera dan pengaturan yang sama. Angka di tabel adalah median 90 frame setelah menunggu 1,8 detik di setiap lokasi.

| Kamera | Draw calls sebelum → sesudah | Segitiga sebelum → sesudah | Perubahan segitiga |
| --- | ---: | ---: | ---: |
| Depan Toko Cung | 150 → 147 | 218.208 → 160.942 | −26% |
| Jalan utama | 279 → 230 | 261.570 → 175.554 | −33% |
| Pasar | 287 → 238 | 257.917 → 165.169 | −36% |
| Semanggi | 64 → 63 | 281.702 → 228.184 | −19% |
| Kembali ke toko | 150 → 147 | 218.208 → 160.942 | −26% |

### Temuan dan perubahan

- **Pemuatan awal.** Permintaan model GLB unik di depan toko turun dari 27 menjadi 15. Dua belas berkas yang ditunda berukuran total 5,46 MiB di disk. Penghematan transfer bergantung pada cache. Kapal dan ombak menyumbang 4,63 MiB. Bangunan di Monas, GBK, Ragunan dan Pancoran kini dimuat saat mendekat.
- **Jalan dan taman.** Sebelumnya 2.834 bagian lantai taman dikirim ke GPU di setiap sudut kamera. Dari depan toko kini hanya 286 bagian. Batas tiap kelompok objek mengikuti ukuran dan rotasi aslinya. Saat kamera diam, game melewati penghitungan ulang jika pengaturan bayangan juga tetap.
- **Tekstur dan memori.** Empat papan yang menayangkan satu iklan memakai satu tekstur bersama. Di depan toko, penghitung tekstur Three.js turun dari 26 ke 20. Setelah pantai dan Monas, kembali ke toko mengurangi penghitung dari 33 ke 27 setelah model pesisir dilepas. Penghitung ini tidak mengukur RAM dalam byte.
- **Keramaian.** Pada grafis Rendah, dua NPC terdekat bisa memakai model lengkap. Sisanya memakai model kerumunan. Model kerumunan di luar jangkauan animasi 90 m disembunyikan. Truk misi yang menganggur dan detail parkiran jauh berhenti digambar. Tabrakan dan misi tetap aktif.

Pembatasan khusus perangkat memakai deteksi layar sentuh dengan RAM yang dilaporkan paling banyak 4 GB atau prosesor hingga empat inti. Browser yang tidak memberikan data RAM hanya bisa dikenali melalui jumlah inti untuk pembatasan ini. Pemilahan bagian jalan dan taman serta berbagi tekstur berlaku di semua perangkat.

### Mobil yang melintas

Sebelum optimasi kendaraan, satu frame di depan toko dengan pemain, NPC, lalu lintas dan HUD memuat sekitar 297 ribu segitiga. Saat kembali ke lokasi yang sama dan sedan warga melintas, satu frame mencapai 473 ribu. Empat bagian bodi sedan saja menyumbang sekitar 88 ribu segitiga. Karena kendaraan terus bergerak, pengukuran berikut mengisolasi satu mobil pada kamera yang sama.

| Mobil | Segitiga dengan NPC biasa | Segitiga dengan NPC ringan | Penurunan | Segitiga dengan mobil pemain di kedua profil |
| --- | ---: | ---: | ---: | ---: |
| Civic | 174.476 | 43.311 | 75% | 169.700 |
| Innova | 91.218 | 34.507 | 62% | 86.442 |
| Mazda 3 | 76.175 | 35.053 | 54% | 71.399 |
| GT-R | 265.982 | 58.401 | 78% | 261.206 |
| RX-7 | 211.569 | 39.493 | 81% | 206.793 |
| Supra | 58.081 | 29.951 | 48% | 53.305 |

Chrome merender satu kendaraan per giliran pada layar sentuh 844 × 390, delapan inti, DPR kanvas 2, tanpa bayangan. Profil 8 GB memakai berkas NPC sebelumnya. Profil 4 GB memakai salinan khusus lalu lintas. Kedua profil tetap memakai aset seluler yang sama untuk mobil pemain. Keenam pasang gambar mobil pemain identik. Angka mencakup seluruh adegan uji, termasuk pengemudi pada giliran NPC. Persentase ini tidak berlaku untuk seluruh kota atau FPS.

```sh
QA_4GB=1 QA_OUTPUT=/tmp/tcw-traffic node scripts/check-blueprint-cars-browser.mjs
```

[Skrip pembanding](../../scripts/check-blueprint-cars-browser.mjs) menyimpan `traffic.json` dan gambar tiap mobil. Total ukuran enam berkas GLB untuk NPC turun dari 10,76 MB menjadi 3,27 MB. Hanya Innova dan Mazda 3 dari enam mobil ini yang dimuat di lobi. Ukuran unduhan keduanya turun dari 1,63 MB menjadi 0,86 MB.

Setelah keenam mobil dirakit dengan `makeCar` dalam kondisi standar, ukuran gabungan buffer geometri turun dari 16,35 MB menjadi 4,34 MB. Pengukuran menjumlahkan `byteLength` array atribut dan indeks unik tiap mobil, tanpa tekstur, salinan GPU atau memori browser. Titik putar pintu, roda dan kaliper tetap sama. Selisih batas luar model di tiap sumbu kurang dari 4 mm.

Jika mobil pemain dengan model yang sama muncul, game juga memuat berkas pemain. Pada simulasi 4 GB, setelah enam berkas lobi selesai dimuat, Mazda 3 dan Innova pemain lain memakai berkas semula dan GT-R pemain lain tetap menampilkan kap modifikasi. Ukur puncak memori dan jeda saat mobil warga dan pemain terlihat bersamaan di HP.

### Beban yang masih perlu diukur

Penghitung geometri di rute kamera naik dari 181 saat masuk ke 305 setelah kembali dari Monas. Sebagian aset dipakai bersama dan tetap tersimpan. Periksa apakah pemakaian memori mendatar setelah beberapa putaran di HP dan apakah pemuatan ulang kapal menimbulkan jeda saat mendekati pantai.

### Mengulang pemeriksaan di komputer

```sh
QA_4GB=1 QA_OUTPUT=/tmp/tcw-4gb node scripts/check-city-refresh-browser.mjs
```

[Skrip uji](../../scripts/check-city-refresh-browser.mjs) menghasilkan `results.json` dan gambar landscape. Chrome dijalankan dengan layar sentuh 844 × 390, DPR 1, delapan inti yang dilaporkan, `deviceMemory=4`, pukul 14.30 dan kamera perspektif dengan FOV vertikal 50°. Angka RAM hanya mengaktifkan profil perangkat. Komputer tetap memakai CPU, GPU dan RAM aslinya. Adegan ini tidak membatasi FPS dan tidak memuat seluruh HUD, pemain lokal maupun sesi multiplayer produksi.

Urutan kamera dalam skrip juga menjadi acuan untuk prototipe. Setelah empat lokasi dan kembali ke toko, kunjungi pantai, Monas, toko lalu pantai lagi. Uji memeriksa penundaan unduhan, pelepasan geometri kapal dan ombak setelah 15 detik tanpa pemakai, pemuatan ulang, pemakaian tekstur bersama dan tabrakan truk. Pastikan semua titik tetap terlihat setelah berbalik arah.

## Uji perangkat fisik dan prototipe Unity Android

Gunakan HP Android 4 GB yang sama, orientasi landscape, kecerahan tetap, tanpa pengisi daya dan suhu awal serupa. Catat model HP, GPU, versi Android, versi Chrome dan build game. Bandingkan versi web rilis dengan build Unity Android rilis. Samakan resolusi render internal, sudut kamera, jam, cuaca, kualitas bayangan dan target 30 FPS. Bandingkan durasi masuk dengan cache kosong dan saat masuk ulang secara terpisah.

Untuk prototipe pertama, cukup buat ruas Toko Cung–pasar dengan satu mobil yang bisa dikendarai, empat NPC dan dua avatar jarak jauh yang mengikuti rekaman gerak sama di kedua versi. Gunakan mesh, tekstur, kecepatan dan lintasan yang sama. Jika area lain belum tersedia di Unity, bandingkan hanya segmen yang tersedia di kedua versi. Gunakan rute penuh di web sebagai uji tambahan.

| Menit | Aktivitas di perangkat |
| --- | --- |
| 0–5 | Masuk kota, jalan kaki dari toko ke persimpangan, putar kamera dan dekati NPC. |
| 5–10 | Panggil mobil, naik, berkendara ke pasar dan kembali ke toko. |
| 10–20 | Ulangi putaran yang sama. Bandingkan dua putaran terakhir dengan putaran pertama untuk melihat pengaruh panas. |
| 20–25 | Turun, dekati kerumunan, panggil mobil kembali lalu berhenti di posisi kamera awal. |

Aktifkan **Diagnostik performa** di Pengaturan Game untuk melihat FPS dan beban gambar web. Ukur waktu antarframe yang benar-benar digambar, karena pembatas FPS dapat melewati callback layar. Ambil sampel memori proses, suhu baterai dan status termal pada menit 0, 5, 10, 15, 20 dan 25. Untuk web sertakan proses renderer dan GPU yang melayani tab game. Tutup tab lain sebelum pengukuran.

| Ukuran per putaran | Web | Unity Android |
| --- | --- | --- |
| Waktu sampai bisa bergerak, awal / ulang | Belum diuji | Belum diuji |
| FPS rata-rata, p95 antarframe, jumlah jeda >100 ms | Belum diuji | Belum diuji |
| Memori puncak dan setelah kembali ke toko | Belum diuji | Belum diuji |
| Suhu awal / akhir, status termal, baterai terpakai | Belum diuji | Belum diuji |
| Gangguan kontrol, model hilang, aplikasi tertutup | Belum diuji | Belum diuji |

Usulan kriteria lulus untuk target 30 FPS adalah rata-rata minimal 29 FPS per putaran, p95 antarframe maksimal 40 ms, tidak ada aplikasi tertutup dan memori stabil setelah rute yang sama diulang. Jika masih tersendat, periksa lonjakan saat memuat model, simulasi lalu lintas dan waktu GPU secara terpisah. Gunakan hasil tiga sesi per versi untuk memutuskan apakah keuntungan native sepadan dengan biaya migrasi.
