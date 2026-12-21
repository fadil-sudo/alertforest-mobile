import { Image, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { router } from 'expo-router';
import { GREEN, DARK, s, Chip } from '../../src/ui';

const ARTICLES = [
  ['Health & Respiratory Infections', 'Hazardous Air Quality: How to Choose & Use an N95 Mask', '4 min'],
  ['Field Techniques', 'No-Burn Land Clearing (PLTB): A Solution for Peat Farmers', '6 min'],
  ['Emergency Response', 'Early Smoke Detection: When to Self-Evacuate vs Wait', '3 min'],
];
export default function Learn() {
  return (
    <ScrollView style={s.page} contentContainerStyle={s.content}>
      <Text style={s.h1}>Education & Safety</Text>
      <View style={st.search}>
        <Feather name="search" size={17} color={DARK} />
        <TextInput placeholder="Search mitigation, N95, canal dams..." placeholderTextColor="#8A978E" style={{ flex: 1, fontFamily: 'PlusJakartaSans', fontSize: 13.5 }} />
      </View>
      <Pressable style={st.hero} onPress={() => router.push('/article' as any)}>
        <Image source={require('../../assets/mascot-intel.png')} style={st.heroImg} resizeMode="contain" />
        <Text style={[s.label, { color: '#F6C87E' }]}>CLIMATE PREPAREDNESS · 5 Minutes</Text>
        <Text style={st.heroTitle}>Peatland Dry Season Readiness</Text>
        <Text style={{ color: '#D7E8DC', fontFamily: 'PlusJakartaSans', fontSize: 12.5 }}>Updated 2 days ago</Text>
        <Text style={{ color: '#fff', fontFamily: 'PlusJakartaSans', fontWeight: '800' }}>Read the Guide →</Text>
      </Pressable>
      <View style={{ flexDirection: 'row', alignItems: 'center' }}>
        <Text style={[s.h2, { flex: 1 }]}>Popular Articles & Guides</Text>
        <Text style={s.small}>Sort: Relevant</Text>
      </View>
      {ARTICLES.map(([cat, title, time]) => (
        <Pressable key={title} style={s.card} onPress={() => router.push('/article' as any)}>
          <Text style={[s.label, { color: GREEN }]}>{cat}</Text>
          <Text style={{ fontFamily: 'PlusJakartaSans', fontSize: 16, fontWeight: '800', color: DARK, lineHeight: 22 }}>{title}</Text>
          <Text style={s.small}>◷ {time} read</Text>
        </Pressable>
      ))}
      <Text style={s.h2}>All Topics</Text>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        {['Haze Hazards', 'Peatland Management', 'Emergency Aid', 'No-Burn SOP (PLTB)', 'Air Quality & Health'].map(t => <Chip key={t} label={t} />)}
      </View>
    </ScrollView>
  );
}
const st = StyleSheet.create({
  search: { flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: '#fff', borderWidth: 1, borderColor: '#E5E7EB', borderRadius: 999, paddingHorizontal: 18, height: 52 },
  hero: { backgroundColor: GREEN, borderRadius: 22, padding: 22, gap: 8, overflow: 'hidden' },
  heroImg: { position: 'absolute', right: -20, bottom: -30, width: 170, height: 180, opacity: 0.95 },
  heroTitle: { fontFamily: 'PlusJakartaSans', fontSize: 24, fontWeight: '800', color: '#fff', lineHeight: 30, maxWidth: '75%' },
});
