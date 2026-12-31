# Membuat gaya rambut baru dengan metode Embun 2.6

Mulai dari **garis belahan**, lalu bentuk kedua tepi setiap kelompok rambut sampai ujung. Satukan akar yang bersisian. Gunakan alur yang sama untuk geometri, gradasi dan gerak. Dengan begitu, volume tetap terbaca dalam material polos dan bayangan mengikuti helai saat kepala berputar.

Embun 2.6 adalah contoh kerja di Aether. [Generator](../art/characters/hair/embun-26/build.mjs) menyusun rambut dari titik kontrol dan melukis tekstur sendiri. Seluruh proses dapat berjalan tanpa berkas Illuga. Hasilnya tersimpan di folder sementara dan tidak mengubah katalog, karakter bawaan atau kepemilikan pemain.

![Peta 21 kelompok rambut Embun di Aether dari belahan, profil kanan, belakang dan profil kiri, dengan tekstur pada baris kedua](qa/rambut/2026-12-31/embun26-peta.webp)

## Bangun kembali contoh asli

Dari akar proyek game, gunakan dependensi proyek yang terpasang dan Blender 5.3.1. Pengujian acuan memakai Node 25.1.0, Three.js 0.185.1, three-mesh-bvh 0.8.3 dan Sharp 0.35.6. Di macOS skrip mencari aplikasi Blender di `/Applications/Blender.app`. Di sistem lain skrip memanggil `blender` dari PATH. Jika lokasinya berbeda, isi variabel `BLENDER` dengan jalur lengkap berkas eksekusi.

```sh
node art/characters/hair/embun-26/build.mjs --check --render
```

Baca baris `Folder hasil` di terminal. Setiap eksekusi membuat folder baru. Simpan salinan hasil yang ingin dipertahankan di luar folder sementara. Opsi `--check` membandingkan SHA-256 GLB, atlas PNG dan SVG dengan Embun 2.6 asli. Opsi `--render` menghasilkan 12 gambar mendatar setelah Blender membuka kembali proyek tersimpan. Tes geometri, gerak, cakupan dan kontrol Blender tetap berjalan tanpa kedua opsi.

| Hasil                                                       | Kegunaan                                                                          |
| ----------------------------------------------------------- | --------------------------------------------------------------------------------- |
| `Aether-Embun26.blend`                                      | Aether dengan rig, tekstur, kamera, 21 grup seleksi dan empat kontrol bentuk.     |
| `Pahat26.blend` dan `cage26.json`                           | Periksa konstruksi rambut sebelum digabungkan dengan karakter.                    |
| `Embun26.svg` dan `Atlas.png`                               | Bandingkan kurva warna dengan atlas RGB 1.024 × 1.024 yang masuk ke GLB.          |
| `Aether-Embun26.glb` dan `Uji-GLB.blend`                    | Karakter lengkap untuk pratinjau dan hasil impor pembanding tanpa kontrol bentuk. |
| `helai.json`, `gerak.json`, `cakupan.txt` dan `sha256.json` | Periksa sambungan, gerak, sinar uji dan identitas berkas.                         |

Buka `Aether-Embun26.blend`. Di **Object Data Properties → Shape Keys**, nilai 1 pada keempat kontrol menampilkan Embun 2.6. Turunkan satu kontrol untuk melihat pengaruh belahan, alur, lengkung samping atau ujung tengkuk. Nilai 0 seluruhnya memperlihatkan bentuk dasar pada topologi sekarang. Di **Edit Mode**, kosongkan seleksi, pilih grup `Helai 01` hingga `Helai 21` lalu tekan **Select**. Grup ini menunjukkan jalur termasuk tepi bersama. Bobot animasi ada pada grup sendi terpisah.

## Membentuk potongan lain

