import type { NpcScript } from "./scripts";

type Chapter = [opening: string, question: string, answer: string];
type Story = NpcScript & { chapters: Chapter[] };

function story(
  name: string,
  role: string,
  chapters: [Chapter, Chapter, Chapter],
  [label, reply]: [string, string],
  farewell: string,
  avatar?: string,
): Story {
  return {
    name,
    role,
    chapters,
    ...(avatar ? { avatar } : {}),
    openers: chapters.map(([opening]) => opening),
    options: [
      { label: chapters[0][1], reply: chapters[0][2] },
      { label, reply },
      { label: "Makasih sudah cerita!", reply: farewell },
    ],
  };
}

// Keep the existing resident IDs so encounters still count toward the same missions.
export const STORIES: Record<string, Story> = {
  "npc-usep": story(
    "Usep",
    "Sopir Toko Cung",
    [
      [
        "Waktu pertama bawa truk, aku muter tiga kali nyari gang Salma. Ada anak galon hafal tiap pintu di situ.",
        "Siapa anak galon itu?",
        "Ucup! Dia malah nuntun aku sambil dorong troli. Aku kalah cepat sama galon.",
      ],
      [
        "Aku ajak Ucup ikut tim. Ilham bilang, kalau kami bertiga bisa hafal jalan, kenapa masih perlu peta?",
        "Terus kamu jawab apa?",
        "Kalau aku sakit, apa petanya ikut demam? Akhirnya kami gambar bareng di belakang nota.",
      ],
      [
        "Peta kami sekarang ditempel di ruang muat. Kemarin aku lihat tanda cangkir kecil di gang Salma.",
        "Itu tanda apa?",
        "Tempat istirahat! Dulu aku buru-buru pulang. Sekarang aku sempat minum teh bareng anak-anak.",
      ],
    ],
    ["Apa isi laci truk?", "Kapur, buku jalan, sama tiga permen jahe. Satu buat tiap orang."],
    "Kalau bingung arah, cari aku di tempat muat, ya.",
  ),
  "npc-ilham": story(
    "Ilham",
    "Kru Usep",
    [
      [
        "Aku suka gambar rumah di pinggir nota. Dulu kukira Usep bakal marah lihat kertasnya penuh coretan.",
        "Dia marah?",
        "Dia malah minta kugambar belokan ke warung Salma. Katanya gambarku lebih jelas daripada tulisannya.",
      ],
      [
        "Ucup menyebut tiga rumah berpagar hijau di satu gang. Aku butuh tanda yang nggak gampang berubah.",
        "Kamu pilih tanda apa?",
        "Pohon jambu miring di depan rumah Salma. Dari jauh bentuknya kayak angka tujuh.",
      ],
      [
        "Akhirnya gambarku dipakai ketiga sopir. Di pojoknya ada nama kecil yang baru kutulis tadi pagi.",
        "Nama siapa?",
        "Namaku sendiri. Baru kali ini berani tanda tangan di gambar yang bakal dilihat orang.",
      ],
    ],
    [
      "Belajar gambar dari mana?",
      "Dari bungkus biskuit. Dulu kugambar ulang semua rumah di kalengnya.",
    ],
    "Lain kali aku tunjukkan buku sketsaku.",
  ),
  "npc-pedestrian-1": story(
    "Ucup",
    "Kru Usep",
    [
      [
        "Dulu aku antar galon sendirian. Suatu siang ada truk kuning lewat tiga kali di depan troliku.",
        "Sopirnya siapa?",
        "Usep. Mukanya merah kepanasan. Kubagi air minum dulu, baru kutunjukkan jalan.",
      ],
      [
        "Usep ngajak aku kerja di sini. Berat juga ninggalin pelanggan galon, terutama yang tiap minggu nitip belanja.",
        "Terus pelangganmu gimana?",
        "Aku kenalkan mereka ke adikku. Hari pertama aku ikut dorong troli sampai dia hafal rute.",
      ],
      [
        "Sekarang aku bawa dus sama Ilham. Tadi di gang kami papasan sama adikku. Dia sudah punya dua troli!",
        "Masih kangen antar galon?",
        "Kangen suara roda trolinya. Makanya kugambar dua bulatan kecil di peta Ilham.",
      ],
    ],
    [
      "Kok hafal semua gang?",
      "Aku hafal dari suara pagarnya. Pagar warung Salma bunyinya kayak biola.",
    ],
    "Nanti mampir, kita ngopi dulu.",
  ),
  "npc-ajo": story(
    "Ajo",
    "Sopir Toko Cung",
    [
      [
        "Dulu aku bawa bus malam. Sampai sekarang tiap mau berangkat suka kuhitung penumpang, padahal cuma Burhan dan Irman.",
        "Kenapa pindah kerja?",
        "Biar bisa sarapan bareng anakku. Dulu pas aku pulang, dia sudah berangkat sekolah.",
      ],
      [
        "Anakku bikin lagu pendek buat ngitung dus. Kemarin Burhan dengar aku nyanyi pas periksa muatan.",
        "Dia ikut nyanyi?",
        "Dia ambil nada rendah. Irman ketuk pintu truk, malah jadi grup musik.",
      ],
      [
        "Tadi anakku ikut sarapan di toko. Burhan dan Irman nyanyi lagu hitung dus sambil muat barang.",
        "Dia suka?",
        "Dia tepuk tangan, terus protes. Rupanya selama ini aku salah lirik!",
      ],
    ],
    [
      "Rute favoritmu?",
      "Lewat jembatan waktu matahari baru naik. Sungainya kelihatan warna tembaga.",
    ],
    "Hati-hati di jalan. Salam buat keluarga di rumah.",
  ),
  "npc-burhan": story(
    "Burhan",
    "Kru Ajo",
    [
      [
        "Bapak dulu jual telur. Aku masih ingat bunyi satu peti pecah waktu pertama kali kubantu angkut.",
        "Bapak marah?",
        "Beliau malah bikin telur dadar sekampung. Sejak itu aku paling cerewet soal susunan dus.",
      ],
      [
        "Iis pesan telur buat kue. Irman bantu bikin sekat dari kardus bekas, tapi aku belum berani mencobanya.",
        "Bagaimana cara mengujinya?",
        "Kami pakai tomat matang. Ajo bawa satu putaran dan tak ada yang penyok.",
      ],
      [
        "Telur Iis sampai utuh. Dia kirim bolu untuk kami bertiga, tapi kusisihkan satu potong.",
        "Buat siapa?",
        "Buat Bapak. Biar kali ini beliau bisa menikmati telur yang berhasil kuantar.",
      ],
    ],
    [
      "Bagaimana menyusun dus?",
      "Kaleng di bawah, telur di atas. Sisakan ruang buat tangan saat mengangkat.",
    ],
    "Makasih sudah dengerin. Aku cek tali dulu.",
  ),
  "npc-irman": story(
    "Irman",
    "Kru Ajo",
    [
      [
        "Aku dulu kerja di percetakan. Lihat tumpukan kardus sisa di gudang, tanganku gatal pengin bikin sesuatu.",
        "Mau bikin apa?",
        "Sekat yang bisa dilipat buat Burhan. Dia suka kepikiran telur di jalan berlubang.",
      ],
      [
        "Sekat pertama kuat, tapi begitu sampai di warung, Salma susah mengeluarkan isinya.",
        "Kamu ubah apa?",
        "Kuberi lubang kecil untuk jari. Salma yang gambar polanya di tutup dus.",
      ],
      [
        "Ci Lia minta aku ajari tim lain melipat sekat. Biasanya aku pilih kerja diam-diam di belakang.",
        "Gimana rasanya mengajar?",
        "Grogi! Untung Ajo nyanyi lagu hitung dus. Semua tertawa, tanganku jadi tenang.",
      ],
    ],
    [
      "Selalu bawa penggaris?",
      "Iya, punya ibu. Angka tiganya sudah pudar, jadi aku mulai ukur dari sepuluh.",
    ],
    "Kalau ada kardus bersih, simpan buatku ya.",
  ),
  "npc-agus": story(
    "Agus",
    "Sopir Toko Cung",
    [
      [
        "Aku paling suka jalan pagi yang sepi. Tapi waktu dengar bunyi ketukan dari belakang truk, langsung menepi.",
        "Ada yang lepas?",
        "Rizko dan Ableh ikut turun. Ternyata ada kaleng kecil menggelinding di sela dus.",
      ],
      [
        "Kaleng itu berisi kancing warna-warni. Sinta ingat ada pelanggan yang kehilangan kotak jahit.",
        "Ketemu pemiliknya?",
        "Belum. Kami titip pesan ke Salma. Dia kenal banyak penjahit di Kampung.",
      ],
      [
        "Ternyata kaleng itu punya nenek Salma. Tadi beliau jahit lagi saku kemejaku yang sudah lama robek.",
        "Kancingnya dari kaleng itu?",
        "Iya. Warnanya hijau terang, beda sendiri. Tiap lihat saku aku ingat perjalanan itu.",
      ],
    ],
    [
      "Selalu periksa truk sendiri?",
      "Kami keliling bertiga sebelum jalan. Aku cek ban, Rizko cek pintu, Ableh cek tali.",
    ],
    "Sampai ketemu di putaran berikutnya.",
  ),
  "npc-rizko": story(
    "Rizko",
    "Kru Agus",
    [
      [
        "Aku suka merekam suara jalan. Waktu kecil aku ingin bikin acara radio sendiri.",
        "Rekaman favoritmu?",
        "Hujan di atap bak truk. Kalau pakai headphone, rasanya duduk di tengah hujan.",
      ],
      [
        "Ada bunyi kaleng di rekamanku. Agus memintaku memutar ulang dari awal untuk tahu kapan bunyinya muncul.",
        "Sejak kapan terdengar?",
        "Sejak kami ambil dus kosong di depan toko Sinta. Itu petunjuk pertama kami.",
      ],
      [
        "Sekarang rekamanku jadi pembuka acara kecil tiap selesai kerja. Ableh yang membacakan kabar hari ini.",
        "Apa nama acaranya?",
        "Radio Bak Belakang. Pendengarnya baru Agus, tapi dia sudah minta lagu dua kali.",
      ],
    ],
    ["Boleh titip salam?", "Boleh! Nanti kusampaikan pas semua tim kumpul di toko."],
    "Dah! Suara langkahmu masuk rekaman nih.",
  ),
  "npc-ableh": story(
    "Ableh",
    "Kru Agus",
    [
      [
        "Aku suka bikin teman ketawa. Cuma waktu nemu kaleng kancing di truk, aku malah diam.",
        "Kenapa?",
        "Punya ibuku dulu mirip sekali. Beliau ngajari aku pasang kancing sebelum aku merantau.",
      ],
      [
        "Rizko mengajakku siaran kecil-kecilan. Berita pertamaku tentang kaleng yang kami temukan.",
        "Gugup nggak?",
        "Banget. Jadi kubayangkan sedang kirim pesan suara buat ibu.",
      ],
      [
        "Kalengnya sudah pulang ke nenek Salma. Aku juga akhirnya menelepon ibu setelah lama cuma berkirim pesan.",
        "Apa kata ibu?",
        "Katanya suaraku cocok jadi penyiar. Terus minta aku bacakan daftar belanja!",
      ],
    ],
    [
      "Apa tugasmu di truk?",
      "Aku pegang tali pengikat. Simpulnya kupelajari dari ibu waktu mengikat paket lebaran.",
    ],
    "Jangan lupa telepon orang rumah, ya.",
  ),
  "npc-ci-lia": story(
    "Ci Lia",
    "Pengelola Toko Cung",
    [
      [
        "Dulu aku dan Koko Cung pertama kali ngobrol gara-gara satu nota kehujanan. Aku sedang mengantar pesanan kue Mama.",
        "Masih ingat isi notanya?",
        "Tepung dua karung dan gula lima kilo. Koko salah baca jadi lima karung! Kami tertawa sampai hujannya reda.",
      ],
      [
        "Setelah menikah, aku dan Koko sepakat meja makan harus bebas dari nota. Tapi semalam aku sendiri yang melanggar.",
        "Ada apa, Ci?",
        "Pesanan Salma tertukar. Kia sudah mencocokkan jumlah, aku malah lupa dua warung bisa punya nama yang sama.",
      ],
      [
        "Kia menambah gambar kecil di buku pesanan. Sekarang kami bisa membedakan dua warung itu. Meja makan juga sudah bersih.",
        "Jadi malam ini masak apa?",
        "Mi panjang umur resep Mama. Tiap ulang tahun pernikahan, Koko kebagian menguleni adonan.",
      ],
    ],
    [
      "Ci Lia punya waktu buat hobi?",
      "Setiap Minggu aku menyalin resep keluarga. Suatu hari ingin kujilid jadi buku untuk keponakanku.",
    ],
    "Mampir lagi, ya. Aku masih mau dengar kabarmu juga.",
  ),
  "npc-visitor-window": story(
    "Kia",
    "Pencatat pesanan",
    [
      [
        "Hari pertamaku pegang buku pesanan, Salma menelepon. Katanya dia dapat kecap satu dus, padahal pesan tepung.",
        "Salah catat?",
        "Aku periksa tiga kali, semua angka cocok. Baru sadar nama warungnya muncul dua kali.",
      ],
      [
        "Ci Lia mengajak aku cari cara membedakan dua warung bernama Mekar. Aku teringat sketsa kecil buatan Ilham.",
        "Gambar apa yang kamu pilih?",
        "Pohon jambu untuk warung Salma. Warung satunya punya pagar motif matahari.",
      ],
      [
        "Pagi tadi Salma kirim foto tepung yang benar. Ci Lia lalu menyerahkan stempel toko kepadaku.",
        "Sudah berani pegang sendiri?",
        "Iya. Tapi sebelum cap, kubaca ulang alamatnya keras-keras. Kebiasaan baru.",
      ],
    ],
    [
      "Pensil merah itu buat apa?",
      "Buat menandai pesanan yang perlu dicek langsung. Kalau sudah beres, kuhapus pelan-pelan.",
    ],
    "Sampai nanti! Aku lanjut cocokkan nota dulu.",
  ),
  "npc-shopper-3": story(
    "Yesi",
    "Anak kos",
    [
      [
        "Dapur kos kami cuma punya satu kompor. Aku kebagian cari sarapan hemat buat enam orang.",
        "Kenapa kamu yang belanja?",
        "Aku hafal jadwal promo. Teman sekamarku sampai kasih julukan Menteri Diskon.",
      ],
      [
        "Aku ketemu Iis di rak gula. Dia lagi mencoba resep bolu kecil yang pas untuk uang saku anak kos.",
        "Jadi pesan bolu?",
        "Kami patungan satu kotak dulu. Aku diminta mencatat rasa yang paling cepat habis.",
      ],
      [
        "Bolu pandan menang telak. Sekarang tiap Jumat aku kumpulkan pesanan satu lantai buat Iis.",
        "Masih rebutan kompor?",
        "Masih. Sekarang rebutan buat nyeduh teh pendamping bolu!",
      ],
    ],
    ["Ada tips hemat?", "Hitung harga per potong. Kemasan besar murah kalau ada teman patungan."],
    "Kalau lihat label diskon kuning, panggil aku!",
  ),
  "npc-shopper-1": story(
    "Iis",
    "Pembuat kue rumahan",
    [
      [
        "Oven di rumah cuma muat satu loyang. Waktu Yesi tanya bolu untuk satu lantai kos, aku hampir menolak.",
        "Kenapa akhirnya mau?",
        "Yesi mau coba satu kotak dulu. Satu loyang rasanya masih sanggup.",
      ],
      [
        "Burhan mengantar telur tanpa satu pun retak. Aku bisa mencoba resep pandan dari buku keluarga Ci Lia.",
        "Apa rahasianya?",
        "Daunnya diremas pelan semalam sebelumnya. Dulu aku terlalu buru-buru.",
      ],
      [
        "Pesanan Jumat dari kos Yesi akhirnya rutin. Aku mulai menabung untuk oven kedua.",
        "Apa yang pertama mau dibuat?",
        "Dua loyang sekaligus. Satu untuk dijual, satu lagi buat kru yang selalu jaga telurku.",
      ],
    ],
    [
      "Kue pertama yang kamu buat?",
      "Bolu kukus yang bantat. Adikku bilang enak dicelup kopi. Dia baik sekali.",
    ],
    "Nanti kalau lewat rumah, cium saja aroma pandannya.",
  ),
  "npc-visitor-west": story(
    "Sinta",
    "Penjaga toko sebelah",
    [
      [
        "Aku jaga toko sebelah sambil belajar menjahit. Kemarin ada nenek mencarikan kancing buat seragam cucunya.",
        "Ketemu yang cocok?",
        "Ketemu, tapi sepulang beliau aku lihat kaleng kancingnya tertinggal di atas dus.",
      ],
      [
        "Waktu mau kusimpan, dus kosong sudah diangkut. Rizko datang membawa rekaman bunyi gemerincing.",
        "Kamu kenali bunyinya?",
        "Iya, tutupnya agak longgar. Aku ingat beliau bilang cucunya bantu warung di Kampung.",
      ],
      [
        "Nenek Salma datang lagi. Setelah mengambil kaleng, beliau mengajariku bikin lubang kancing yang rapi.",
        "Sudah dicoba?",
        "Sudah. Kemeja Agus jadi percobaan pertama kami. Dia senang sekali.",
      ],
    ],
    [
      "Kamu bisa jahit apa?",
      "Sekarang baru tas belanja dari kain perca. Satu hari nanti ingin bikin seragam tim pengiriman.",
    ],
    "Kalau ke toko sebelah, sapa aku dari jendela ya.",
  ),
  "gang-neighbor-c": story(
    "Salma",
    "Warung keluarga di Kampung",
    [
      [
        "Tadi aku menunggu tepung di warung keluarga. Yang datang malah kecap. Nenek sampai tanya apa kita mau buka warung sate.",
        "Terus kamu gimana?",
        "Aku telepon Kia sambil bacakan nota. Rupanya ada dua Warung Mekar.",
      ],
      [
        "Kia minta ciri khas warung kami. Kukirim foto pohon jambu yang ditanam Kakek saat aku lahir.",
        "Yang batangnya miring itu?",
        "Iya, Ilham pernah menggambarnya. Dari kecil itu tempatku menunggu Kakek pulang belanja.",
      ],
      [
        "Tepung sudah sampai. Bersama dusnya ada kaleng kancing Nenek yang hilang. Agus dan teman-temannya yang menemukan.",
        "Nenek senang?",
        "Langsung buka kotak jahit! Beliau mau membetulkan saku Agus sebagai ucapan terima kasih.",
      ],
    ],
    [
      "Apa tugasmu di warung?",
      "Aku terima barang, hitung dus, lalu cocokkan dengan nota. Nenek yang menata rak.",
    ],
    "Kalau ke Kampung lagi, mampir minum teh ya.",
    "npc-salma",
  ),
};

export function storyChapter(id: string, chapter: number): NpcScript {
  const story = STORIES[id]!;
  const [opening, label, reply] = story.chapters[chapter - 1]!;
  return {
    ...story,
    openers: [opening],
    options: [{ label, reply }, ...story.options.slice(1)],
    role: `${story.role} · ${chapter}/${story.chapters.length}`,
  };
}
