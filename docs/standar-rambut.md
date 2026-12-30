# Standar rambut Toko Cung World

**Beri setiap model baru ID tersendiri.** Pertahankan bentuk, warna, gerak, harga, dan kepemilikan setiap ID lama. Untuk perbaikan, catat ID dan bagian yang memang diminta berubah. Contohnya, saat memperbaiki tengkuk Oasis, pertahankan poni, panjang kedua kuncir, dan posisi ikatan. Aturan ini juga berlaku saat menambah set outfit, aksesori, topi, atau mengubah kepala avatar.

Sebelum menyunting, simpan [pembanding per ID](#bandingkan-sebelum-dan-sesudah). Gunakan [layar mendatar](tampilan-landscape.md) untuk seluruh pratinjau dan tangkapan layar.

## Rambut natural dan alis 30 Desember 2026

Gunakan lembar ini sebagai acuan terbaru untuk 81 ID Toko dan 18 pilihan bawaan. Nama ID tercetak di setiap panel. Urutan sudut pada tiap panel adalah depan, belakang dan profil. Kepala polos di akhir lembar kelima menjadi kontrol.

- [01 · Ivy League sampai Poni Bayi](qa/rambut/2026-12-30/natural-01.webp)
- [02 · Bob Serong sampai Cepol Kakao](qa/rambut/2026-12-30/natural-02.webp)
- [03 · Cepol Jeruk sampai Nyala Surya](qa/rambut/2026-12-30/natural-03.webp)
- [04 · Mohawk Tanah sampai Gelombang Ganda Highlight](qa/rambut/2026-12-30/natural-04.webp)
- [05 · Kuncup Anak Hutan, bawaan dan kontrol](qa/rambut/2026-12-30/natural-05.webp)

Pertahankan bentuk kepala, wajah, rig dan ekspresi. Buka enam sudut pada kamera yang sama untuk warna dan matte. Bandingkan R022 `salon-peak` yang menipis hampir ke kulit dengan R068 `salon-hedgehog` yang menyisakan cepak keemasan. Cek arah gelombang R044 `salon-part`, dua sulur R038 `salon-peach` dan jambul gelap R004 `salon-visor`. Periksa ulang ketiga LOD, terutama sambungan poni dan tengkuk, pada kulit terang serta gelap.

- Tipiskan geometri di pelipis, atas telinga dan tengkuk sesuai kontur lokal. Pertahankan volume di akar tebal dan puncak, lalu perkecil lebar serta ketebalan ujung. Cek batas secara matte sebelum menilai pewarnaan.
- Pada rambut salon, `density` bernilai 0 untuk kulit dan 1 untuk rambut. Shader mencampur warna kulit pemain dan pewarna dalam ruang linear. Pakai `pigment` dan `streaks` untuk aksen. Gunakan kode negatif pada panel aksen, nol untuk ornamen tetap dan positif untuk cakupan kulit di `hairAxis.w`. Hindari pencampuran dua jenis panel dalam satu segitiga.
- Bawaan berasal dari `art/characters/chibi-v4/head.py` dan ekspor `chibi-v4.glb`. Topi memakai potongan Pendek. Jaga hijab sebagai kain dan pertahankan bukaan kepala pada `salon-recede`. Rambut terurai atau diikat tetap menutup belakang kepala.
- Pertahankan pilihan `browColor` eksplisit. Jika tidak ada, gunakan `#51352F` sRGB. Periksa warna alis sebelum dan sesudah pewarnaan, ganti gaya, muat ulang dan respawn. Pertahankan material independen tiap avatar.
- Jalankan juga `node --import tsx --test tests/salon-fade.test.mjs tests/brow-color.test.mjs tests/starter-hair-color.test.mjs` dan `node --import tsx scripts/check-brow-color.mjs "$qa/alis"`.

## Kepala dan rambut 30 Desember 2026

Acuan bentuk kepala sebelum revisi rambut meliputi seluruh 81 gaya Toko dan 18 pilihan bawaan. Gunakan [proporsi wajah](qa/rambut/2026-12-30/redesain-wajah.png) untuk pengecekan tanpa rambut. Setiap kelompok di bawah menampilkan depan, belakang dan profil 90° di ruang lokal kepala. ID tertulis tepat di atas tiap gaya. Lembar terdahulu tetap tersedia sebagai riwayat.

- [Ivy League sampai Poni Bayi](qa/rambut/2026-12-30/redesain-01.webp)
- [Bob Serong sampai Cepol Kakao](qa/rambut/2026-12-30/redesain-02.webp)
- [Cepol Jeruk sampai Nyala Surya](qa/rambut/2026-12-30/redesain-03.webp)
- [Mohawk Tanah sampai Gelombang Ganda Highlight](qa/rambut/2026-12-30/redesain-04.webp)
- [Kuncup Anak Hutan, semua pilihan bawaan dan kepala tanpa rambut](qa/rambut/2026-12-30/redesain-05.webp)

Gunakan satu bentuk kepala pada semua gaya. Ukur pada jarak antariris 85 piksel dengan skala seragam. Pada ekspor ini jarak vertikal dari pusat iris ke hidung 22,83 piksel, ke senyum 44,00 dan ke dagu 82,87. Pertahankan kelopak, ekspresi dan arah tatapan saat berganti gaya. Kedipan mengikuti bentuk kelopak. Periksa juga profil dan kedua sisi dengan kacamata.

Setiap ID menyimpan warna dan gerak sendiri. `salon-hawk` dan `salon-samurai` memakai geometri yang sama. `cap` menggunakan rambut `short` dan topi. Untuk potongan sederhana upayakan maksimal 2.500 segitiga dari dekat. Pertahankan satu panggilan gambar per gaya Toko. Pada bawaan, detail halus boleh memakai satu panggilan tambahan dari dekat. Jaga pangkal dan ikatan tetap menempel. Periksa gerak ekor kiri dan kanan secara terpisah.

Di dunia, ukuran kepala di layar membantu memilih tingkat detail. Uji sambil memperbesar dan memperkecil tampilan di sekitar 70 dan 180 piksel. Saat naik tingkat ada jeda sampai 78 dan 201 piksel. Pengaturan grafis dan jarak masih membatasi detail. Ketika penyederhanaan bawaan belum siap, pertahankan bentuk asli agar rambut tetap terlihat.

## Acuan bentuk

**Oasis Fantasi · Gelombang Ganda Highlight · `salon-oasis`**

![Oasis dari belakang, serong, samping dan depan. Bagian tengah berhenti di atas leher dan punggung terlihat di antara kedua kuncir.](qa/rambut/2026-12-30/oasis.webp)

Dari belakang, belahan tengah mengikuti lengkung kepala. Serat mengarah ke kedua ikatan. Rambut menutup bagian bawah kepala sampai tengkuk lalu berbelok ke dalam tepat di atas leher. Kedua kuncir bergelombang tetap panjang dengan aksen ungu. **Punggung terlihat di antara kuncir.** Tolak hasil yang memperlihatkan celah kulit di belakang kepala atau tambahan rambut panjang di tengah.

### Kuncup Anak Hutan · `salon-forest`

[Pembanding enam sudut dan lima tampilan warna](qa/rambut/2026-12-30/forest.webp) · [Pemasangan dengan mahkota dan gaun](qa/rambut/2026-12-30/forest-set.webp)

Pertahankan poni pendek terbelah dengan kedua mata terbuka, dua cepol gulung di atas telinga, kuntum putih berpita hijau, satu helai di depan bahu dan ujung asimetris yang melengkung keluar di pinggang. Bagian belakang terurai menyatu dari kepala. Gerak menyusul di bagian bawah rambut, sementara pangkal kedua ikatan mengikuti kepala.

Warna awal `#ffc3cf`. Pewarna rambut mempertahankan warna pita, kuntum dan aksesori. `forest-crown` adalah mahkota terpisah yang bertumpu pada rambut penuh. Jangan mengganti rambut dengan versi untuk topi saat memakai mahkota ini. Uji juga pemakaian mahkota pada rambut lain dan pemulihan ukuran semula.

### Galeri tiga sudut

Revisi 30 Desember 2026. Untuk 36 ID di bawah, gunakan enam lembar berikut sebagai acuan bentuk dan warna awal terkini. Setiap lembar dibaca dari kiri ke kanan, lalu ke baris berikutnya. Tiap potongan ditampilkan dari depan, belakang, lalu samping. Lembar seri sebelumnya tetap dapat digunakan untuk gaya lain, termasuk Oasis. Gunakan lembar Kuncup Anak Hutan di atas untuk `salon-forest`.

| Nomor contoh | ID Toko sesuai urutan contoh |
| --- | --- |
| [01–06](qa/rambut/2026-12-30/galeri-1.webp) | `salon-honey`, `salon-aqua`, `salon-samurai`, `salon-visor`, `salon-bubble`, `salon-punk` |
| [07–12](qa/rambut/2026-12-30/galeri-2.webp) | `salon-rose`, `salon-mint`, `salon-scarlet`, `salon-snow`, `salon-ocean`, `salon-lilac` |
| [13–18](qa/rambut/2026-12-30/galeri-3.webp) | `salon-brush`, `salon-fairy`, `salon-sun`, `salon-hawk`, `salon-recede`, `salon-quiff` |
| [19–24](qa/rambut/2026-12-30/galeri-4.webp) | `salon-berry`, `salon-gold`, `salon-veil`, `salon-puff`, `salon-violet`, `salon-peak` |
| [25–30](qa/rambut/2026-12-30/galeri-5.webp) | `salon-plum`, `salon-cobalt`, `salon-bat`, `salon-clip`, `salon-ruby`, `salon-plait` |
| [31–36](qa/rambut/2026-12-30/galeri-6.webp) | `salon-flat`, `salon-center`, `salon-crest`, `salon-afro`, `salon-maple`, `salon-layer` |

- Ikuti [arah ikatan](../src/game/avatar/salon/gathered.ts) dan [bentuk ujung](../src/game/avatar/salon/ties.ts). Kuncir Madu dan Kepang Mint memakai tiga untaian yang saling menyilang. Kepang Kembar memakai dua ruas dengan pengikat biru tua. Simpul Pendek dan Mohawk Tanah memiliki kuncir pendek dengan sapuan dan detail cukur masing-masing. Pada Kuncir Punk dan Kuncir Beri satu mata tertutup.
- Untuk [bob dan rambut terurai](../src/game/avatar/salon/draped.ts), bandingkan lengkungan tepi dan [poni](../src/game/avatar/salon/sweeps.ts). Bob Fuksia melenting keluar, Bob Serong membingkai satu mata dengan tepian merah muda, dan Bob Jepit Merah memiliki jepit yang mengikuti kemiringan pelipis. Cepol Mawar memiliki dua cepol dan gelombang di bahu. Pertahankan panjang Kuncup Anak Hutan secara terpisah.
- Untuk [jambul](../src/game/avatar/salon/raised.ts), pertahankan lengkungan berlapis [dari pangkal ke ujung](../src/game/avatar/salon/crest.ts). Jambul Kanopi lebih menjorok ke depan daripada Jambul Rapi. Ujung Bintang Merah dan Nyala Surya melengkung dengan ukuran yang lebih dekat ke kepala dibanding acuan awal.
- Periksa [belahan dan ikal](../src/game/avatar/salon/waved.ts) serta [dua pola keriting](../src/game/avatar/salon/curls.ts). Awan Cokelat membentuk pusaran rapat, sedangkan Kribo memakai ikal lebih besar yang saling bertumpuk. Peri Ungu mempertahankan garis hijau limau dan bunga. Layer Malam membuka kedua mata.
- Daftar [36 ID](../src/game/avatar/salon/brushed.ts) membatasi kilau dan anggaran detail untuk revisi ini. Periksa gerak ikatan dan ujung pada ketiga tingkat detail serta siluet saat bertopi. Pilihan warna pemain, ID, tier dan harga tetap tersimpan.

### Koleksi lengkap dengan gerak per potongan

Gunakan lembar berikut untuk 98 pilihan sebelum penambahan Kuncup Anak Hutan. Tiap kolom menunjukkan satu ID dari depan, serong, kedua sisi, belakang, dan atas. Dalam revisi ini 75 gaya Toko dan 18 pilihan bawaan diperbarui. Lima gaya yang lebih dulu disetujui ikut ditampilkan sebagai pembanding.

| Lembar | ID sesuai urutan kolom |
| --- | --- |
| [01 · Kuncir panjang](qa/rambut/2026-12-30/seri-01.webp) | `salon-waterfall`, `salon-sport`, `salon-kitsch`, `salon-iris`, `salon-aqua`, `salon-vixen`, `salon-punk` |
| [02 · Kuncir dan kepang](qa/rambut/2026-12-30/seri-02.webp) | `salon-blush`, `salon-honey`, `salon-spiral`, `salon-plait`, `salon-mint`, `salon-onyx`, `salon-cornrows` |
| [03 · Cepol dan sanggul](qa/rambut/2026-12-30/seri-03.webp) | `salon-peach`, `salon-dumpling`, `salon-ocean`, `salon-citrus`, `salon-plum`, `salon-cocoa`, `salon-bow` |
| [04 · Pucuk dan simpul](qa/rambut/2026-12-30/seri-04.webp) | `salon-antenna`, `salon-samurai`, `salon-sprout`, `salon-brush`, `salon-rose`, `salon-swirl`, `salon-baby` |
| [05 · Panjang dan berlapis](qa/rambut/2026-12-30/seri-05.webp) | `salon-vanilla`, `salon-violet`, `salon-ruby`, `salon-lilac`, `salon-fairy`, `salon-oasis`, `salon-gloomy` |
| [06 · Bob dan poni rata](qa/rambut/2026-12-30/seri-06.webp) | `salon-ink`, `salon-veil`, `salon-bubble`, `salon-maple`, `salon-bowl`, `salon-chestnut`, `salon-curtain-bowl` |
| [07 · Belahan dan poni](qa/rambut/2026-12-30/seri-07.webp) | `salon-part`, `salon-neat`, `salon-chic`, `salon-wet`, `salon-dandy`, `salon-curtain`, `salon-ivory` |
| [08 · Poni bergelombang](qa/rambut/2026-12-30/seri-08.webp) | `salon-elite`, `salon-perm`, `salon-cherry`, `salon-gold`, `salon-layer`, `salon-asym`, `salon-coral` |
| [09 · Pendek dan bertekstur](qa/rambut/2026-12-30/seri-09.webp) | `salon-ivy`, `salon-smart`, `salon-crop`, `salon-silver`, `salon-breeze`, `salon-flat`, `salon-recede` |
| [10 · Jambul dan ikal](qa/rambut/2026-12-30/seri-10.webp) | `salon-quiff`, `salon-visor`, `salon-peak`, `salon-cobalt`, `salon-puff`, `salon-hedgehog`, `salon-comet` |
| [11 · Bentuk khas](qa/rambut/2026-12-30/seri-11.webp) | `salon-scarlet`, `salon-hawk`, `salon-sun`, `salon-bat`, `salon-snow`, `salon-center`, `salon-crest` |
| [12 · Pilihan Toko dan bawaan](qa/rambut/2026-12-30/seri-12.webp) | `salon-berry`, `salon-afro`, `salon-clip`, `twintails`, `sidetail`, `ponytail`, `braids` |
| [13 · Bawaan panjang dan ikal](qa/rambut/2026-12-30/seri-13.webp) | `buns`, `topknot`, `hime`, `waves`, `bob`, `curls`, `curtains` |
| [14 · Bawaan pendek dan penutup](qa/rambut/2026-12-30/seri-14.webp) | `short`, `spiky`, `cap`, `buzz`, `sidepart`, `pixie`, `hijab` |

#### Pemasangan dan gerak

- Untuk model baru, pilih arah belahan, lintasan poni dan pertemuan dengan ikatan atau tengkuk. Periksa [alur per gaya](../src/game/avatar/salon/contours.ts), [poni khusus](../src/game/avatar/salon/sweeps.ts) dan [ikatan](../src/game/avatar/salon/ties.ts). Pertahankan sambungan tiap ujung pada semua tingkat detail.
- Daftarkan ID di [pengaturan respons](../src/game/avatar/hair-motion.ts). Tentukan arah relatif terhadap kepala, kelenturan saat akselerasi dan letak awal serta akhir bagian yang menyusul. Gunakan koordinat lokal `Head`. Jangan menambah gerak berkala saat karakter benar-benar berhenti. Pemutaran kamera, pergantian penutup kepala, jeda dan perpindahan mendadak tidak boleh menyentak rambut.
- Jepit, pita, lilitan cepol dan ikatan tetap menempel pada bagiannya. Manik Oniks mengikuti titik pada kepang yang sama. Poni pendek bergerak sedikit di atas mata. Untuk rambut panjang, bagi bobot ayunan yang tersedia antara tengah dan ujung agar jangkauan total tetap sama. Perlakukan rambut cepak dan kain hijab sesuai bentuknya. `cap` tetap menggunakan geometri `short`.
- Uji kembali seluruh ID dengan `tests/hair-response.test.mjs`, termasuk langkah pada 30 dan 60 fps, kembali tenang, ganti model, topi, dan LOW. Untuk versi bawaan gunakan sumber Blender [kepala](../art/characters/chibi-v4/head.py) dan [kain](../art/characters/chibi-v4/body.py). Periksa bahwa mesh wajah, badan, pakaian dan animasi lain tetap sama sesudah ekspor.

### Lembar acuan 30 Desember 2026

Acuan awal memuat **80 gaya Toko dan 18 pilihan bawaan** pada Chibi V4. Tiap baris memperlihatkan ID, depan, kedua sisi, serong belakang, dan belakang. Cocokkan berdasarkan ID meski urutan Toko berubah. Jumlah ini mencatat versi awal dan dapat bertambah.

| Lembar | Ciri yang harus bertahan |
| --- | --- |
| [01 · Oasis, kuncir dan kepang](qa/rambut/2026-12-30/01.webp) | Jumlah, sisi, titik ikat, panjang, gelombang dan aksen. Bedakan kuncir tunggal, ganda, spiral dan kepang. |
| [02 · Cepol, sanggul dan ikatan](qa/rambut/2026-12-30/02.webp) | Pangkal menyatu, letak cepol dan hiasan tetap, tengkuk tertutup mengikuti kepala. |
| [03 · Bob dan rambut terurai](qa/rambut/2026-12-30/03.webp) | Belahan Bob Tinta, jepit Bob Jepit Merah, lengkung ujung dan panjang setiap potongan. Pertahankan rambut yang memang terurai di punggung. |
| [04 · Poni dan layer](qa/rambut/2026-12-30/04.webp) | Arah poni, helai di pipi dan mata yang tetap terlihat. Gloomy mempertahankan dua helai di puncak dan ujung acak. |
| [05 · Belahan dan gelombang](qa/rambut/2026-12-30/05.webp) | Perm Tengah membuka dahi di tengah. Pertahankan lengkung tiap sisi dan asimetri poni menyamping. |
| [06 · Ikal, kepang dan fantasi](qa/rambut/2026-12-30/06.webp) | Kribo memiliki kelompok ikal, Awan Cokelat bervolume halus. Pertahankan sisi cukur Kuncir Punk dan tinggi ikatannya. |
| [07 · Potongan pendek](qa/rambut/2026-12-30/07.webp) | Jaga tinggi pelipis, batas cukur dan bukaan yang disengaja, termasuk puncak terbuka Pangkas Senior. |
| [08 · Jambul dan bentuk tegas](qa/rambut/2026-12-30/08.webp) | Pertahankan tinggi, lebar dan arah ujung. Jambul Kanopi menjorok ke depan, Jambul Tinggi melengkung ke belakang. |
| [09 · Bawaan, ikatan dan rambut panjang](qa/rambut/2026-12-30/09.webp) | Rapikan tengkuk pada ikatan. Pertahankan ujung bob, panjang Hime dan rambut bergelombang. |
| [10 · Bawaan, potongan lain dan penutup kepala](qa/rambut/2026-12-30/10.webp) | Pertahankan siluet tiap gaya. Pada V4 pilihan lama `cap` memakai bentuk `short`. |

### Lima acuan gerak awal

Gunakan [acuan enam sudut](qa/rambut/2026-12-30/lima-gaya.webp) untuk lima ID berikut. Lembar 01–10 mendokumentasikan bentuk sebelum pembaruan seluruh koleksi. Pertahankan arah serat dan kilau lembut saat warna diganti.

| ID | Bentuk dan gerak yang dipertahankan |
| --- | --- |
| `salon-crest` | Dahi terbuka. Sapuan utama terangkat ke belakang, ujung bertingkat dan jambang meruncing. Jambul mengikuti kepala tanpa berayun. |
| `salon-center` | Dua lengkung membuka belahan tengah. Ujung poni bergerak sedikit di atas mata. |
| `salon-clip` | Ujung bob membelok ke dalam. Jepit merah mengikuti sisi poni dan tetap terlihat di ketiga tingkat detail. |
| `salon-afro` | Siluet ikal menyatu dengan volume yang bervariasi. Gerak kecil hanya di sisi luar. |
| `salon-berry` | Poni menutup satu mata. Pangkal kuncir tetap di ikatan emas. Bagian tengah menyusul kepala, lalu ujung kuncir. |

Uji pada 30 dan 60 fps dengan [tes gerak](../tests/hair-response.test.mjs). Putar kepala ke kedua sisi lalu berhenti. Setelah ujung tenang, putar kamera saja. Pangkal dan ujung harus tetap di tempat relatif terhadap kepala. Ganti gaya, pasang dan lepas topi, lalu ulangi setelah jeda. Matikan simulasi di tingkat LOW.

Gerak santai khusus Toko dan Lemari memakai mixer avatar. Pertahankan kontak kaki dan jeda antara lirikan, kepala, bahu dan tangan. Untuk perbandingan statis, aktifkan pengaturan perangkat **Kurangi gerakan** atau gunakan rig acuan dengan pose `Idle` pada 0,2 detik. Pertahankan animasi dunia saat mengubah pratinjau.

## Aturan pemodelan

- **Satu gaya aktif.** Sambungkan puncak, poni, pelipis, area telinga dan tengkuk dalam satu permukaan utama. Tutup celah dengan memperbaiki tepi atau lebar helai yang bersangkutan. Jangan menumpuk rambut pendek, kulit kepala tiruan, atau lapisan kedua di bawahnya. Ujung, kepang, cepol dan aksesori harus menempel pada pangkalnya.
- **Garis rambut per gaya.** Ikuti acuan dari depan, kedua profil dan belakang. Jaga mata yang semestinya terbuka, arah belahan, volume akar dan helai kecil di pelipis. Poni boleh melintas di depan mata sesuai desain tanpa menembus wajah. Pertahankan ciri khas saat dilihat dalam warna abu-abu polos.
- **Batas tengkuk.** Pada gaya terikat, periksa tengah dan kedua sisi di belakang telinga dari arah lurus, serong dan sedikit dari bawah. Bedakan panjang rambut yang membungkus kepala dari panjang kuncir atau kepang. Hindari menerapkan satu panjang ke semua gaya wanita. Semua gaya bisa dipakai lintas gender, usia dan bentuk tubuh.
- **Warna dan gerak.** Serat dan kilau mengikuti arah sisiran. Pewarna pemain hanya memengaruhi bagian yang dapat diwarnai. Aksen tetap mengikuti helai saat bergerak. Pangkal mengikuti `Head`, ujung boleh berayun saat berjalan, berlari, berputar dan mendarat. Periksa juga saat duduk dan berhenti.
- **Topi dan aksesori.** Pilih versi penuh atau versi yang muat di bawah topi secara bergantian. Ikuti [aturan pemasangan](../src/game/avatar/explorer-look.ts). `oasis-veil` memakai rambut penuh pada `salon-oasis` dan versi bawah topi pada gaya lain. Uji jepit, bando, kacamata dan headphone. Setelah dilepas, posisi dan bentuk awal harus kembali.

## Menambah satu gaya

1. Catat ID baru, gambar acuan, arah poni, mata yang terlihat, batas tengkuk, jumlah ikatan, panjang ujung, warna dan aksesori. Jika satu set memakai gaya yang sudah ada, rujuk ID itu langsung. Beri varian dengan bentuk berbeda ID tersendiri.
2. Untuk Toko, tambahkan `salon-<nama>` di [katalog](../src/identity/wardrobe-catalog.json) dengan `slot: "hair"`, `label`, `description`, `price`, `tier` dan `colors.hair`. Ikuti [tampilan tier perabotan](../style-game.md) untuk Biasa (`common`), Unik (`uncommon`), Langka (`rare`) dan Epik (`epic`). Harga tiap tingkat berada di atas harga tertinggi tingkat sebelumnya. Pertahankan harga item dan paket lama.
3. Pisahkan gaya Toko dari `HAIR_STYLES` dan `WARDROBE_SLOTS`. Simpan ID di `avatar.hair`, warna di `avatar.explorer.colors.hair`. Pilih siluet pengganti untuk potret lama lewat [`simplifiedHair`](../src/identity/avatar.ts). Perubahan jumlah atau urutan pilihan bawaan dapat mengubah hasil `avatarFromSeed`. Jika menambah pilihan bawaan, pertahankan pemetaan avatar lama dan uji seed yang sama.
4. Batasi perubahan geometri pada ID sasaran. Gunakan [`flow.ts`](../src/game/avatar/salon/flow.ts) untuk bentuk dan tengkuk, [`hairlines.ts`](../src/game/avatar/salon/hairlines.ts) untuk garis dahi, serta [modul salon](../src/game/avatar/salon/) untuk ikatan, ikal, jambul dan koleksi. Pertahankan nilai awal fungsi bersama. [`Groom`](../src/game/avatar/salon/groom.ts) memakai ID dan urutan pembuatan helai untuk variasi bentuk. Mengubah urutan dapat menggeser detail model lama.
5. Pertahankan satu mesh berindeks dengan material opak per gaya Toko yang aktif. Geometri boleh dipakai bersama, warna dan gerak terpisah per avatar. Batas segitiga untuk versi penuh maupun bertopi adalah **4.500 HIGH, 1.500 MEDIUM, 500 LOW**. Pertahankan siluet dan bukaan wajah pada ketiganya. Jangan membangun ulang GLB hanya untuk menambah gaya salon prosedural. Gunakan [panduan Chibi V4](../art/characters/chibi-v4/README.md) untuk gaya bawaan, sumber Blender dan pembuatan ulang GLB.
6. Tambahkan tes ciri khas ID baru di [tes rambut](../tests/salon.test.mjs). Untuk gaya yang menutup tengkuk, masukkan ID ke daftar `salon` atau `starters` pada tes kulit kepala bagian bawah. Sesuaikan jumlah dan judul [tes katalog](../tests/wardrobe.test.mjs) sebesar penambahan yang sebenarnya. Pertahankan pemeriksaan gaya lama.

> **Khusus Oasis pada rig V4.** Tes menelusuri 15 titik ke permukaan kulit sampai `y = -0.207` dalam koordinat lokal kepala. Pada bagian belakang (`z < 0`), area tengah (`|x| < 0.2`) harus tetap di `y ≥ -0.26`. Kedua sisi harus memiliki ujung di `y < -0.5` dengan `|x| > 0.3`. Gunakan batas ini hanya untuk Oasis. Ukur gaya lain dari acuannya sendiri.

## Bandingkan sebelum dan sesudah

Jalankan dari akar proyek game dengan Chrome dan dependensi proyek terpasang. Pakai terminal yang sama, versi browser, kamera, pencahayaan dan label gambar yang sama. Simpan kondisi kerja **sebelum** menyunting, termasuk perubahan lokal yang belum masuk Git.

```sh
qa=$(mktemp -d)
node scripts/check-salon-shapes.mjs "$qa/sebelum" Acuan --all
```

Sesudah menyunting, buat hasil kedua di direktori terpisah. Opsi `--all` mencakup seluruh katalog Toko. Tanpa opsi itu, skrip hanya memilih sembilan contoh.

```sh
node scripts/check-salon-shapes.mjs "$qa/sesudah" Acuan --all
diff -qr "$qa/sebelum" "$qa/sesudah"
SALON_QA_OUTPUT="$qa/sudut" node scripts/check-salon-browser.mjs --angles
```

Untuk penambahan murni, hasil yang diharapkan hanya berkas ID baru di `sesudah`. `diff` mengembalikan status 1 bila ada perbedaan, termasuk penambahan. **Jika ID lama hilang atau ikut berubah, periksa penyebabnya sebelum menyelesaikan pekerjaan.** Bandingkan keenam sudut dalam warna asli, abu-abu polos, hitam, cokelat dan pirang. Pisahkan perubahan bentuk dari perbedaan pencahayaan atau lingkungan render.

Skrip salon hanya memuat gaya Toko. Saat menyentuh kepala, GLB, material atau logika bersama, bandingkan juga semua pilihan bawaan dengan lembar 09–10 di atas. Uji avatar anak dan dewasa, dekat dan jauh, dengan dan tanpa topi. Gunakan warna kulit yang kontras untuk mencari celah.

Pengujian katalog mencakup setiap kombinasi usia, penutup kepala, aksesori wajah dan tingkat detail. Periksa secara visual juga karena tes ini tidak mengukur setiap perpotongan helai. Untuk memeriksa rambut Toko sekaligus bawaan, jalankan perintah berikut sebelum dan sesudah revisi di folder hasil terpisah. Simpan berkas pengukuran dan gambar di luar `public`. Gunakan ukuran layar, versi Chrome dan adegan yang sama di kedua putaran.

```sh
node --import tsx scripts/check-head.mjs "$qa/warna"
node --import tsx scripts/check-head.mjs "$qa/matte" --clay
node --import tsx scripts/check-head-catalog.mjs "$qa/katalog.json"
node scripts/check-head-swap.mjs "$qa/ganti.json"
node scripts/profile-head.mjs "$qa/performa"
```

## Pemeriksaan akhir

Buat ikon sebelum menjalankan tes katalog. Perintah sinkronisasi di bawah memeriksa kecocokan dengan backend lokal tanpa menulis berkas.

```sh
node --import tsx --test tests/salon.test.mjs tests/hair-response.test.mjs tests/wardrobe.test.mjs tests/avatar.test.mjs tests/explorer-rig.test.mjs
WARDROBE_BACKEND_ROOT=../microservices/toko-cung node scripts/sync-wardrobe-catalog.mjs
```

- [ ] Ikon berasal dari model final. Untuk satu gaya, gunakan `SALON_IDS=nama node scripts/check-salon-browser.mjs --thumbs` dengan slug yang benar. Perintah ini menulis PNG. Hindari menimpa ikon lama. Untuk paket, `node scripts/check-set-outfits.mjs` membuat pratinjau, sedangkan `--thumbs` menulis ulang seluruh ikon koleksi yang didukung skrip.
- [ ] Untuk penambahan katalog, cocokkan ID, harga dan kepemilikan dengan backend sebelum rilis. Ikuti [panduan sinkronisasi](../art/characters/chibi-v4/README.md#wardrobe-and-effects) untuk pembaruan yang disengaja.
- [ ] Jalankan `node scripts/check-wardrobe-browser.mjs` untuk simulasi Toko dan Lemari. Cocokkan model di Toko, Penampilan, Lemari dan dunia. Uji coba, batal, pakai, ganti warna, simpan dan muat ulang. Pastikan pilihan pemain lain tetap sama.
- [ ] Catat ID baru, ID lama yang sengaja dikoreksi, bukti perbandingan dan hasil tes. Simpan gambar ID baru atau revisi yang diminta di `docs/qa/rambut/YYYY-MM-DD/`, lalu tambahkan tautannya di riwayat ini. Pertahankan acuan sebelumnya. Untuk perubahan yang dirasakan pemain, ikuti [aturan catatan rilis](../AGENTS.md).

## Riwayat acuan

| Tanggal | ID dan lingkup | Acuan |
| --- | --- | --- |
| 30 Desember 2026 | 80 gaya Toko dan 18 pilihan bawaan, termasuk koreksi tengkuk Oasis | [Lembar 01–10](#lembar-acuan-30-desember-2026) |
| 30 Desember 2026 | Revisi bentuk, kilau dan gerak `salon-crest`, `salon-center`, `salon-clip`, `salon-afro` dan `salon-berry` | [Lima gaya dari enam sudut](qa/rambut/2026-12-30/lima-gaya.webp) |
| 30 Desember 2026 | Revisi 75 gaya Toko lainnya dan 18 pilihan bawaan. Verifikasi ulang lima gaya awal. | [Koleksi lengkap dan gerak](#koleksi-lengkap-dengan-gerak-per-potongan) |
| 30 Desember 2026 | Penambahan `salon-forest` untuk Set Anak Hutan. Kini ada 81 gaya Toko dan 18 pilihan bawaan. | [Kuncup Anak Hutan](qa/rambut/2026-12-30/forest.webp) · [Set lengkap](qa/rambut/2026-12-30/forest-set.webp) |
| 30 Desember 2026 | Revisi 36 gaya Toko. Bentuk, warna awal dan detail ikatan mengikuti contoh tiga sudut. | [Galeri tiga sudut](#galeri-tiga-sudut) |
| 30 Desember 2026 | Kepala bersama, ekspresi dan 99 gaya. Periksa seluruh katalog bila bentuk kepala berubah. | [Lembar terbaru](#kepala-dan-rambut-30-desember-2026) |
| 30 Desember 2026 | Penyempurnaan geometri, garis tumbuh, bahan dan pewarna alis untuk seluruh katalog aktif. ID, harga dan kepemilikan tetap. | [Rambut natural dan alis](#rambut-natural-dan-alis-30-desember-2026) |
| 30 Desember 2026 | Studi Oniks `salon-amethyst` di luar katalog. Sembunyikan tepi dasar di balik pangkal poni. Gambar ujung halus pada tekstur dahi agar permukaan polos tetap mulus. | [Sebelum dan sesudah dalam mode polos dan bertekstur](qa/rambut/2026-12-30/oniks-dahi.webp) |
| 30 Desember 2026 | Studi Oniks `salon-amethyst` di luar katalog. Dasar mengikuti kontur kepala. Susun ujung pendek berselang dari belakang telinga menuju tengkuk hingga tepi kerah. | [Sebelum dan sesudah dalam mode polos dan bertekstur](qa/rambut/2026-12-30/oniks-tengkuk.webp) |
| 30 Desember 2026 | Studi Oniks `salon-amethyst` di luar katalog. Lengkungkan sisi dalam poni dan pelipis mengikuti dahi sampai ke atas telinga. Periksa dari bawah dalam mode polos saat diam dan berayun. | [Sambungan dari bawah dan depan](qa/rambut/2026-12-30/oniks-sambungan.webp) |
| 30 Desember 2026 | Studi mandiri Luma `salon-luma-madu` di luar katalog. Poni pirang madu menyapu ke kanan gambar dan kedua mata tetap terlihat. Dua ikal sebatas pinggang, satu kuncir berpilin dengan pita hijau kebiruan. Tengkuk tertutup sampai di atas kerah. Periksa sambungan dari bawah selama animasi. | [Tiga sudut Luma](qa/rambut/2026-12-30/luma-madu.webp) |
