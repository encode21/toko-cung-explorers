import type { GuideAction } from "@/game/story/guide-action";

export interface GuideTopic {
  id: string;
  title: string;
  summary: string;
  steps: { text: string; action?: Pick<GuideAction, "sheet" | "waypoint"> }[];
}

/** Button names follow the owning HUD components; prices are confirmed in the purchase panel. */
export const GUIDE_TOPICS: GuideTopic[] = [
  {
    id: "tentang",
    title: "Tentang Toko Cung World",
    summary: "Build Your Empire, Live Your Life.",
    steps: [
      {
        text: "Build Your Empire, Live Your Life! Kamu mulai dari nol di Mampang, Jakarta Selatan, membangun gurita bisnis, lalu menikmati hasilnya lewat gaya hidup dan jalan-jalan.",
      },
      {
        text: "Ada empat hal yang bisa kamu lakukan: bangun usaha, jelajahi Mampang sampai laut dan gunung, nikmati mobil, balapan, rumah, dan hobi, lalu main bareng pemain lain.",
      },
      {
        text: "Putarannya begini: cari uang dari warung, ojek, atau mancing. Bangun usahamu. Rekrut karyawan supaya jalan sendiri. Perluas jaringan bisnismu. Nikmati hasilnya, lalu ulangi dengan skala lebih besar.",
      },
      {
        text: "Perjalananmu ada lima babak: Pendatang, Pemilik Usaha, Pengusaha, Juragan, sampai Penikmat Hidup. Babakmu sekarang terlihat di menu Usaha.",
        action: { sheet: "usaha" },
      },
      {
        text: "Mau tahu puncaknya? Buka Perjalanan Juragan untuk melihat koleksi usaha, reputasi, keahlian, penjelajahan, dan pencapaianmu. Tidak ada yang buru-buru, jalani dengan caramu.",
        action: { sheet: "endgame" },
      },
    ],
  },
  {
    id: "warung-buka",
    title: "Warung: buka warung",
    summary: "Mulai jualan dari teras rumahmu.",
    steps: [
      {
        text: "Buka Handphone → Usaha. Di bagian Warung, pilih Buka warung.",
        action: { sheet: "usaha" },
      },
      {
        text: "Isi Nama warung, lalu pilih Buka warung. Kamu mulai dari Warung Teras dengan modal Kas Rp50.000. Ini modal awal yang diterima, bukan biaya pembukaan.",
      },
      {
        text: "Lokasi awal ada di rumahmu di gang. Pilihan kavling lain mengikuti ketersediaan dan harga yang ditampilkan. Periksa biaya lokasi sebelum membeli. Kelola warung lewat Warungku.",
        action: { sheet: "warung" },
      },
    ],
  },
  {
    id: "warung-kunci",
    title: "Warung: kunci warung",
    summary: "Kunci pintu saat pergi.",
    steps: [
      {
        text: "Dari dalam warung, pilih Kunci & keluar untuk mengunci pintu saat kamu pergi.",
      },
      {
        text: "Di depan warung sendiri, pilih Kunci untuk mengunci pintu atau Buka untuk membuka kunci. Injak lingkaran kuning untuk masuk.",
        action: { waypoint: "usaha-warung", sheet: "warung" },
      },
      {
        text: "Mengunci pintu dan mengatur jam buka adalah dua hal berbeda.",
      },
    ],
  },
  {
    id: "warung-jam",
    title: "Warung: jam buka–tutup",
    summary: "Atur kapan pembeli boleh datang.",
    steps: [
      {
        text: "Di Warungku, pilih Operasional → Jam & karyawan. Atur jam Buka dan Tutup, lalu tekan Simpan.",
        action: { sheet: "warung" },
      },
      {
        text: "Jadwal memakai jam dunia: 1 hari berlangsung 48 menit. Pembeli hanya datang saat buka. Buka dan Tutup dengan jam yang sama berarti buka 24 jam.",
      },
      {
        text: "Kalender menandai jam buka dan tutup warung. Malam pukul 22–05 lebih sepi. Makin lama buka, makin besar biaya listrik. Periksa jadwal dan tagihanmu.",
        action: { sheet: "calendar" },
      },
    ],
  },
  {
    id: "warung-stok",
    title: "Warung: grosir & stok",
    summary: "Isi rak, atur harga, dan pilih pengiriman.",
    steps: [
      {
        text: "Datangi gedung Toko Cung untuk belanja Grosir. Belanja langsung aktif setelah sampai di toko. Ikuti petunjuk ke toko, lalu gunakan kiosk grosir.",
        action: { waypoint: "map-store", sheet: "map" },
      },
      {
        text: "Periksa satuan barang, seperti dus atau pack. Jumlah yang dipilih mengikuti satuan pada produk. Masukkan ke keranjang, periksa total, lalu bayar.",
      },
      {
        text: "Pilih Antar untuk pengiriman berongkir, atau Bawa sendiri untuk mengangkut belanjaan. Ongkir terlihat di tombol Antar sebelum kamu memilih.",
      },
      {
        text: "Di Warungku → Stok & harga, pakai tombol − dan + untuk mengatur harga jual. Bandingkan dengan harga pasar agar pembeli tetap tertarik.",
        action: { sheet: "warung" },
      },
      {
        text: "Jika pembeli meminta barang yang belum tersedia, pilih Belanjain di Toko Grosir. Pesanannya masuk rekomendasi Grosir; belanjakan, lalu kembali melayani pembeli yang menunggu.",
      },
    ],
  },
  {
    id: "warung-catatan",
    title: "Warung: pembeli & catatan",
    summary: "Layani pelanggan dan periksa arus kas.",
    steps: [
      {
        text: "Injak lingkaran kuning di depan rumahmu, lalu pilih Warung. Siapkan stok, lalu pilih Layani saat pembeli datang. Periksa barang yang diminta sebelum melanjutkan.",
        action: { waypoint: "usaha-warung", sheet: "warung" },
      },
      {
        text: "Buka Warungku → Catatan kas → Transaksi. Di sana ada pemasukan penjualan dan pengeluaran, termasuk grosir, iuran RT, serta palak.",
        action: { sheet: "warung" },
      },
      {
        text: "Buka Utang pelanggan di Catatan kas untuk melihat pembeli yang belum membayar. Kamu bisa menagih lewat chat atau mencari pembeli di jalan. Tombol Tagih muncul saat kamu dekat dengannya.",
      },
    ],
  },
  {
    id: "ojol-mulai",
    title: "Ojol: mulai narik",
    summary: "Siapkan motor dan buka aplikasi Ojek.",
    steps: [
      {
        text: "Belum punya motor? Gunakan motor umum milik juragan di parkiran. Setelah punya motor sendiri, lihat dan panggil motormu lewat aplikasi Ojek.",
        action: { sheet: "ojek" },
      },
      {
        text: "Naik motor sebagai pengemudi. Buka Handphone → Ojek → Narik untuk melihat status dan tawaran penumpang.",
      },
      {
        text: "Motor juragan memakai setoran. Periksa ongkos, setoran, dan hasil bersih yang ditampilkan sebelum mengambil perjalanan.",
      },
    ],
  },
  {
    id: "ojol-bid",
    title: "Ojol: on/off bid",
    summary: "Pilih kapan menerima tawaran penumpang.",
    steps: [
      {
        text: "Di Ojek → Narik, pilih Aktifkan untuk online. Tetap di atas motor saat mencari order. HP boleh ditutup. Nonaktifkan mengubah status menjadi offline.",
        action: { sheet: "ojek" },
      },
      {
        text: "Saat tawaran datang, pilih Terima · N dtk sebelum hitung mundur habis. Pilih Lewati jika tidak mau mengambilnya. Mematikan driver saat ada tawaran juga dihitung Lewati.",
      },
      {
        text: "Rating baik membuat bid lebih ramai. Dua tawaran berturut-turut boleh dilewati; mulai yang ketiga, rating turun 0,1. Menyelesaikan trip menaikkan rating 0,1.",
      },
    ],
  },
  {
    id: "ojol-antar",
    title: "Ojol: antar pesanan",
    summary: "Jemput, antar, dan jaga ratingmu.",
    steps: [
      {
        text: "Setelah menerima order, pilih Menuju titik jemput. Berhenti dekat penumpang NPC dan tunggu sampai ia naik. Untuk penumpang pemain, pilih Ajak bonceng di dunia game.",
        action: { sheet: "ojek" },
      },
      {
        text: "Pilih Lanjutkan perjalanan untuk petunjuk tujuan. Antar penumpang lalu berhenti di titik tujuan. Perjalanan selesai otomatis.",
      },
      {
        text: "Selesaikan order yang sudah diambil. Membatalkan perjalanan memutus rangkaian trip berturut-turut. Jaga rating dengan mengantar sampai tujuan.",
      },
    ],
  },
  {
    id: "summit",
    title: "Summit gunung",
    summary: "Lewati checkpoint sampai ke puncak.",
    steps: [
      {
        text: "Di Helipad Kota, pilih Terbang gratis ke Gunung Cung. Saat helikopter disewa, naik yacht gratis di Dermaga Cung, dekat tempat memancing.",
        action: { waypoint: "venue-helicopter", sheet: "map" },
      },
      {
        text: "Ikuti jalur pendakian dan lewati checkpoint. Status CP x/N menunjukkan pos yang sudah kamu capai. Jika tersangkut, gunakan Kembali ke pos pendakian terakhir; ikonnya bertuliskan Pos CP atau Basecamp.",
      },
      {
        text: "Di puncak muncul Puncak tercapai! Pilih Tetap di puncak atau Kembali ke basecamp. Catatan summit dikirim saat terhubung dan masuk leaderboard. Setelah tercatat, papan Summit bisa dipakai dari slot Summit.",
      },
    ],
  },
  {
    id: "mancing",
    title: "Mancing",
    summary: "Tarik berkali-kali saat pelampung tenggelam, lalu pamerkan tangkapanmu.",
    steps: [
      {
        text: "Cari ikon pancing Fishing Spot di peta, lalu menuju dermaga di utara Pantai Cung lewat Jl. Pesisir Barat. Dekati tepi Dermaga Cung atau garis air di Pantai Cung sampai ikon kail muncul.",
        action: { waypoint: "venue-fishing", sheet: "map" },
      },
      {
        text: "Ketuk ikon kail untuk langsung melempar umpan. Saat tombol berubah menjadi Tarik, perhatikan pelampung. Ikan bisa menyenggol umpan beberapa kali. Saat pelampung tenggelam dan tanda seru muncul, ketuk Tarik atau tekan Spasi berulang kali sampai bar hijau penuh sebelum waktu habis.",
      },
      {
        text: "Menarik terlalu cepat atau terlambat membuat ikan lepas. Pilih Simpan untuk lanjut memancing atau Pamer untuk membawa tangkapan. Di Tas, pilih Alat Pancing untuk membandingkan peluang ikan Rare. Bonus +15% menaikkan peluang dasar dari 20% menjadi 23%.",
      },
    ],
  },
  {
    id: "teleport",
    title: "Teleport instan",
    summary: "Kembali ke spawn, pos, atau rumah.",
    steps: [
      {
        text: "Tombol Spawn menjalankan Kembali ke spawn. Di kampung, tombol yang sama menjadi Ke Kota. Di gunung, tombol yang sama menjadi Kembali ke pos pendakian terakhir. Setelah summit, tersedia Kembali ke basecamp.",
      },
      {
        text: "Cari Rumahmu di denah kampung pada Peta Dunia. Injak lingkaran kuning agar karaktermu berjalan masuk. Kalau pintunya menyatu dengan warung, pilih Rumah.",
        action: { sheet: "map" },
      },
      {
        text: "Peta menyediakan Petunjuk Jalan ke tempat yang dipilih. Perjalanan antarlokasi memakai halte, gerbang kampung, atau helikopter sesuai tujuan.",
      },
      {
        text: "Spawn disembunyikan saat mengemudi. Tombol kembali nonaktif saat penerbangan helikopter, perpindahan, atau proses kendaraan masih berlangsung. Turun dan tunggu proses selesai sebelum mencoba lagi.",
      },
    ],
  },
  {
    id: "transjakarta",
    title: "Halte TransCung",
    summary: "Tunggu bus dan pilih halte tujuanmu.",
    steps: [
      {
        text: "Datangi halte dan buka menu bus Mau turun di mana? Pilih tujuan saat bus berhenti dan pintunya siap. Halte menghubungkan Toko Cung, Gerbang Kampung, Pasar, dan kampung.",
        action: { sheet: "map" },
      },
      {
        text: "Bus di halte · berangkat N detik lagi menunjukkan waktu naik yang tersisa. Jika bus sedang berkeliling atau membawa pemain lain, tunggu bus kembali. Armada TransCung lain yang lewat hanya singgah; naik lewat menu bus saat busnya siap. Tombol tujuan belum aktif saat kamu belum bisa naik.",
      },
      {
        text: "Tarifnya Rp3.500 sekali perjalanan, termasuk keliling kota. Bus singgah di halte sepanjang rute untuk menaikkan penumpang. Lihat keterangan perjalanan agar tahu halte yang sedang didatangi.",
      },
    ],
  },
  {
    id: "lrt",
    title: "LRT keliling Jakarta",
    summary: "Naik kereta layang dan lihat kota dari kabin.",
    steps: [
      {
        text: "Cari ikon stasiun LRT di peta. Dari trotoar, naik tangga atau lift ke concourse, lewati gerbang, lalu naik ke peron. Peron 1 dan Peron 2 berjalan ke arah berlawanan.",
        action: { sheet: "map" },
      },
      {
        text: "Saat kereta berhenti dan pintu terbuka, pilih Naik LRT lalu stasiun tujuan. Tarifnya Rp5.000 sekali jalan ke stasiun mana pun.",
      },
      {
        text: "Selama perjalanan, geser layar untuk menoleh, ganti tempat duduk atau berdiri, atau pilih Sinematik untuk melihat kereta dari luar. Lewati membawamu langsung ke stasiun tujuan.",
      },
      {
        text: "Stasiun Dukuh Atas, Rasuna Said, Cawang, dan Kemang punya jembatan langsung ke halte TransJakarta.",
      },
    ],
  },
];

const SEEN_KEY = "tokocung:beginner-guide:seen:v1";
export function readSeenTopics(): string[] {
  try {
    const value: unknown = JSON.parse(localStorage.getItem(SEEN_KEY) ?? "[]");
    return Array.isArray(value) ? value.filter((id): id is string => typeof id === "string") : [];
  } catch {
    return [];
  }
}
export function markTopicSeen(id: string): void {
  try {
    localStorage.setItem(SEEN_KEY, JSON.stringify([...new Set([...readSeenTopics(), id])]));
  } catch {
    /* Reading help remains available when browser storage is blocked. */
  }
}
