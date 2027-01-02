# Standar rambut Toko Cung World

**Berlaku sejak 31 Desember 2026. Acuan rambut adalah Aether, Valeriy dan Oguri Cap. Konsep rambut chibi sebelumnya sudah dicabut.** Gunakan alur di bawah dari dasar sampai hasil akhir untuk rambut baru dan revisi, termasuk gaya bawaan, salon, karakter GLB, set outfit dan penyesuaian topi. Nama `chibi-v4` hanya menunjukkan rig dan jalur ekspor yang masih dipakai. Pertahankan kepala, wajah, mata, ekspresi dan proporsi karakter sasaran.

**Bentuk besar dibuat dengan geometri. Kedalaman di dalam bentuk dibuat dengan gradasi warna, bayangan dan kilau terarah.** Sebelum menambah satu lapisan, periksa apakah bagian itu mengubah siluet, menutup celah nyata, melintas di depan bagian lain atau bergerak sendiri. Jika tidak, kerjakan pada tekstur atau warna permukaan yang sudah ada.

**Untuk membuat gaya baru, ikuti [metode Embun 2.6](metode-rambut-embun-26.md).** Tentukan belahan sesuai potongan sasaran. Dari sana, bentuk setiap kelompok sampai ujung dan pakai lengkungan yang sama untuk UV, bayangan lembut serta bobot gerak. [Sumber Blender dan generator](../art/characters/hair/embun-26/build.mjs) menyimpan contoh lengkap yang dapat dibuat ulang. Salin alur kerjanya untuk ID baru dan pertahankan contoh asli sebagai pembanding.

## Pilih acuan sebelum membuat bentuk