1. **Catat bentuk awal per ID.** Ikuti [standar rambut](standar-rambut.md) dan pilih acuan Aether, Valeriy atau Oguri Cap sesuai potongan. Tandai belahan, jarak poni ke mata, celah telinga, garis tengkuk dan posisi ikatan pada tampak depan, profil, atas dan belakang. Untuk prototipe Aether, salin direktori generator ke direktori saudara dengan ID baru. Pertahankan contoh asli. Jalankan `build.mjs --render` milik salinan tanpa `--check` saat mengubah bentuk atau warna. Bedakan nama keluaran, mesh, sendi dan rujukannya dalam tes sebelum menyimpan acuan gaya baru.
2. **Tarik akar dari belahan.** [form.mjs](../art/characters/hair/embun-26/form.mjs) mengatur kontur kepala lewat `dome` dan `roots`. Di [comb.mjs](../art/characters/hair/embun-26/comb.mjs), bentuk `part` sebagai garis melengkung dari dahi ke belakang. `origin` memasangkan titik akar kiri dan kanan. `placement` menentukan arah keluar dari puncak, `curves` mengatur lengkungan jalur. [embun26.mjs](../art/characters/hair/embun-26/embun26.mjs) menjahit tepi tetangga melalui `combCrown`. Pada Embun, 82 interval berpasangan membentuk 41 tepi dan 42 titik di belahan. Periksa [alur dari atas](qa/rambut/2026-12-31/embun26-alur.webp).
3. **Bentuk kedua tepi helai.** Indeks `k` dimulai dari 0 untuk `Helai 01`. Setiap `locks[k]` memuat sendi, beberapa pasangan titik `[xa, ya, za, xb, yb, zb]` dan satu ujung bersama `[x, y, z]`. Pakai koordinat lokal Aether dalam pose netral. [sculpt.py](../art/characters/hair/embun-26/sculpt.py) mengubahnya menjadi `(x, -z, y)` di Blender. Periksa juga `guides`, `flowing`, `sculpt_tip` dan penggantian di `side_bends` yang menentukan lengkung akhir. Untuk membuat poni mengembang, naikkan lengkung dekat akar dan majukan kedua tepi bagian tengah. Untuk membelokkan ujung, geser titik kontrol sebelum ujung searah garis singgung. Pertahankan ruang di [bawah belahan](qa/rambut/2026-12-31/embun26-dahi.webp).
4. **Tentukan bagian yang perlu volume sendiri.** Gunakan `split_tip` untuk cabang yang benar-benar terangkat seperti `k = 0, 1, 20`. [folds.mjs](../art/characters/hair/embun-26/folds.mjs) memandu 14 lipatan belakang. Blender menyusun ulang segitiga di kedua sisi lipatan sambil mempertahankan sambungan batas. Variasikan panjang, jarak dan arah ujung [di tengkuk](qa/rambut/2026-12-31/embun26-detail.webp). Di [hem.mjs](../art/characters/hair/embun-26/hem.mjs), `stops` dan `fall` menyelaraskan batas perak dan cokelat dengan baris verteks helai 13–18 dalam indeks kode. Tetangga berbagi nilai di pertemuan tepi.
5. **Sesuaikan kepadatan dengan bentuk.** `counts` mengatur pembagian melintang, `lengthSteps` mengatur pembagian sepanjang ujung. Bila jumlah kelompok berubah, hitung ulang pasangan belahan, `roots`, `placement`, `curves`, `ends`, `locks` dan indeks di skrip Blender, atlas serta tes. Angka 21 berlaku untuk contoh ini. Simpan revisi pada sumber agar perubahan Blender bisa dibuat ulang.

## Melukis gradasi mengikuti bentuk

Di [paint.mjs](../art/characters/hair/embun-26/paint.mjs), `mainUV` memetakan permukaan utama, `liningUV` sisi dalam dan `accentUV` bagian terangkat. `along(k, u, t)` mengikuti jalur helai. Nilai `u` bergerak melintang dari 0 ke 1. Nilai `t` bergerak dari belahan pada 0 ke batas puncak pada 1 dan ujung pada 2. Material opak dua sisi memakai `KHR_materials_unlit` sehingga gradasi dan bayangan sudah tertanam di atlas.

| Fungsi                                                      | Palet Embun dari awal ke akhir                                                    |
| ----------------------------------------------------------- | --------------------------------------------------------------------------------- |
| `tones`, gradasi radial pada 0, 23, 36, 48, 59, 75 dan 100% | `#E2E0E1` → `#DDDBDB` → `#C9C7C7` → `#ABA8A8` → `#9F9C9C` → `#999696` → `#8A8687` |
| `under`, sisi dalam                                         | `#716B6D` → `#979496`                                                             |
| `chestnut`, belakang dan tengkuk                            | `#784E44` → `#593431`                                                             |
| `lead` dan `dark`, pigmen bayangan                          | `#524F54` dan `#595459`, keduanya dicampur dengan warna dasar                     |

Untuk palet baru, tetapkan warna tengah dulu. Naikkan terang bagian puncak lalu turunkan perlahan ke ujung. Dekatkan warna bagian dalam dengan warna tengah agar lipatan poni tetap lembut. Pertahankan warna alis terpisah.

Pada sisi cekung, gambar sapuan meruncing di sepanjang `path` dan bayangan lebih lebar di sebelahnya. Contoh dari fungsi pembuat atlas ini menggunakan `p0` dan `d` sebagai batas awal dan akhir sapuan.

