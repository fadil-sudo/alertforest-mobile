// Sistem desain "Rimba Tenang" untuk branch ui-elegan.
// Satu latar, satu hijau utama, aksen fajar dipakai hemat. Angka teknis
// tidak pernah jadi bahasa utama; warna dan kalimat pendek yang bicara.
export const warna = {
  rimbaGelap: '#052E22',
  rimba: '#064E3B',
  lumut: '#0B6B4F',
  daun: '#35A66B',
  daunMuda: '#BFE3CD',
  kabut: '#EAF4ED',
  kertas: '#F7F5EE',
  tinta: '#132019',
  redup: '#617168',
  fajar: '#F2C572',
  waspada: '#D97706',
  bahaya: '#C2410C',
  kritis: '#B42318',
  putih: '#FFFFFF',
} as const;

export const gradien = {
  // Kanopi pagi: gelap di atas, hidup di bawah. Untuk hero dan tab maskot.
  kanopi: ['#052E22', '#064E3B', '#0B6B4F'] as const,
  // Kabut daun: permukaan lembut di belakang kartu ringkasan.
  kabutDaun: ['#EAF4ED', '#F7F5EE'] as const,
  // Fajar waspada: hanya saat level naik, bukan dekorasi harian.
  fajar: ['#7C2D12', '#C2410C', '#D97706'] as const,
};

export const huruf = {
  keluarga: 'PlusJakartaSans',
  // Judul besar dan pendek. Badan teks minimal 15 agar mudah dibaca warga.
  sapa: { fontSize: 30, lineHeight: 36, fontWeight: '800' as const, letterSpacing: -0.4 },
  judul: { fontSize: 22, lineHeight: 28, fontWeight: '800' as const, letterSpacing: -0.2 },
  angkaBesar: { fontSize: 56, lineHeight: 58, fontWeight: '800' as const, letterSpacing: -1.5 },
  badan: { fontSize: 15, lineHeight: 22, fontWeight: '500' as const },
  kecil: { fontSize: 13, lineHeight: 18, fontWeight: '600' as const },
};

export const ruang = { xs: 6, s: 10, m: 16, l: 24, xl: 32 } as const;

// Sudut daun: tiga sudut lembut, satu sudut lebih tegas. Ciri khas kartu
// AlertForest tanpa ornamen tambahan.
export const bentuk = {
  kartu: { borderTopLeftRadius: 28, borderTopRightRadius: 28, borderBottomRightRadius: 28, borderBottomLeftRadius: 10 },
  kartuKecil: { borderTopLeftRadius: 20, borderTopRightRadius: 20, borderBottomRightRadius: 20, borderBottomLeftRadius: 8 },
  pil: { borderRadius: 999 },
} as const;

export const bayangan = {
  lembut: {
    shadowColor: '#052E22', shadowOpacity: 0.10, shadowRadius: 18,
    shadowOffset: { width: 0, height: 8 }, elevation: 4,
  },
  melayang: {
    shadowColor: '#052E22', shadowOpacity: 0.22, shadowRadius: 20,
    shadowOffset: { width: 0, height: 10 }, elevation: 8,
  },
} as const;

// Motion hanya menjawab tindakan atau menandai keadaan hidup maskot.
// Tidak ada animasi masuk beruntun di semua kartu.
export const gerak = {
  tekan: 140,
  muncul: 420,
  napasMaskot: 2600,
} as const;

// Kamus bahasa awam. Istilah mesin diterjemahkan di satu tempat ini saja,
// supaya tidak bocor lagi ke layar mana pun.
export const bahasaAwam = {
  risiko: (skor: number) =>
    skor >= 75 ? 'Lahan sangat mudah terbakar' :
    skor >= 40 ? 'Lahan mulai kering, perlu waspada' :
    'Lahan masih cukup lembap',
  asap: (indeks: number, industri: boolean) =>
    industri ? 'Udara kotor, tampaknya dari pabrik atau kendaraan' :
    indeks >= 70 ? 'Asap kebakaran terasa kuat' :
    indeks >= 40 ? 'Ada tanda asap di udara' :
    'Udara relatif bersih',
  jarakApi: (km: number | null) =>
    km == null ? 'Belum ada kabar titik api' :
    km <= 3 ? 'Api sangat dekat. Segera menjauh.' :
    km <= 5 ? 'Api dekat. Siapkan diri untuk pergi.' :
    km <= 10 ? 'Api mulai mendekat. Siapkan tas darurat.' :
    `Titik api terdekat ${km.toFixed(1).replace('.', ',')} km dari sini`,
  foto: (asap: number, api: number) =>
    api >= 50 ? 'Foto menunjukkan api' :
    asap >= 50 ? 'Foto menunjukkan asap' :
    asap > 0 || api > 0 ? 'Foto belum jelas, tim akan memeriksa' :
    'Foto tidak menunjukkan api atau asap',
} as const;