Buka ketiga lembar dan [perbandingan warna](#gradasi-warna). Pilih acuan utama yang paling dekat dengan potongan yang diminta. Untuk gaya gabungan, catat bagian mana yang mengikuti tiap acuan. Gunakan urutan kerja yang sama untuk semua panjang rambut dan semua karakter. Pertahankan ciri potongan yang diminta, termasuk jenis ikal, arah poni, mata yang terbuka, warna dan jumlah ikatan.

| Acuan | Bentuk yang perlu dibaca dalam mode polos | Detail yang muncul lewat warna |
| --- | --- | --- |
| [Aether](qa/rambut/2026-12-31/aether.webp) | Poni menyilang, pucuk melengkung, ujung samping bertingkat, belakang merapat ke pangkal kepang. | Bidang emas luas. Bayangan madu memisahkan bagian yang bertindih. Kilau pendek terputus dan garis serong memperjelas anyaman. |
| [Valeriy](qa/rambut/2026-12-31/valeriy.webp) | Belahan mengarahkan poni asimetris. Sisi memeluk pelipis, membuka telinga dan berakhir dengan ujung pendek di tengkuk. | Perubahan gelap ke abu kebiruan memisahkan kelompok rambut yang rapat. Sapuan panjang mengikuti belahan hingga belakang. |
| [Oguri Cap](qa/rambut/2026-12-31/oguri.webp) | Poni meruncing, dua sisi membingkai pipi, belakang tersisir ke satu ikatan tinggi lalu kuncir melebar dan terurai. | Pada rambut perak, bayangan abu keunguan mengarahkan sisiran ke ikatan. Semburat terang dan bidang gelap membedakan lekukan kuncir. |

Setiap lembar memuat depan, kedua sisi, belakang, puncak, bawah poni dan panjang keseluruhan. Baris atas memakai tekstur GLB. Baris bawah memakai material polos berlampu pada pose dan kamera yang sama. Perhatikan garis luar rambut secara terpisah dari telinga, hiasan, pakaian dan kerah.

## Gradasi warna

[![Perbandingan warna rata dan tekstur asli dari depan dan belakang, dengan lima sampel warna tiap karakter](qa/rambut/2026-12-31/gradasi.webp)](qa/rambut/2026-12-31/gradasi.webp)

Pada setiap pasangan, posisi verteks, kamera dan pose sama. Kolom warna rata memakai warna tengah sampel pada bagian rambut yang dipilih. Kolom berikutnya memakai tekstur asli tanpa lampu tambahan. **Lihat belakang kepala Aether dan sisi kuncir Oguri Cap.** Arah beberapa helai dan bayangan di bawahnya sudah terbaca dari tekstur meski garis luar tetap sama.

| Sampel sRGB dari render GLB | Gelap | Menengah | Terang |
| --- | --- | --- | --- |
| Aether | `#E8BC86` | `#F6DCA4` | `#F8E5BA` |
| Valeriy | `#434351` | `#626470` | `#868A93` |
| Oguri Cap | `#94918F` | `#DBDBDE` | `#FAFAFA` |

Angka ini contoh warna yang terlihat, diurutkan menurut terang gelap. Sesuaikan dengan warna pilihan pemain. Posisi gelap dan terang mengikuti bentuk setiap kelompok, sehingga ujung tidak selalu paling terang.

1. **Tentukan bidang warna utama.** Sisakan bidang yang cukup lebar dan tenang. Pada warna gelap, jaga agar akar dan sisi dalam masih bisa dibedakan. Pada warna terang, simpan putih paling terang untuk aksen.
2. **Beri bayangan kontak.** Gelapkan garis belahan, bagian di bawah poni, sisi dalam lengkung, pertemuan dengan ikatan dan sela kepang. Buat tepi lebih tegas di titik kontak lalu lunakkan menjauh dari sana. Hindari garis hitam mengelilingi setiap helai.
3. **Ikuti arah sisiran.** Rentangkan gradasi sepanjang akar ke ujung. Tambahkan perubahan terang melintang pada punggung lengkung. Di belakang kepala, arahkan sapuan ke tengkuk atau ke titik ikat yang sebenarnya. Pada kepang, balik arah bayangan sesuai ruas yang lewat di bawah.
4. **Pecah kilau sesuai kelompok.** Letakkan kilau tipis di bagian yang menonjol. Geser letak dan lebarnya antarbagian, putuskan saat masuk lipatan. Hindari cincin putih mengelilingi kepala, serat seragam, kilau plastik dan efek logam.
5. **Periksa pewarnaan ulang.** Pertahankan peta terang gelap saat warna dasar diganti. Ombré pilihan pemain mengatur perubahan warna menuju ujung secara terpisah. Warna tunggal pun harus tetap memperlihatkan kedalaman. Jaga alis, kulit, pita, ornamen dan aksen tetap independen.

## Dari dasar sampai rambut lengkap

GLB menunjukkan hasil akhir, sambungan dan bobot yang bisa diperiksa. Urutan berikut adalah cara kerja proyek untuk menghasilkan karakteristik yang sama. Urutan pembuatan asli di aplikasi masing-masing pembuat tidak tersimpan di GLB.

[![Detail mesh dari serong, bawah dan belakang serta bobot gerak rambut pada ketiga karakter](qa/rambut/2026-12-31/konstruksi.webp)](qa/rambut/2026-12-31/konstruksi.webp)

Pada tiga kolom kiri, bagian rambut dipisahkan untuk membaca susunan segitiga. Pada dua kolom kanan, biru hingga jingga menunjukkan jumlah bobot sendi khusus rambut dari 0 hingga 100%. Biru dapat tetap bergerak bersama kepala atau leher. Besar ayunan bergantung pada animasi sendi. Periksa sambungan akhir dengan kepala terpasang.

### 1. Ukur kepala dan rencanakan alur

Simpan [tampilan awal per ID](#bandingkan-sebelum-dan-sesudah). Pada kepala sasaran dalam pose netral, tandai puncak, belahan, batas dahi, alis, pelipis, depan dan belakang telinga, tengkuk serta titik ikat. Tentukan di mana rambut keluar dari kontur kepala dan di mana ujungnya berhenti. Cocokkan depan, profil, belakang dan tampak atas sebelum memberi detail. Gunakan ruang lokal kepala agar pergantian karakter atau skala badan tidak menggeser akar.

### 2. Bentuk dasar tipis dan sambungkan akar

- Bangun volume utama mengikuti tengkorak. Tipiskan di dahi, pelipis, atas telinga dan tengkuk. Angkat hanya area yang membutuhkan volume. Biarkan arah belahan menentukan bentuk puncak.
- Lanjutkan permukaan ke pangkal poni dan sisi. Jika kelompok dibuat terpisah, selipkan pangkalnya ke volume yang sama, samakan arah lengkung dan pertahankan kontak saat ditekuk. Sembunyikan tepi dasar di balik akar. Hindari kubah tebal, pita datar di dahi dan potongan pendek tambahan sebagai penutup.
- Usahakan akar yang menyatu berbagi tepi dengan volume utama. Di batas UV, pertahankan posisi dan bobot yang sama pada titik yang seharusnya rapat. Koordinat UV dan normal boleh berbeda. Periksa juga kontak sepanjang tepi saat kepala berputar. Lihat [peta sambungan Illuga dan Embun](qa/rambut/2026-12-31/illuga-embun-uv.webp).
- Periksa dari bawah dan serong dalam mode polos dengan kepala terpasang. Jika tampak rongga, perbaiki lengkung sisi dalam, jangkauan pangkal atau lebar bagian yang berbatasan. Hindari menebalkan seluruh dasar atau mengecat lubang. Ujung bebas boleh memiliki tepi terbuka selama sambungan yang terlihat tetap rapat.

### 3. Bentuk kelompok besar dan garis luar

- Tarik kelompok utama dari belahan menurut arah tumbuh. Gunakan penampang pipih melengkung. Variasikan lebar, ketebalan dan putaran sepanjang jalur. Pertahankan isi di tengah, kecilkan lebar dan ketebalan menuju ujung. Hindari deretan silinder, duri seragam atau kelopak yang ditempel berulang.
- Bentuk poni sebagai beberapa sapuan yang saling menutupi sebagian. Jaga bukaan mata sesuai desain. Lengkungkan jambang mengitari pelipis dan telinga. Gunakan detail halus pada batas dahi untuk rambut bayi. Buat ujung geometri kecil hanya bila tampak pada siluet. Pada potongan cepak, tipiskan geometri dan kepadatan setempat sesuai arah cukuran.
- Lanjutkan dari kedua sisi ke tengah belakang. Buat batas tengkuk mengikuti kepala dengan ujung berselang. Gaya terikat menutup bagian belakang kepala sampai tengkuk lalu mengarah ke ikatan. Tentukan panjang kuncir atau kepang secara terpisah. Hindari bidang panjang tambahan di antara dua kuncir.
- Bangun kepang, cepol, kuncir dan aksesori dari titik ikatnya. Perjelas silang utama dengan bentuk dan ruas kecil dengan bayangan. Untuk ikal, jaga lengkung dan ruang antarikal yang memang bagian dari desain. Periksa dari belakang, bawah dan kedua sisi sebelum memberi warna.

### 4. Pasang UV, warna dan material

Arahkan UV mengikuti sisiran. Cek dengan garis uji dari pangkal ke ujung, termasuk sesudah belokan, sambungan ikatan dan lipatan kepang. Perbaiki UV terbalik, regangan serta normal yang membuat bidang patah. Terapkan [gradasi warna](#gradasi-warna) pada permukaan tersebut. Bandingkan versi polos, warna rata dan tekstur final tanpa mengubah bentuk atau kamera di antara ketiganya.

- **Normal permukaan.** Pertahankan normal sumber saat memindahkan rambut. Transformasikan dengan invers transpos lalu normalkan kembali bila skala sumbu berbeda. Untuk mesh baru, periksa kesinambungan cahaya dari belahan ke sisi. [Uji normal, warna rata dan tekstur](qa/rambut/2026-12-31/illuga-embun-normal.webp) memperlihatkan perubahan yang terjadi saat normal dihitung ulang pada batas UV. Periksa gradasi secara terpisah dalam mode tanpa lampu.
- **GLB karakter.** Ketiga adaptasi lokal memakai tekstur PNG tertanam, `KHR_materials_unlit`, `OPAQUE` dan `doubleSided` pada bagian rambut yang diperiksa. Pertahankan nuansa terang gelap dalam tekstur untuk jalur ini. Hindari bayangan atau kilau ganda jika memindahkan tampilannya ke material berlampu.
- **Salon.** Gunakan `UV.y` sepanjang helai, `tint` untuk nilai terang gelap lokal dan atlas bersama pada [Groom](../src/game/avatar/salon/groom.ts) dan [silk.ts](../src/game/avatar/salon/silk.ts). Manfaatkan gradasi pangkal dan ujung yang sudah ada. Pakai `pigment` dan `streaks` untuk aksen. Pada `hairAxis.w`, panel aksen memakai rentang negatif, ornamen atau garis tetap bernilai nol dan cakupan rambut biasa memakai rentang positif. Hindari percampuran rentang negatif dan positif dalam satu segitiga. `density` mengatur peralihan kulit (0) ke rambut (1) dalam ruang linear.
- **Avatar yang bisa diwarnai.** Pertahankan [HAIR_GRADIENTS](../src/identity/avatar.ts), `browColor` eksplisit dan nilai bawaan alis `#51352F` sRGB. Pisahkan material atau uniform yang menyimpan pilihan tiap avatar. Cek ganti gaya, warna, muat ulang dan respawn.

### 5. Pasang bobot dan gerak

Kunci pangkal terhadap kepala. Naikkan pengaruh sendi rambut secara bertahap menuju bagian bebas. Periksa normalisasi bobot dan tekuk tiap rantai pada pose ekstrem. Ikatan, jepit, pita dan manik harus mengikuti titik tempatnya terpasang. Sesuaikan gerak dengan panjang dan massa tiap kelompok.

| GLB adaptasi | Bagian yang diperiksa | Penerapan |
| --- | --- | --- |
| Aether | `Object_8`, rantai `Braid0` sampai `Braid3` pada versi game | Poni dan puncak ikut kepala. Biarkan pangkal kepang stabil, lalu gerakkan ruas berikutnya secara berurutan. |
| Valeriy | `Object_274` dan sebagian `Object_276`, sendi `Bone_Hair*` | Gerak terpusat pada ujung poni dan sisi. Pisahkan area rambut berdasarkan geometri, UV dan bobot. Material juga dipakai bagian tubuh dan kerah. |
| Oguri Cap | `Object_715`, sendi `Sp_He_Hair*` | Pisahkan pengaruh poni, sisi dan kuncir panjang. Periksa telinga dan pita yang ikut berada dalam mesh ini. |

Nama simpul tersebut hanya penunjuk pada berkas yang diperiksa. Jangan menyalin jumlah sendi, indeks atau bobot antar-rig. Untuk salon dan bawaan, gunakan [hair-motion.ts](../src/game/avatar/hair-motion.ts) serta kontrol gerak rig yang tersedia. Daftarkan respons per ID dalam ruang `Head`. Bagi pengaruh antara tengah dan ujung agar jangkauan tidak berlipat. Saat tubuh benar-benar diam, biarkan ujung kembali tenang. Matikan simulasi tambahan di LOW.

### 6. Selesaikan topi dan tingkat detail

Tampilkan satu gaya aktif. Pilih versi penuh atau versi yang muat di bawah topi lewat [explorer-look.ts](../src/game/avatar/explorer-look.ts). Kurangi detail internal lebih dulu saat membuat LOD. Pertahankan garis dahi, bukaan mata, volume utama, batas tengkuk, ujung khas, gradasi besar dan sambungan ikatan. Periksa versi bertopi dan tanpa topi secara terpisah.

| Jalur | Persyaratan integrasi |
| --- | --- |
| Salon | Satu permukaan puncak tersambung kecuali `salon-recede`, tanpa lapisan dahi atau kulit kepala tambahan. Satukan kelompok dalam satu mesh berindeks opak dan satu panggilan gambar. Target gaya sederhana dari dekat ≤2.500 segitiga. Batas penuh maupun bertopi **HIGH 4.500, MEDIUM 1.500, LOW 500**. |
| Bawaan | Ubah sumber [head.py](../art/characters/chibi-v4/head.py) atau [body.py](../art/characters/chibi-v4/body.py) untuk kain. Ikuti [langkah ekspor rig](../art/characters/chibi-v4/README.md). Detail halus dekat boleh memakai satu panggilan tambahan. Pertahankan bentuk asli selama proses penyederhanaan. |
| Karakter GLB | Periksa mesh dan animasi pada karakter lengkap. Catat segitiga, material, ukuran tekstur, panggilan gambar dan waktu bingkai sebelum dan sesudah. Periksa ulang pakaian, telinga, pita dan kulit yang berbagi mesh. |

Di dunia, periksa perpindahan detail saat tinggi kepala melewati 70 dan 180 piksel, lalu naik kembali melewati 78 dan 201 piksel. Jarak dan pilihan grafis tetap membatasi tingkat detail. Uji di [layar mendatar](tampilan-landscape.md), termasuk ukuran HP 844 × 390. Ukur kinerja pada perangkat sasaran jika melaporkan FPS HP.

## Menambah satu gaya

**Gunakan ID baru untuk bentuk baru.** Batasi revisi pada ID dan bagian yang diminta. Simpan acuan utama, arah poni, bukaan mata, batas tengkuk, ikatan, panjang, palet, gerak dan aksesori sebelum mulai. Bila set memakai gaya yang sudah ada, rujuk ID itu. Pertahankan bentuk, warna, gerak, harga, tier dan kepemilikan seluruh ID di luar lingkup perubahan.

1. Tambahkan `salon-<nama>` di [katalog](../src/identity/wardrobe-catalog.json) dengan `slot: "hair"`, `label`, `description`, `price`, `tier` dan `colors.hair`. Ikuti [tier perabotan](../style-game.md) untuk Biasa (`common`), Unik (`uncommon`), Langka (`rare`) dan Epik (`epic`). Harga tiap tingkat berada di atas harga tertinggi tingkat sebelumnya.
2. Pisahkan gaya Toko dari `HAIR_STYLES` dan `WARDROBE_SLOTS`. Simpan ID di `avatar.hair` dan warna di `avatar.explorer.colors.hair`. Pilih siluet potret lama lewat [simplifiedHair](../src/identity/avatar.ts). Jaga pemetaan `avatarFromSeed` saat mengubah daftar bawaan.
3. Sunting sumber pembuat model. Untuk salon, atur [bentuk dan tengkuk](../src/game/avatar/salon/flow.ts), [garis dahi](../src/game/avatar/salon/hairlines.ts), [alur](../src/game/avatar/salon/contours.ts), [poni](../src/game/avatar/salon/sweeps.ts) dan [ikatan](../src/game/avatar/salon/ties.ts) per ID. Urutan pembuatan helai memengaruhi variasi `Groom`. Pertahankan nilai awal fungsi bersama. Penambahan salon prosedural tidak memerlukan ekspor ulang GLB.
4. Tambahkan tes ciri khas ID baru di [tes rambut](../tests/salon.test.mjs). Untuk gaya yang menutup tengkuk, masukkan ID ke daftar `salon` atau `starters` pada tes kulit kepala bawah. Sesuaikan jumlah di [tes katalog](../tests/wardrobe.test.mjs) sesuai penambahan sebenarnya. Pertahankan pengujian lama.

**Kasus khusus yang harus tetap berfungsi**

- `cap` memakai geometri `short`. Pertahankan hijab sebagai kain, bukaan `salon-recede` dan ciri poni tiap gaya. `forest-crown` bertumpu pada rambut penuh. `oasis-veil` memakai rambut penuh pada `salon-oasis` dan versi bawah topi pada gaya lain.
- Untuk Oasis di rig V4, tes memeriksa 15 titik sampai `y = -0.207` dalam ruang kepala. Di belakang (`z < 0`), tengah (`|x| < 0.2`) tetap di `y ≥ -0.26`. Ujung kuncir di kedua sisi mencapai `y < -0.5` dengan `|x| > 0.3`. Gunakan ukuran itu hanya untuk Oasis.

## Bandingkan sebelum dan sesudah

Dari akar proyek game dengan Chrome dan dependensi terpasang, simpan kondisi kerja awal sebelum menyunting. Pakai terminal, label, versi browser, kamera, pose dan pencahayaan yang sama. Untuk gambar statis gunakan `Idle` pada 0,2 detik atau pengaturan **Kurangi gerakan**. Gunakan [landscape](tampilan-landscape.md) untuk seluruh pratinjau dan tangkapan layar.

```sh
qa=$(mktemp -d)
node scripts/check-salon-shapes.mjs "$qa/sebelum" Acuan --all
```

Setelah menyunting, bandingkan setiap ID. Untuk penambahan murni hanya ID baru yang boleh muncul. Status 1 dari `diff` menunjukkan ada perbedaan. Periksa setiap ID yang berubah atau hilang sebelum melanjutkan.

```sh
node scripts/check-salon-shapes.mjs "$qa/sesudah" Acuan --all
diff -qr "$qa/sebelum" "$qa/sesudah"
SALON_QA_OUTPUT="$qa/sudut" node scripts/check-salon-browser.mjs --angles
```

Untuk perubahan kepala, rambut bawaan, material, gerak atau kode bersama, jalankan juga blok ini dua kali. Gunakan `tahap=sebelum` untuk kondisi awal lalu `tahap=sesudah` setelah revisi.

```sh
tahap=sebelum
hasil="$qa/kepala-$tahap"
mkdir -p "$hasil"
node --import tsx scripts/check-head.mjs "$hasil/warna"
node --import tsx scripts/check-head.mjs "$hasil/matte" --clay
node --import tsx scripts/check-head-catalog.mjs "$hasil/katalog.json"
node scripts/check-head-swap.mjs "$hasil/ganti.json"
node --import tsx scripts/check-brow-color.mjs "$hasil/alis"
node scripts/profile-head.mjs "$hasil/performa"
```

Skrip salon mencakup rambut Toko. Pemeriksaan kepala meliputi avatar bawaan dan salon. Untuk karakter GLB terpisah, muat aset lengkap di penampil dan di mode game yang mendukungnya. Periksa karakter sendiri serta tampilan dari pemain lain bila tersedia. Tambahkan secara manual sudut bawah, pembanding warna rata dan gerak yang belum dicakup skrip.

### Pemeriksaan visual dan gerak

- [ ] Bandingkan **acuan pilihan, versi sebelum dan hasil revisi** dari depan, serong, kedua sisi, belakang dan atas. Tambahkan pandangan dari bawah ke akar poni dan tengkuk. Perlihatkan ujung kepang atau kuncir utuh. Gunakan kulit terang dan gelap, usia anak dan dewasa pada rig yang mendukungnya.
- [ ] Dalam tampilan polos, cek siluet, pelipis, telinga, kontak akar dan ruang antara rambut dan kepala. Tidak ada celah tembus, potongan melayang, kubah tambahan atau rambut menembus mata dan kerah. Ujung bebas dan ruang yang sengaja terbuka tetap terbaca.
- [ ] Bandingkan warna rata dan tekstur final pada mesh yang sama. Pastikan gradasi menguatkan arah sisiran dan kedalaman sampai ke belakang. Cek warna asli, hitam, cokelat, pirang dan ombré jika tersedia. Pastikan volume tetap terbaca di LOW dan dari jarak bermain.
- [ ] Uji pada 30 dan 60 fps saat diam, jalan, lari, menoleh, lompat, mendarat, duduk dan berhenti. Uji juga pose berkendara, menunggang dan aksi mode permainan yang didukung rig. Setelah ujung tenang, putar kamera saja. Pastikan rambut tidak tersentak saat jeda, perpindahan mendadak, ganti gaya atau ganti LOD.
- [ ] Periksa Toko, Penampilan, Lemari dan dunia. Coba, batal, beli, lepas, simpan dan muat ulang rambut. Ganti warna kulit serta set dengan sayap aktif. Pastikan rambut tidak berubah dan pilihan pemain lain tetap sama.

### Pemeriksaan akhir

Untuk katalog pemain, gunakan `node scripts/check-wardrobe-browser.mjs --thumbs` untuk membuat gambar dari model game, lalu `node scripts/check-wardrobe-browser.mjs` untuk menguji alur Toko. Selain rambut bawaan, pemain dapat memilih Illuga, Aether Pendek, Pita Senja, Awan dan Pita Biru Lensa. Karakter pria juga memiliki delapan pilihan rambut modular, termasuk Bara Pendek dan Surya. Katalog lengkap tetap diperlukan untuk NPC dan validasi kepemilikan. Perintah sinkronisasi di bawah memeriksa kecocokan dengan backend lokal tanpa menulis berkas.

```sh
node --import tsx --test tests/salon.test.mjs tests/hair-response.test.mjs tests/wardrobe.test.mjs tests/avatar.test.mjs tests/explorer-rig.test.mjs tests/salon-fade.test.mjs tests/brow-color.test.mjs tests/starter-hair-color.test.mjs
WARDROBE_BACKEND_ROOT=../microservices/toko-cung node scripts/sync-wardrobe-catalog.mjs
```

Jika mengubah integrasi karakter Aether, tambahkan `node --import tsx --test tests/local-avatar.test.mjs tests/aether-combat.test.mjs`. Periksa animasi rambut secara visual juga. Untuk penambahan katalog, cocokkan ID, harga dan kepemilikan dengan backend melalui [panduan sinkronisasi](../art/characters/chibi-v4/README.md#wardrobe-and-effects).

Catat ID, acuan yang dipakai, perubahan bentuk dan warna, biaya render tiap LOD serta hasil tes. Simpan bukti untuk gaya baru atau revisi yang diminta di `docs/qa/rambut/YYYY-MM-DD/` dan tautkan di sini. Pertahankan gambar lama. Untuk perubahan yang dirasakan pemain, ikuti [aturan catatan rilis](../AGENTS.md).

## Sumber dan riwayat

Lima lembar tanggal 31 Desember 2026 dirender dari adaptasi lokal `Aether.glb`, `Valeriy.glb` dan `Oguri.glb` pada `Idle` 0,2 detik. Lembar teknis menampilkan seleksi bagian mesh dan bobot sendi. Lembar warna memakai sampel dari render tanpa lampu tambahan. Aether tersedia sebagai [aset game](../public/assets/characters/aether-v1.glb). Valeriy dan Oguri Cap merupakan acuan lokal. Seluruh lembar tetap bisa dilihat tanpa memasang model lokal.

- [Aether – Genshin impact](https://sketchfab.com/3d-models/aether-genshin-impact-ec9e6296f4e74cac9698d7a201b15314) oleh darknessvoid403. Lihat [kredit dan perubahan rig](../public/assets/characters/aether-v1.txt).
- [Valeriy Default](https://sketchfab.com/3d-models/genshin-impact-valeriy-default-cc54a28cca5e42fbbf57ce11f1b728ca) oleh tofubowl aughhhh.
- [Oguri Cap Anime](https://sketchfab.com/3d-models/umamusume-oguri-cap-anime-9a0be3afd69b40099129093a394a8015) oleh symbol aughhhh.

Metadata sumber mencantumkan [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Adaptasi lokal mencakup penyesuaian rig, material dan animasi. Render dokumentasi menambahkan tampilan polos, perbandingan warna, garis mesh serta peta bobot.

### 31 Desember 2026 · Embun pada Aether

Contoh lokal di luar katalog. [Bandingkan Aether asli dengan Embun](qa/rambut/2026-12-31/embun-perbandingan.png) lalu periksa [tujuh sudut dalam mode tekstur dan polos](qa/rambut/2026-12-31/embun.webp). Potongan ini memakai [Illuga karya Aether36](https://sketchfab.com/3d-models/illuga-rigged-7ab108c46ce5429a87ca69b45dad559f) sebagai acuan visual. Mesh serta tekstur rambut dibuat khusus untuk kepala Aether. Poni perak menyapu ke kiri gambar depan, satu ujung bergradasi cokelat dan tengkuk berwarna kastanye. Sapuan silang di belakang dibuat pada tekstur.

Pada adaptasi Aether yang diuji, bagian iris dan pantulan mata berbagi `Object_8` dengan rambut lama. Pertahankan bagian mata ketika mengganti rambut. Varian Embun memakai 4.342 segitiga rambut, satu material opak, tekstur 1.024 × 1.024 dan enam sendi tambahan. Keempat tes integrasi Aether lulus pada varian lokal dan pangkal tetap mengikuti kepala pada 52 klip. Model aktif di server tetap memakai rambut aslinya.

### 31 Desember 2026 · Rambut Illuga dan Embun pada kepala yang sama

[Studi lengkap](studi-illuga-embun.md) · [GLB sumber dan kedua hasil](qa/rambut/2026-12-31/illuga-embun.webp) · [Bentuk polos](qa/rambut/2026-12-31/illuga-embun-polos.webp) · [Tujuh sudut](qa/rambut/2026-12-31/illuga-aether.webp)

Contoh ini menguji sambungan, warna dan gerak pada Aether. Setelah mencocokkan titik seposisi, 95,3% segitiga rambut Illuga berada dalam satu bagian yang berbagi tepi, dibandingkan 31,5% pada Embun. Lihat dua sapuan silang di belakang. Keduanya jelas ketika tekstur aktif dan hampir hilang dalam mode polos. Pertahankan satu permukaan utama yang mengalir ke poni dan tengkuk. Tambahkan bentuk pada ujung yang mengubah siluet atau bergerak bebas. Bedakan sisiran di dalam permukaan dengan bayangan terarah. Angka di atas menggambarkan kedua contoh ini dan tidak menjadi syarat semua potongan.

Adaptasi lokal memakai geometri dan atlas [Illuga karya Aether36](https://sketchfab.com/3d-models/illuga-rigged-7ab108c46ce5429a87ca69b45dad559f), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Material disesuaikan ke jalur tanpa pencahayaan Aether. GLB Illuga memiliki rig tanpa klip. Gerak 15 sendi rambut dibuat untuk 52 klip Aether. Katalog dan model aktif tetap sama.

### 31 Desember 2026 · Embun 2 pada Aether

[Perbandingan tiga versi](qa/rambut/2026-12-31/embun2-perbandingan.webp) · [Geometri polos](qa/rambut/2026-12-31/embun2-polos.webp) · [Sambungan dan peta UV](qa/rambut/2026-12-31/embun2-sambungan.webp) · [Normal dan warna](qa/rambut/2026-12-31/embun2-normal.webp) · [Tujuh sudut](qa/rambut/2026-12-31/embun2.webp)

Contoh lokal prosedural dengan Aether sebagai satu-satunya model masukan. Geometri dan atlas warna Embun 2 dibuat baru. Adaptasi Illuga dari [studi sebelumnya](studi-illuga-embun.md) hanya dimuat untuk pembandingan. Kamera, kepala dan waktu animasi sama di ketiga baris. Belahan Embun 2 lebih bulat dan ujung tengkuknya lebih panjang daripada acuan.

Puncak berlanjut ke 21 bidang ujung. Lima helai bebas memecah garis luar. Setelah mencocokkan posisi identik, 5.128 dari 5.617 segitiga rambut berbagi tepi dalam satu kelompok (91,3%, sebelumnya 31,5%). Salinan di batas UV memiliki bobot yang sama. Lihat perubahan di tengkuk ketika tekstur diaktifkan. Dua sapuan silang dan variasi bayangan mengikuti permukaan utama tanpa perlu menambah lapisan.

Varian ini memakai sembilan sendi rambut, atlas 1.024 × 1.024 dan satu panggilan gambar rambut. Karakter lengkap memakai empat panggilan gambar pada kedua versi Embun. Uji 90 bingkai per karakter saat berlari di Chrome, Apple M1 Pro, 844 × 390 menghasilkan median 0,9 ms untuk Embun awal dan 1,0 ms untuk Embun 2. Hasil ini terbatas pada satu tingkat detail di komputer uji. Seluruh 52 klip diperiksa dan empat tes integrasi karakter lulus. Model aktif dan katalog tetap sama.

### 31 Desember 2026 · Belahan dan tengkuk Embun 2.1 pada Aether

[Detail poni, puncak dan tengkuk](qa/rambut/2026-12-31/embun21-detail.webp) · [Perbandingan](qa/rambut/2026-12-31/embun21-perbandingan.webp) · [Geometri polos](qa/rambut/2026-12-31/embun21-polos.webp) · [Sambungan dan UV](qa/rambut/2026-12-31/embun21-sambungan.webp) · [Normal dan warna](qa/rambut/2026-12-31/embun21-normal.webp) · [Tujuh sudut](qa/rambut/2026-12-31/embun21.webp)

Contoh lokal `Embun21_Hair`. Periksa dari atas dulu. Garis di puncak Embun 2 mengarah ke satu titik. Pada 2.1, bidang UV puncak dibuka dari atas sebagai satu bidang utuh. Mulai tiap sapuan di titik berbeda sepanjang lekukan belahan. Pertahankan ruang terang di antaranya. Lengkung poni kini membuka dahi secara asimetris dan memperlihatkan lebih banyak iris. Pada tampak belakang, pisahkan dua ujung perak di atas tengkuk dengan bayangan dan bentuk ujung kastanye bergantian mengikuti leher. Cek juga dari samping agar ujung terpanjang bebas dari kerah. Alur atas dan beberapa ujung masih lebih tegas daripada acuan.

Empat kontrol bentuk di Blender 5.3.1 mengatur belahan, poni, tengkuk dan helai samping. Pembuatan ulang dari Aether bawaan dan sumber Embun menghasilkan GLB dan atlas yang identik per byte dengan hasil revisi. Adaptasi Illuga dari [studi sebelumnya](studi-illuga-embun.md) hanya dipakai sebagai pembanding terpisah. Kedua versi Embun memakai 5.617 segitiga, sembilan sendi dan satu panggilan gambar rambut. Jumlah verteks turun dari 3.499 ke 3.406. Seluruh 52 klip dan empat tes integrasi diperiksa. Model aktif dan isi katalog tetap sama.

### 31 Desember 2026 · Lengkung dahi dan ujung Embun 2.2 pada Aether

[Bukaan dan lipatan dalam](qa/rambut/2026-12-31/embun22-dahi.webp) · [Poni, pelipis dan tengkuk](qa/rambut/2026-12-31/embun22-detail.webp) · [Perbandingan](qa/rambut/2026-12-31/embun22-perbandingan.webp) · [Polos](qa/rambut/2026-12-31/embun22-polos.webp) · [Sambungan dan UV](qa/rambut/2026-12-31/embun22-sambungan.webp) · [Normal dan warna](qa/rambut/2026-12-31/embun22-normal.webp) · [Tujuh sudut](qa/rambut/2026-12-31/embun22.webp)

**Dahi.** Cek dalam mode polos dari depan dan dari bawah pada 30°. Pada Embun 2.1, lengkung yang terbaca saat berwarna hilang ketika tekstur dimatikan. Di Embun 2.2, naikkan titik pertemuan dua tepi poni. Mulai kedua lengkung hampir mendatar, lalu belokkan bertahap ke arah alis. Lipat permukaan di balik bukaan kembali ke dahi mengikuti kontur kulit. Ikat lipatan ke kepala dan mulai gerak setelah pangkal. Gelapkan bagian terdalam, lalu terangkan mendekati kulit. Hindari garis melintang atau dasar tambahan yang menutup bukaan.

**Ujung.** Bentuk kedua tepi tiap helai secara terpisah dengan kurva Bézier. Geser titik kendali terakhir sampai arah tepi dan ketebalan menyusut mulus menuju satu ujung. Pertahankan ruang untuk telinga dari samping. Cocokkan batas perak dan kastanye dengan lengkung di tengkuk sesudah memeriksa siluet. Dari 52 tepi yang diukur dengan jarak relatif sama, 37 mengalami penurunan belokan terbesar. Median seluruh tepi turun dari 30,79° ke 20,72°. Jaga karakter sapuan dengan tetap melihat render karena tepi lurus juga bisa memberi nilai rendah. Helai di belakang telinga Embun masih lebih lebar daripada acuan.

Contoh lokal `Embun22_Hair` dibuat ulang dari Aether dan sumber Embun di Blender 5.3.1. Adaptasi Illuga pada [studi sebelumnya](studi-illuga-embun.md) hanya tampil sebagai pembanding. Hasil pembuatan ulang GLB dan atlas sama per byte. Ada 6.681 segitiga, 4.100 verteks, sembilan sendi dan satu panggilan gambar rambut. Seluruh 52 klip dan empat tes integrasi diperiksa. Pada 7.988 sampel waktu dengan laju 30 dan 60 Hz, lipatan tetap mengikuti kepala. Pengukuran Chrome pada Apple M1 Pro 844 × 390 menghasilkan median 1,0 ms per bingkai untuk kedua versi saat satu karakter berlari. Ponsel fisik belum diuji. Katalog dan avatar aktif tetap sama.

### 31 Desember 2026 · Alur mesh dan volume Embun 2.3 pada Aether

[Profil dan jalur mesh](qa/rambut/2026-12-31/embun23-alur.webp) · [Pelipis, poni dan tengkuk](qa/rambut/2026-12-31/embun23-detail.webp) · [Dahi](qa/rambut/2026-12-31/embun23-dahi.webp) · [Perbandingan](qa/rambut/2026-12-31/embun23-perbandingan.webp) · [Polos](qa/rambut/2026-12-31/embun23-polos.webp) · [Sambungan dan UV](qa/rambut/2026-12-31/embun23-sambungan.webp) · [Normal dan warna](qa/rambut/2026-12-31/embun23-normal.webp) · [Tujuh sudut](qa/rambut/2026-12-31/embun23.webp)

**Belahan.** Di Embun 2.2, satu titik di puncak memiliki 82 tetangga. Ganti pusat itu dengan garis lengkung bersama. Di Embun 2.3, 42 titik membentuk 41 ruas sepanjang belahan. Setiap titik di permukaan atas memiliki paling banyak delapan tetangga. Ikuti arah belahan sampai ke 21 ujung utama dan sesuaikan jumlah potongan melintang dengan panjang lengkung. Pilih diagonal yang menjaga orientasi UV saat menyambung dua jalur berbeda panjang. Gunakan koordinat yang sama untuk melukis bayangan alur. Periksa hasil di mode mesh, polos dan tekstur dengan kamera terkunci.

**Poni dan telinga.** Untuk mengembangkan poni, atur radius luar sekaligus kedalaman lipatan dalam. Dari profil kiri, periksa ruang antara dahi dan rambut. Putar penampang sapuan di atas telinga sampai ujungnya juga terbaca dari depan. Di belakang telinga, dua ujung perak berbelok mengikuti kepala dan mengecil di atas lapisan kastanye. Di sudut serong, cek agar pangkal tetap tertanam dan ujung bebas bergerak. Dibanding acuan, ujung tengkuk Embun masih lebih rapat dan beberapa garis di belakang telinga lebih tegas.

Contoh lokal `Embun23_Hair` dibuat di Blender 5.3.1 dari Aether dan generator Embun. GLB serta atlas dapat dibuat ulang identik tanpa berkas Illuga. [Adaptasi Illuga terdahulu](studi-illuga-embun.md) dipakai terpisah di galeri. Rambut menggunakan 6.985 segitiga, 4.267 verteks, sembilan sendi dan satu panggilan gambar. Pada 7.988 sampel dari 52 klip, pangkal poni tetap mengikuti kepala. Tidak ada sinar yang lolos pada enam pose uji dengan 43.740 arah per pose. Pengukuran satu karakter berlari di Chrome pada Apple M1 Pro, 844 × 390, 90 bingkai per versi menghasilkan median 0,6 ms untuk Embun 2.2 dan 2.3. Ponsel fisik belum diuji. Katalog dan avatar aktif tetap sama.

### 31 Desember 2026 · Lipatan belakang dan tengkuk Embun 2.4 pada Aether

[Lipatan belakang, mesh dan polos](qa/rambut/2026-12-31/embun24-alur.webp) · [Pelipis, poni dan tengkuk](qa/rambut/2026-12-31/embun24-detail.webp) · [Dahi](qa/rambut/2026-12-31/embun24-dahi.webp) · [Perbandingan](qa/rambut/2026-12-31/embun24-perbandingan.webp) · [Polos](qa/rambut/2026-12-31/embun24-polos.webp) · [Sambungan dan UV](qa/rambut/2026-12-31/embun24-sambungan.webp) · [Normal dan warna](qa/rambut/2026-12-31/embun24-normal.webp) · [Tujuh sudut](qa/rambut/2026-12-31/embun24.webp)

**Cara membentuk lipatan.** Di belakang Embun 2.3, garis silang melintasi bidang segitiga lebar. Untuk setiap lipatan utama Embun 2.4, gambar satu kurva dan bentuk dua jalur tepi yang mengikuti kurva tersebut. Turunkan sisi dalam, angkat sisi luar, lalu satukan keduanya di ujung. Di titik silang, teruskan satu lengkung dan sambungkan cabang satunya ke tepi bersama. Bentuk ulang segitiga di antara jalur dengan batas luar tetap. Gunakan kurva tadi saat melukis bayangan pada atlas. Empat belas lipatan belakang membentuk 28 jalur dengan 264 ruas. Setiap ruas dipakai dua segitiga. Periksa mode polos di bawah cahaya miring, lalu cocokkan mesh dengan tekstur.

**Samping dan tengkuk.** Kurangi kontras dan lebar sapuan gelap di pelipis. Pertahankan lebar pangkal, buat ujung perak berbelok di atas lapisan cokelat dan variasikan arah tiap ujung bebas. Dalam proyeksi belakang pose netral, rata-rata jarak mendatar antarlima ujung utama bertambah 8,5%. Pada 430 irisan di area tengkuk, ruang kosong di antara ujung berubah dari 20,3% menjadi 27,0% dari rentang siluet rambut. Ukuran ini hanya mencakup proyeksi ujung rambut. Ujung perak Embun masih lebih bersudut daripada acuan, terutama dari arah serong belakang.

Contoh lokal `Embun24_Hair` menggunakan Blender 5.3.1, generator Embun dan Aether bawaan. GLB dan teksturnya bisa dibuat ulang identik tanpa berkas Illuga. [Adaptasi Illuga terdahulu](studi-illuga-embun.md) hanya tampil sebagai pembanding. Model uji memakai satu tingkat detail, 6.981 segitiga rambut, 4.223 verteks, sembilan sendi dan satu panggilan gambar. GLB lolos validasi dan 49 tes proyek lulus. Pangkal poni tetap mengikuti kepala pada 7.988 sampel dari 52 animasi. Enam pose lolos uji cakupan 43.740 sinar per pose. Di Chrome pada Apple M1 Pro, 844 × 390, satu karakter berlari, 90 bingkai per versi, median waktu render 1,0 ms untuk kedua versi. Persentil ke-95 naik dari 1,2 menjadi 1,5 ms. Ponsel fisik belum diuji. Karakter dan katalog aktif tetap sama.

### 31 Desember 2026 · Helai dari belahan Embun 2.5 pada Aether

[Peta 21 kelompok helai](qa/rambut/2026-12-31/embun25-peta.webp) · [Belahan dari atas dalam mode tekstur, mesh dan polos](qa/rambut/2026-12-31/embun25-alur.webp) · [Profil kanan dan tengkuk](qa/rambut/2026-12-31/embun25-detail.webp) · [Dahi](qa/rambut/2026-12-31/embun25-dahi.webp) · [Perbandingan](qa/rambut/2026-12-31/embun25-perbandingan.webp) · [Polos](qa/rambut/2026-12-31/embun25-polos.webp) · [Sambungan dan UV](qa/rambut/2026-12-31/embun25-sambungan.webp) · [Normal dan warna](qa/rambut/2026-12-31/embun25-normal.webp) · [Tujuh sudut](qa/rambut/2026-12-31/embun25.webp)

**Mulai dari belahan.** Tentukan dulu arah belahan pada tampak atas. Untuk Embun, buat lengkung sedikit bergeser dari tengah, dari bukaan poni ke belakang ubun-ubun. Sebar pangkal di sepanjang garis ini. Beri setiap kelompok helai dua tepi, lebar yang berubah sepanjang jalurnya, punggung yang naik dari pangkal dan satu ujung bebas. Pilih arah keluar sesuai posisi pelipis, telinga dan tengkuk. Satukan titik di tepi kelompok yang bersebelahan. Tiga ujung yang berbelok keluar bercabang langsung dari bidang induknya. Pada revisi ini kedua tepi dari setiap kelompok bisa ditelusuri dari belahan sampai ujung. Di Blender, pilih grup `Helai 01` hingga `Helai 21` untuk memeriksanya.

**Ikuti bentuk saat memberi warna.** Letakkan gradasi gelap di lekukan dengan panduan jalur tepi yang sama, lalu variasikan lebar dan panjang bayangan tiap pangkal. Biarkan warna terang mengikuti bagian cembung. Cek arah tersebut dari atas 66° dengan beralih dari tekstur ke mesh dan polos. Di Embun 2.4 beberapa bayangan berhenti sebelum bertemu belahan. Kini garis belahan menyambung lewat 41 ruas bersama, naik dari 32. Keempat belas lipatan belakang tetap terbentuk dengan 294 ruas yang masing-masing dipakai dua segitiga. Tidak ada UV terbalik atau runtuh di permukaan luar ubun-ubun. Dari profil kanan, celah besar di sekitar telinga mengecil. Ujung samping masih lebih tajam dan lapisan cokelat di tengkuk tampak lebih ramping daripada acuan.

**Hasil uji lokal.** Blender 5.3.1 dan generator Embun menghasilkan GLB serta atlas yang sama per byte saat dibuat ulang dengan Aether bawaan. [Adaptasi Illuga](studi-illuga-embun.md) hanya digunakan di galeri pembanding. Embun 2.5 memakai satu tingkat detail, 6.965 segitiga rambut, 4.249 verteks, sembilan sendi dan satu panggilan gambar rambut. GLB lolos validasi, 49 tes proyek lulus dan pangkal poni tetap mengikuti kepala pada 7.988 sampel dari 52 animasi. Uji cakupan pada enam pose tidak menemukan celah dari 43.740 sinar per pose. Di Chrome pada Apple M1 Pro, 844 × 390, satu Aether berlari dan 90 bingkai per versi, median waktu render kedua versi 0,6 ms. Persentil ke-95 naik dari 0,8 menjadi 1,1 ms. Ponsel fisik belum diuji. Karakter bawaan dan katalog aktif tetap sama.

### 31 Desember 2026 · Gradasi perak Embun 2.6 pada Aether

[Dua profil dan poni](qa/rambut/2026-12-31/embun26-gradasi.webp) · [Perbandingan lima sudut](qa/rambut/2026-12-31/embun26-perbandingan.webp) · [Belahan](qa/rambut/2026-12-31/embun26-alur.webp) · [Tengkuk](qa/rambut/2026-12-31/embun26-detail.webp) · [Dahi](qa/rambut/2026-12-31/embun26-dahi.webp) · [Peta helai](qa/rambut/2026-12-31/embun26-peta.webp) · [Polos](qa/rambut/2026-12-31/embun26-polos.webp) · [Sambungan dan UV](qa/rambut/2026-12-31/embun26-sambungan.webp) · [Normal dan warna](qa/rambut/2026-12-31/embun26-normal.webp) · [Tujuh sudut](qa/rambut/2026-12-31/embun26.webp)

**Bayangan di profil.** Di Embun 2.5, beberapa bayangan menumpuk pada tepi yang sama. Hasilnya berupa garis ganda di pelipis dan potongan warna ungu di dalam poni. Pada Embun 2.6, sisakan bidang perak yang tenang. Ikuti kurva helai dengan satu sapuan meruncing di sisi cekung. Lembutkan tepinya dengan bayangan yang lebih lebar dan tipis. Untuk helai terangkat, cari posisi jatuhnya bayangan dengan memproyeksikan kontur ujung ke bidang di bawahnya. Dekatkan warna sisi dalam dengan warna tengah. Pertahankan kilau pendek yang terputus pada punggung helai dan warna cokelat di balik poni serta tengkuk. Kurangi lagi kilau bila terlihat seperti satu pita. Cocokkan tekstur dan warna rata tanpa mengubah kamera.

**Uji gradasi.** Pada lima sudut 960 × 640 dengan pose diam di 0,20 detik, bandingkan piksel yang berada di area perak pada kedua versi. Keluarkan latar, tepi siluet dan lapisan cokelat. Dari 1.224.274 pasangan piksel bertetangga, bagian dengan selisih terang minimal 12 dari 255 turun dari 1,79% menjadi 0,83%. Penurunan tampak pada kedua profil, depan, belakang dan puncak. Angka ini mengukur transisi lokal. Tetap periksa apakah batas helai dan pantulan yang diinginkan masih terbaca. Kilau kanan lebih samar dan beberapa ujung samping masih lebih bersudut dibanding [acuan Illuga](studi-illuga-embun.md).

**Aset lokal.** Generator memakai Aether bawaan dan sumber Embun. Illuga hanya muncul di perbandingan. Pada GLB, 1.791 bagian data biner tetap identik dengan 2.5. Hanya PNG rambut 1.024 × 1.024 yang berubah, dari 131.885 ke 223.291 byte setelah beralih ke RGB penuh. Blender 5.3.1 mempertahankan 21 kelompok, 6.965 segitiga, 4.249 verteks, sembilan sendi rambut dan 52 animasi. Satu tingkat detail dan satu panggilan gambar rambut. Validasi GLB, 45 tes proyek dan empat uji integrasi lulus. Dalam Chrome pada Apple M1 Pro, satu Aether berlari di 844 × 390 selama 90 bingkai per versi, kedua versi mencatat median 0,6 ms dan persentil ke-95 0,8 ms. Ponsel fisik belum diuji. Karakter bawaan tetap sama.

### 31 Desember 2026 · Illuga di Toko

**Illuga** memakai ID `salon-illuga` dan tier Epik seharga Rp320.000 di katalog game dan backend. Di **Toko → Gaya rambut**, coba sebelum membeli. Tekan **Simpan** untuk menyimpan rambut di profil. Koleksi tetap dimiliki saat gaya dilepas. Rambut baru memakai warna asli potongannya. Menu **Penampilan → Warna** hanya mengatur kulit. [Metode Embun 2.6](metode-rambut-embun-26.md) tetap menjadi contoh pembuatan gaya baru yang terpisah dari barang ini.

[Toko pada Aether](qa/rambut/2026-12-31/salon-illuga-toko.png) · [Toko pada Explorer](qa/rambut/2026-12-31/salon-illuga-explorer.webp) · [Konfirmasi](qa/rambut/2026-12-31/salon-illuga-konfirmasi.webp) · [Koleksi](qa/rambut/2026-12-31/salon-illuga-milik.webp) · [Contoh warna](qa/rambut/2026-12-31/salon-illuga-warna.webp)

**Aether.** [GLB Toko](../public/assets/characters/aether-illuga-v1.glb) identik per byte dengan adaptasi Illuga dari [galeri acuan](studi-illuga-embun.md). Lihat [kredit dan perubahan](../public/assets/characters/aether-illuga-v1.txt). Satu mesh rambut berisi 6.032 segitiga, 15 sendi rambut dan 52 animasi karakter. Simpan ID gaya dan warna dalam profil. [Pemilih model](../src/game/avatar/aether-hair.ts) menggunakan aset ini hanya saat Aether memakai Illuga. Masing-masing pemakai mendapat warna sendiri. Melepas Illuga memulihkan gaya bawaan Aether yang aktif.

**Explorer.** Jalankan `node scripts/build-illuga-salon.mjs` dari akar proyek bila perlu membangun ulang [adaptasi kepala bawaan](../scripts/build-illuga-salon.mjs). Gunakan `SALON_IDS=illuga node scripts/check-salon-browser.mjs --thumbs` untuk membuat ulang ikon. Pertahankan belahan, poni yang melewati satu mata dan ujung kastanye ketika menyederhanakan bentuk. Satukan posisi akar yang bersisian pada batas UV sebelum penyederhanaan. HIGH dan MEDIUM memuat atlas rambut 32.332 byte saat dipakai. LOW dan bingkai pertama mengambil warna dari verteks.

| Segitiga rambut Explorer | HIGH | MEDIUM | LOW |
| --- | ---: | ---: | ---: |
| Tanpa topi | 4.480 | 1.470 | 497 |
| Di bawah topi | 2.844 | 984 | 344 |

Satu panggilan gambar untuk rambut pada tiap tingkat. [Enam sudut dan pewarnaan](qa/rambut/2026-12-31/salon-illuga-sudut.webp) · [Peralihan tingkat detail](qa/rambut/2026-12-31/salon-illuga-detail.webp) · [Usia dan topi](qa/rambut/2026-12-31/salon-illuga-topi.webp) · [Kacamata, headphone dan bando](qa/rambut/2026-12-31/salon-illuga-aksesori.webp)

**Pemeriksaan lokal.** Hasil render 81 gaya lama identik per byte. Illuga menjadi gaya ke-82. Pengujian profil simulasi di Chrome mencakup filter, coba, batal, konfirmasi, pakai, warna dan muat ulang. Uji backend SQLite memeriksa harga, kepemilikan, penyimpanan dan transaksi berulang. Tiga belas berkas pengujian game memuat 76 tes yang lulus, termasuk respons rambut pada 30 dan 60 Hz, FPS dan lima peran Kaldera. Uji satu Aether berlari di Chrome pada Apple M1 Pro, 844 × 390 dengan 90 bingkai per model, mencatat median 0,6 ms untuk keduanya. Persentil ke-95 berubah dari 0,8 menjadi 0,9 ms. Jumlah panggilan gambar karakter lengkap berubah dari tiga menjadi empat. Belum diuji di ponsel fisik atau sesi multipemain langsung.

Untuk merilisnya, sinkronkan katalog backend dan sertakan aset, ikon dan kode game dalam versi yang sama. Pemeriksaan lokal dari akar game memakai `WARDROBE_BACKEND_ROOT=../microservices/toko-cung node scripts/sync-wardrobe-catalog.mjs`.

### 31 Desember 2026 · Illuga pada Oguri Cap versi pertama

Bagian ini mencatat aset sumber versi pertama. Untuk pemasangan di game, ikuti bagian **Aether Pendek dan Oguri Cap tanpa aksesori kepala** di bawah.

Gunakan ID dan kepemilikan `salon-illuga` yang sama saat berganti model. [Oguri asli](../public/assets/characters/oguri-v1.txt) mempertahankan gaya bawaannya untuk pilihan rambut lain. [Oguri dengan Illuga](../public/assets/characters/oguri-illuga-v1.txt) mempertahankan telinga, hiasan emas, wajah, kostum, ekor dan 52 animasi. Kedua pangkal telinga masuk ke rambut perak. Warna pilihan pemain hanya diterapkan ke rambut Illuga pada modelnya sendiri.

Jalankan `node scripts/build-oguri-illuga.mjs` untuk membangun ulang adaptasi dari Oguri dan Aether berambut Illuga dalam proyek. Periksa rangka, bobot rambut dan ukuran dengan `node --import tsx --test tests/oguri-illuga.test.mjs tests/trial-proportions.test.mjs`. Uji Toko memakai profil simulasi di lima ukuran layar mendatar.

[Oguri sebelum](qa/rambut/2026-12-31/oguri-asal.webp) · [Oguri dengan Illuga](qa/rambut/2026-12-31/oguri-illuga.webp) · [Saat bergerak](qa/rambut/2026-12-31/oguri-illuga-gerak.webp) · [Pratinjau Toko](qa/rambut/2026-12-31/oguri-toko.png)

**Patokan ukuran.** Pada pose diam di 0,20 detik dengan gaya asli, ukur dari telapak kaki ke pucuk rambut Aether atau ujung telinga Oguri. Tinggi keduanya sekitar 1,847 m untuk dewasa dan 1,623 m untuk anak. Saat berganti rambut, pertahankan skala tubuh. Telinga Oguri tetap lebih tinggi dari pucuk Illuga pada Aether. Ubah proporsi pada rangka visual agar gerakan pemain dan batas fisik tetap konsisten.

**Cara membaca perbandingan.** Empat kolom pertama memperlihatkan Aether, empat berikutnya Oguri. Baris atas dewasa dan baris bawah anak. Urutan tiap kelompok adalah Kurus, Sedang, Gemuk, Berotot.

[Depan](qa/rambut/2026-12-31/badan-aether-oguri.webp) · [Samping](qa/rambut/2026-12-31/badan-samping.webp) · [Berlari](qa/rambut/2026-12-31/badan-lari.webp) · [Illuga](qa/rambut/2026-12-31/badan-illuga.webp)

### 31 Desember 2026 · Valeriy sebagai rambut bawaan Aether

**Aturan pemakaian.** Saat memilih Aether, gunakan [Aether dengan Valeriy](../public/assets/characters/aether-valeriy-v1.glb) kecuali pemain sedang memakai `salon-illuga` atau `salon-aether-short`. Di **Penampilan → Rambut**, opsi gratis `short` bernama Valeriy khusus untuk Aether. Memilihnya mengembalikan warna dan potongan asli tanpa menghapus gaya yang sudah dibeli. Model Oguri dan Explorer memiliki gaya bawaan masing-masing. Gunakan `sharedAssetUrl` untuk World, FPS, Dungeon dan pemain lain. Aether pirang tetap menjadi sumber pembuatan aset dan perbandingan, termasuk untuk Embun 2.6.

**Pembuatan ulang.** Dari akar proyek, jalankan `node scripts/build-aether-valeriy.mjs "/lokasi/genshin_impact_valeriy_default.glb"` dengan GLB sumber. Tanpa argumen, skrip membaca salinan lokal `art/oguri-local/Valeriy.glb` bila tersedia. [Generator](../scripts/build-aether-valeriy.mjs) mengambil bagian rambut yang berbagi material dengan pakaian, mempertahankan UV dan tekstur, lalu menyesuaikan poni dengan mata dan pelipis Aether. Simpan bentuk puncak rambut asli. Satu mesh rambut memiliki 5.650 segitiga, 14 sendi yang bergerak pada 52 animasi dan pangkal yang mengikuti kepala serta leher. [Kredit dan perubahan](../public/assets/characters/aether-valeriy-v1.txt)

**Tinggi dan proporsi.** Pada pose diam di 0,20 detik, tinggi dewasa Aether dengan Valeriy dan Oguri sekitar 1,847 m. Tinggi anak sekitar 1,623 m. Pertahankan skala Aether saat rambut diganti agar badan, jangkar tangan dan posisi duduk tetap konsisten. Pengukuran awal memakai ujung telinga Oguri versi pertama. Untuk model aktif gunakan pucuk rambut. Bandingkan empat bentuk tubuh dalam dua baris, dewasa di atas dan anak di bawah.

**Uji lokal.** Pada 7.988 sampel gerak di 30 dan 60 Hz, 111 titik pangkal tetap terikat dan 116 titik ujung memiliki posisi yang sama pada waktu yang berimpit. Di Chrome 159 pada Apple M1 Pro, untuk satu karakter berlari selama 90 bingkai pada 844 × 390, median kedua model Aether sebesar 1,3 ms. Jumlah panggilan gambar naik dari tiga ke empat. Ini pengukuran model terpisah di komputer.

[Editor](qa/rambut/2026-12-31/valeriy-pilihan.png) · [Tiga gaya di Aether](qa/rambut/2026-12-31/aether-perbandingan.webp) · [Acuan dan adaptasi](qa/rambut/2026-12-31/aether-valeriy-banding.webp) · [Geometri dan tekstur](qa/rambut/2026-12-31/aether-valeriy.webp) · [Delapan pose](qa/rambut/2026-12-31/aether-valeriy-gerak.webp) · [Badan dengan gaya bawaan](qa/rambut/2026-12-31/badan-valeriy.webp) · [Badan dengan Illuga](qa/rambut/2026-12-31/badan-koleksi.webp)

### 31 Desember 2026 · Aether Pendek dan Oguri Cap tanpa aksesori kepala

**Pilihan pemain.** Gunakan `salon-aether-short` untuk Aether Pendek, Epik, Rp320.000, warna asli `#f6dca4`. Satu ID berlaku untuk Aether, Oguri Cap dan Explorer. Pertahankan ID `short` untuk Valeriy gratis di Aether dan `salon-illuga` untuk pemilik Illuga. Pratinjau, World, FPS, Dungeon dan pemain lain mengikuti pilihan yang sama melalui [pemilih aset](../src/game/avatar/aether-hair.ts).

**Potongan Aether.** Pertahankan belahan, poni, UV dan gradasi emas [Aether](../public/assets/characters/aether-short-v1.txt). Gunakan panjang Valeriy sebagai patokan tengkuk. Lepaskan kepang serta pengikatnya, lanjutkan tepi pangkal ke tiga ujung melengkung yang panjangnya berbeda. Salin bobot pada sambungan dan gerakkan hanya bagian bebas. Adaptasi memakai penulis GLB Embun 2.6, 11 sendi rambut dan 52 animasi. Rambut terdiri dari 2.225 segitiga. Pada uji lokal 90 bingkai berlari di Chrome pada Apple M1 Pro dengan tampilan 844 × 390, median model lengkap 0,9 ms untuk kedua versi. Jumlah segitiga turun dari 17.706 ke 17.164, panggilan gambar naik dari tiga ke empat.

[Perbandingan dengan kepang](qa/rambut/2026-12-31/aether-tengkuk.webp) · [Tengkuk dari bawah](qa/rambut/2026-12-31/aether-short-nape.webp) · [Gerak](qa/rambut/2026-12-31/aether-short-gerak.webp) · [Potongan di kedua karakter](qa/rambut/2026-12-31/pendek-oguri.webp)

**Oguri Cap.** [Rambut bawaan v2](../public/assets/characters/oguri-v2.txt) mempertahankan kuncir, pita, wajah, kostum dan ekor. Hilangkan telinga hewan, cincin, jambul gelap dan bando dari mesh. Teruskan gradasi perak di bekas bayangan pada atlas dan pindahkan sisa bobot telinga pada rambut ke kepala. Untuk [Illuga v2](../public/assets/characters/oguri-illuga-v2.txt) dan [Aether Pendek](../public/assets/characters/oguri-aether-short-v1.txt), pakai rambut pengganti saja. Pertahankan skala tubuh saat mengganti gaya. Pada Idle 0,20 detik, dari telapak ke pucuk rambut, gaya bawaan dan potongan baru berukuran sekitar 1,847 m untuk dewasa dan 1,623 m untuk anak. Selisih tinggi Aether dan Oguri di bawah 1 mm pada kedua gaya tersebut, dan di bawah 5 mm saat memakai Illuga.

[Oguri sebelum dan sesudah](qa/rambut/2026-12-31/oguri-bersih.webp) · [Oguri memakai Illuga](qa/rambut/2026-12-31/oguri-illuga-bersih.webp)

**Explorer.** Aether Pendek memakai satu panggilan gambar untuk rambut di setiap LOD. Tanpa topi, tingkat tinggi, sedang dan rendah memakai 2.225, 1.479 dan 497 segitiga. Dengan topi, periksa lipatan puncak dan lebar sisi. LOD rendah membaca warna titik dari atlas.

[Sudut dan material](qa/rambut/2026-12-31/aether-pendek-model.webp) · [Tingkat detail](qa/rambut/2026-12-31/aether-pendek-lod.webp) · [Topi](qa/rambut/2026-12-31/aether-pendek-hat.webp)

**Pembuatan ulang.** Pertahankan GLB v1 sumber. Jalankan dari akar proyek. Untuk membuat ulang sumber Illuga pada Oguri v1, gunakan `node scripts/build-oguri-illuga.mjs` sebelum langkah pembersihan.

```sh
node scripts/build-aether-short.mjs
node scripts/build-aether-short-salon.mjs
node scripts/build-oguri-clean.mjs
node scripts/build-oguri-illuga.mjs --aether-short
SALON_IDS=aether-short node scripts/check-salon-browser.mjs --thumbs
```

**Validasi lokal.** Empat GLB lolos validator tanpa kesalahan atau peringatan dan dapat dibuat ulang identik. Pada Aether, 43.740 sinar per pose mengenai rambut di enam pose termasuk mobil, motor dan tunggangan. Render 82 gaya lama identik, 83 gaya diperiksa dari delapan sudut. Cek pemilihan, pembelian, pemakaian, warna, simpan dan muat ulang dengan `node scripts/check-wardrobe-browser.mjs`.

[Toko Aether](qa/rambut/2026-12-31/aether-pendek-aether-close.png) · [Toko Oguri](qa/rambut/2026-12-31/aether-pendek-oguri-close.png) · [Toko Explorer](qa/rambut/2026-12-31/aether-pendek-explorer-close.png) · [Konfirmasi](qa/rambut/2026-12-31/aether-pendek-aether-confirm.png) · [Warna](qa/rambut/2026-12-31/aether-pendek-aether-dye.png)

### 1 Januari 2027 · Oguri tanpa ekor dan kuncir sebahu

Gunakan [Oguri v3](../public/assets/characters/oguri-v3.txt) untuk rambut bawaan, [Illuga v3](../public/assets/characters/oguri-illuga-v3.txt) untuk `salon-illuga` dan [Aether Pendek v2](../public/assets/characters/oguri-aether-short-v2.txt) untuk `salon-aether-short`. Ketiganya tidak lagi memuat ekor pinggang, material maupun atlas ekor. ID, harga dan kepemilikan tetap sama.

**Acuan dan bentuk.** Pertahankan arah sisiran, titik ikat tinggi, poni dan gradasi perak Oguri v2. Pada `Idle` detik 0,20, ujung kuncir dan pita emas harus jatuh dalam jarak vertikal 3,5 cm dari bahu dalam ruang model. [Generator](../scripts/build-oguri-clean.mjs) menelusuri sambungan melewati batas UV agar seluruh helai yang sama ikut memendek. Lengkungan mulai berubah secara bertahap di bawah simpul. Ujung pita mempertahankan bentuk rumbai. Sepuluh poros sendi `Hair4` dan `Ribbon0` mengikuti perubahan bentuk, dengan matriks ikat baru dan rotasi asli. Jalankan `node scripts/build-oguri-clean.mjs` lalu `node scripts/build-oguri-illuga.mjs --aether-short` dari akar proyek.

[Perbandingan](qa/rambut/2027-01-01/perbandingan-oguri.webp) · [Delapan sudut, tekstur, bentuk polos dan warna rata](qa/rambut/2027-01-01/material-oguri.webp) · [Gerak, anak dan potongan Toko](qa/rambut/2027-01-01/pose-oguri.webp)

**Uji lokal.** Ketiga GLB dapat dibuat ulang identik dan lolos validasi tanpa kesalahan atau peringatan. Posisi empat ujung pada 10.708 pasang sampel dari 52 animasi cocok pada 30 dan 60 Hz. Seluruh 83 pratinjau salon dan 204 render kepala Explorer identik dengan kondisi awal. [Tes Oguri](../tests/oguri-illuga.test.mjs) memeriksa ekor, sambungan rangka, tinggi ujung, ayunan, wajah, kostum dan kedua potongan Toko.

**Biaya render.** Rambut bawaan memakai satu tingkat detail, 3.705 segitiga, satu material dan satu atlas 1.024 × 1.024. Di Chrome desktop pada 844 × 390 dengan hoodie Gloomy, adegan termasuk lantai dan bayangan turun dari 24.607 ke 24.219 segitiga dan dari 11 ke 10 panggilan gambar. Waktu CPU untuk pembaruan dan pengiriman gambar selama 90 bingkai lari tetap sekitar 0,2 ms pada median dan 0,4 ms pada persentil ke-95. Pengukuran ini belum mencakup ponsel fisik.

### 1 Januari 2027 · Rambut Pita Senja

Gunakan ID `salon-senja` untuk kedua tubuh. Jalankan `node scripts/build-senja-salon.mjs /path/to/umamusume_buena_vista_casual.glb` dari akar proyek dengan berkas asli. Pertahankan belahan, panjang sebahu dan gradasi kastanye. Lepaskan telinga hewan, hiasan telinga dan bando. Area UV pita merah mawar terpisah dari pewarna rambut, termasuk saat memakai warna ombré.

Kedua model memakai 17 sendi rambut dan pita untuk 52 animasi. Satu panggilan gambar memuat 3.409 verteks dan 3.632 segitiga rambut. Tiga tingkat detail salon memakai 3.632, 1.477 dan 485 segitiga. Saat memeriksa perubahan, bandingkan semua 83 gaya sebelumnya dan uji pita pada warna terang serta gelap.

[Delapan sudut dan material](qa/rambut/2027-01-01/salon-senja.webp) · [Variasi warna dan usia](qa/rambut/2027-01-01/salon-senja-warna.webp) · [Kredit aset](../public/assets/wardrobe/senja.txt)

### 1 Januari 2027 · Rambut Awan

Gunakan `salon-awan` untuk rambut dan `awan-eyewear` untuk kacamata berbingkai merah. Jalankan `node scripts/build-awan-salon.mjs /path/to/umamusume_biwa_hayahide_casual.glb` dari akar proyek. [Generator](../scripts/build-awan-salon.mjs) mempertahankan poni, lengkung kecil di ubun-ubun, gelombang panjang dan gradasi putih mutiara ke merah muda. Warna dasar `#f3efef` mengikuti atlas sumber. Telinga hewan, hiasan telinga, bayangan hiasan dan ekor tidak ikut dipasang. Kacamata mengikuti tulang kepala dan warnanya tetap saat rambut diwarnai.

**Bentuk dan gerak.** Satu mesh rambut memuat 2.432 verteks dan 2.750 segitiga dengan satu material serta atlas 1.024 × 1.024. Kedua tubuh menggerakkan 21 sendi rambut di semua 52 animasi. Uji posisi rambut mencakup 16.092 sampel pada 30 dan 60 Hz. Tiga tingkat detail salon memakai 2.750, 1.478 dan 488 segitiga. Pada setiap tingkat, pertahankan lengkung di atas belahan serta satu ubun-ubun yang tersambung melewati batas UV. Hasil render 84 gaya lama identik dan 85 gaya lolos pemeriksaan delapan sudut.

**Biaya render.** Di Chrome 159 desktop pada 844 × 390 dengan pakaian Awan, mengganti rambut bawaan dengan rambut Awan saat berlari menurunkan jumlah segitiga dari 18.313 ke 17.358 pada wanita dan dari 21.501 ke 18.601 pada pria. Jumlah panggilan gambar tetap 9 dan 6. Memasang kacamata menambah 248 segitiga dan satu panggilan gambar. Selama 120 bingkai per variasi, median waktu CPU untuk animasi dan pengiriman gambar berada di kisaran 0,1–0,3 ms. Pengukuran ini belum mencakup waktu GPU atau ponsel fisik.

[Delapan sudut dan material](qa/rambut/2027-01-01/salon-awan.webp) · [Variasi warna dan usia](qa/rambut/2027-01-01/salon-awan-warna.webp) · [Gerak dan kacamata](qa/rambut/2027-01-01/salon-awan-gerak.webp) · [Kredit aset](../public/assets/characters/oguri-awan-v1.txt)

### 2 Januari 2027 · Rambut Pita Biru Lensa

Gunakan `salon-lensa` untuk kedua tubuh. Pemain membeli rambut terpisah dari pakaian. Jalankan `node scripts/build-lensa-salon.mjs /path/to/umamusume_etsuko_otonashi.glb` dari akar proyek dengan berkas sumber. [Generator](../scripts/build-lensa-salon.mjs) mempertahankan poni menyamping, dua helai di depan bahu dan kuncir rendah. Warna pangkal `#634746` mengikuti atlas. Pita biru memiliki area UV tersendiri agar tetap biru saat pemain memilih warna polos atau ombré.

**Pengepasan.** Pertahankan bukaan mata dan sambungan di bawah pelipis. Pada tubuh wanita, arahkan kedua helai beserta sendinya mengikuti kerah blazer. Beri ruang di belakang kelim untuk ayunan kuncir saat berlari. Simpul pita tetap di tengkuk. Kunci tepi atas poni pada dua tingkat detail rendah agar belahan tetap menutup kepala.

**Validasi.** Setiap model memuat satu mesh rambut, 2.956 verteks, 3.204 segitiga, satu material, atlas 1.024 × 1.024 dan 21 sendi rambut untuk 52 klip. Kedua GLB lolos validasi tanpa kesalahan atau peringatan. Posisi sembilan titik pada kedua tubuh cocok dalam 23.598 pasang sampel pada 30 dan 60 Hz. Tiga tingkat detail salon memakai 3.204, 1.480 dan 497 segitiga. Render 85 gaya lama identik. Semua 86 gaya lolos pemeriksaan delapan sudut.

**Biaya render.** Di Chrome desktop pada 844 × 390, penggantian rambut bawaan dengan Lensa menurunkan jumlah segitiga dari 18.717 ke 18.216 pada wanita dengan blazer dan dari 24.201 ke 21.755 pada pria dengan kaos netral. Jumlah panggilan gambar masing-masing tetap 8 dan 5. Median waktu CPU untuk animasi dan pengiriman gambar selama 120 bingkai lari per variasi tetap sekitar 0,6 ms dan 0,2 ms. Pengukuran ini belum mencakup waktu GPU atau ponsel fisik.

| Tubuh | Tekstur, material polos dan warna rata | Bawaan dan Lensa | Usia dan warna | Kredit |
| --- | --- | --- | --- | --- |
| Wanita | [Delapan sudut](qa/rambut/2027-01-02/salon-lensa-wanita.webp) | [Gerak](qa/rambut/2027-01-02/salon-lensa-wanita-gerak.webp) | [Pewarnaan](qa/rambut/2027-01-02/salon-lensa-wanita-warna.webp) | [Model dan rambut](../public/assets/characters/oguri-lensa-v1.txt) |
| Pria | [Delapan sudut](qa/rambut/2027-01-02/salon-lensa-pria.webp) | [Gerak](qa/rambut/2027-01-02/salon-lensa-pria-gerak.webp) | [Pewarnaan](qa/rambut/2027-01-02/salon-lensa-pria-warna.webp) | [Model dan rambut](../public/assets/characters/aether-lensa-v1.txt) |

[Arsip rambut 30 Desember 2026](arsip-rambut-2026-12-30.md) hanya untuk memeriksa apakah ID lama di luar lingkup ikut berubah. Semua desain dan revisi rambut mengikuti standar aktif di halaman ini.

### Koleksi pria modular · 2 Januari 2027

Enam pilihan pria memakai satu GLB per gaya. [Sumber dan petunjuk Blender](../art/characters/hair/pria-2027/README.md) menghasilkan mesh dengan ketebalan fisik, UV mengikuti helai, bayangan kontak pada warna verteks dan atlas opak 512 × 512. [Pemuat](../src/game/avatar/male-hair.ts) memasangnya ke tulang kepala dalam meter lokal. Hanya satu gaya tampil pada satu waktu. Pewarnaan mempertahankan warna ikat cepol dan bagian cepak. Ujung bebas mengikuti gerak kepala dan tengkuk menyesuaikan kerah. Jangan sertakan salinan wajah atau rangka di GLB.

Di keenam gaya ini, ikuti belahan atau pusaran sampai ujung dengan dua tepi berkesinambungan. Satukan verteks pada sisi bersama hingga percabangan. Untuk ujung bebas, pertemukan kedua sisi dan lapisan dalam di satu titik. Aksen boleh keluar dari bawah kelompok induk. Jangan biarkan bagian tengah aksen keluar, terbenam seluruhnya, lalu muncul lagi. Cocokkan nilai V di sepanjang batas bersama agar sambungan tetap rapat saat ujung bergerak.

Kolom awal dan revisi menampilkan depan, profil, atas dan belakang. Baris berturut-turut menunjukkan tekstur, bahan polos dan siluet. Batas 6.000 segitiga per model mengikuti pembanding rambut bawaan 5.650 dan aset produksi lain hingga 6.032. Batas salon prosedural tetap berlaku pada rig V4.

| ID dan tampilan awal | Revisi | Utama + aksen | Segitiga | KiB | Median / P95 (ms) |
| --- | --- | ---: | ---: | ---: | ---: |
| [salon-midnight-shag](qa/rambut/2027-01-02/salon-midnight-shag.webp) | [Alur utuh](qa/rambut/2027-01-02/salon-midnight-shag-alur.webp) | 18 + 12 | 5850 | 339.8 | 1.0 / 5.6 |
| [salon-chestnut-curtains](qa/rambut/2027-01-02/salon-chestnut-curtains.webp) | [Alur utuh](qa/rambut/2027-01-02/salon-chestnut-curtains-alur.webp) | 16 + 4 | 5712 | 349.3 | 1.0 / 6.1 |
| [salon-silver-crop](qa/rambut/2027-01-02/salon-silver-crop.webp) | [Alur utuh](qa/rambut/2027-01-02/salon-silver-crop-alur.webp) | 20 + 13 | 5684 | 429.6 | 0.9 / 3.8 |
| [salon-copper-wolf-cut](qa/rambut/2027-01-02/salon-copper-wolf-cut.webp) | [Alur utuh](qa/rambut/2027-01-02/salon-copper-wolf-cut-alur.webp) | 18 + 12 | 5974 | 381.5 | 0.9 / 6.1 |
| [salon-teal-top-knot](qa/rambut/2027-01-02/salon-teal-top-knot.webp) | [Alur utuh](qa/rambut/2027-01-02/salon-teal-top-knot-alur.webp) | 16 + 1 | 5828 | 398.5 | 0.9 / 6.4 |
| [salon-champagne-quiff](qa/rambut/2027-01-02/salon-champagne-quiff.webp) | [Alur utuh](qa/rambut/2027-01-02/salon-champagne-quiff-alur.webp) | 18 + 6 | 5676 | 389.3 | 0.9 / 5.2 |

[Jalankan pemeriksaan sambungan dan ujung](../art/characters/hair/pria-2027/README.md#pemeriksaan-alur) sebelum memasang GLB. Pada revisi ini 106 alur utama dan 48 aksen memiliki jalur UV utuh. Tidak ditemukan ujung tersembunyi di semua 390 arah uji, tepi terbuka, volume terlepas atau selisih bobot gerak pada batas UV. Periksa juga hasil putaran penuh pada kepala karakter. Tumpang tindih sebagian antarhelai tetap wajar dari satu sudut.

Pengukuran Chrome WebGL2 pada Apple M1 Pro memakai satu avatar pria berpakaian netral pada 844 × 390. Setiap gaya diuji 3 × 90 bingkai setelah pemanasan, termasuk animasi dan pembacaan piksel. Avatar memerlukan lima panggilan gambar termasuk satu untuk rambut. Rambut bawaan menghasilkan median 0,9 ms dan P95 5,7 ms. Uji ini belum mengukur ponsel fisik atau dunia ramai.

Uji [pemasangan](../tests/male-hair-mount.test.mjs) mencakup 52 klip pada dua usia. Pemeriksaan visual mencakup putaran 360°, tampak miring, bawah, menunduk, menengadah, berjalan, berlari serta melompat. Dari 180 sampel pada tiga jenis kerah dan sepuluh pose dewasa, jarak terkecil 3,9 mm pada Champagne Quiff dengan kemeja Arsa. Pertahankan identitas serta kepemilikan gaya lain saat merevisi.

### Bara Pendek · 3 Januari 2027

`salon-bara-pendek` adalah gaya pria Epik seharga Rp320.000. Pertahankan belahan, poni lengkung, ujung hangat dan tengkuk pendek. Dua helai tegak di atas kepala, ikatan dan ekor panjang tidak termasuk dalam GLB. [Kredit dan lisensi sumber](../public/assets/characters/hair/salon-bara-pendek.txt) juga tersimpan di metadata GLB.

[Generator Blender](../art/characters/hair/bara-pendek/buat.py) membaca model sumber secara lokal. Jalankan dari akar proyek dengan Blender 5.3. Gunakan hanya berkas asli yang cocok dengan pemeriksaan SHA-256 karena indeks tiap bagian mengikuti ekspor tersebut.

```sh
blender --background --factory-startup --python-exit-code 1 \
  --python art/characters/hair/bara-pendek/buat.py -- \
  "$HOME/Downloads/zhongli_from_genshin_impact (1).glb" \
  public/assets/characters/hair/salon-bara-pendek.glb
```

Untuk membandingkan, tulis hasil ke berkas sementara di luar `public` dan tambahkan `--reference` sebagai argumen terakhir. Pasang hanya pada kepala pria yang sama. Gunakan `TEXCOORD_1` untuk atlas 512 × 512. Pertahankan `TEXCOORD_0` untuk gerak dan pewarnaan meski pemeriksa glTF menandainya sebagai atribut yang mungkin tidak dipakai. Bobot gerak pada kedua sisi sambungan tekstur harus sama. Gunakan warna tengah tekstur `#504441` sebagai acuan agar pewarna terang tetap memperlihatkan bayangan helai.

- [Rambut asal dan potongan pendek](qa/rambut/2027-01-03/salon-bara-pendek.webp) memperlihatkan depan, samping, atas, belakang dan panjang keseluruhan.
- [Tekstur, bahan polos dan warna rata](qa/rambut/2027-01-03/salon-bara-pendek-detail.webp) memakai kamera yang sama. [Uji gerak](qa/rambut/2027-01-03/salon-bara-pendek-gerak.webp) mencakup lari, lompat, dua kerah, topi dan kacamata pada karakter anak.
- [Model cadangan](qa/rambut/2027-01-03/salon-bara-pendek-v4.webp) mengikuti [panduan helai](../src/game/avatar/salon/bara.ts) pada 4.486, 1.492 dan 486 segitiga. Hasil perbandingan 92 gaya lama tetap identik.

GLB hanya memuat rambut dengan satu material opak, 1.687 verteks dan 2.352 segitiga. Pemeriksaan 52 klip pada dua usia memakai [tes pemasangan](../tests/male-hair-mount.test.mjs). Dalam 30 sampel pose pada kaos netral, hoodie dan kemeja Arsa, jarak terkecil ke pakaian adalah 6 mm. Uji Chrome WebGL2 di Apple M1 Pro pada 844 × 390 menggunakan tiga putaran berisi 90 bingkai. Kedua tampilan membutuhkan lima panggilan gambar, termasuk satu untuk rambut. Total turun dari 25.585 menjadi 22.287 segitiga. Median waktu bingkai 1,4 ms untuk keduanya, dengan P95 masing-masing 3,5 dan 3,7 ms. Angka ini mengukur satu avatar di desktop, termasuk pembacaan piksel. Perangkat seluler fisik belum diuji.

### Surya · 3 Januari 2027

`salon-surya` adalah potongan pria Epik seharga Rp320.000. Pertahankan jambul, belahan menyamping, lapisan poni dan dua ujung pirang di bawah telinga. [Kredit GLB](../public/assets/characters/hair/salon-surya.txt) juga tersimpan dalam metadata aset. [Generator Blender](../art/characters/hair/surya/buat.py) menyatukan sambungan UV untuk menelusuri rambut dari ubun-ubun. Material rambut juga dipakai oleh sepatu dan pelindung tubuh, sehingga memilih semua permukaan dengan material tersebut akan menyertakan geometri lain.

```sh
blender --background --factory-startup --python-exit-code 1 \
  --python art/characters/hair/surya/buat.py -- \
  "$HOME/Downloads/varka__npc__rigged_free.glb" \
  public/assets/characters/hair/salon-surya.glb
```

Untuk acuan awal, gunakan keluaran sementara di luar `public` dan tambahkan `--reference`. Gunakan kepala pria yang sama. Bandingkan [bentuk awal dan hasil akhir](qa/rambut/2027-01-03/salon-surya.webp), [tekstur, material polos dan siluet](qa/rambut/2027-01-03/salon-surya-detail.webp), [gerak dan kerah](qa/rambut/2027-01-03/salon-surya-gerak.webp) serta [versi Explorer V4](qa/rambut/2027-01-03/salon-surya-v4.webp). Ujung di tengkuk sedikit lebih pendek dan mengarah ke belakang untuk menjaga jarak dari pakaian. Pasang topi untuk memeriksa lipatan ujung samping. Pertahankan kedua kanal UV seperti pada Bara Pendek.

Hasil Blender memakai satu material opak, atlas 512 × 512 dan 5.899 segitiga dari 7.827 segitiga awal. Versi cadangan memakai 4.500, 1.496 dan 488 segitiga. Pada 30 sampel pose dengan kaos, kemeja dan hoodie, jarak terkecil ke pakaian adalah 2,3 mm. Uji WebGL2 pada Apple M1 Pro memakai satu avatar dalam 844 × 390 dan tiga putaran berisi 90 bingkai. Rambut bawaan dan Surya sama-sama memerlukan lima panggilan gambar untuk karakter, dengan 25.585 dan 25.834 segitiga. Median keduanya 1,2 ms dengan P95 masing-masing 6,2 dan 6,7 ms. Pengukuran ini mencakup pembacaan piksel di desktop. Ponsel fisik belum diuji.
