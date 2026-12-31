# Studi rambut Illuga dan Embun pada Aether

31 Desember 2026 · [Standar rambut Toko Cung World](standar-rambut.md)

**Perhatikan dua sapuan yang menyilang di belakang kepala Illuga.** Saat tekstur dimatikan, garis silang itu hampir hilang. Ujung di tengkuk, lekuk poni dan helai tipis yang terangkat tetap terbaca. Untuk rambut berikutnya, bentuk garis luar dan titik tumpu dengan mesh, lalu gambar arah sisiran dan bayangan pada permukaan yang sama.

[![Tiga baris dari depan, serong, profil, belakang dan bawah poni](qa/rambut/2026-12-31/illuga-embun.webp)](qa/rambut/2026-12-31/illuga-embun.webp)

Baris atas menampilkan GLB Illuga yang diberikan, dengan pose bawaan dan material PBR di bawah lampu uji. Baris tengah memperlihatkan Embun, contoh yang dibuat dengan bantuan AI melalui generator mesh dan tekstur prosedural. Baris bawah memakai geometri dan tekstur rambut dari GLB Illuga yang dipasang ke Aether. Dua baris Aether memakai kamera ortografis, pose diam pada detik 0,20, tubuh, wajah, iris, pakaian dan material tanpa pencahayaan tambahan yang sama. Gunakan kedua baris itu untuk menilai perbedaan gaya. Wajah, kemiringan kepala, kerah dan respons lampu pada baris sumber berbeda.

## Apa yang terlihat

| Sudut | Embun | Illuga pada Aether | Pelajaran untuk gaya berikutnya |
| --- | --- | --- | --- |
| Dahi dan belahan | Poni berbentuk pita cembung. Batas di antara pangkal cukup dalam. | Sapuan naik dari satu belahan. Ujung sisi kiri gambar berbelok dan membingkai sebagian mata. | Tentukan bukaan dahi dan mata lebih dulu. Kecilkan ketebalan pangkal dan teruskan permukaan menuju poni. |
| Pelipis dan profil | Sisi lebih rapat, menutupi lebih banyak telinga dan berakhir pendek. | Ujung depan memanjang ke pipi, telinga lebih terbuka di sisi seberang. Ada jarak tipis di bawah helai luar. | Beri ruang hanya pada bagian yang bebas. Pastikan pangkal menyatu saat dilihat dari bawah. |
| Belakang dan tengkuk | Batas perak ke kastanye membentuk deretan gigi. Pita terang mengikuti banyak kelompok kecil. | Sapuan diagonal bersilang, bidang abu terang lebih tenang, lalu ujung cokelat turun dengan panjang yang berbeda. | Variasikan tinggi batas warna, lebar bayangan dan panjang ujung. Ikuti arus dari puncak hingga tengkuk. |
| Saat tekstur dimatikan | Tonjolan dan batas antarpita masih jelas. | Sebagian besar garis sisiran hilang. Siluet tetap terbaca dari beberapa ujung utama. | Coba satu bidang besar dengan sapuan warna sebelum menambahkan gumpalan untuk setiap garis. |

[Bandingkan geometri polos dari lima sudut](qa/rambut/2026-12-31/illuga-embun-polos.webp) · [Periksa dua sisi, puncak dan bawah poni pada hasil adaptasi](qa/rambut/2026-12-31/illuga-aether.webp)

## Mengapa sambungannya berbeda

[![Warna per kelompok berdasarkan posisi titik, peta UV yang dipakai dan hasil akhir](qa/rambut/2026-12-31/illuga-embun-uv.webp)](qa/rambut/2026-12-31/illuga-embun-uv.webp)

Hitung hubungan antarsegitiga pada posisi diam sebelum deformasi. Untuk analisis saja, perlakukan koordinat XYZ yang **persis sama** sebagai satu titik. Pertahankan salinan titik pada berkas keluaran bila UV atau normal berbeda. Peta UV pada gambar diperbesar sesuai area yang dipakai tiap model.

