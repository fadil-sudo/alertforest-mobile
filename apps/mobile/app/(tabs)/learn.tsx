// Belajar elegan: Bahasa Indonesia, pencarian dan topik benar-benar menyaring,
// isi dibuka di tempat. Tanpa tanggal, penulis, atau atribusi karangan.
import { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { Feather, MaterialCommunityIcons } from '@expo/vector-icons';
import { C, F, FadeIn, Hero, Empty, st } from '../../src/elegan';

const TOPICS = ['Semua', 'Asap', 'Evakuasi', 'Pencegahan'] as const;
const ARTICLES = [
  {
    topic: 'Asap', icon: 'waves', title: 'Asap tebal datang, apa dulu?',
    body: ['Masuk ke ruangan dan tutup jendela serta celah pintu.', 'Pakai masker yang rapat, lebih baik N95 bila ada.', 'Kurangi aktivitas di luar, terutama anak dan lansia.', 'Bila sesak napas, segera ke fasilitas kesehatan.'],
  },
  {
    topic: 'Evakuasi', icon: 'navigation', title: 'Kapan harus pergi?',
    body: ['Pergi bila api terlihat mendekat atau petugas menyuruh.', 'Bawa dokumen, obat, air, dan ponsel. Jangan kembali mengambil barang.', 'Menjauhlah menyamping dari arah angin, jangan searah asap.', 'Hubungi 112 bila terjebak atau melihat orang butuh bantuan.'],
  },
  {
    topic: 'Pencegahan', icon: 'leaf', title: 'Jangan bakar lahan terbuka',
    body: ['Api kecil di lahan kering bisa membesar dalam hitungan menit.', 'Bersihkan sampah tanpa dibakar, atau tunggu kondisi basah dan izin setempat.', 'Jauhkan puntung dan bahan mudah terbakar dari rumput kering.', 'Laporkan asap sejak awal, sebelum api membesar.'],
  },
  {
    topic: 'Asap', icon: 'home', title: 'Menjaga udara di rumah',
    body: ['Tutup ventilasi saat asap pekat.', 'Lap basah di celah pintu membantu mengurangi asap masuk.', 'Hindari menyalakan dupa, lilin, atau kompor lama-lama di ruang tertutup.', 'Buka jendela lagi setelah udara di luar terasa bersih.'],
  },
  {
    topic: 'Evakuasi', icon: 'briefcase', title: 'Tas siaga yang ringkas',
    body: ['Dokumen penting dalam kantong kedap air.', 'Obat pribadi, air minum, makanan ringan.', 'Masker, senter, power bank, pakaian ganti.', 'Simpan dekat pintu keluar dan periksa isinya berkala.'],
  },
];

export default function Learn() {
  const [topic, setTopic] = useState<(typeof TOPICS)[number]>('Semua');
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState<string | null>(ARTICLES[0].title);
  const list = useMemo(() => ARTICLES.filter((a) =>
    (topic === 'Semua' || a.topic === topic) &&
    (`${a.title} ${a.body.join(' ')}`.toLowerCase().includes(query.trim().toLowerCase()))), [topic, query]);

  return (
    <ScrollView style={st.page} contentContainerStyle={st.content}>
      <FadeIn>
        <Hero kicker="Belajar" title="Siap sebelum asap datang." sub="Panduan singkat, bahasa sederhana." />
      </FadeIn>
      <FadeIn delay={80}>
        <View style={ls.search}>
          <Feather name="search" size={18} color={C.muted} />
          <TextInput value={query} onChangeText={setQuery} placeholder="Cari panduan…" placeholderTextColor={C.muted} style={ls.searchInput} />
          {query ? (
            <Pressable accessibilityRole="button" accessibilityLabel="Hapus pencarian" onPress={() => setQuery('')}>
              <Feather name="x" size={18} color={C.muted} />
            </Pressable>
          ) : null}
        </View>
        <View style={ls.chips}>
          {TOPICS.map((t) => (
            <Pressable key={t} accessibilityRole="button" accessibilityLabel={`Topik ${t}`} onPress={() => setTopic(t)}
              style={[ls.chip, topic === t && ls.chipActive]}>
              <Text style={[ls.chipText, topic === t && { color: '#fff' }]}>{t}</Text>
            </Pressable>
          ))}
        </View>
      </FadeIn>

      {list.length === 0 ? (
        <FadeIn delay={140}>
          <Empty icon="search" title="Tidak ketemu" sub="Coba kata lain, misalnya asap atau tas." />
        </FadeIn>
      ) : list.map((a, i) => {
        const isOpen = open === a.title;
        return (
          <FadeIn key={a.title} delay={120 + i * 50}>
            <Pressable accessibilityRole="button" accessibilityLabel={a.title}
              onPress={() => setOpen(isOpen ? null : a.title)} style={st.card}>
              <View style={ls.head}>
                <View style={ls.icon}><MaterialCommunityIcons name={a.icon as any} size={22} color={C.leaf} /></View>
                <View style={{ flex: 1 }}>
                  <Text style={ls.topic}>{a.topic}</Text>
                  <Text style={ls.title}>{a.title}</Text>
                </View>
                <Feather name={isOpen ? 'chevron-up' : 'chevron-down'} size={20} color={C.muted} />
              </View>
              {isOpen ? a.body.map((line, n) => (
                <View key={line} style={ls.step}>
                  <View style={ls.num}><Text style={ls.numText}>{n + 1}</Text></View>
                  <Text style={[st.body, { flex: 1 }]}>{line}</Text>
                </View>
              )) : null}
            </Pressable>
          </FadeIn>
        );
      })}
      <Text style={[st.small, { textAlign: 'center' }]}>Dalam keadaan darurat, ikuti petugas di lapangan dan hubungi 112.</Text>
    </ScrollView>
  );
}

const ls = StyleSheet.create({
  search: { flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: C.white, borderWidth: 1, borderColor: C.line, borderRadius: 999, paddingHorizontal: 16, minHeight: 52 },
  searchInput: { flex: 1, fontFamily: F, fontSize: 15, color: C.ink },
  chips: { flexDirection: 'row', gap: 8, flexWrap: 'wrap', marginTop: 12 },
  chip: { borderRadius: 999, borderWidth: 1, borderColor: '#CBD5CE', backgroundColor: C.white, paddingHorizontal: 15, paddingVertical: 9 },
  chipActive: { backgroundColor: C.green, borderColor: C.green },
  chipText: { fontFamily: F, fontSize: 13.5, fontWeight: '700', color: C.ink },
  head: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  icon: { width: 46, height: 46, borderRadius: 23, backgroundColor: C.mint, alignItems: 'center', justifyContent: 'center' },
  topic: { fontFamily: F, fontSize: 12.5, fontWeight: '700', color: C.leaf },
  title: { fontFamily: F, fontSize: 17, fontWeight: '800', color: C.ink, lineHeight: 23 },
  step: { flexDirection: 'row', gap: 11, alignItems: 'flex-start', marginTop: 4 },
  num: { width: 24, height: 24, borderRadius: 12, backgroundColor: C.mint, alignItems: 'center', justifyContent: 'center', marginTop: 1 },
  numText: { fontFamily: F, fontSize: 12.5, fontWeight: '800', color: C.green },
});
