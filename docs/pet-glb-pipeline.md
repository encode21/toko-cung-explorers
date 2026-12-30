# Membuat GLB pet dari model Three.js

## Bekerja dari sumber

Gunakan Node dan dependensi proyek dari lockfile. Jalankan perintah di akar tokocung-explore. Aplikasi membaca berkas jadi di `public/assets/pets/`. Ekspor tidak masuk ke proses membuka halaman maupun proses pembuatan instance.

```sh
npm ci
npm run pets:export -- gorila
npm run pets:validate -- gorila
node --import tsx --test tests/pet-gorilla.test.mjs tests/pet-hybrid-motion.test.mjs
```

`pets:optimize` menjalankan jalur yang sama dengan `pets:export`. Keduanya selalu membaca sumber utuh agar penyederhanaan berulang tidak mengikis bentuk. Untuk beberapa jenis, tambahkan ID yang dipisahkan spasi. Untuk semua jenis, hilangkan argumen.

```sh
npm run pets:optimize -- naga_merah naga_mecha pegasus feniks
npm run pets:export
npm run pets:validate
node --import tsx --test tests/pet*.test.mjs
npm run check:mobil
npm run build
```

Validasi penuh menulis ulang [inventaris](pet-glb-inventory.md) beserta ukuran setiap berkas. [Profil](pet-performance.md) dan [benchmark browser](pet-benchmark.md) mencatat pengukuran terpisah. Jangan menimpa baseline saat menguji versi berikutnya. Simpan keluaran baru di direktori QA yang berbeda.

## Struktur aset

| Jenis                                     | Lokasi                                            |
| ----------------------------------------- | ------------------------------------------------- |
| Dewasa, tahap 3                           | `<id>/LOD0.glb`, `<id>/LOD1.glb`, `<id>/LOD2.glb` |
| Bayi, junior, remaja                      | `<id>/<0,1,2>/LOD<0,1,2>.glb`                     |
| Warna tambahan                            | `<id>/coats/<indeks>.bin`                         |
| Telur, tahap 4                            | `egg.ts` membuat cangkang dan motif sesuai ID     |
| Kirana, Nila, Naga Biru, Celestial Dragon | Pustaka GLB asli dan klip yang sudah ada          |

Gunakan ID dari `model.ts` persis seperti saat ini. `stageFor` memilih bayi sebelum level 6, junior mulai 6, remaja mulai 16, dan dewasa mulai 30. Perbedaan penampang, jumlah bagian, siluet, dan posisi sendi antarusia memerlukan empat geometri sumber. Menggunakan kembali satu bentuk dewasa dengan skala seragam akan menghilangkan perbedaan ini. Tiap pengunjung hanya memuat tahap yang sedang tampil.

`Follow` dan `Collar` adalah adegan pendamping. Berkas dewasa dari enam jenis menambahkan `Mounted` dan `MountedCollar`. Seluruh mode yang kompatibel berbagi buffer dalam satu GLB. Mode kedua merepresentasikan aksesori 2. Aksesori 3 tetap mengikuti leher polos sesuai desain game. `oyen.glb` lama di akar direktori tetap disimpan. Oyen di dunia menggunakan direktori `oyen/`.

## Mengubah bentuk atau menambahkan pet

