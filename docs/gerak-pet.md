# Tutorial animasi langkah pet berkaki empat

Untuk setiap pet baru yang berjalan dengan empat kaki, ikuti [standar jalan dan lari pet berkaki empat](standar-langkah-pet.md). Panduan tersebut memuat sembilan tahap dari video acuan, urutan tumpuan, dan cara menguji kaki saat mengejar pemain.

Coba mulai dari Doberman dewasa. Lihat dari samping saat berjalan lurus di lantai berpetak, kemudian dari belakang saat berbelok. Putar ulang satu siklus dengan kecepatan rendah. Gunakan orientasi landscape untuk pratinjau.

## 1. Cocokkan jarak dan waktu

Saat pemilik berjalan kaki, [pengatur posisi pet](../src/game/pets/escort.ts) mengikuti arah perpindahan pemilik. Pet berjalan di samping dan sesekali sedikit mendahului. Jarak samping mengikuti ukuran pet dan ruang yang dibutuhkan sayapnya. Saat pemilik mendekat, pet berhenti dan menghadap pemilik. Setelah berjalan, pet kembali ke jangkauan interaksi 2,6 meter.

[Pemeriksaan jalur](../src/game/pets/escort-ground.ts) memakai lantai dan dinding dunia game. Jika jalur samping tertutup, pet mengikuti [jejak pemain](../src/game/pets/model.ts) sampai ada ruang. Kucing, Oyen, Persia, Nila dan telur selalu memakai jejak lama. Kecepatan animasi dan jarak jalan harian mengikuti perpindahan pet yang sebenarnya. Putaran kamera saat diam tidak memindahkan pet.

Di [gait.ts](../src/game/pets/gait.ts), panggil `advance(speed / root.scale.x, dt)` sekali setiap memperbarui pose. Akumulasikan selang waktu untuk pendamping jauh yang melewati beberapa frame. Pengatur langkah memperhitungkan tinggi badan, jadi pet kecil punya ritme berbeda dari tunggangan. Pada kecepatan stabil 1,2 m/s, satu siklus Doberman dewasa memakan waktu sekitar 0,8 detik. Selama itu, badannya bergerak sekitar 96 cm.

## 2. Tandai titik pijak

Ikuti satu telapak dari mendarat sampai terangkat. Selama telapak menahan beban, posisinya terhadap garis ubin harus tetap. Saat tubuh maju, telapak bergerak mundur dengan kecepatan yang sama dalam koordinat lokal pet. Saat kaki lepas, tekuk ujung telapak, ayunkan ke depan, lalu ratakan sebelum menyentuh ubin lagi.

## 3. Periksa sendi dan siluet

Di [paw.ts](../src/game/pets/paw.ts), periksa garis dari pangkal kaki ke lutut, pergelangan, lalu telapak. Kaki depan dan belakang melipat ke arah berbeda. Amati sudut pergelangan belakang dari samping. Rentang acuan animasi ini sekitar 92–146 derajat. Periksa juga anak pet karena telapaknya lebih besar dibanding panjang tubuhnya.

## 4. Sambungkan gerak badan

Perhatikan dari belakang. Saat satu bahu maju, sisi pinggul yang sama bergerak sebaliknya. Kepala mengimbangi kemiringan badan. Pangkal ekor mengikuti pinggul, kemudian ujung ekor menyusul. Lihat penerapannya di [dog.ts](../src/game/pets/dog.ts), [feline.ts](../src/game/pets/feline.ts) dan [quadruped.ts](../src/game/pets/quadruped.ts).

## 5. Uji pergantian tempo

Berangkat dari diam, berjalan, berlari, belok, lalu berhenti. Saat berjalan, empat kaki bergantian menapak. Ketika makin cepat, kaki diagonal bergerak berpasangan. Saat berlari kencang, pasangan kaki depan dan belakang bergantian menerima beban dan ada saat singkat ketika semua kaki terangkat.

Ulangi sambil menunggangi pet. Untuk [Pegasus](../src/game/pets/pegasus.ts) dan [Naga Mecha](../src/game/pets/mecha.ts), periksa juga saat lepas landas dan kembali menapak. Dari direktori game, jalankan pemeriksaan gerakan dengan perintah berikut.

