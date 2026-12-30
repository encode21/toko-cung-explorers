# Uji pet di Chrome landscape

Pengujian membandingkan versi awal `5a1d7a8e` dengan konversi GLB. Laporan mentah [sebelum](qa/pet-glb/before.json) dan [sesudah](qa/pet-glb/after.json) mencatat 13 skenario pada tiga ukuran layar, masing-masing dengan cache dingin dan hangat.

## Hasil utama

Untuk **30 Gorila**, model baru mengurangi draw call per frame dari **360 menjadi 120** dan jumlah geometri puncak dari **360 menjadi 4**. Satu GLB berukuran 204.032 byte dipakai bersama saat cache dingin. Jumlah tekstur puncak tetap 121. Median JS heap setelah 100 frame berubah dari 36,0 menjadi 13,6 MiB. Pada mesin uji, rata-rata FPS kedua versi mendekati 60 (60,7 → 60,9). Penghematan paling tampak pada waktu muat dan beban CPU.

Setiap panah menunjukkan versi awal → konversi GLB. Tiap nilai pada tabel pertama adalah median tiga ukuran layar, dihitung sendiri per kolom. Dua kolom pertama menunjukkan waktu menuju frame awal dengan cache dingin dan hangat. Kolom lain memakai cache dingin. CPU adalah total waktu thread utama selama skenario. Draw call, segitiga, dan waktu GPU adalah rata-rata per frame. Angka dibulatkan.

| Skenario           | Dingin (ms) | Hangat (ms) |     Draw call |          Segitiga |  CPU (ms) |    GPU (ms) |    P95 (ms) |
| ------------------ | ----------: | ----------: | ------------: | ----------------: | --------: | ----------: | ----------: |
| Gorila × 1         |    109 → 95 |     13 → 10 |    12,0 → 4,0 |   22.908 → 17.858 | 139 → 120 | 0,64 → 0,64 | 17,6 → 17,5 |
| Gorila × 5         |   145 → 110 |     57 → 27 |   60,0 → 20,0 |  114.540 → 89.290 | 202 → 165 | 0,98 → 0,84 | 17,5 → 17,5 |
| Gorila × 10        |   198 → 123 |     90 → 51 |  120,0 → 40,0 | 229.080 → 178.580 | 259 → 208 | 1,67 → 1,11 | 17,3 → 17,3 |
| Gorila × 20        |   265 → 154 |    154 → 73 |  240,0 → 80,0 | 458.160 → 357.160 | 360 → 247 | 1,96 → 1,50 | 17,5 → 17,3 |
| Gorila × 30        |   355 → 187 |   222 → 105 | 360,0 → 120,0 | 687.240 → 535.740 | 457 → 298 | 2,34 → 1,75 | 17,2 → 17,5 |
| Campuran × 10      |   258 → 217 |     99 → 53 |  160,5 → 52,5 | 209.106 → 168.682 | 332 → 347 | 1,02 → 0,97 | 17,5 → 17,3 |
| Campuran × 20      |   744 → 634 |   188 → 111 | 259,5 → 105,5 | 508.016 → 424.890 | 720 → 681 | 2,14 → 2,36 | 17,3 → 17,4 |
| Tunggangan × 30    |   797 → 666 |   247 → 142 | 430,9 → 167,9 | 722.583 → 599.687 | 859 → 796 | 2,99 → 2,16 | 17,5 → 17,3 |
| Ganti pet          |    108 → 92 |     14 → 10 |    16,0 → 5,2 |   20.908 → 16.866 | 240 → 251 | 0,41 → 0,47 | 18,2 → 20,3 |
| Ganti LOD          |   339 → 303 |     60 → 43 |   48,0 → 20,0 |   90.313 → 51.857 | 342 → 341 | 1,28 → 0,99 | 18,0 → 17,6 |
| Katalog            |   121 → 115 |     14 → 10 |     8,8 → 3,0 |     9.861 → 8.383 | 184 → 178 | 0,36 → 0,44 | 18,1 → 17,6 |
| Pindah dan kembali |   168 → 141 |     49 → 42 |   58,0 → 15,5 |   76.345 → 60.334 | 515 → 349 | 0,56 → 0,65 | 17,6 → 17,6 |
| Pemain jauh × 20   |   748 → 641 |   177 → 108 | 259,5 → 105,5 | 445.756 → 246.420 | 719 → 709 | 1,98 → 1,78 | 18,1 → 17,3 |

