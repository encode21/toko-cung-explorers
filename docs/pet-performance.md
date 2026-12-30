# Performa dan integrasi model pet

Pengukuran awal memakai revisi `5a1d7a8e`. Lihat [uji Chrome landscape](pet-benchmark.md) untuk waktu muat, FPS, beban CPU dan GPU, heap, jaringan dan gambar pembanding. [Inventaris](pet-glb-inventory.md) memuat setiap jalur, ukuran dan kompleksitas model. [Panduan ekspor](pet-glb-pipeline.md) menjelaskan cara membuat ulang aset.

[Daftar semua berkas yang ditambah dan diubah](qa/pet-glb/changed-files.txt) menggunakan jalur relatif terhadap proyek. [Tabel per skenario dan ukuran layar](qa/pet-glb/benchmark.csv) menyandingkan metrik mentah sebelum dan sesudah. Nilai NA berarti metrik tidak tersedia atau tidak relevan untuk skenario itu.

## Lingkup perubahan

| Tahap | Model yang dikonversi                                        |
| ----- | ------------------------------------------------------------ |
| 1     | Gorila                                                       |
| 2     | Naga Merah, Naga Mecha, Pegasus, Feniks Emas                 |
| 3     | Velociraptor, Panda, Shiba, Husky, Doberman, Poodle, Samoyed |
| 4     | Oyen, Kucing, Persia                                         |

Tidak ada dari 15 jenis tersebut yang hanya memakai model prosedural saat aset berhasil dimuat. Kirana, Nila, Naga Biru dan Celestial Dragon tetap menggunakan pustaka GLB yang sudah ada. Telur tetap memakai bentuk prosedural dan gerak khusus. Model sumber lengkap tersedia untuk ekspor dan sebagai cadangan bila GLB tidak tersedia.

## Catatan implementasi 30 Desember 2026

1. Sebelum migrasi, `companion.ts` memilih pembuat berdasarkan jenis dan tahap. `Pieces` menggabungkan geometri berwarna dalam satu bagian bergerak. Namun setiap rig membuat ulang permukaan yang sama. Bahan dan beberapa tekstur dipakai bersama. Pustaka GLB lama menyimpan template, permintaan yang belum selesai, geometri pertumbuhan dan klip per jenis serta LOD. Rig prosedural belum berbagi geometri antar pemain.
2. Jalur baru melewati `hybrid.ts` dari `Pets`, `PetMount`, `PetInterior` dan `PetPreview`. Impor dinamis mengambil pengendali spesies terkait. `poseGraph` membuat hierarki transformasi, ekspresi, kontak dan IK tanpa membangun permukaan yang telah diekspor. Pembuat geometri cadangan berada di modul spesies yang sama. Pembukaan game tidak menjalankan ekspor.
3. Gorila menjadi tahap pertama. Pemeriksaan membandingkan posisi genggaman dan pemain dengan pengendali asli ketika berdiri, mengejar, melompat dan berpindah jarak. Animasi telapak, siku, bahu dan posisi pinggang berasal dari `safari.ts` dan `gorilla-carry.ts`. Perpindahan LOD tidak menukar pengendali. Uji permukaan kaki membedakan kaki yang bertumpu dari kaki yang melayang saat berayun.
4. Uji tahap berikutnya mencakup perubahan proporsi empat usia, animasi terbang cepat, perubahan arah, posisi dudukan, kelopak mata, ekor dan kemampuan spesifik pet. Pemeriksaan gambar menemukan permukaan sayap Naga Mecha yang terbalik karena transformasi cermin. Ekspor sekarang memperbaiki urutan segitiga pada permukaan itu. Ada tes regresi khusus di `pet-hybrid-motion.test.mjs`.
5. Model bersayap dan model dengan banyak bagian kecil dapat melebihi sasaran segitiga atau ukuran berkas. Batas pulau geometri, penampang kaki, UV, dan bentuk sayap dipertahankan. LOD Gorila dewasa tanpa aksesori tepat di dalam ketiga rentang sasaran. Keuntungan terbesar didapat saat banyak pemain memakai jenis yang sama.

