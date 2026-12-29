// Article elegan: pola hero gradasi, daun tekstur kiri, pill kanan,
// teks Indonesia awam. Tanpa atribusi karangan.
import { useState } from 'react';
import { Image, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Feather, MaterialCommunityIcons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useRouter } from 'expo-router';
import { C, F, FadeIn, st } from '../src/elegan';

const SECTIONS = [
  { num: '01', title: 'Apa itu karhutla?', sub: 'Api hutan dan lahan yang lepas kendali', body: 'Api menyebar cepat di lahan kering. Di gambut, api bisa jalan di bawah tanah tanpa terlihat. Risiko naik saat kemarau panjang.' },
  { num: '02', title: 'Penyebabnya', sub: 'Kenali pemicu api', body: 'Bakar lahan, puntung rokok, api unggun belum padam. Kemarau ekstrem membuat lahan mudah terbakar. Petir juga bisa memicu api.' },
  { num: '03', title: 'Dampaknya', sub: 'Napas, alam, kegiatan', body: 'Asap mengiritasi mata dan napas, asma memburuk. Habitat rusak. Sekolah, jalan, dan pekerjaan ikut terganggu.' },
  { num: '04', title: 'Pencegahan', sub: 'Langkah kecil, dampak besar', body: 'Jangan bakar sampah atau lahan. Olah sisa tanaman jadi kompos. Jaga lahan gambut tetap basah. Laporkan asap sejak awal.' },
];

export default function Article() {
  const router = useRouter();
  const [open, setOpen] = useState(0);
  return (
    <ScrollView style={st.page} contentContainerStyle={[st.content, as.content]} showsVerticalScrollIndicator={false}>
      <LinearGradient colors={['#064E3B', '#15803D', '#BFE3CD', '#F6F3EA'] as any}
        locations={[0, 0.55, 0.85, 1]} start={{ x: 0, y: 0 }} end={{ x: 0.4, y: 1 }} style={as.hero}>
        <View pointerEvents="none" style={{ position: 'absolute', left: -24, top: -24, opacity: 0.12 }}>
          <MaterialCommunityIcons name="leaf" size={150} color="#FFFFFF" />
        </View>
        <View style={as.topRow}>
          <Pressable accessibilityRole="button" accessibilityLabel="Kembali" onPress={() => router.back()} style={as.back}>
            <Feather name="arrow-left" size={18} color={C.green} />
          </Pressable>
          <View style={as.pill}><Feather name="book-open" size={14} color={C.green} /><Text style={as.pillText}>Belajar</Text></View>
        </View>
        <Text style={as.headline}>Kenali karhutla,{'\n'}jaga dirimu.</Text>
        <View style={as.subPill}><Text style={as.sub}>Panduan singkat, bahasa sederhana.</Text></View>
        <Image source={require('../assets/rimba-semi3d-aman.png')} style={as.mascot} resizeMode="contain"
          accessibilityLabel="Rimba, maskot AlertForest" />
      </LinearGradient>

      <FadeIn delay={80}>
        <Text style={st.body}>Asap bisa berjalan jauh dan mengganggu napas. Kenali risikonya supaya kamu dan keluarga siap lebih awal.</Text>
      </FadeIn>

      {SECTIONS.map((sec, i) => (
        <FadeIn key={sec.num} delay={120 + i * 50}>
          <Pressable accessibilityRole="button" accessibilityLabel={sec.title}
            onPress={() => setOpen(open === i ? -1 : i)} style={st.card}>
            <View style={as.head}>
              <Text style={as.num}>{sec.num}</Text>
              <View style={{ flex: 1 }}>
                <Text style={as.title}>{sec.title}</Text>
                <Text style={st.small}>{sec.sub}</Text>
              </View>
              <Feather name={open === i ? 'chevron-up' : 'chevron-down'} size={20} color={C.muted} />
            </View>
            {open === i ? <Text style={st.body}>{sec.body}</Text> : null}
          </Pressable>
        </FadeIn>
      ))}
      <Text style={[st.small, { textAlign: 'center' }]}>Dalam keadaan darurat, ikuti petugas di lapangan dan hubungi 112.</Text>
    </ScrollView>
  );
}

const as = StyleSheet.create({
  content: { paddingTop: 0 },
  hero: { marginHorizontal: -20, paddingTop: 58, paddingHorizontal: 20, paddingBottom: 34, borderBottomLeftRadius: 36, borderBottomRightRadius: 36, gap: 10, overflow: 'hidden' },
  topRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  back: { width: 42, height: 42, borderRadius: 21, backgroundColor: 'rgba(255,255,255,0.92)', alignItems: 'center', justifyContent: 'center' },
  pill: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: 'rgba(255,255,255,0.92)', borderRadius: 999, paddingHorizontal: 14, paddingVertical: 8 },
  pillText: { fontFamily: F, fontSize: 13, fontWeight: '700', color: C.ink },
  headline: { fontFamily: F, fontSize: 34, lineHeight: 40, fontWeight: '800', color: '#fff', letterSpacing: -0.5, marginTop: 10, textShadowColor: 'rgba(3,43,32,0.45)', textShadowOffset: { width: 0, height: 1 }, textShadowRadius: 6 },
  subPill: { alignSelf: 'flex-start', backgroundColor: 'rgba(3,43,32,0.66)', borderRadius: 16, paddingHorizontal: 14, paddingVertical: 6 },
  sub: { fontFamily: F, fontSize: 14.5, lineHeight: 21, fontWeight: '600', color: '#fff' },
  mascot: { position: 'absolute', right: 6, bottom: 0, width: 170, height: 200 },
  head: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  num: { fontFamily: F, fontSize: 20, fontWeight: '800', color: C.leaf },
  title: { fontFamily: F, fontSize: 17, fontWeight: '800', color: C.ink, lineHeight: 23 },
});