### Beban per ukuran layar

Tabel ini membandingkan tiga skenario berat. Kolom 1% terendah menunjukkan FPS yang dihitung dari frame paling lambat pada tiap pengukuran 100 frame. Waktu animasi mencakup seluruh pet dalam satu frame. Selain kolom bertanda hangat, semua nilai berasal dari cache dingin.

| Layar       | Skenario         |         FPS | 1% terendah | 1% terendah hangat |    P99 (ms) | Animasi (ms) |
| ----------- | ---------------- | ----------: | ----------: | -----------------: | ----------: | -----------: |
| 844 × 390   | Gorila × 30      | 60,7 → 60,9 | 57,7 → 51,1 |        57,8 → 57,7 | 17,3 → 18,1 |  0,28 → 0,38 |
| 844 × 390   | Tunggangan × 30  | 60,4 → 60,7 | 56,6 → 56,7 |        56,7 → 56,9 | 17,6 → 17,6 |  1,52 → 2,20 |
| 844 × 390   | Pemain jauh × 20 | 59,2 → 59,9 | 25,9 → 29,3 |        56,7 → 56,8 | 18,3 → 30,9 |  1,13 → 1,09 |
| 1024 × 768  | Gorila × 30      | 60,7 → 60,9 | 56,9 → 48,6 |        56,7 → 56,5 | 17,6 → 19,1 |  0,31 → 0,41 |
| 1024 × 768  | Tunggangan × 30  | 60,1 → 60,6 | 55,0 → 55,4 |        57,0 → 57,0 | 18,0 → 17,6 |  1,53 → 2,09 |
| 1024 × 768  | Pemain jauh × 20 | 60,1 → 59,7 | 31,8 → 24,9 |        54,1 → 56,4 | 18,5 → 31,3 |  0,94 → 1,18 |
| 1920 × 1080 | Gorila × 30      | 60,9 → 60,8 | 53,9 → 58,5 |        58,9 → 56,4 | 17,9 → 16,8 |  0,31 → 0,31 |
| 1920 × 1080 | Tunggangan × 30  | 60,5 → 60,5 | 54,9 → 59,1 |        53,9 → 57,3 | 18,2 → 16,9 |  1,54 → 1,96 |
| 1920 × 1080 | Pemain jauh × 20 | 60,1 → 58,9 | 34,5 → 20,6 |        47,8 → 56,6 | 18,5 → 32,9 |  1,11 → 1,13 |

### Biaya yang masih terlihat

- Pada 30 pet campuran dengan tunggangan, waktu animasi per frame berubah dari 1,53 menjadi 2,09 ms. JS heap sesudah 100 frame berubah dari 67,8 menjadi 73,2 MiB. Transfer GLB dingin naik dari 21,37 ke 24,46 MB.
- Saat 20 pet bertukar jarak, pemuatan LOD pertama masih menghasilkan lonjakan. Dengan cache dingin, P99 naik dari 18,5 ke 31,3 ms dan FPS 1% terendah turun dari 31,8 ke 24,9. Dengan cache hangat, FPS 1% terendah berubah dari 54,1 menjadi 56,6. Saat berganti jenis pet dengan cache dingin, P99 berubah dari 24,6 menjadi 33,7 ms.
- Pada [uji antara dengan 18 entri cache](qa/pet-glb/remote-18.json), pergantian jarak memicu 120 penguraian GLB per skenario hangat meski transfer jaringan sudah nol. Dengan batas 32 entri, jumlah penguraian menjadi nol di semua ukuran layar dan P95 hangat turun dari 29,5 ke 17,2 ms. Puncak geometri yang disimpan GPU naik dari 123 ke 152. Pada skenario dingin, penguraian berkurang dari 139 ke 38. Uji antara mendahului perbaikan sayap Naga Mecha, pembaruan metadata aset dan pemulihan ambang LOD Kirana serta Nila. Perbandingan waktu juga mencakup perubahan tersebut.