Untuk model dewasa, LOD2 Naga Merah (207.180 byte), Naga Mecha (160.904), Pegasus (102.604) dan Feniks (103.196) masih melewati sasaran 100 KB. LOD0 dan LOD1 Naga Merah berukuran 508.580 dan 274.008 byte. Berkas dewasa tersebut menyertakan mode pendamping, aksesori, tunggangan, dan tunggangan beraksesori. Pemain memuat satu LOD pada satu waktu dan menggunakan kembali entri yang sudah tersedia.

## Pengukuran per model

[Baseline Node](qa/pet-glb/models-before.json) dan [hasil setelah konversi](qa/pet-glb/models-after.json) mencatat geometri, vertex, mesh, material, tulang, draw call terlihat, estimasi byte tekstur, waktu muat, inisialisasi dan animasi. Gunakan `npm run pets:profile`. Untuk satu jenis gunakan `PET=gorila PET_PROFILE=/tmp/gorila.json npm run pets:profile`. Tambahkan `-- --base` untuk profil sumber prosedural. Gunakan jalur keluaran lain untuk mempertahankan baseline.

Berikut perbandingan pet dewasa pada jarak 3 m sebelum → sesudah, pada kecepatan 2,1 m/s. Instansiasi hangat adalah median tujuh pembuatan sampai rig siap. Animasi adalah median dari tujuh kelompok berisi 100 evaluasi pose dan matriks dunia, dalam milidetik per frame. GPU dan jaringan tidak termasuk. Angka Node tidak mengukur FPS perangkat.

| ID         |      Segitiga |   Draw | Geometri KiB | Instance hangat ms |    Animasi ms |
| ---------- | ------------: | -----: | -----------: | -----------------: | ------------: |
| oyen       | 31148 → 20686 | 14 → 6 |    788 → 492 |     10,857 → 1,822 | 0,041 → 0,066 |
| kucing     | 31148 → 20686 | 14 → 6 |    788 → 525 |      9,078 → 0,918 | 0,038 → 0,062 |
| persia     | 32236 → 21404 | 15 → 7 |    817 → 511 |     10,084 → 0,732 |  0,04 → 0,057 |
| shiba      | 17004 → 14476 | 12 → 7 |    451 → 348 |      5,675 → 0,826 |  0,034 → 0,07 |
| husky      | 22464 → 19424 | 14 → 8 |    587 → 488 |      7,757 → 0,764 | 0,035 → 0,062 |
| panda      | 16720 → 14102 | 11 → 2 |    482 → 337 |      5,388 → 0,513 |  0,01 → 0,011 |
| gorila     | 23308 → 18258 | 12 → 4 |    853 → 439 |     12,104 → 0,437 |  0,01 → 0,012 |
| naga       |         24566 |      1 |         1154 |      0,801 → 1,377 | 0,017 → 0,025 |
| pegasus    | 35588 → 23610 | 21 → 2 |   1145 → 631 |     15,146 → 0,669 | 0,018 → 0,021 |
| feniks     | 19688 → 16638 | 31 → 9 |    529 → 430 |       7,706 → 0,68 | 0,015 → 0,017 |
| naga_merah | 23908 → 20140 | 11 → 4 |    805 → 510 |      9,394 → 0,776 | 0,016 → 0,022 |
| raptor     | 16016 → 13536 | 14 → 4 |    541 → 395 |      6,023 → 0,734 |  0,008 → 0,01 |
| naga_mecha | 19280 → 16250 | 18 → 3 |    920 → 608 |     12,045 → 0,753 | 0,012 → 0,013 |
| doberman   | 19208 → 16326 | 16 → 9 |    487 → 406 |       6,73 → 3,161 | 0,077 → 0,148 |
| poodle     | 19624 → 16676 | 15 → 8 |    497 → 423 |      6,619 → 1,335 | 0,075 → 0,138 |
| samoyed    | 19616 → 16668 | 16 → 9 |    494 → 420 |      7,213 → 1,337 | 0,076 → 0,133 |
| kirana     |         22700 |      3 |         1473 |      0,475 → 0,793 | 0,012 → 0,023 |
| nila       |         20932 |      3 |          723 |       0,44 → 0,527 | 0,011 → 0,012 |
| celestial  |         77632 |      6 |         3976 |      0,941 → 0,979 | 0,023 → 0,026 |