```sh
node --import tsx --test tests/pet-gait.test.mjs tests/pet-follow.test.mjs tests/pet-escort.test.mjs tests/pet-hooves.test.mjs tests/pets.test.mjs
```

### Nila di Taman Kucing

Bandingkan tinggi Nila dengan Oyen, Persia, dan Kucing selama empat detik saat diam. Tinggi maksimum di dunia sekitar 21 cm saat Bayi, 52 cm saat Junior, 65 cm saat Remaja, dan 73 cm saat Dewasa. Uji gerakan dari diam ke jalan, lari, lalu berhenti. Nila tidur setelah enam detik diam dan bereaksi senang saat dielus.

Coba **Lompat**, **Dor!**, dan **Berguling**, lalu pilih **Trik** → **Lainnya** untuk mencoba **Melayang** dan **Meluncur**. Nila tetap menjadi pendamping. Bandingkan tiga LOD pada jarak 3, 14, dan 40 meter. Ekor, kalung, dan langkah harus berlanjut saat jarak kamera berubah. Jalankan `node --import tsx --test tests/pet-nila.test.mjs tests/pet-kirana.test.mjs` untuk menguji kedua rig.

## 6. Terbang dengan tunggangan dewasa

Di kota atau gang, periksa aksi **Tunggangi** setelah pet menetas dan mencapai level 30. Pegasus, Feniks Emas, Naga Biru, Naga Merah, Naga Mecha, dan Celestial Dragon bisa terbang. Velociraptor dan Kirana bisa ditunggangi di darat. Gorila punya aksi khusus **Digendong** di darat. Jenis lain tetap menjadi pendamping. Gunakan aturan di [ride.ts](../src/game/pets/ride.ts) untuk katalog, aksi pemain, dan tampilan pemain lain.

Bandingkan pet saat mengikuti, ditunggangi, dan setelah turun. Gunakan skala dewasa yang sama untuk ketiganya. Periksa juga aksesorinya. Kalung toska harus mengikuti leher saat pet menunduk. Saat hadiah syal terbuka, pastikan kalung merah tidak muncul di katalog, pada pendamping, atau saat ditunggangi.

Di dunia game, periksa [skala dewasa](../src/game/pets/model.ts) saat menapak, naik, terbang cepat, dan mendarat. Pengali terhadap model katalog adalah 1,65 untuk Naga Biru, 1,35 untuk Naga Merah dan Celestial Dragon, 1,45 untuk Naga Mecha, serta 1,4 untuk Feniks Emas. Terapkan hanya pada akar model di [worldScale](../src/game/pets/pet-scale.ts). Penunggang tetap berukuran normal. Pada layar 844 × 390, pastikan tombol **Rawat** masih terjangkau ketika pet berhenti dan kamera memperlihatkan arah gerak saat kamu naik.

### Celestial Dragon

Bandingkan Bayi dan Junior dengan Naga Biru dari samping. Tinggi puncak saat diam sekitar 31 cm dan 108 cm. Kedua tangan terangkat saat berjalan dan mengejar. Kedua tahap ini memakai GLB tersendiri di `public/assets/pets/celestial/0` dan `public/assets/pets/celestial/1`. Pertahankan tanduk emas, safir dahi, sayap kecil, dan ekor membulat. Lingkaran kepala dan zirah baru muncul mulai Remaja.

Remaja dan Dewasa memakai empat kaki dan berbagi aset di `public/assets/pets/celestial`. Uji [pijakan](../src/game/pets/celestial-feet.ts) pada 1,2 sampai 9 m/s, termasuk saat berbelok dan berhenti. Saat Dewasa, periksa pelana di sendi `Mount` saat berlari, lepas landas, melayang, meluncur cepat, menukik dan mendarat.

Uji empat LOD dari jarak 3, 14, 26, dan 40 meter lalu kembali mendekat. Pastikan [rig](../src/game/pets/celestial.ts) mempertahankan posisi penunggang serta fase gerak kaki dan sayap. Jalankan `node --import tsx --test tests/pet-celestial*.test.mjs tests/pet-riding.test.mjs tests/pet-stroke.test.mjs`.

### Naga Biru