**Aplikasi produksi** memuat 19 → 20 berkas JS di beranda (1.961.357 → 1.962.127 byte) dan 114 → 120 di lobi (9.131.128 → 8.984.881 byte). Kedua rute mengembalikan HTTP 200 tanpa memuat aset pet pada semua ukuran layar. Modul `pet-models` menyusut dari 219.785 ke 61.530 byte setelah pemisahan modul. Seluruh JS hasil build berubah dari 10.416.211 menjadi 10.434.821 byte atau dari 3.760.698 menjadi 3.774.814 byte setelah gzip.

**Verifikasi** mencakup 7.800 interval frame per versi, 45 kali buka-tutup pratinjau per versi, dan 180 GLB baru. Semua 66 rig hasil konversi memuat urutan LOD yang diminta dengan jumlah segitiga berkurang di tiap tingkat. Tidak ada galat konsol, WebGL, atau respons HTTP 404 yang tercatat.

Seluruh 78 pengukuran sesudah konversi, galeri, pemeriksaan aset dan pemeriksaan rute diulang pada kode serta aset akhir dengan cache 32 entri. Hasil uji antara hanya dipakai untuk menjelaskan penyesuaian kapasitas cache.

## Lingkungan dan cakupan

Chrome headless berjalan di Mac dengan GPU Apple M1 Pro melalui ANGLE Metal. Layar 844 × 390 dan 1024 × 768 menggunakan emulasi sentuh. Layar 1920 × 1080 menggunakan masukan desktop. Ketiganya memakai DPR 1, antialias aktif, tanpa pembatasan CPU atau jaringan. Angka ini hanya berlaku untuk komputer uji. Perangkat Android dan iOS fisik, latensi internet, pemain daring, serta beban kota lengkap belum diukur.

Skrip membangun modul pet dari sumber tiap versi menggunakan Vite mode produksi dengan minifikasi, lalu memuatnya lewat HTTP lokal. Kamera ortografis menampilkan semua pet dewasa sekaligus dalam kisi. Setiap pet disesuaikan ke sel berdasarkan batas geometri pose awal. Setiap langkah simulasi berdurasi 1/60 detik. Pengujian langsung memanggil rig produksi tanpa HUD, bayangan, pengaturan jarak pandang kamera dunia, atau prioritas animasi pemain jauh. Ini mengisolasi biaya model, animasi, dan penggantian aset.

- **Gorila** menguji 1, 5, 10, 20, dan 30 instance pada jarak 3 meter.
- **Campuran** menguji 10 dan 20 pet. Urutan awal mengikuti [galeri sebelum](qa/pet-glb/before.webp) dan [galeri sesudah](qa/pet-glb/after.webp) dari kiri ke kanan. Setelah 15 pet yang dikonversi, urutan dilanjutkan Celestial Dragon, Naga Biru, Kirana, dan Nila, lalu berulang.
- **Tunggangan** memakai 30 pet campuran. Rig yang mendukung tunggangan atau gendong diaktifkan dalam mode itu. Tunggangan udara terbang dengan kecepatan 12 m/s. Pet lainnya berjalan dengan kecepatan 1,2 m/s. Avatar penunggang tidak digambar.
- **Ganti pet** mengganti satu rig setiap 10 frame. **Katalog** bergantian menutup dan membuka rig pratinjau dalam interval yang sama. Pengujian terpisah juga memasang dan melepas komponen React `PetPreview` asli.
- **Ganti LOD** meminta jarak 3, 15, 27, 45, 27, dan 15 meter secara berulang setiap 10 frame untuk Gorila, Naga Mecha, Shiba, dan Celestial Dragon. **Pemain jauh** menyimulasikan 20 pet campuran dengan separuh di 3 meter dan separuh di 42 meter, lalu bertukar jarak. Kedua skenario menunggu kesiapan rig saat jarak berubah sehingga waktu tunggu aset masuk ke biaya transisi.
- **Pindah dan kembali** melepas lima rig awal, memasang Panda dan Shiba, lalu kembali ke lima rig awal. Siklus diulang setiap 20 frame.