Geometri adalah jumlah byte array unik mesh aktif per rig. Efek hati tersembunyi ikut dihitung dalam geometri Node. Draw call di tabel hanya untuk mesh yang tampak. Di browser, `renderer.info` menghitung pengiriman nyata. Contohnya, satu Gorila dewasa memiliki 17.858 segitiga yang tampak pada LOD0 dan 400 tambahan untuk hati. Tabel inventaris hanya menghitung bagian di GLB. Angka ini tidak boleh dikalikan jumlah pemain untuk menaksir memori cache bersama.

`textureBytes` mengasumsikan RGBA delapan bit per kanal dan faktor 4/3 untuk mipmap dari ukuran gambar. Nilai ini perkiraan kasar tanpa bukti alokasi VRAM. Tekstur tulang yang dibuat renderer, buffer kerja, kode JavaScript, dan salinan browser berada di luar ukuran geometri. Angka heap browser dipengaruhi waktu pengumpulan sampah.

## Pengaruh pengaturan frekuensi pose

Jalankan `node --import tsx scripts/pets/profile-crowd.mjs` untuk mengukur [biaya pose dan matriks](qa/pet-glb/crowd.json) setelah semua geometri siap. Sampel berisi 30 pet dari 15 jenis yang dikonversi, termasuk enam tunggangan atau gendongan, satu pet lokal dan lima di luar pandangan. Kamera menyimulasikan jarak 3, 14 dan 30 m. Setiap jalur memakai urutan animasi yang sama pada langkah waktu 1/60 detik. Pengukuran memakai median sembilan kelompok berisi 120 frame dengan urutan pengujian bergilir setelah pemanasan.

| Jalur                             | Evaluasi pose per 120 frame | Waktu CPU per frame |
| --------------------------------- | --------------------------: | ------------------: |
| Sumber prosedural, tiap frame     |                       3.600 |            2,150 ms |
| GLB dengan LOD, tiap frame        |                       3.600 |            1,113 ms |
| GLB dengan LOD dan penjadwal game |                       1.728 |            0,743 ms |

Dalam sampel ini penjadwal mengurangi jumlah evaluasi 52%. Semua jalur tetap memperbarui matriks dan posisi dudukan tiap frame. Pengujian ini tidak memuat kota, jaringan atau WebGL. Skenario browser dengan semua pet dekat kamera dapat memakai lebih banyak waktu untuk animasi. Perbandingan keduanya membedakan manfaat penjadwalan dari biaya tambahan untuk menggerakkan skeleton masing-masing pet.

## LOD dan jadwal animasi

| Situasi             | Pemilihan geometri dan pekerjaan visual                                                                                                                                           |
| ------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Normal              | Pilihan pertama LOD0 di bawah 8 m, LOD1 mulai 8 m dan LOD2 mulai 20 m. Saat menjauh, ambang 9 dan 22 m. Saat mendekat, ambang 18 dan 7 m.                                         |
| GLB lama            | Ambang bawaan keluar 10 dan 23 m, masuk 20 dan 8 m. Jenis dengan empat LOD beralih ke tingkat keempat di 35 m dan kembali di bawah 31 m.                                          |
| Rendah              | Pendamping jarak dekat milik pemain lain memakai minimal LOD1. Jarak efektif meningkat, bayangan pemain lain dibatasi dan pose jauh diambil lebih jarang.                         |
| Tinggi dan otomatis | Jarak awal LOD0 dapat mencapai sekitar 11 m pada tingkat tinggi. Otomatis memakai tingkat aktif dari `AdaptiveQuality` yang sudah memiliki jendela pengukuran dan jeda perubahan. |
| Lokal dan dekat     | Pose lokal selalu mengikuti frame. Pet dekat yang terlihat ikut setiap frame.                                                                                                     |
| Menengah dan jauh   | Target 24 pose/detik untuk pendamping menengah, 30 untuk tunggangan menengah, 15 untuk pet jauh. Selisih waktu diakumulasikan dan jadwal disebar antarpet.                        |
| Di luar pandangan   | Hentikan sampel pose jarak jauh yang tak terlihat. Pendamping jarak jauh masuk pada 40 m dan keluar di atas 43 m. Pertahankan tunggangan terlihat bersama penunggangnya.          |

