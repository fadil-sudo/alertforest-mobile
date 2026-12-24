// Belajar elegan: Bahasa Indonesia, pencarian dan topik benar-benar menyaring,
// isi dibuka di tempat. Tanpa tanggal, penulis, atau atribusi karangan.
import { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View , Image } from 'react-native';
import { Feather, MaterialCommunityIcons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { C, F, FadeIn, Empty, st } from '../../src/elegan';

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
    <ScrollView style={st.page} contentContainerStyle={[st.content, ls.content]} showsVerticalScrollIndicator={false}>
      <LinearGradient colors={['#064E3B', '#15803D', '#BFE3CD', '#F6F3EA'] as any}
        locations={[0, 0.55, 0.85, 1]} start={{ x: 0, y: 0 }} end={{ x: 0.4, y: 1 }} style={ls.hero}>
        <View style={ls.pill}><Feather name="book-open" size={14} color={C.green} /><Text style={ls.pillText}>Belajar</Text></View>
        <Text style={ls.headline}>Siap sebelum{'\n'}asap datang.</Text>
        <View style={ls.subPill}><Text style={ls.sub}>Panduan singkat, bahasa sederhana.</Text></View>
      <View pointerEvents='none' style={{position:'absolute',right:-30,top:-20,opacity:0.14}}><MaterialCommunityIcons name='leaf' size={190} color='#FFFFFF' /></View><View pointerEvents='none' style={{position:'absolute',right:70,top:70,opacity:0.10}}><MaterialCommunityIcons name='leaf' size={90} color='#FFFFFF' /></View></LinearGradient>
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
  content: { paddingTop: 0 },
  hero: { marginHorizontal: -20, paddingTop: 58, paddingHorizontal: 20, paddingBottom: 34, borderBottomLeftRadius: 36, borderBottomRightRadius: 36, gap: 10 },
  pill: { flexDirection: 'row', alignSelf: 'flex-start', alignItems: 'center', gap: 6, backgroundColor: 'rgba(255,255,255,0.92)', borderRadius: 999, paddingHorizontal: 14, paddingVertical: 8 },
  pillText: { fontFamily: F, fontSize: 13, fontWeight: '700', color: C.ink },
  headline: { fontFamily: F, fontSize: 34, lineHeight: 40, fontWeight: '800', color: '#fff', letterSpacing: -0.5, marginTop: 10, textShadowColor: 'rgba(3,43,32,0.45)', textShadowOffset: { width: 0, height: 1 }, textShadowRadius: 6 },
  subPill: { alignSelf: 'flex-start', backgroundColor: 'rgba(3,43,32,0.66)', borderRadius: 16, paddingHorizontal: 14, paddingVertical: 9 },
  sub: { fontFamily: F, fontSize: 14.5, lineHeight: 21, fontWeight: '600', color: '#fff' },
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