## Pratinjau dan pemeriksaan rute

| Pemeriksaan                                        | Sebelum                                      | Sesudah                                     |
| -------------------------------------------------- | -------------------------------------------- | ------------------------------------------- |
| Bayi, junior, remaja dan dewasa dari atas ke bawah | [Empat usia](qa/pet-glb/before-ages.webp)    | [Empat usia](qa/pet-glb/after-ages.webp)    |
| Gendong, terbang dan berlari dari dua sudut        | [Tunggangan](qa/pet-glb/before-mounted.webp) | [Tunggangan](qa/pet-glb/after-mounted.webp) |
| Komponen katalog React                             | [PetPreview](qa/pet-glb/before-preview.webp) | [PetPreview](qa/pet-glb/after-preview.webp) |
| Halaman utama                                      | [Beranda](qa/pet-glb/before-home.jpg)        | [Beranda](qa/pet-glb/after-home.jpg)        |
| Pemilihan channel                                  | [Lobi](qa/pet-glb/before-world.jpg)          | [Lobi](qa/pet-glb/after-world.jpg)          |

Urutan kolom pada gambar empat usia mengikuti Gorila, Naga Merah, Naga Mecha, Pegasus, Feniks, Raptor, Panda, Shiba, Husky, Doberman, Poodle, Samoyed, Oyen, Kucing, dan Persia. Enam kolom pertama juga diuji dalam mode tunggangan atau gendong. Ukuran disesuaikan ke sel per model untuk memeriksa bentuk. Perbandingan ini tidak mengukur skala relatif di dunia.

Pemeriksaan aset membandingkan [66 rig awal](qa/pet-glb/before-assets.json) dengan [66 rig hasil konversi](qa/pet-glb/after-assets.json). Setiap entri `lods` mencatat indeks LOD, jumlah draw call, dan jumlah segitiga. Angka nol pada versi lama menandai model prosedural tunggal. Urutan baru memuat LOD0 → LOD1 → LOD2 → LOD0 di 3, 15, 32, lalu 3 meter. Pengujian memeriksa indeks aktif, batas model, hasil draw, dan galat WebGL. Permintaan dihitung dari nama berkas GLB unik.

Pemeriksaan rute memakai build aplikasi Nitro lokal dengan profil dan daftar channel simulasi. Browser menggunakan font lokal pengganti Google Fonts dan menutup layar pembuka dengan Escape jika terlihat. Laporan [rute awal](qa/pet-glb/before-routes.json) dan [rute baru](qa/pet-glb/after-routes.json) mencatat status halaman, jumlah permintaan aset pet, dan byte JS yang selesai dimuat saat pemeriksaan. Batas pengujian `/world` adalah lobi yang menampilkan channel dan tombol Masuk Dunia. Pemeriksaan `PetPreview` memakai versi produksi komponen dalam halaman terpisah. Tiap pratinjau dibuka sampai jumlah verteks yang digambar melampaui alas kosong, lalu ditutup sebelum pet berikutnya.

## Cara membaca data

Satu pengujian dingin membuka konteks browser baru. Pengujian hangat membuat ulang rig pada halaman yang sama setelah pelepasan rig pertama, sehingga cache modul dan aset dapat digunakan kembali. Cache OS, GPU, dan proses browser dapat bertahan antarkonteks. Setiap baris mencakup 100 interval `requestAnimationFrame`. FPS dihitung dari rata-rata durasi frame. `low1` memakai rata-rata 1% interval terlama, sehingga satu frame paling lambat menentukan nilai ini pada sampel 100 frame. P50, P95, dan P99 memakai persentil peringkat terdekat dalam milidetik.