`Pets.tsx` menggunakan pose yang sudah disinkronkan melalui `remoteStates` dan posisi pemilik yang sudah diinterpolasi. `follow` tetap menggerakkan pendamping dalam jangkauan pemantauan, termasuk saat pose visual dilewati. Ada margin 48 m terhadap pemain atau kamera. `PetMount.tsx` mempertahankan dukungan pengendara, kamera, penempatan nama dan chat. `Player.tsx` dan `RemotePlayers.tsx` tetap memakai `PetMount`. `setLocalPet` tetap mengirim tampilan, status terbang dan lompatan melalui kontrak yang ada. Pembatasan pose tidak mengubah input, validasi posisi, collision, atau laju jaringan.

## Cache dan kegagalan muat

- `acquirePet` menggunakan satu Promise per URL jenis, usia dan LOD. Pengguna kedua menambah hitungan pemakai. Lepaskan pin melalui `release()` ketika diganti atau dibuang. `dispose()` rig melepas skeleton pribadi, deformasi, dan efek. Geometri GLB bersama dan palet warnanya dibuang saat entri tanpa pemakai dikeluarkan.
- Empat pekerjaan unduhan dapat berjalan bersamaan. Antrean mendahulukan pet lokal, tunggangan dan jarak dekat. Model yang sudah tampil bertahan sampai LOD pengganti lolos pemeriksaan. Hasil terlambat tidak dipasang jika pet sudah diganti.
- Batas lunak 32 entri mencakup dua tingkat jarak untuk semua 15 jenis yang dikonversi. Semua entri aktif tetap dilindungi meski jumlahnya melampaui batas. `clearIdlePets()` membersihkan aset tanpa pemakai saat komponen dunia dilepas. Empat keluarga GLB lama tetap memakai cache per pustaka dengan daftar berkas tetap. Tabel RGB tambahan hanya dimuat saat varian dipakai dan jumlahnya dibatasi katalog.
- Satu kegagalan GLB mendapat satu percobaan lagi setelah 600 ms. Kegagalan kedua menandai URL selama 60 detik. Tidak ada pengulangan jaringan pada setiap frame. Saat belum ada geometri, jalur prosedural aktif setelah 550 ms untuk tunggangan atau 2,5 detik untuk pendamping, atau lebih awal saat kegagalan diketahui. Pengendali spesies harus tersedia agar bentuk cadangan dapat dibangun.
- `petAssetStats()` menyediakan jumlah entri, pemakai, tugas aktif, antrean, pemakaian ulang dan permintaan. Uji otomatis memeriksa pelepasan geometri, skeleton serta material, pergantian saat masih memuat, palet rusak, dan satu unduhan untuk 20 Gorila. Uji terbatas durasi ini belum membuktikan tidak ada kebocoran pada sesi bermain berjam-jam.

## Hasil verifikasi lokal

| Pemeriksaan                                                                      | Hasil                                                                                                                      |
| -------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------- |
| `npm run pets:export` dua putaran penuh                                          | 180 GLB dan 66 palet identik byte demi byte pada kedua ekspor                                                              |
| `npm run pets:validate`                                                          | 180 GLB baru dan 396 adegan lulus, termasuk pemetaan joint, bobot, batas, variasi aksesori, titik pemasangan dan semua LOD |
| `node --import tsx --test tests/pet*.test.mjs tests/home-pet-furniture.test.mjs` | 239 lulus, 0 gagal, termasuk 237 tes pada pola `tests/pet*.test.mjs`                                                       |
| `npm run check:mobil`                                                            | 37 lulus, 0 gagal                                                                                                          |
| ESLint, `tsc --noEmit`, `git diff --check`                                       | Lulus untuk 47 berkas kode yang disentuh, seluruh proyek TypeScript dan pemeriksaan spasi                                  |
| `npm run build`                                                                  | Lulus. Vite memperingatkan ukuran beberapa chunk dan opsi inlineDynamicImports yang diabaikan ketika code splitting aktif  |

Pengujian memakai layanan simulasi untuk lobi dan avatar uji untuk kerumunan. Uji dua klien yang masuk ke server nyata, profil perangkat fisik kelas rendah dan sesi panjang masih diperlukan sebelum menyimpulkan kinerja dunia lengkap. Belum ada perubahan basis data, kontrak API, kendaraan, ekonomi, level, kepemilikan atau harga. Tidak ada commit, push atau deployment.