1. Tentukan pengendali di `src/game/pets`. Gunakan `Pieces` untuk permukaan berwarna. Untuk pet yang benar-benar baru, daftarkan ID sesuai kontrak game dan saluran tampilan yang berlaku. Daftarkan pembuat sumber di `companion.ts`, lalu pemuat pengendali di `hybrid.ts` dan ID ekspor di `pet-files.ts`. Pertahankan susunan objek di semua cabang `poseOnly`. Hanya lewati pembuatan vertex yang berat.
2. Satuan lokal mengikuti meter di skala satu, atas +Y, depan +Z. Titik asal di tanah mengikuti kaki atau offset terbang spesies. `pet-scale.ts` menerapkan skala tampilan dan koreksi dunia. Transformasi kepala, tanduk, tangan, sayap, dan ekor tetap berada pada hierarki sumber. Hindari menyalin skala akar GLB ke dunia untuk kedua kalinya.
3. Beri nama yang stabil pada sendi, misalnya `FrontLeftPaw` atau `WingHub`. Eksportir menambahkan akhiran indeks traversal pada nama joint. Metadata `driver` menunjuk indeks objek penggerak. `slot` menunjuk pemilik material. Pertahankan urutan traversal, urutan joint, matriks bind dan jumlah morph target pada ketiga LOD. Jika urutan berubah, buat ulang seluruh LOD terkait bersama kode.
4. Sediakan `body` sebagai penopang utama. Gunakan `mountPoint` untuk dudukan khusus, `grip` untuk tangan penggendong, serta `saddleHeight` dan `saddleDepth` untuk offset lokal. Simpan pose awal di `pet-seat.ts` jika tunggangan memerlukan waktu muat. `positionRider` hanya menskalakan offset. Genggaman Gorila memusatkan pinggang 0,61 m dari pivot avatar.
5. Tandai permukaan yang menerima deformasi CPU dengan `deformable`. Saat LOD berganti, hanya permukaan ini yang memerlukan buffer pribadi. Efek yang muncul terpisah, misalnya hati, kilat, kilau Raptor dan jejak sayap, tetap menggunakan kontrol visibilitas sendiri. Periksa [panduan langkah](gerak-pet.md) dan jalankan tes untuk semua usia.
6. Simpan GLB, palet, sumber dan inventaris yang sesuai sebagai satu perubahan. Periksa pratinjau landscape, termasuk tampilan dari kedua sisi pada sayap yang dicerminkan.

## Tahap ekspor

`scripts/pets/export-pets.mjs` membuat rig sumber untuk tiap usia dan mode. Geometri yang sama dikenali dari isi indeks dan atribut, termasuk target morph, arah permukaan dan variasi warna. Data dinamis yang membengkok di CPU diambil sebelum pose pertama. Bagian yang kompatibel digabung per material dan kumpulan mode. Bagian kaku diberi bobot satu pada penggeraknya, sedangkan bagian artikulasi mempertahankan bobot dan matriks bind sumber. Pembalikan sisi pada mesh bercermin dipindahkan ke urutan vertex segitiga saat penggabungan.

`geometry.mjs` menggabungkan vertex dengan atribut setara, mempertahankan batas dan titik ekstrem pulau geometri, memperhitungkan normal, warna, UV serta pengaruh sendi, dan mengurutkan kembali indeks. Ketiga LOD dihitung langsung dari sumber. Penyederhanaan dibatasi ketika ada risiko lipatan atau hilangnya detail. Posisi dibulatkan pada grid 1/131072, normal memakai bilangan bulat bertanda 8 bit, warna dan bobot memakai 16 bit ternormalisasi. Jumlah bobot per vertex dikoreksi menjadi satu. Aset membutuhkan `EXT_meshopt_compression` dan `KHR_mesh_quantization`.

Untuk Doberman, Poodle, Samoyed dan Kucing, ekspor memeriksa kesetaraan posisi setiap warna. `COLOR_0` memuat warna dasar. `_PAINT` bernilai nol untuk vertex tetap, dan indeks mulai dari satu untuk triplet RGB linear 16 bit little-endian di palet. Satu palet digunakan untuk semua usia, aksesori dan LOD. Mata anjing yang mengubah UV saat berkedip tetap dinamis. Husky menggunakan UV topeng GLB dengan tekstur asli bersama saat dimainkan. Sebagian besar permukaan menggunakan warna vertex. Tidak ada atlas gambar besar baru yang perlu dikonversi ke KTX2.

## Batas antara GLB dan animasi

GLB hasil konversi berisi skin dan pose acuan tanpa klip animasi. Penampil GLB biasa tidak menjalankan logika game. Saat bermain, `SkeletonUtils.clone` memisahkan skeleton dan `hybrid.ts` menghubungkan matriks dunia setiap tulang ke pengendali pose milik instance. Pergantian jarak hanya menukar geometri, dengan input animasi, gerak sekunder, pegangan dan status terbang tetap hidup. Kaki yang ditekuk secara nonlinear serta bentuk leher dan ekor tertentu mengikuti fungsi sumber dengan sampel gerak terakhir. Model GLB lama tetap menggunakan mixer dan klip masing-masing.