| Kolom                                                               | Pengukuran                                                                                                                                                                                                                  |
| ------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `initialMs`, `readyMs`                                              | Hingga callback frame pertama sesudah render dari awal navigasi dingin atau pemasangan ulang hangat. `readyMs` menghitung konstruksi grup hingga siap, termasuk perhitungan batas dan tata letak.                           |
| `instanceMs`, `skeletonInitMs`, `parseMs`                           | Rata-rata waktu panggilan sinkron pembuat rig, `Skeleton.init`, dan waktu dari `GLTFLoader.parse` hingga callback selesai termasuk dekode. Pengukuran bisa bertumpang tindih. Nilai kosong berarti tidak ada sampel.        |
| `animationMs`, `updateRenderMs`                                     | Rata-rata biaya animasi seluruh rig per frame dan waktu dari pembaruan sampai penyerahan render, termasuk penantian aset saat transisi.                                                                                     |
| `mainThreadCpuMs`, `gpuMs`                                          | Total waktu kerja thread utama selama satu skenario melalui CDP `TaskDuration` dengan `threadTicks`. Waktu GPU per render dari `EXT_disjoint_timer_query_webgl2`. Kueri GPU yang terputus menghasilkan nilai kosong.        |
| `draws`, `triangles`, `peakGeometries`, `peakTextures`              | Rata-rata draw call dan segitiga per frame serta jumlah objek geometri dan tekstur tertinggi dari `renderer.info`. Statistik Three.js menghitung objek. Ukuran buffer dan estimasi byte tekstur per model dicatat terpisah. |
| `retainedGeometries`, `retainedTextures`, `heapBefore`, `heapAfter` | Jumlah objek GPU sesudah semua rig dilepas dan adegan kosong digambar. Ukuran JS heap dalam byte sebelum dan sesudah rangkaian frame, tanpa memaksa pengumpulan sampah. Sisa cache saja tidak membuktikan kebocoran memori. |
| `requests`, `transferBytes`, `glbs`, `glbBytes`, `glbBodyBytes`     | Resource Timing lokal untuk seluruh permintaan dan subset GLB. Transfer mencakup perkiraan overhead HTTP. `glbBodyBytes` hanya menghitung isi GLB. Server pengujian menyajikan berkas tanpa kompresi HTTP.                  |
| `bundle`                                                            | Semua berkas JS hasil build aplikasi di `.output/public/assets`, ukuran asli dan gzip tiap berkas. Jumlah ini mencakup modul yang dimuat sesuai kebutuhan yang mungkin tidak diunduh saat masuk.                            |

## Mengulang pengujian

Gunakan Node, Chrome, dan dependensi proyek yang sama. Siapkan checkout pembanding di `../base` pada revisi awal, lalu jalankan `npm run build` di kedua checkout. Jalankan perintah berikut dari checkout yang memuat skrip pengujian.

```sh
node scripts/pets/benchmark-pets.mjs --source ../base --label before
node scripts/pets/benchmark-pets.mjs --source ../base --label before --assets
node scripts/pets/benchmark-routes.mjs ../base before
npm run pets:benchmark
npm run pets:benchmark -- --assets
node scripts/pets/benchmark-routes.mjs
```

Untuk mengulang hanya pergantian jarak, gunakan `npm run pets:benchmark -- --scenario remote --output /tmp/pet-remote`.

Jika hasil build berada di checkout lain dengan sumber yang sama, berikan `--bundle <direktori>` pada skrip pengukuran dan gunakan direktori itu sebagai argumen pertama skrip rute. Untuk percobaan singkat gunakan `--quick --output /tmp/pet-smoke` agar laporan lengkap tidak tertimpa.