| Ukuran rambut | Embun | Illuga pada Aether |
| --- | ---: | ---: |
| Segitiga | 4.342 | 6.032 |
| Verteks tersimpan | 2.292 | 4.629 |
| Posisi XYZ unik | 2.282 | 3.087 |
| Kelompok berdasarkan indeks ekspor | 32 | 113 |
| Kelompok yang tersambung lewat setidaknya satu titik seposisi | 32 | 1 |
| Kelompok yang tersambung lewat satu tepi penuh seposisi | 32 | 4 |
| Bagian terbesar dengan kriteria tepi | 1.368 (31,5%) | 5.748 (95,3%) |
| Tepi dengan satu segitiga setelah pencocokan posisi | 102 | 138 |
| Sendi khusus rambut | 6 | 15 |

Pada Illuga, **95,3% segitiga berada dalam satu bagian yang saling berbagi tepi secara spasial**. Tiga kelompok lain berisi 176, 78 dan 30 segitiga. Koneksi lewat satu titik saja tidak menjamin dua permukaan menempel sepanjang tepinya. Pada kedua berkas, salinan titik dengan posisi yang sama juga memiliki bobot sendi yang sama. Ini membantu menjaga pertemuan saat kepala bergerak.

Jumlah kelompok bergantung pada cara menghitung sambungan. Potongan UV dan perbedaan normal bisa memisahkan indeks. Tepi terbuka juga bisa berada di ujung bebas atau di balik wajah. Hindari menyimpulkan jumlah lubang dari angka tersebut. Pada sampel enam pose, seluruh 4.860 arah per pose per model menyentuh permukaan gabungan kepala dan rambut dalam area uji. Pemeriksaan dari pusat kepala ini belum mencakup setiap celah dangkal antarhelai, sudut luar atau waktu animasi.

## Peran tekstur dan normal

[![Normal tersimpan, normal hasil hitung ulang, warna rata dan tekstur untuk masing-masing varian](qa/rambut/2026-12-31/illuga-embun-normal.webp)](qa/rambut/2026-12-31/illuga-embun-normal.webp)

**Normal permukaan** menentukan bagaimana cahaya mengenai bidang. Pada dua kolom kiri, hanya normal rambut yang diganti. Menghitung ulang dengan `computeVertexNormals()` pada indeks ekspor memperjelas lekuk belahan Illuga. Sebanyak 26,33% normal verteksnya berubah lebih dari 30°. Pada Embun tidak ada yang melewati batas tersebut. Ini adalah perbandingan metode perhitungan pada berkas ekspor. Proses pembuatan normal asli tidak diketahui. Simpan normal sumber, sesuaikan saat skala sumbu berubah, lalu periksa ulang di bawah lampu yang sama.

**Warna** menjelaskan perbedaan di dua kolom kanan. Material `unlit` pada kedua varian Aether memakai warna dari tekstur dan mengabaikan arah lampu. Peta Embun memakai satu bidang atas dan deretan petak serupa untuk kelompok rambut. Peta Illuga mengikuti bentuk bagian yang berlainan dengan bayangan berbentuk baji, ujung berwarna dan kilau pendek yang terputus. Tekstur 1.024 × 1.024 Illuga juga berbagi ruang dengan bagian lain pada model asal. Resolusi gambar yang sama tidak berarti setiap bagian memperoleh jumlah piksel yang sama.

## Pemasangan dan gerak

