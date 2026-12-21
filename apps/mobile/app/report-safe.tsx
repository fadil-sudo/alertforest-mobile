import { useState } from 'react';
import { Image, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { router } from 'expo-router';
import { Feather, MaterialCommunityIcons } from '@expo/vector-icons';
import { GREEN, DARK, MUTED } from '../src/ui';

const FACILITIES = [
  { name: 'Clean Water', icon: 'droplet' },
  { name: 'Mask', icon: 'wind' },
  { name: 'Enclosed Room with AC / Exhaust', icon: 'wind' },
  { name: 'First Aid / Medicine', icon: 'plus-square' },
  { name: 'Electricity / Generator Set', icon: 'zap' },
];

export default function ReportSafe() {
  const [step, setStep] = useState<'form' | 'success' | 'error'>('form');
  const [name, setName] = useState('Community Meeting Hall RW 04');
  const [reporter, setReporter] = useState('');
  const [dist, setDist] = useState('> 3 km');
  const [km, setKm] = useState('4.8');
  const [fac, setFac] = useState<string[]>(['Enclosed Room with AC / Exhaust', 'First Aid / Medicine', 'Electricity / Generator Set']);
  const [photo, setPhoto] = useState(false);
  const [locUsed, setLocUsed] = useState(false);
  const toggle = (f: string) => setFac(prev => (prev.includes(f) ? prev.filter(x => x !== f) : [...prev, f]));

  if (step === 'success') {
    return (
      <ScrollView style={st.page} contentContainerStyle={st.content}>
        <View style={st.header}>
          <Pressable style={st.back} onPress={() => setStep('form')}><Feather name="chevron-left" size={20} color={DARK} /></Pressable>
          <Text style={st.headerTitle}>Report Incident</Text><View style={{ width: 40 }} />
        </View>
        <View style={st.successBadge}>
          <MaterialCommunityIcons name="leaf" size={30} color="#8FF0B3" style={st.leafA} />
          <View style={st.successInner}><Feather name="check" size={44} color={GREEN} /></View>
          <MaterialCommunityIcons name="leaf" size={30} color="#8FF0B3" style={st.leafB} />
        </View>
        <View style={st.registered}><Feather name="check-circle" size={15} color={GREEN} /><Text style={st.registeredText}>Registered Safe Point</Text></View>
        <Text style={st.doneTitle}>Report Successfully Saved!</Text>
        <Text style={st.doneBody}>Thank you very much! The safe point you registered can now be seen by people in the vicinity, who may use it for shelter.</Text>
        <View style={st.detailCard}>
          <View style={st.detailHead}><Feather name="shield" size={20} color={GREEN} /><Text style={st.detailHeadText}>Safe Point Details</Text><View style={st.idChip}><Text style={st.idChipText}>#SP-8841</Text></View></View>
          <Text style={st.label}>NAME OF PLACE</Text>
          <Text style={st.value}>{name}</Text>
          <Text style={st.label}>REGION</Text>
          <View style={st.row}><Feather name="map-pin" size={16} color={GREEN} /><Text style={st.valueSm}>Bukit Raya District, Pekanbaru</Text></View>
          <Text style={st.label}>SAFE DISTANCE</Text>
          <View style={st.row}><Feather name="shield" size={16} color={GREEN} /><Text style={[st.valueSm, { color: GREEN, fontWeight: '800' }]}>4.8 km from the focal point (Safe Zone)</Text></View>
          <Text style={st.label}>AVAILABLE FACILITIES</Text>
          <View style={st.facRow}>
            {FACILITIES.filter(f => fac.includes(f.name)).map(f => (
              <View key={f.name} style={st.facChip}><Feather name={f.icon as any} size={14} color={GREEN} /><Text style={st.facChipText}>{f.name === 'Enclosed Room with AC / Exhaust' ? 'Enclosed Space' : f.name === 'Mask' ? 'Mask N95' : f.name}</Text></View>
            ))}
          </View>
        </View>
        <Pressable style={st.returnBtn} onPress={() => router.push('/(tabs)/home' as any)}>
          <Feather name="home" size={18} color={DARK} /><Text style={st.returnText}>Return to Main Menu</Text>
        </Pressable>
      </ScrollView>
    );
  }

  if (step === 'error') {
    return (
      <ScrollView style={st.page} contentContainerStyle={st.content}>
        <View style={st.header}>
          <Pressable style={st.back} onPress={() => setStep('form')}><Feather name="chevron-left" size={20} color={DARK} /></Pressable>
          <Text style={st.headerTitle}>Safe Point Reporting</Text><View style={{ width: 40 }} />
        </View>
        <View style={[st.successBadge, { backgroundColor: '#FBD9D5', borderColor: '#F3C6C0' }]}>
          <View style={[st.successInner, { backgroundColor: '#fff' }]}><Feather name="wifi-off" size={40} color="#B3261E" /></View>
        </View>
        <Text style={st.doneTitle}>No Connection</Text>
        <Text style={st.doneBody}>Your safe point report is saved as an offline draft and will be sent automatically when the connection returns.</Text>
        <Pressable style={st.submit} onPress={() => setStep('success')}><Text style={st.submitText}>Try Again</Text></Pressable>
        <Pressable style={st.returnBtn} onPress={() => router.push('/(tabs)/home' as any)}>
          <Feather name="home" size={18} color={DARK} /><Text style={st.returnText}>Return to Main Menu</Text>
        </Pressable>
      </ScrollView>
    );
  }

  const distCat = dist === '> 3 km'
    ? { title: 'Category Safe for Evacuation Sites', body: 'A distance of more than 3 km is highly recommended as a safe space for breathing.' }
    : dist === '1 - 3 km'
      ? { title: 'Category Alert Zone', body: 'A distance of 1-3 km requires vigilance. Monitor smoke direction continuously.' }
      : { title: 'Category Near the Fire', body: 'Less than 1 km is dangerous. Only register if the spot is truly protected.' };
  return (
    <ScrollView style={st.page} contentContainerStyle={st.content}>
      <View style={st.header}>
        <Pressable style={st.back} onPress={() => router.back()}><Feather name="chevron-left" size={20} color={DARK} /></Pressable>
        <Text style={st.headerTitle}>Report Safe Point</Text><View style={{ width: 40 }} />
      </View>
      <View style={st.card}>
        <View style={st.introRow}>
          <View style={st.introIcon}><MaterialCommunityIcons name="hand-heart" size={26} color={GREEN} /></View>
          <Text style={st.introTitle}>Joint Effort for Forest and Land Fire Preparedness{String.fromCharCode(10)}<Text style={{ color: DARK }}>Report Safe Spots</Text></Text>
        </View>
        <Text style={st.body}>Help local residents find a safe place to take shelter from the haze and forest fires.</Text>
      </View>

      <View style={st.card}>
        <View style={st.qRow}><View style={st.qNum}><Text style={st.qNumText}>1</Text></View><Text style={st.qTitle}>Name</Text></View>
        <View style={st.labelRow}><Text style={st.fieldLabel}>Full Name or Nickname</Text><View style={st.req}><Text style={st.reqText}>Required</Text></View></View>
        <View style={st.inputRow}><Feather name="user" size={18} color={MUTED} />
          <TextInput style={st.inputFlex} value={reporter} onChangeText={setReporter} placeholder="Example: Pak Budi / Post Volunteer" placeholderTextColor={MUTED} /></View>
      </View>

      <View style={st.card}>
        <View style={st.qRow}><View style={st.qNum}><Text style={st.qNumText}>2</Text></View><Text style={st.qTitle}>Name of Place / Location</Text></View>
        <View style={st.labelRow}><Text style={st.fieldLabel}>Building or Area Name Famous</Text><View style={st.req}><Text style={st.reqText}>Required</Text></View></View>
        <View style={st.inputRow}><Feather name="map-pin" size={18} color={GREEN} />
          <TextInput style={st.inputFlex} value={name} onChangeText={setName} placeholder="Enter building or area name..." placeholderTextColor={MUTED} />
          {name.trim() ? <Feather name="check-circle" size={20} color={GREEN} /> : null}</View>
        {name.trim() ? <View style={st.row}><Feather name="check-circle" size={15} color={GREEN} /><Text style={st.validText}>The location is valid and recognized on the area map.</Text></View> : null}
      </View>

      <View style={st.card}>
        <View style={st.qRow}><View style={st.qNum}><Text style={st.qNumText}>3</Text></View><Text style={st.qTitle}>Estimated Distance from Smoke / Fire</Text></View>
        <Text style={st.body}>Select the closest estimate or enter the distance directly:</Text>
        <View style={st.infoBox}><Feather name="info" size={17} color={GREEN} /><Text style={st.infoText}>Select an estimated distance from the fire source, or specify the exact distance below.</Text></View>
        <View style={st.distRow}>
          {[['< 1 km', 'Near'], ['1 - 3 km', 'Alert'], ['> 3 km', 'Safe']].map(([v, l]) => (
            <Pressable key={v} style={[st.distChip, dist === v && st.distOn]} onPress={() => setDist(v)}>
              <Text style={st.distVal}>{v}</Text><Text style={st.small}>{l}</Text>
            </Pressable>
          ))}
        </View>
        <View style={st.inputRow}><Feather name="maximize-2" size={16} color={MUTED} />
          <TextInput style={st.inputFlex} value={km} onChangeText={setKm} keyboardType="decimal-pad" placeholder="0" placeholderTextColor={MUTED} />
          <View style={st.kmChip}><Text style={st.kmText}>km</Text></View></View>
        <View style={st.catBox}>
          <Feather name="check-circle" size={20} color={GREEN} />
          <View style={{ flex: 1 }}><Text style={st.catTitle}>{distCat.title}</Text><Text style={st.catBody}>{distCat.body}</Text></View>
        </View>
      </View>

      <View style={st.card}>
        <View style={st.qRow}><View style={st.qNum}><Text style={st.qNumText}>4</Text></View><Text style={st.qTitle}>Location on the Map</Text></View>
        <Text style={st.body}>Ensure the pin location is in a spot that is easy for residents and ambulances volunteers to find.</Text>
        <View style={st.map}>
          <Image source={require('../assets/map-current.jpg')} style={{ width: '100%', height: '100%' }} resizeMode="cover" />
          <View style={st.mapBadge}><View style={st.mapDot} /><Text style={st.mapBadgeText}>Pekanbaru & Surrounding Areas</Text></View>
          <View style={st.mapPin}><Feather name="home" size={18} color="#fff" /></View>
          <Pressable style={st.mapCtl} onPress={() => setLocUsed(true)}><Feather name="crosshair" size={19} color={GREEN} /></Pressable>
        </View>
        <Pressable style={st.useMine} onPress={() => setLocUsed(true)}>
          <Feather name="navigation" size={18} color="#fff" /><Text style={st.useMineText}>Use My Current Location</Text>
        </Pressable>
        {locUsed ? (
          <View style={st.lockedBox}>
            <MaterialCommunityIcons name="check-decagram" size={22} color={GREEN} />
            <View style={{ flex: 1 }}><Text style={st.addrTitle}>Bukit Raya, Pekanbaru</Text>
              <Text style={st.coords}>-0.4948° S, 101.4478° E</Text></View>
            <View style={st.lockedChip}><Text style={st.lockedText}>● Location Locked</Text></View>
          </View>
        ) : null}
        <View style={st.infoBox}><Feather name="map-pin" size={17} color={GREEN} />
          <Text style={st.infoText}>Please ensure that the location pin corresponds to a safe spot that is accessible to both residents' vehicles and those of volunteers.</Text></View>
      </View>

      <View style={st.card}>
        <Text style={st.qTitle}>Facilities at the Safe Point</Text>
        <Text style={st.body}>Indicate the assistance available for the comfort of displaced residents:</Text>
        <View style={st.facRow}>
          {FACILITIES.map(f => (
            <Pressable key={f.name} style={[st.facChip, st.facChipBtn, fac.includes(f.name) && st.facOn]} onPress={() => toggle(f.name)}>
              <Feather name={f.icon as any} size={14} color={fac.includes(f.name) ? GREEN : DARK} />
              <Text style={[st.facChipText, fac.includes(f.name) && { color: GREEN }]}>{f.name}</Text>
            </Pressable>
          ))}
        </View>
        <View style={st.divider} />
        <View style={st.labelRow}><Text style={st.fieldLabel}>Location Photo</Text><Text style={st.small}>(Optional)</Text></View>
        <Pressable style={st.upload} onPress={() => setPhoto(!photo)}>
          <View style={st.uploadIcon}><Feather name={photo ? 'check' : 'image'} size={22} color={GREEN} /></View>
          <View style={{ flex: 1 }}>
            <Text style={st.uploadTitle}>{photo ? 'Photo Attached' : 'Upload Location Photo'}</Text>
            <Text style={st.small}>{photo ? 'Ketuk lagi untuk melepas foto' : 'Helping residents identify gateways/buildings (Max 10MB)'}</Text>
          </View>
        </Pressable>
      </View>

      <Pressable style={[st.submit, (!name.trim() || !reporter.trim()) && { opacity: 0.45 }]} disabled={!name.trim() || !reporter.trim()} onPress={() => setStep('success')}>
        <Feather name="send" size={18} color="#fff" /><Text style={st.submitText}>  Send Safe Location Now</Text>
      </Pressable>
      {!reporter.trim() ? <Text style={st.hintCenter}>Isi nama pelapor (1) dan nama tempat (2) untuk mengirim.</Text> : null}
      <Pressable onPress={() => setStep('error')}><Text style={st.offlineLink}>Simulasikan offline (draft tersimpan)</Text></Pressable>
    </ScrollView>
  );
}

const st = StyleSheet.create({
  page: { flex: 1, backgroundColor: '#EAF3EC' },
  content: { paddingHorizontal: 20, paddingTop: 52, paddingBottom: 36, gap: 16 },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  back: { width: 40, height: 40, borderRadius: 20, backgroundColor: '#fff', borderWidth: 1, borderColor: '#E5E7EB', alignItems: 'center', justifyContent: 'center' },
  headerTitle: { fontFamily: 'PlusJakartaSans', fontSize: 17, fontWeight: '800', color: DARK },
  small: { fontFamily: 'PlusJakartaSans', fontSize: 12.5, color: MUTED, lineHeight: 18 },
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
  input: { backgroundColor: '#fff', borderRadius: 16, paddingHorizontal: 18, height: 58, fontFamily: 'PlusJakartaSans', fontSize: 15, fontWeight: '600', color: DARK },
  map: { height: 220, borderRadius: 18, overflow: 'hidden' },
  mapPin: { position: 'absolute', alignSelf: 'center', top: 88, width: 38, height: 38, borderRadius: 19, backgroundColor: GREEN, borderWidth: 3, borderColor: '#fff', alignItems: 'center', justifyContent: 'center' },
  locCard: { backgroundColor: '#fff', borderRadius: 18, padding: 14, gap: 12 },
  useLoc: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10, backgroundColor: '#E3EDE4', borderRadius: 14, height: 54 },
  useLocText: { fontFamily: 'PlusJakartaSans', fontSize: 15, fontWeight: '700', color: DARK },
  addrRow: { flexDirection: 'row', gap: 14, backgroundColor: '#EAF3EC', borderRadius: 14, padding: 16 },
  addrIcon: { width: 44, height: 44, borderRadius: 22, backgroundColor: GREEN, alignItems: 'center', justifyContent: 'center' },
  addrTitle: { fontFamily: 'PlusJakartaSans', fontSize: 15, fontWeight: '800', color: DARK, lineHeight: 21 },
  coords: { fontFamily: 'IBMPlexSans', fontSize: 12.5, color: DARK, marginTop: 6 },
  facRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  facChip: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: '#D9F2DF', borderRadius: 999, paddingHorizontal: 13, paddingVertical: 8 },
  facChipBtn: { borderWidth: 1.5, borderColor: GREEN, backgroundColor: '#E3EDE4', paddingVertical: 10 },
  facOn: { backgroundColor: '#8FF0B3', borderColor: '#8FF0B3' },
  facChipText: { fontFamily: 'PlusJakartaSans', fontSize: 13, fontWeight: '700', color: DARK },
  upload: { flexDirection: 'row', alignItems: 'center', gap: 16, borderWidth: 1.5, borderStyle: 'dashed', borderColor: '#B9CFC0', borderRadius: 18, padding: 18, backgroundColor: 'rgba(255,255,255,0.5)' },
  uploadIcon: { width: 52, height: 52, borderRadius: 14, backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center' },
  uploadTitle: { fontFamily: 'PlusJakartaSans', fontSize: 16, fontWeight: '800', color: GREEN },
  submit: { backgroundColor: GREEN, borderRadius: 16, height: 60, alignItems: 'center', justifyContent: 'center', shadowColor: GREEN, shadowOpacity: 0.3, shadowRadius: 14, shadowOffset: { width: 0, height: 8 }, elevation: 4 },
  submitText: { fontFamily: 'PlusJakartaSans', fontSize: 16.5, fontWeight: '700', color: '#fff' },
  card: { backgroundColor: '#fff', borderRadius: 22, padding: 20, gap: 14, shadowColor: '#0B3D2C', shadowOpacity: 0.05, shadowRadius: 14, shadowOffset: { width: 0, height: 6 }, elevation: 2 },
  introRow: { flexDirection: 'row', gap: 14, alignItems: 'flex-start' },
  introIcon: { width: 52, height: 52, borderRadius: 26, backgroundColor: '#8FF0B3', alignItems: 'center', justifyContent: 'center' },
  introTitle: { flex: 1, fontFamily: 'PlusJakartaSans', fontSize: 16.5, fontWeight: '800', color: GREEN, lineHeight: 23 },
  body: { fontFamily: 'PlusJakartaSans', fontSize: 14.5, lineHeight: 21, color: '#3D4A42' },
  labelRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  fieldLabel: { flex: 1, fontFamily: 'PlusJakartaSans', fontSize: 15, fontWeight: '700', color: DARK },
  req: { backgroundColor: '#D9F2DF', borderRadius: 999, paddingHorizontal: 11, paddingVertical: 4 },
  reqText: { fontFamily: 'PlusJakartaSans', fontSize: 11, fontWeight: '600', color: GREEN },
  inputRow: { flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: '#EAF3EC', borderWidth: 1, borderColor: '#C9DCCB', borderRadius: 14, paddingHorizontal: 16, height: 58 },
  inputFlex: { flex: 1, fontFamily: 'PlusJakartaSans', fontSize: 14.5, fontWeight: '600', color: DARK },
  validText: { flex: 1, fontFamily: 'PlusJakartaSans', fontSize: 12.5, color: GREEN },
  infoBox: { flexDirection: 'row', gap: 10, backgroundColor: '#EAF3EC', borderWidth: 1, borderColor: '#C9DCCB', borderRadius: 14, padding: 14 },
  infoText: { flex: 1, fontFamily: 'PlusJakartaSans', fontSize: 12.5, lineHeight: 18, color: '#3D4A42' },
  distRow: { flexDirection: 'row', gap: 12 },
  distChip: { flex: 1, backgroundColor: '#EAF3EC', borderWidth: 1.5, borderColor: '#C9DCCB', borderRadius: 14, paddingVertical: 14, alignItems: 'center', gap: 2 },
  distOn: { backgroundColor: '#C9F5D6', borderColor: GREEN },
  distVal: { fontFamily: 'PlusJakartaSans', fontSize: 16, fontWeight: '800', color: DARK },
  kmChip: { backgroundColor: '#DCE9DE', borderRadius: 10, paddingHorizontal: 12, paddingVertical: 6 },
  kmText: { fontFamily: 'PlusJakartaSans', fontSize: 13, fontWeight: '700', color: DARK },
  catBox: { flexDirection: 'row', gap: 12, backgroundColor: '#C9F5D6', borderRadius: 16, padding: 16 },
  catTitle: { fontFamily: 'PlusJakartaSans', fontSize: 15.5, fontWeight: '800', color: GREEN, marginBottom: 4 },
  catBody: { fontFamily: 'PlusJakartaSans', fontSize: 13, lineHeight: 19, color: '#2F5B44' },
  mapBadge: { position: 'absolute', top: 12, left: 12, flexDirection: 'row', alignItems: 'center', gap: 7, backgroundColor: '#fff', borderRadius: 999, paddingHorizontal: 14, paddingVertical: 8 },
  mapDot: { width: 9, height: 9, borderRadius: 5, backgroundColor: GREEN },
  mapBadgeText: { fontFamily: 'PlusJakartaSans', fontSize: 13, fontWeight: '800', color: DARK },
  mapCtl: { position: 'absolute', left: 12, bottom: 12, width: 44, height: 44, borderRadius: 12, backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center' },
  useMine: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10, backgroundColor: GREEN, borderRadius: 14, height: 56 },
  useMineText: { fontFamily: 'PlusJakartaSans', fontSize: 15.5, fontWeight: '700', color: '#fff' },
  lockedBox: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: '#EAF3EC', borderRadius: 16, padding: 16 },
  lockedChip: { backgroundColor: '#8FF0B3', borderRadius: 999, paddingHorizontal: 12, paddingVertical: 6 },
  lockedText: { fontFamily: 'PlusJakartaSans', fontSize: 11.5, fontWeight: '800', color: GREEN },
  divider: { height: 1, backgroundColor: '#E5E7EB' },
  hintCenter: { fontFamily: 'PlusJakartaSans', fontSize: 12.5, color: MUTED, textAlign: 'center' },
  offlineLink: { fontFamily: 'PlusJakartaSans', fontSize: 12.5, fontWeight: '600', color: MUTED, textAlign: 'center', textDecorationLine: 'underline' },
  privacy: { flexDirection: 'row', gap: 12, backgroundColor: 'rgba(255,255,255,0.6)', borderRadius: 16, padding: 16 },
  privacyText: { flex: 1, fontFamily: 'PlusJakartaSans', fontSize: 13, lineHeight: 19, color: '#3D4A42' },
  successBadge: { alignSelf: 'center', width: 150, height: 150, borderRadius: 75, backgroundColor: GREEN, alignItems: 'center', justifyContent: 'center', borderWidth: 3, borderStyle: 'dashed', borderColor: '#2E7D5B', marginTop: 18 },
  successInner: { width: 86, height: 86, borderRadius: 43, backgroundColor: '#8FF0B3', alignItems: 'center', justifyContent: 'center' },
  leafA: { position: 'absolute', top: 6, right: 2, transform: [{ rotate: '35deg' }] },
  leafB: { position: 'absolute', bottom: 6, left: 2, transform: [{ rotate: '-145deg' }] },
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
  valueSm: { fontFamily: 'PlusJakartaSans', fontSize: 15, fontWeight: '600', color: DARK },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  returnBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10, backgroundColor: '#E8EEE9', borderRadius: 999, height: 58 },
  returnText: { fontFamily: 'PlusJakartaSans', fontSize: 15.5, fontWeight: '700', color: DARK },
});