Di **Info Pet**, bandingkan keempat tahap pertumbuhan. Bayi dan Junior berjalan dengan kedua kaki belakang sambil menggerakkan tangan. Remaja dan Dewasa menapak dengan empat kaki. Periksa sirip sayap saat diam dan berjalan. Coba **Tangan**, **Berdiri**, **Dor!**, dan **Berguling** untuk melihat kontak dengan tanah dari setiap sisi.

Setiap tahap memakai tiga berkas di `public/assets/pets/naga/{0,1,2,3}/LOD{0,1,2}.glb`. Pertahankan urutan sendi dan pose dasar pada setiap LOD dalam satu tahap. [Pemuat bersama](../src/game/pets/skinned-assets.ts) hanya mengganti geometri dan material ketika kamera menjauh. Bandingkan pada jarak 3, 14, dan 40 meter sambil berjalan dan terbang. Periksa agar langkah, posisi pelana, dan kepakan tetap berlanjut.

Di [pengendali Naga Biru](../src/game/pets/dragon.ts), `Idle`, `Blink`, `Breathing`, dan `TailSway` mengisi waktu diam. `Walk` dan `Run` mengikuti kecepatan pemain. `Happy` dan `Sleep` dipakai saat bereaksi dan beristirahat, sedangkan `WingFlap` mengiringi trik lompat. `Takeoff` dan `Landing` menghubungkan gerak di tanah dengan `Hover` dan `Fly`. Saat meluncur, sayap menahan pose awal `Fly`. Saat menukik, pergelangan sayap menyapu ke belakang. Periksa posisi pinggul penunggang pada sendi `Seat` dan dengarkan bunyi saat sayap menekan udara ke bawah.

Amati dari samping saat Naga Biru mulai berjalan, berlari, lalu berhenti. Panjang langkah mengikuti ukuran tubuh. Koreksi jangkauan telapak mengikuti bobot kedua animasi selama pergantian langkah. Leher ikut mengayun dan pandangan tetap ke depan. Saat terbang biasa, siku dan lutut sedikit menekuk mengikuti kepakan. Ketika melesat atau menukik, leher menjulur dan keempat kaki merapat ke perut. Saat melambat, kepala kembali terangkat dan kaki membuka sebelum menapak.

Periksa [urutan pijakan Naga Biru](../src/game/pets/dragon-gallop.ts) dari samping. Saat berlari, kaki kiri dan kanan Remaja dan Dewasa menyentuh lantai bergantian dengan jeda sekitar 18,4% siklus. Bayi dan Junior menolak dengan kedua kaki belakang secara bergantian. Uji saat pemain berlari 7,4 m/s dan saat pet mengejar hingga 9 m/s. Perhatikan telapak di atas garis ubin selama menumpu.

Jalankan `node --import tsx --test tests/pet-dragon.test.mjs tests/pet-stroke.test.mjs` untuk menguji berkas setiap usia, kontak kaki, posisi penunggang, dan perubahan gerak terbang.

### Feniks Emas

Di level 30, skala Feniks Emas di dunia game menjadi 1,75 dan bentang sayapnya mencapai sekitar 7,3 m. Putar model di **Info Pet** dan periksa ujung sayap saat mengepak. Setelah turun dari pelana, pastikan ekor terlihat, tombol **Rawat** bisa diketuk, dan jarak istirahat 2,2 m masih memungkinkan pemain menungganginya kembali.

### Kirana

Untuk Kirana, uji **Loncat** dengan tombol layar dan Spasi. Ketinggian lompatan mengikuti fisika pemain. Periksa gerak pelana, keempat telapak, dan ekor saat mendarat. Bandingkan LOD0, LOD1, dan LOD2 pada jarak kamera 3, 14, dan 40 meter. Bros giok di dada tetap terpasang tanpa tali atau pita merah. Langkah dan posisi penunggang harus berlanjut saat jarak berubah. Jalankan `node --import tsx --test tests/pet-kirana.test.mjs` untuk menguji ketiga berkas.

### Kontrol penerbangan

Uji kontrol penerbangan berikut dengan layar mendatar untuk pet bersayap.