- Rambut sumber terdiri dari 2.425 segitiga pada `Object_8` dan 3.607 pada sebagian `Object_10` yang juga memuat bagian tubuh. Keduanya disatukan ke satu material rambut. Pertahankan arah segitiga, UV serta atlas PNG. Seluruh 18.096 indeks cocok setelah pemetaan ulang. Seluruh 4.629 pasang UV dan 617.994 byte PNG identik dengan sumber.
- Model Aether memiliki 312 segitiga iris dan pantulan mata di mesh rambut lamanya. Bagian ini tetap dipakai. Rambut lama dilepas dan rambut baru disesuaikan dalam ruang kepala saat rig netral. Tidak ada kubah penutup tambahan.
- GLB Illuga menyimpan rig tanpa klip animasi. Lima belas sendi rambut dipetakan ke rig Aether, termasuk hubungan induk dan anak. Pengaruh kecil tulang bahu sumber di area tengkuk dialihkan ke leher. Gerak susulan dibuat dari perubahan rotasi `Braid0` pada 52 klip Aether dan diberi jeda kecil sesuai posisi sendi. Animasi tubuh asli dipertahankan.
- Uji sembilan waktu per klip menunjukkan 2.512 verteks yang berbobot penuh ke kepala tetap mengikutinya. Pada titik tanpa pengaruh leher, simpangan maksimum relatif terhadap kepala mencapai 0,00073 saat diam, 0,00456 saat berjalan dan 0,01051 saat berlari dalam satuan dunia. Pisahkan pengaruh leher saat mengukur ayunan karena kepala dapat menoleh ketika tubuh diam.

## Biaya pada satu karakter lengkap

| Pengujian | Embun | Illuga pada Aether |
| --- | ---: | ---: |
| Besar GLB | 5.923.124 byte | 6.686.472 byte |
| Segitiga | 19.281 | 20.971 |
| Panggilan gambar per bingkai | 4 | 4 |
| Median waktu render | 0,8 ms | 0,8 ms |
| Persentil ke-95 | 3,1 ms | 3,3 ms |

Chrome 159, Apple M1 Pro, 844 × 390, satu avatar berlari. Uji bergantian setelah pemanasan, 90 bingkai per model dengan pembacaan satu piksel untuk menunggu GPU selesai. Ini pengukuran lokal satu tingkat detail. Performa pada HP fisik dan dunia ramai belum diukur. Validasi GLB adaptasi menghasilkan nol kesalahan dan nol peringatan. Empat tes integrasi Aether lulus dengan varian Illuga.

## Urutan kerja yang disarankan

1. Kunci kamera, kepala dan pose. Periksa bentuk utama dengan siluet warna rata, termasuk bukaan mata, telinga dan panjang tengkuk.
2. Teruskan tepi pangkal dari permukaan utama. Samakan posisi dan bobot di sambungan yang harus rapat. Sisakan cabang terpisah untuk bagian yang membutuhkan gerak atau ruang bebas.
3. Periksa normal dan arah UV. Gambar bayangan kontak pada belahan, dua atau tiga arus sisiran besar dan kilau terputus. Sesuaikan dengan potongan. Lihat apakah tiap detail masih perlu geometri.
4. Putar dari bawah poni ke belakang pada pose diam, lari, lompat dan berkendara. Bandingkan warna rata, polos berlampu dan tekstur. Catat sambungan yang membuka, ujung yang memotong wajah atau kerah, serta bayangan yang terputus.

Temuan ini berlaku untuk dua contoh yang diuji. Jumlah kelompok, segitiga dan sendi menjadi bahan diagnosis. Setiap gaya tetap mengikuti siluet, gerak dan anggaran performanya sendiri.

## Sumber

[Illuga (Rigged)](https://sketchfab.com/3d-models/illuga-rigged-7ab108c46ce5429a87ca69b45dad559f) oleh Aether36 dan [Aether](https://sketchfab.com/3d-models/aether-genshin-impact-ec9e6296f4e74cac9698d7a201b15314) oleh darknessvoid403 tercatat dengan [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Perubahan meliputi pemasangan rambut, penyesuaian rig dan material, gerak susulan serta render pembanding untuk dokumentasi. Embun tetap tersimpan terpisah sebagai contoh prosedural sebelumnya.
