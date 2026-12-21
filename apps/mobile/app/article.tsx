import { useState } from 'react';
import { Image, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { GREEN, DARK, s, TopBar } from '../src/ui';

const SECTIONS = [
  ['01', 'What are wildfires?', 'Understanding forest and land fires', 'Forest and land fires that spread out of control. Underground peat fires are hard to spot and extinguish. Risk rises during prolonged dry seasons.'],
  ['02', 'Causes', 'Know what starts a fire', 'API — bakar lahan, puntung rokok, atau api unggun yang belum padam. KERING — kemarau ekstrem dan El Niño. PETIR — sambaran petir juga dapat memicu kebakaran.'],
  ['03', 'Impacts', 'Health, nature, and daily life', 'NAPAS — iritasi mata dan napas; asma memburuk dan risiko ISPA meningkat. ALAM — habitat rusak dan gas rumah kaca terlepas. AKTIVITAS — sekolah, transportasi, dan mata pencaharian ikut terganggu.'],
  ['04', 'Prevention', 'Small steps, big impact', 'KOMPOS — jangan bakar sampah atau lahan. Olah sisa tanaman menjadi kompos. Jaga sekat kanal gambut tetap basah.'],
];
export default function Article() {
  const [open, setOpen] = useState(0);
  return (
    <ScrollView style={s.page} contentContainerStyle={s.content}>
      <TopBar title="Education" />
      <Text style={[s.label, { color: GREEN }]}>DISASTER EDUCATION / WILDFIRES</Text>
      <Text style={s.h1}>Wildfires: know the risks, protect yourself and nature</Text>
      <Image source={require('../assets/mascot-onboarding.png')} style={st.img} resizeMode="contain" />
      <Text style={s.small}>BPBD Field Documentation #KTG-881 · Illustration of forest and land fires (wildfires). · 5 min read</Text>
      <Text style={s.body}>Wildfires are more than flames. Smoke can travel far, harm breathing, and damage ecosystems. Know the risks to help you and your family prepare.</Text>
      <Text style={s.h2}>Why stay alert?</Text>
      <Text style={s.body}>Dry vegetation ignites easily in the dry season. In peatlands, fires can spread underground with no visible flames. Thick smoke also reduces visibility.</Text>
      <Text style={[s.body, { fontWeight: '800', color: GREEN }]}>Know the risks. Prevent fires. Tap a section for key facts.</Text>
      {SECTIONS.map(([num, title, sub, body], i) => (
        <Pressable key={num} style={s.card} onPress={() => setOpen(open === i ? -1 : i)}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
            <Text style={st.num}>{num}</Text>
            <View style={{ flex: 1 }}><Text style={st.secTitle}>{title}</Text><Text style={s.small}>{sub}</Text></View>
            <Text style={st.plus}>{open === i ? '−' : '+'}</Text>
          </View>
          {open === i ? <Text style={s.body}>{body}</Text> : null}
        </Pressable>
      ))}
    </ScrollView>
  );
}
const st = StyleSheet.create({
  img: { width: '100%', height: 240 },
  num: { fontFamily: 'IBMPlexSans', fontSize: 20, fontWeight: '800', color: GREEN },
  secTitle: { fontFamily: 'PlusJakartaSans', fontSize: 16, fontWeight: '800', color: DARK },
  plus: { fontFamily: 'PlusJakartaSans', fontSize: 22, fontWeight: '800', color: GREEN },
});
