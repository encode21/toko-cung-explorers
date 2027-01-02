# Rambut pria modular

Enam model dibuat di Blender 5.3.1 dari panduan kurva dalam milimeter. Sumbu +Y pada data panduan mengarah ke atas dan +Z ke depan karakter. Generator mengubahnya ke ruang Blender untuk penyuntingan. Saat ekspor, posisi kembali ke meter dalam ruang kepala game. Pengali satuan adalah tugas pemuat di game.

## Membuat ulang

Jalankan dari akar proyek dengan Blender tersedia di PATH. Gunakan direktori kerja baru agar ekspor uji tidak mengganti aset aktif. Untuk menyertakan panduan, letakkan enam PNG asli bernomor 01 sampai 06 di subfolder Referensi dalam direktori kerja. Gaya visual tidak bergantung pada keberadaan PNG itu.

```sh
repo="$PWD"
work=$(mktemp -d)
src="$repo/art/characters/hair/pria-2027"
cd "$work"
mkdir -p cek
MALE_BASE="$repo/public/assets/characters/aether-valeriy-v1.glb" blender --background --factory-startup --python-exit-code 2 --python "$src/buat.py" -- --scene --preview
blender --background --factory-startup --python-exit-code 2 --python "$src/periksa.py"
```

Tanpa `MALE_BASE`, Blender hanya menampilkan rambut dan kamera. Tanpa `--scene`, perintah pertama hanya membuat GLB dan atlas. Untuk mengulang satu model, misalnya yang keempat, gunakan `-- 4` dan jalankan lagi seluruh koleksi sebelum memeriksa sumber.

## Struktur

- `gaya.py` menetapkan posisi belahan, arah batas, tikungan dan ujung untuk enam potongan. Di `layout`, setiap pasangan sudut berurutan mendefinisikan satu kelompok utama. Entri `ends` mengatur arah sapuan, panjang sudut, tinggi dan lengkung. Untuk aksen bebas angka keempat setiap titik panduan adalah setengah lebar dalam milimeter.
- `buat.py` membangun kedua tepi tiap kelompok mulai dari belahan. `woven` menyatukan sisi yang bertemu sampai titik percabangan. `fork` melanjutkan kedua tepi dan sisi dalam ke satu titik ujung. Pertahankan urutan tumpukan dan V yang sama pada sambungan. `sweep` memutar penampang mengikuti garis pusat aksen dan mengukur jaraknya ke lapisan yang sudah terbentuk. Biarkan akar tertanam. Koreksi arah dan lebar sebelum mengubah kedalaman dan warna.
- `ekspor.py` menyatukan batas UV pada tiap volume di Blender, menghitung bayangan lokal dari geometri dan mengekspor hasil triangulasi Blender. Samakan koordinat UV yang bersebelahan pada ujung. Rentang U di bawah 0,32 digunakan untuk dasar dan fade. Dari 0,32 sampai 0,957 adalah helai yang bisa bergerak. Sisanya adalah ikat rambut dengan warna tetap. V bertambah mengikuti panjang kurva.
- `studio.py` menata manekin, empat kamera dan koleksi per gaya. Pengaturan awal hanya memperlihatkan koleksi pertama. Aktifkan satu koleksi sekaligus di Outliner. Grup verteks memisahkan setiap bagian dalam satu mesh. Koleksi Acuan dapat diaktifkan dengan overlay dari arah kamera dan tidak ikut dirender.
- `periksa.py` membuka ulang sumber dan GLB, lalu membandingkan posisi serta jumlah segitiga. Periksa juga shader saat memakai topi atau kerah tinggi di game. Koreksi gerak dan kerah berjalan di shader game.

## Menambahkan revisi

Jaga ID dan pemetaan warna. Bandingkan tampak depan, profil, atas, belakang serta putaran penuh pada karakter yang sama. Periksa alis dan mata dengan rambut opak. Gunakan transparansi hanya jika garis wajah memang digambar terlihat melalui helai. Pertahankan satu mesh, satu material dan atlas 512 px. Batas produksi kumpulan ini 6.000 segitiga per GLB. Versi V4 menggunakan anggaran terpisah di standar rambut.

Gunakan `node --import tsx --test tests/male-hair-mount.test.mjs` dari akar proyek, lalu periksa menu dengan `node scripts/check-wardrobe-browser.mjs --male-hair`. Jalankan `node scripts/check-wardrobe-browser.mjs --thumbs --male-hair` untuk memperbarui enam ikon. Baca juga [standar rambut](../../../../docs/standar-rambut.md).

## Pemeriksaan alur

Dari akar proyek, jalankan pemeriksaan pada aset aktif. Untuk uji ekspor sebelum pemasangan, arahkan `glb` ke subdirektori `glb` pada direktori kerja Blender.

```sh
src=art/characters/hair/pria-2027
glb=public/assets/characters/hair
node "$src/qa/cek-alur.mjs" "$glb" --check
node "$src/qa/ujung.mjs" "$glb" --check --detail
```

- `cek-alur.mjs` memeriksa sambungan setelah penyatuan posisi pada batas UV, arah permukaan, perpotongan di dalam tiap volume, keterhubungan antarvolume dan kesamaan bobot shader di batas UV. Kontak pangkal, aksen dan bagian bawah memang diperlukan. Tinjau lokasi perpotongan dengan `--detail` bila tampak garis potong.
- `ujung.mjs` menelusuri koneksi dari baris UV awal ke satu verteks akhir dan menguji tiga titik tiap penampang. Satu arah bebas dari 390 arah cukup untuk menyatakan titik terlihat. Setelah suatu alur muncul, tidak boleh ada penampang yang seluruh sampelnya tersembunyi. Ikatan, lilitan cepol tertutup dan lapisan dalam diperiksa sebagai volume. Uji ini khusus format UV generator di atas dan hanya melibatkan geometri rambut dalam pose awal.
- Tinjau lagi di karakter dengan wajah, telinga, kerah dan aksesori. Bandingkan dengan [metode Embun 2.6](../../../../docs/metode-rambut-embun-26.md) dan [panduan konstruksi](https://github.com/toyxyz/Anime-Character-AI-Guide/blob/main/Guide.md) bagian REF-1–4, MESH-1, HAIR-0–4, SHD-0 dan QA-6. Simpan gambar acuan privat di luar proyek.
