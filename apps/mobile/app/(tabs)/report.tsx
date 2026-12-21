import { useState } from 'react';
import { Image, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { router } from 'expo-router';
import { Feather, MaterialCommunityIcons } from '@expo/vector-icons';
import { GREEN, DARK, MUTED } from '../../src/ui';

const REPORTS = [
  { id: '#REP-8831', title: 'Thick Plumes of Smoke', icon: 'cloud', iconBg: '#EFF3EE', iconColor: '#7A4A21', status: 'Sent - Being processed', statusBg: '#E8EEE9', statusColor: DARK, statusIcon: 'refresh-cw', loc: 'Sungai Pinang Village, Lane 4', time: 'Today, 10:15 WIB', photo: '1 Photo Attached', extra: 'Radius ~200m' },
  { id: '#REP-8820', title: 'Peat Embers', icon: 'fire', iconBg: '#EFE7DA', iconColor: '#7A4A21', status: 'Reviewed by the Task Force', statusBg: '#FDE3D3', statusColor: '#8A3B12', statusIcon: 'search', loc: 'Tambang Ulang District, KM 32', time: 'Today, 08:40 WIB', photo: '2 Photos + Geo-tag', extra: 'Drone Departs' },
  { id: '#REP-8794', title: 'Brush Fire', icon: 'check-decagram', iconBg: '#7CF29A', iconColor: GREEN, status: 'Verified - Valid', statusBg: '#7CF29A', statusColor: GREEN, statusIcon: 'shield', loc: 'Guntung Manggis Village', time: 'Yesterday, 14:30 WIB', photo: '', extra: '' },
  { id: '#REP-8711', title: 'Brush Smoke', icon: 'check-circle', iconBg: '#E8EEE9', iconColor: MUTED, status: 'Finished - Off', statusBg: '#E8EEE9', statusColor: DARK, statusIcon: 'check-circle', loc: 'Landasan Ulin Selatan Urban', time: 'Today, 16:10 WIB', photo: '', extra: 'Completion of wet peat cooling' },
];
const TAGS = ['+ Thick, black smoke', '+ Near residential areas', '+ The wind is blowing hard'];

export default function Report() {
  const [view, setView] = useState<'list' | 'form' | 'done'>('list');
  const [seeAll, setSeeAll] = useState(false);
  const [choice, setChoice] = useState<'smoke' | 'hotspot' | null>(null);
  const [photo, setPhoto] = useState(false);
  const [desc, setDesc] = useState('');
  const [tags, setTags] = useState<string[]>([]);
  const [locUsed, setLocUsed] = useState(false);
  const toggleTag = (t: string) => setTags(prev => (prev.includes(t) ? prev.filter(x => x !== t) : [...prev, t]));

  if (view === 'done') {
    return (
      <ScrollView style={st.page} contentContainerStyle={st.content}>
        <View style={st.header}>
          <Pressable style={st.back} onPress={() => setView('list')}><Feather name="chevron-left" size={20} color={DARK} /></Pressable>
          <Text style={st.headerTitle}>Report Incident</Text><View style={{ width: 40 }} />
        </View>
        <View style={st.successBadge}><View style={st.successInner}><Feather name="check" size={44} color={GREEN} /></View></View>
        <View style={st.registered}><Feather name="check-circle" size={15} color={GREEN} /><Text style={st.registeredText}>Report Registered</Text></View>
        <Text style={st.doneTitle}>Report Successfully Saved!</Text>
        <Text style={st.doneBody}>Thank you very much! Your {choice === 'hotspot' ? 'hotspot' : 'smoke'} report has been forwarded directly to the ground task force team.</Text>
        <View style={st.detailCard}>
          <View style={st.detailHead}><Feather name="shield" size={20} color={GREEN} /><Text style={st.detailHeadText}>Report Details</Text><View style={st.idChip}><Text style={st.idChipText}>#REP-8842</Text></View></View>
          <Text style={st.label}>TYPE</Text>
          <Text style={st.value}>{choice === 'hotspot' ? 'Hotspot' : 'Smoke'}{photo ? ' · 1 Photo Attached' : ''}</Text>
          <Text style={st.label}>REGION</Text>
          <Text style={st.value}>Jl. Poros Gambut KM 24, Sungai Pinang Village</Text>
          <Text style={st.label}>STATUS</Text>
          <Text style={[st.value, { color: GREEN }]}>Sent - Being processed</Text>
        </View>
        <Pressable style={st.returnBtn} onPress={() => router.push('/(tabs)/home' as any)}>
          <Feather name="home" size={18} color={DARK} /><Text style={st.returnText}>Return to Main Menu</Text>
        </Pressable>
      </ScrollView>
    );
  }

  if (view === 'form') {
    return (
      <ScrollView style={st.page} contentContainerStyle={st.content}>
        <View style={st.header}>
          <Pressable style={st.back} onPress={() => setView('list')}><Feather name="chevron-left" size={20} color={DARK} /></Pressable>
          <Text style={[st.headerTitle, { color: GREEN }]}>Incident report</Text><View style={{ width: 40 }} />
        </View>
        <View style={st.stepCard}>
          <View style={st.stepIcon}><Feather name="radio" size={22} color={GREEN} /></View>
          <View style={{ flex: 1 }}><Text style={st.stepTitle}>Incident report</Text><Text style={st.small}>Step 1 of 1</Text></View>
          <View style={st.activeNet}><Text style={st.activeNetText}>ACTIVE NETWORK</Text></View>
        </View>
        <View style={st.qRow}><View style={st.qNum}><Text style={st.qNumText}>1</Text></View><Text style={st.qTitle}>What do you see?</Text><Text style={st.qHint}>SELECT ONE</Text></View>
        <View style={st.choiceRow}>
          <Pressable style={[st.choice, choice === 'smoke' && st.choiceActive]} onPress={() => setChoice('smoke')}>
            <View style={st.choiceTop}><View style={[st.choiceIcon, { backgroundColor: '#0E9F6E' }]}><MaterialCommunityIcons name="waves" size={26} color="#fff" /></View>
              <View style={[st.radio, choice === 'smoke' && st.radioOn]}>{choice === 'smoke' ? <View style={st.radioDot} /> : null}</View></View>
            <Text style={[st.choiceText, { color: GREEN }]}>Smoke</Text>
          </Pressable>
          <Pressable style={[st.choice, choice === 'hotspot' && st.choiceActive]} onPress={() => setChoice('hotspot')}>
            <View style={st.choiceTop}><View style={[st.choiceIcon, { backgroundColor: '#FDE3D3' }]}><MaterialCommunityIcons name="fire" size={26} color="#7A4A21" /></View>
              <View style={[st.radio, choice === 'hotspot' && st.radioOn]}>{choice === 'hotspot' ? <View style={st.radioDot} /> : null}</View></View>
            <Text style={st.choiceText}>Hotspot</Text>
          </Pressable>
        </View>
        <Pressable style={st.upload} onPress={() => setPhoto(!photo)}>
          <View style={st.uploadIcon}><Feather name={photo ? 'check' : 'image'} size={22} color={GREEN} /></View>
          <View style={{ flex: 1 }}>
            <Text style={st.uploadTitle}>{photo ? 'Photo Attached' : 'Upload Location Photo'}</Text>
            <Text style={st.small}>{photo ? 'Ketuk lagi untuk melepas foto' : 'Helping residents identify gateways/buildings (Max 10MB)'}</Text>
          </View>
        </Pressable>
        <View style={st.qRow}><View style={[st.qNum, st.qNumSoft]}><Text style={[st.qNumText, { color: DARK }]}>3</Text></View><Text style={st.qTitle}>Location of the Incident</Text><Text style={st.qHint}>GPS Locked</Text></View>
        <View style={st.map}>
          <Image source={require('../../assets/map-current.jpg')} style={{ width: '100%', height: '100%' }} resizeMode="cover" />
          <View style={st.mapPin}><MaterialCommunityIcons name="fire" size={18} color="#fff" /></View>
        </View>
        <View style={st.locCard}>
          <Pressable style={st.useLoc} onPress={() => setLocUsed(true)}>
            <Feather name="crosshair" size={18} color={GREEN} /><Text style={st.useLocText}>{locUsed ? 'Current Location Locked' : 'Use Current Location'}</Text>
          </Pressable>
          <View style={st.addrRow}>
            <View style={st.addrIcon}><Feather name="map-pin" size={18} color="#fff" /></View>
            <View style={{ flex: 1 }}>
              <Text style={st.addrTitle}>Jl. Poros Gambut KM 24, Sungai Pinang Village</Text>
              <Text style={st.small}>Tambang Ulang District, Tanah Laut Regency</Text>
              <Text style={st.coords}>-3.3182° S, 114.5921° E   •   <Text style={{ fontWeight: '800' }}>Accuracy ±4m</Text></Text>
            </View>
          </View>
        </View>
        <View style={st.qRow}><View style={[st.qNum, st.qNumSoft]}><Text style={[st.qNumText, { color: DARK }]}>4</Text></View><Text style={st.qTitle}>Additional Details</Text><Text style={st.qHint}>Optional</Text></View>
        <TextInput style={st.textarea} multiline value={desc} onChangeText={setDesc}
          placeholder="Describe what you observe (e.g., thick black smoke, visible flames, a pungent smell of burning peat)..." placeholderTextColor={MUTED} />
        <View style={st.tagRow}>
          {TAGS.map(t => (
            <Pressable key={t} style={[st.tag, tags.includes(t) && st.tagOn]} onPress={() => toggleTag(t)}>
              <Text style={[st.tagText, tags.includes(t) && { color: '#fff' }]}>{t}</Text>
            </Pressable>
          ))}
        </View>
        <Pressable style={[st.submit, !choice && { opacity: 0.45 }]} disabled={!choice} onPress={() => setView('done')}>
          <Text style={st.submitText}>Submit Incident Report</Text>
        </Pressable>
        {!choice ? <Text style={st.hintCenter}>Pilih dulu Smoke atau Hotspot untuk mengirim laporan.</Text> : null}
        <View style={st.privacy}>
          <Feather name="shield" size={20} color="#B3261E" />
          <Text style={st.privacyText}>Your report helps ensure public safety. It is encrypted and forwarded directly to the nearest BPBD (Regional Disaster Management Agency) task force.</Text>
        </View>
      </ScrollView>
    );
  }

  const shown = seeAll ? REPORTS : REPORTS.slice(0, 3);
  return (
    <ScrollView style={st.page} contentContainerStyle={st.content}>
      <View style={st.header}>
        <Pressable style={st.back} onPress={() => router.push('/(tabs)/home' as any)}><Feather name="chevron-left" size={20} color={DARK} /></Pressable>
        <Text style={st.headerTitle}>Community Report</Text><View style={{ width: 40 }} />
      </View>
      <View style={st.titleRow}><Text style={st.h1}>Community Report</Text><View style={st.patrol}><Text style={st.patrolText}>Active Patrol</Text></View></View>
      <Text style={st.body}>Help keep the environment safe by reporting smoke or hotspots. Your report will be forwarded directly to the ground task force team.</Text>
      <Pressable style={st.newBtn} onPress={() => setView('form')}>
        <Feather name="plus-circle" size={22} color="#fff" /><Text style={st.newBtnText}>New Report</Text>
      </Pressable>
      <View style={st.titleRow}><Text style={st.h2}>Latest Report</Text>
        <Pressable onPress={() => setSeeAll(!seeAll)}><Text style={st.seeAll}>{seeAll ? 'Show Less' : 'See All'}</Text></Pressable></View>
      {shown.map(r => (
        <Pressable key={r.id} style={st.report} onPress={() => setView('form')}>
          <View style={st.reportTop}>
            <View style={[st.reportIcon, { backgroundColor: r.iconBg }]}>
              {r.icon === 'fire' || r.icon === 'check-decagram'
                ? <MaterialCommunityIcons name={r.icon as any} size={24} color={r.iconColor} />
                : <Feather name={r.icon as any} size={22} color={r.iconColor} />}
            </View>
            <View style={{ flex: 1 }}>
              <View style={st.reportIdRow}><Text style={st.reportId}>Report {r.id}</Text>
                <View style={[st.status, { backgroundColor: r.statusBg }]}><Feather name={r.statusIcon as any} size={11} color={r.statusColor} /><Text style={[st.statusText, { color: r.statusColor }]}>{r.status}</Text></View></View>
              <Text style={st.reportTitle}>{r.title}</Text>
            </View>
          </View>
          <View style={st.metaRow}>
            <Feather name="map-pin" size={14} color={MUTED} /><Text style={st.meta}>{r.loc}</Text>
            <Feather name="clock" size={14} color={MUTED} /><Text style={st.meta}>{r.time}</Text>
          </View>
          {r.photo || r.extra ? (
            <View style={st.metaRow}>
              {r.photo ? <View style={st.photoChip}><Feather name="camera" size={13} color={GREEN} /><Text style={st.photoChipText}>{r.photo}</Text></View> : null}
              {r.extra ? <Text style={st.extra}>{r.extra}</Text> : null}
              <Feather name="chevron-right" size={17} color={MUTED} style={{ marginLeft: 'auto' }} />
            </View>
          ) : null}
        </Pressable>
      ))}
      <View style={st.warning}>
        <View style={st.warnIcon}><Feather name="shield" size={20} color="#fff" /></View>
        <View style={{ flex: 1 }}>
          <Text style={st.warnTitle}>WARNING!</Text>
          <Text style={st.warnBody}>Ensure you are at a safe distance (&gt;150m) from active flames and observe the direction in which thick smoke is blowing before marking the spot.</Text>
        </View>
      </View>
    </ScrollView>
  );
}

const st = StyleSheet.create({
  page: { flex: 1, backgroundColor: '#EAF3EC' },
  content: { paddingHorizontal: 20, paddingTop: 52, paddingBottom: 36, gap: 16 },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  back: { width: 40, height: 40, borderRadius: 20, backgroundColor: '#fff', borderWidth: 1, borderColor: '#E5E7EB', alignItems: 'center', justifyContent: 'center' },
  headerTitle: { fontFamily: 'PlusJakartaSans', fontSize: 17, fontWeight: '800', color: DARK },
  titleRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  h1: { fontFamily: 'PlusJakartaSans', fontSize: 21, fontWeight: '800', color: DARK },
  h2: { fontFamily: 'PlusJakartaSans', fontSize: 19, fontWeight: '800', color: DARK },
  patrol: { backgroundColor: '#B9F2C6', borderRadius: 999, paddingHorizontal: 12, paddingVertical: 5 },
  patrolText: { fontFamily: 'PlusJakartaSans', fontSize: 12, fontWeight: '700', color: GREEN },
  body: { fontFamily: 'PlusJakartaSans', fontSize: 14.5, lineHeight: 21, color: '#3D4A42' },
  small: { fontFamily: 'PlusJakartaSans', fontSize: 12.5, color: MUTED, lineHeight: 18 },
  newBtn: { backgroundColor: GREEN, borderRadius: 16, height: 60, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10, shadowColor: GREEN, shadowOpacity: 0.3, shadowRadius: 14, shadowOffset: { width: 0, height: 8 }, elevation: 4 },
  newBtnText: { fontFamily: 'PlusJakartaSans', fontSize: 17, fontWeight: '700', color: '#fff' },
  seeAll: { fontFamily: 'PlusJakartaSans', fontSize: 13, fontWeight: '700', color: DARK },
  report: { gap: 10, paddingVertical: 4 },
  reportTop: { flexDirection: 'row', gap: 14, alignItems: 'flex-start' },
  reportIcon: { width: 52, height: 52, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  reportIdRow: { flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' },
  reportId: { fontFamily: 'PlusJakartaSans', fontSize: 14.5, fontWeight: '800', color: DARK },
  status: { flexDirection: 'row', alignItems: 'center', gap: 4, borderRadius: 999, paddingHorizontal: 9, paddingVertical: 3 },
  statusText: { fontFamily: 'PlusJakartaSans', fontSize: 10.5, fontWeight: '700' },
  reportTitle: { fontFamily: 'PlusJakartaSans', fontSize: 14, color: '#3D4A42', marginTop: 2 },
  metaRow: { flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap' },
  meta: { fontFamily: 'PlusJakartaSans', fontSize: 12.5, color: '#3D4A42', marginRight: 8 },
  photoChip: { flexDirection: 'row', alignItems: 'center', gap: 5, backgroundColor: '#D9F2DF', borderRadius: 8, paddingHorizontal: 9, paddingVertical: 4 },
  photoChipText: { fontFamily: 'PlusJakartaSans', fontSize: 12, fontWeight: '700', color: GREEN },
  extra: { fontFamily: 'PlusJakartaSans', fontSize: 12.5, fontWeight: '600', color: DARK },
  warning: { flexDirection: 'row', gap: 14, backgroundColor: '#FBD9D5', borderRadius: 18, padding: 18 },
  warnIcon: { width: 44, height: 44, borderRadius: 22, backgroundColor: '#B3261E', alignItems: 'center', justifyContent: 'center' },
  warnTitle: { fontFamily: 'PlusJakartaSans', fontSize: 16, fontWeight: '800', color: '#B3261E', marginBottom: 4 },
  warnBody: { fontFamily: 'PlusJakartaSans', fontSize: 13.5, lineHeight: 20, color: '#8F1D16' },
  stepCard: { flexDirection: 'row', alignItems: 'center', gap: 14, backgroundColor: '#fff', borderRadius: 18, padding: 16, shadowColor: '#0B3D2C', shadowOpacity: 0.06, shadowRadius: 12, shadowOffset: { width: 0, height: 5 }, elevation: 2 },
  stepIcon: { width: 52, height: 52, borderRadius: 26, backgroundColor: '#B9F2C6', alignItems: 'center', justifyContent: 'center' },
  stepTitle: { fontFamily: 'PlusJakartaSans', fontSize: 16, fontWeight: '800', color: DARK },
  activeNet: { backgroundColor: '#B9F2C6', borderRadius: 999, paddingHorizontal: 12, paddingVertical: 6 },
  activeNetText: { fontFamily: 'PlusJakartaSans', fontSize: 11, fontWeight: '800', color: GREEN },
  qRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  qNum: { width: 26, height: 26, borderRadius: 13, backgroundColor: GREEN, alignItems: 'center', justifyContent: 'center' },
  qNumSoft: { backgroundColor: '#DCE9DE' },
  qNumText: { fontFamily: 'PlusJakartaSans', fontSize: 13, fontWeight: '800', color: '#fff' },
  qTitle: { flex: 1, fontFamily: 'PlusJakartaSans', fontSize: 16, fontWeight: '700', color: DARK },
  qHint: { fontFamily: 'PlusJakartaSans', fontSize: 11, fontWeight: '700', letterSpacing: 0.5, color: DARK },
  choiceRow: { flexDirection: 'row', gap: 14 },
  choice: { flex: 1, backgroundColor: '#FBF7F2', borderRadius: 18, padding: 16, gap: 18, borderWidth: 2, borderColor: 'transparent' },
  choiceActive: { borderColor: GREEN, backgroundColor: '#fff' },
  choiceTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' },
  choiceIcon: { width: 52, height: 52, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  radio: { width: 24, height: 24, borderRadius: 12, borderWidth: 2, borderColor: '#C9D4CB', alignItems: 'center', justifyContent: 'center' },
  radioOn: { borderColor: GREEN },
  radioDot: { width: 12, height: 12, borderRadius: 6, backgroundColor: GREEN },
  choiceText: { fontFamily: 'PlusJakartaSans', fontSize: 16, fontWeight: '700', color: DARK },
  upload: { flexDirection: 'row', alignItems: 'center', gap: 16, borderWidth: 1.5, borderStyle: 'dashed', borderColor: '#B9CFC0', borderRadius: 18, padding: 18, backgroundColor: 'rgba(255,255,255,0.5)' },
  uploadIcon: { width: 52, height: 52, borderRadius: 14, backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center' },
  uploadTitle: { fontFamily: 'PlusJakartaSans', fontSize: 16, fontWeight: '800', color: GREEN },
  map: { height: 220, borderRadius: 18, overflow: 'hidden' },
  mapPin: { position: 'absolute', alignSelf: 'center', top: 88, width: 38, height: 38, borderRadius: 19, backgroundColor: '#E52421', borderWidth: 3, borderColor: '#fff', alignItems: 'center', justifyContent: 'center' },
  locCard: { backgroundColor: '#fff', borderRadius: 18, padding: 14, gap: 12 },
  useLoc: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10, backgroundColor: '#E3EDE4', borderRadius: 14, height: 54 },
  useLocText: { fontFamily: 'PlusJakartaSans', fontSize: 15, fontWeight: '700', color: DARK },
  addrRow: { flexDirection: 'row', gap: 14, backgroundColor: '#EAF3EC', borderRadius: 14, padding: 16 },
  addrIcon: { width: 44, height: 44, borderRadius: 22, backgroundColor: GREEN, alignItems: 'center', justifyContent: 'center' },
  addrTitle: { fontFamily: 'PlusJakartaSans', fontSize: 15, fontWeight: '800', color: DARK, lineHeight: 21 },
  coords: { fontFamily: 'IBMPlexSans', fontSize: 12.5, color: DARK, marginTop: 6 },
  textarea: { backgroundColor: '#fff', borderRadius: 16, padding: 18, minHeight: 110, fontFamily: 'PlusJakartaSans', fontSize: 14.5, lineHeight: 21, color: DARK, textAlignVertical: 'top' },
  tagRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  tag: { borderWidth: 1.5, borderColor: GREEN, borderRadius: 999, paddingHorizontal: 14, paddingVertical: 8, backgroundColor: '#E3EDE4' },
  tagOn: { backgroundColor: GREEN },
  tagText: { fontFamily: 'PlusJakartaSans', fontSize: 13, fontWeight: '600', color: DARK },
  submit: { backgroundColor: GREEN, borderRadius: 16, height: 60, alignItems: 'center', justifyContent: 'center', shadowColor: GREEN, shadowOpacity: 0.3, shadowRadius: 14, shadowOffset: { width: 0, height: 8 }, elevation: 4 },
  submitText: { fontFamily: 'PlusJakartaSans', fontSize: 16.5, fontWeight: '700', color: '#fff' },
  hintCenter: { fontFamily: 'PlusJakartaSans', fontSize: 12.5, color: MUTED, textAlign: 'center' },
  privacy: { flexDirection: 'row', gap: 12, backgroundColor: 'rgba(255,255,255,0.6)', borderRadius: 16, padding: 16 },
  privacyText: { flex: 1, fontFamily: 'PlusJakartaSans', fontSize: 13, lineHeight: 19, color: '#3D4A42' },
  successBadge: { alignSelf: 'center', width: 150, height: 150, borderRadius: 75, backgroundColor: GREEN, alignItems: 'center', justifyContent: 'center', borderWidth: 3, borderStyle: 'dashed', borderColor: '#2E7D5B', marginTop: 18 },
  successInner: { width: 86, height: 86, borderRadius: 43, backgroundColor: '#8FF0B3', alignItems: 'center', justifyContent: 'center' },
  registered: { alignSelf: 'center', flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: '#8FF0B3', borderRadius: 999, paddingHorizontal: 16, paddingVertical: 8 },
  registeredText: { fontFamily: 'PlusJakartaSans', fontSize: 13.5, fontWeight: '800', color: GREEN },
  doneTitle: { fontFamily: 'PlusJakartaSans', fontSize: 27, fontWeight: '800', color: DARK, textAlign: 'center' },
  doneBody: { fontFamily: 'PlusJakartaSans', fontSize: 15, lineHeight: 22, color: '#3D4A42', textAlign: 'center' },
  detailCard: { backgroundColor: '#fff', borderRadius: 22, padding: 22, gap: 8, shadowColor: '#0B3D2C', shadowOpacity: 0.07, shadowRadius: 16, shadowOffset: { width: 0, height: 6 }, elevation: 3 },
  detailHead: { flexDirection: 'row', alignItems: 'center', gap: 10, borderBottomWidth: 1, borderBottomColor: '#E5E7EB', paddingBottom: 14, marginBottom: 6 },
  detailHeadText: { flex: 1, fontFamily: 'PlusJakartaSans', fontSize: 17, fontWeight: '800', color: GREEN },
  idChip: { backgroundColor: '#E3EDE4', borderRadius: 999, paddingHorizontal: 12, paddingVertical: 5 },
  idChipText: { fontFamily: 'PlusJakartaSans', fontSize: 12.5, fontWeight: '700', color: DARK },
  label: { fontFamily: 'PlusJakartaSans', fontSize: 11, fontWeight: '700', letterSpacing: 0.8, color: MUTED, marginTop: 8 },
  value: { fontFamily: 'PlusJakartaSans', fontSize: 16.5, fontWeight: '800', color: DARK },
  returnBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10, backgroundColor: '#E8EEE9', borderRadius: 999, height: 58 },
  returnText: { fontFamily: 'PlusJakartaSans', fontSize: 15.5, fontWeight: '700', color: DARK },
});