```js
sweep("crease", p0, d, path, 0.107, lead, 0.376, 0.18);
sweep("ambient", p0, d, (s) => path(s) + 0.05, 0.12, dark, 0.09);
```

Lebar mengecil mengikuti `sin(πs)^0,94`. Opasitas dikalikan `strength[k]`. Jika pelipis bergaris ganda, periksa sapuan helai tetangga dan kurangi tumpang tindihnya. Nilai `stdDeviation` pada SVG adalah 2,06 untuk bayangan lebar, 0,44 untuk lekukan dan 0,49 untuk kilau. Putus kilau pada punggung helai sebelum terlihat seperti pita. Bayangan di bawah ujung yang terangkat digambar dari proyeksi kontur ke UV penerima. **Gambar ulang proyeksi saat ujung berpindah** karena kurva ini tersimpan sebagai koordinat SVG.

Bandingkan [material polos](qa/rambut/2026-12-31/embun26-polos.webp), [sambungan dan UV](qa/rambut/2026-12-31/embun26-sambungan.webp), [normal dan warna rata](qa/rambut/2026-12-31/embun26-normal.webp) serta [tekstur final](qa/rambut/2026-12-31/embun26-gradasi.webp) pada pose dan kamera yang sama. Jika siluet masih kaku di material polos, revisi kurva tepinya terlebih dahulu.

## Rig, pengujian dan batas penggunaan

[write-glb.mjs](../art/characters/hair/embun-26/write-glb.mjs) memakai `public/assets/characters/aether-v1.glb`. `preserveEyes` menjaga 312 segitiga iris yang berbagi `Object_8` dengan rambut lama. Jika SHA-256 Aether berubah, periksa lagi pemisahan ini, transformasi awal dan nama sendi sebelum memperbarui acuan. Pertahankan [kredit Aether oleh darknessvoid403](../public/assets/characters/aether-v1.txt) bersama hasil adaptasi.

Akar mengikuti `mixamorig:Head_06`. Sembilan sendi berawalan `Embun25_` mempertahankan rig versi 2.5. `movingLock` mengambil gerak `Braid0` relatif ke kepala pada tiap klip. Sesuaikan poros, amplitudo, sisi dan fase lewat `hinge` di `form.mjs`. Tahan pangkal pada kepala, tambah pengaruh ke arah ujung dan biarkan rambut tenang saat kepala berhenti. Kalibrasikan lagi pada rig lain.

Hasil pembangunan ulang Embun 2.6 pada 31 Desember 2026 dapat diperiksa melalui tiga laporan berikut.

- [Sambungan](../art/characters/hair/embun-26/qa/helai.mjs) memeriksa 21 jalur dari belahan sampai ujung dan tiga cabang. [Uji Blender](../art/characters/hair/embun-26/verify_keys.py) membandingkan topologi, UV, bobot dan 52 aksi setelah proyek dibuka ulang.
- [Gerak](../art/characters/hair/embun-26/qa/motion.mjs) memeriksa 7.988 sampel pada 30 dan 60 Hz. Pergeseran 12 titik dahi terhadap kepala dan selisih 50 titik ujung pada waktu sama bernilai nol.
- [Cakupan](../art/characters/hair/embun-26/qa/coverage.mjs) mencatat nol sinar lolos dari 43.740 sinar per pose pada `Idle`, `Run`, `Jump`, `RideDrive`, `RideBike` dan `RideMount`. Tetap periksa mata, telinga, kerah, ujung melayang dan [tujuh sudut](qa/rambut/2026-12-31/embun26.webp) secara visual.

Contoh Aether memiliki **4.249 verteks, 6.965 segitiga, satu panggilan gambar rambut dan satu tingkat detail**. Untuk gaya salon di rig V4, terapkan alurnya pada generator salon dengan ID baru. Gunakan satu mesh opak, pertahankan bentuk poni dan tengkuk saat memangkas detail internal. Batas segitiga penuh dan bertopi adalah 4.500 untuk HIGH, 1.500 untuk MEDIUM dan 500 untuk LOW. Matikan gerak tambahan di LOW.

Ikuti [pengujian sebelum dan sesudah per ID](standar-rambut.md#bandingkan-sebelum-dan-sesudah), termasuk topi, aksesori, tampilan pemain lain dan perpindahan detail di ambang tinggi kepala 70/180 piksel saat mengecil dan 78/201 saat membesar. Gunakan [layar mendatar](tampilan-landscape.md) termasuk 844 × 390. Ukur waktu bingkai di perangkat sasaran sebelum menyimpulkan performa HP.