- Ketuk **Terbang** atau tekan Spasi sekali untuk naik 1,25 m. Tahan Spasi dan pastikan pet berhenti naik. Ketuk **Naik** atau tekan Spasi lagi untuk naik satu langkah lagi. Batas ketinggian dunia tetap 22 m.
- Saat maju, arahkan kamera ke bawah untuk menukik lalu ke atas untuk menanjak. Saat berhenti, putar kamera dan pastikan ketinggian tetap stabil.
- Dorong joystick penuh ke depan atau tahan Shift sambil maju. Saat meluncur cepat, sayap membentang dan angin berdesir. Saat menukik, sayap merapat. Perhatikan posisi pelana saat berbelok.
- Lihat dari samping. Kaki depan Pegasus menekuk saat melayang dan terangkat lebih tinggi saat menanjak. Saat meluncur cepat, keempat kaki Pegasus dan keempat jenis naga merapat ke badan. Lepaskan kontrol lari untuk melihat kaki kembali rileks. Periksa kaki menapak kembali setelah mendarat.
- Ketuk **Mendarat** atau tekan F. Ketuk **Naik** untuk membatalkan pendaratan atau tunggu hingga menyentuh tanah, lalu tekan F lagi untuk turun dari pelana.
- Ulangi dengan suara efek dimatikan dan pengaturan kurangi gerakan aktif. Periksa juga dari pemain kedua saat pet naik dari jembatan atau mendarat di atap.

Jalankan uji [kontrol](../tests/pet-riding.test.mjs) dan [kepakan](../tests/pet-stroke.test.mjs) dengan `node --import tsx --test tests/pet-riding.test.mjs tests/pet-stroke.test.mjs`.

## 7. Digendong Gorila

Di luar ruangan di Jakarta, Kampung, atau Bromo, panggil Gorila level 30 lalu pilih **Digendong** dari panel pet atau tekan F saat dekat. Pastikan tombol **Turun** dan lompat tersedia. Tekan F lagi untuk turun.

- Gunakan [worldPetRig](../src/game/pets/companion.ts) agar ukuran Gorila sama saat mengikuti dan menggendong. Pertahankan ukuran pratinjau katalog.
- Lihat dari depan dan samping. Pergelangan tangan kiri mengarahkan posisi pinggang pemain. Wajah pemain tetap terlihat. Saat berjalan, buku jari kanan dan kedua kaki bergantian menapak.
- Saat berlari, periksa dorongan kaki belakang. Ketika melompat, Gorila mengangkat pemain dan tangan bebasnya, lalu kembali menapak. Cek posisi nama pemain dan gelembung obrolan dari sisi pemain kedua.
- Untuk Gorila yang menggendong, sinyal jaringan `petFlying` menandai fase lompatan. Kontrol terbang tetap khusus pet bersayap.

Jalankan `node --import tsx --test tests/pet-gorilla.test.mjs tests/pet-riding.test.mjs tests/pet-actions.test.mjs`.

## 8. Memeriksa pet GLB saat berpindah jarak

Gunakan [alur ekspor](pet-glb-pipeline.md) saat mengubah bentuk tubuh atau susunan sendi pet. Gerak tetap berasal dari pengendali Three.js setiap pet. Pertahankan urutan objek dan nama sendi dalam mode pemuatan ringan maupun saat membuat geometri lengkap. Saat memindahkan mesh ke batch gabungan, pertahankan titik putar, indeks tulang, bobot sendi, dan koordinat lokal sebelum animasi pertama.

Uji empat tahap pertumbuhan dan kedua kondisi aksesori. Arahkan kamera mendekat lalu menjauh melintasi 7, 9, 18 dan 22 meter saat pet berjalan dan mengejar pemain. Periksa kaki saat menahan beban, telinga saat berguling, posisi pelana sambil terbang dan pusat genggaman Gorila saat melompat. Karakter pemain, label dan chat harus bergerak mengikuti penopang yang sama di setiap LOD.

Jalankan `node --import tsx --test tests/pet-hybrid-motion.test.mjs tests/pet-gorilla.test.mjs tests/pet-visibility.test.mjs` bersama uji langkah spesies terkait. [Laporan performa](pet-performance.md) mencatat perbedaan pengambilan sampel gerak pet lokal dan pet pemain lain.
