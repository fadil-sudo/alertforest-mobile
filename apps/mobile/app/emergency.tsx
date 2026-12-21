import { useState } from 'react';
import { Image, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { Feather, MaterialCommunityIcons } from '@expo/vector-icons';
import { GREEN, DARK, MUTED } from '../src/ui';

type Phase = 'monitor' | 'alert' | 'evacuation';
const PHASES: { key: Phase; label: string; icon: string; color: string }[] = [
  { key: 'monitor', label: 'Monitor', icon: 'target', color: '#15803D' },
  { key: 'alert', label: 'Alert', icon: 'alert-triangle', color: '#FFB800' },
  { key: 'evacuation', label: 'Evacuation', icon: 'navigation', color: '#C81E1E' },
];
const FORECAST = [
  { time: '10:00', icon: 'cloud', label: 'Medium', sub: 'Now', bg: '#0B3D2C', fg: '#8FF0B3' },
  { time: '15:00', icon: 'alert-triangle', label: 'Critical', sub: 'Wind Turn', bg: '#6E1420', fg: '#FFB3AC' },
  { time: '12:00', icon: 'wind', label: 'Alert', sub: '+15% Smoke', bg: '#5C3D00', fg: '#FFC24D' },
  { time: '18:00', icon: 'moon', label: 'Decrease', sub: 'Dew Rising', bg: '#22332B', fg: '#B9F2C6' },
];
const CHECKS = ['Secure Important Documents', 'Emergency Bag / Go-Bag', 'N95 Respirator Mask'];
const SUPPLIES = [
  { img: require('../assets/kit.jpg'), badge: 'Must', badgeBg: '#0B3D2C', badgeFg: '#fff', title: '72-Hour Emergency Kit', sub: 'Food & First Aid' },
  { img: require('../assets/mask.jpg'), badge: 'Smoke Crisis', badgeBg: '#FBD9D5', badgeFg: '#B3261E', title: 'N95 Carbon Mask', sub: 'PM2.5 Filtration for Forest and Land Fires' },
  { img: require('../assets/flashlight.jpg'), badge: '', badgeBg: '', badgeFg: '', title: 'Emergency Flashlight', sub: 'Reliable lighting during power outages and evacuation' },
  { img: require('../assets/firstaid.jpg'), badge: '', badgeBg: '', badgeFg: '', title: 'First Aid Kit', sub: 'Basic medical supplies for minor injuries and burns' },
];

export default function Emergency() {
  const [phase, setPhase] = useState<Phase>('monitor');
  const [layer, setLayer] = useState<'asap' | 'titik'>('asap');
  const [radius, setRadius] = useState('5 km');
  const [checks, setChecks] = useState<boolean[]>([true, true, true]);
  const [seeAll, setSeeAll] = useState(false);
  const [shared, setShared] = useState(false);
  const done = checks.filter(Boolean).length;
  const readiness = phase === 'evacuation' ? 100 : Math.round((done / CHECKS.length) * 60);

  const HazardBar = () => (
    <View style={{ gap: 8 }}>
      <View style={st.rowBetween}>
        <Text style={st.smallBold}>Regional Hazard Level</Text>
        <Text style={st.smallBold}>Your readiness: {readiness}%</Text>
      </View>
      <View style={st.hazardRow}>
        <View style={[st.hazardSeg, phase === 'monitor' && { backgroundColor: '#15803D' }]} />
        <View style={[st.hazardSeg, phase === 'alert' && { backgroundColor: '#FFB800' }]} />
        <View style={[st.hazardSeg, phase === 'evacuation' && { backgroundColor: '#E52421' }]} />
      </View>
      <View style={st.hazardRow}>
        <Text style={st.hazardLabel}>Low</Text><Text style={st.hazardLabel}>Alert</Text><Text style={st.hazardLabel}>Evacuation</Text>
      </View>
    </View>
  );

  return (
    <ScrollView style={st.page} contentContainerStyle={st.content}>
      <View style={st.titleRow}>
        <Pressable onPress={() => router.back()}><Feather name="arrow-left" size={24} color={GREEN} /></Pressable>
        <Text style={st.h1}>Quick Action Guide</Text>
      </View>
      <Text style={st.subtitle}>Instructions are automatically adjusted for your current hazard zone.</Text>

      <View style={st.phaseBar}>
        {PHASES.map(p => (
          <Pressable key={p.key} style={[st.phaseBtn, phase === p.key && { backgroundColor: p.color }]} onPress={() => setPhase(p.key)}>
            <Feather name={p.icon as any} size={17} color={phase === p.key ? '#fff' : '#3D4A42'} />
            <Text style={[st.phaseText, phase === p.key && { color: '#fff' }]}>{p.label}</Text>
          </Pressable>
        ))}
      </View>

      {phase === 'monitor' && (
        <>
          <View style={st.card}>
            <View style={st.row}><View style={st.iconSoft}><Feather name="target" size={19} color={GREEN} /></View>
              <Text style={st.cardTitle}>Smoke Radar</Text></View>
            <View style={st.map}>
              <Image source={require('../assets/radar-map.jpg')} style={{ width: '100%', height: '100%' }} resizeMode="cover" />
              <View style={st.layerToggle}>
                <Pressable style={[st.layerBtn, layer === 'asap' && st.layerOn]} onPress={() => setLayer('asap')}>
                  <Text style={[st.layerText, layer === 'asap' && { color: '#fff' }]}>Asap</Text></Pressable>
                <Pressable style={[st.layerBtn, layer === 'titik' && st.layerOn]} onPress={() => setLayer('titik')}>
                  <Text style={[st.layerText, layer === 'titik' && { color: '#fff' }]}>Titik Api</Text></Pressable>
              </View>
              <View style={st.radiusToggle}>
                {['5 km', '10 km', '25 km'].map(r => (
                  <Pressable key={r} style={[st.radiusBtn, radius === r && st.radiusOn]} onPress={() => setRadius(r)}>
                    <Text style={[st.layerText, radius === r && { color: GREEN, fontWeight: '800' }]}>{r}</Text></Pressable>
                ))}
              </View>
            </View>
            <Text style={st.controlled}>CONTROLLED</Text>
            <View style={st.infoBox}>
              <MaterialCommunityIcons name="check-decagram" size={22} color={GREEN} />
              <Text style={st.infoText}><Text style={{ fontWeight: '800' }}>3 Hotspots within an 8 km radius</Text>{String.fromCharCode(10)}• Monitored by Manggala Agni Operational Area (Daops)</Text>
            </View>
          </View>

          <Text style={st.h2}>Environmental Telemetry</Text>
          <View style={st.card}>
            <View style={st.teleRow}>
              <View style={st.iconSoft}><MaterialCommunityIcons name="waves" size={22} color={GREEN} /></View>
              <View style={{ flex: 1 }}><Text style={st.teleVal}>12 km/h</Text>
                <Text style={st.body}>The wind is blowing away from densely populated residential areas</Text></View>
              <Text style={st.teleSide}>Southwest</Text>
            </View>
          </View>
          <View style={st.card}>
            <View style={st.teleRow}>
              <View style={st.iconSoft}><MaterialCommunityIcons name="fire-alert" size={22} color="#C81E1E" /></View>
              <View style={{ flex: 1 }}><Text style={st.teleVal}>4.8 km</Text>
                <Text style={st.body}>TERRA/AQUA satellites • Fire is not spreading westward</Text></View>
              <Text style={st.teleSide}>Status{String.fromCharCode(10)}Stable</Text>
            </View>
          </View>

          <View style={st.forecastRow}>
            {FORECAST.map(f => (
              <View key={f.time} style={[st.forecast, { backgroundColor: f.bg }]}>
                <Text style={[st.forecastTime, { color: f.fg }]}>{f.time}</Text>
                <Feather name={f.icon as any} size={22} color={f.fg} />
                <Text style={st.forecastLabel}>{f.label}</Text>
                <Text style={[st.forecastSub, { color: f.fg }]}>{f.sub}</Text>
              </View>
            ))}
          </View>

          <Text style={st.h2}>Officer-Verified Report</Text>
          <View style={st.card}>
            <View style={st.row}><View style={st.iconSoft}><Feather name="shield" size={18} color={GREEN} /></View>
              <View><Text style={st.cardTitle}>Manggala Agni Ketapang</Text>
                <Text style={st.small}>15 minutes ago • Ground Patrol Team 2</Text></View></View>
            <Text style={st.body}>The team is currently engaged in extinguishing and cooling down embers in Sei Putri Village (3.2 km to the west). A 60 cm-deep peat layer has been wetted using a floating pump system. The situation is under control, with no spreading smoke.</Text>
            <View style={st.photoWrap}>
              <Image source={require('../assets/officer.jpg')} style={{ width: '100%', height: '100%' }} resizeMode="cover" />
              <View style={st.photoBadge}><Feather name="camera" size={13} color="#fff" />
                <Text style={st.photoBadgeText}>BPBD Field Documentation #KTG-881</Text></View>
            </View>
          </View>
          <Pressable style={st.primary} onPress={() => router.push('/(tabs)/learn' as any)}>
            <Text style={st.primaryText}>See All the Education</Text></Pressable>
        </>
      )}

      {phase === 'alert' && (
        <>
          <View style={st.card}>
            <View style={st.highRiskHead}>
              <View style={st.highRiskPill}><MaterialCommunityIcons name="fire" size={14} color="#C81E1E" />
                <Text style={st.highRiskText}>HIGH RISK</Text></View>
            </View>
            <View style={st.nearestBox}>
              <View style={st.iconSoft}><Feather name="map-pin" size={20} color="#C81E1E" /></View>
              <View><Text style={st.label}>NEAREST FIRE SOURCE</Text><Text style={st.nearestVal}>4.8 km</Text></View>
            </View>
            <HazardBar />
          </View>

          <View style={st.rowBetween}>
            <View style={st.row}><Feather name="check-square" size={19} color={GREEN} />
              <Text style={st.sectionTitle}>Priority Preparedness Measures</Text></View>
            <View style={st.donePill}><Text style={st.donePillText}>{done} of {CHECKS.length} Completed</Text></View>
          </View>
          <View style={st.progressTrack}><View style={[st.progressFill, { width: `${(done / CHECKS.length) * 100}%` }]} /></View>
          {CHECKS.map((c, i) => (
            <Pressable key={c} style={st.checkCard} onPress={() => setChecks(prev => prev.map((v, j) => (j === i ? !v : v)))}>
              <View style={[st.checkBox, checks[i] && st.checkBoxOn]}>
                {checks[i] ? <Feather name="check" size={18} color="#fff" /> : null}</View>
              <Text style={[st.checkText, !checks[i] && { color: MUTED }]}>{c}</Text>
            </Pressable>
          ))}

          <View style={st.rowBetween}>
            <Text style={st.sectionTitle}>Recommended Emergency Supplies</Text>
            <Pressable style={st.row} onPress={() => setSeeAll(!seeAll)}>
              <Text style={st.seeAll}>{seeAll ? 'Show less' : 'See all'}</Text>
              <Feather name={seeAll ? 'arrow-up' : 'arrow-right'} size={17} color={DARK} /></Pressable>
          </View>
          <View style={st.supplyGrid}>
            {(seeAll ? SUPPLIES : SUPPLIES.slice(0, 2)).map(su => (
              <View key={su.title} style={st.supplyCard}>
                <View style={st.supplyImgWrap}>
                  <Image source={su.img} style={{ width: '100%', height: '100%' }} resizeMode="cover" />
                  {su.badge ? <View style={[st.supplyBadge, { backgroundColor: su.badgeBg }]}>
                    <Text style={[st.supplyBadgeText, { color: su.badgeFg }]}>{su.badge}</Text></View> : null}
                </View>
                <Text style={st.supplyTitle}>{su.title}</Text>
                <Text style={st.small}>{su.sub}</Text>
              </View>
            ))}
          </View>
          <View style={[st.row, { justifyContent: 'center' }]}>
            <Feather name="shield" size={15} color={GREEN} />
            <Text style={st.smallBold}>SiPongi & BNPB's InaRISK Integrated System</Text>
          </View>
        </>
      )}

      {phase === 'evacuation' && (
        <>
          <View style={st.row}>
            <View style={st.evacIcon}><Feather name="power" size={18} color="#fff" /></View>
            <Text style={st.h2}>Emergency Evacuation Guide</Text>
          </View>
          <View style={[st.card, st.warnCard]}>
            <View style={st.rowBetween}>
              <View style={st.row}><MaterialCommunityIcons name="fire" size={17} color="#C81E1E" />
                <Text style={st.warnHead}>OFFICIAL WARNING FROM BPBD KETAPANG</Text></View>
              <View style={st.redZone}><Text style={st.redZoneText}>RED ZONE</Text></View>
            </View>
            <Text style={st.warnTitle}>Evacuation Zone Phase 1: Pelang Village & Surrounding Areas</Text>
            <View style={st.windowBox}>
              <View style={st.iconSoft}><Feather name="clock" size={19} color="#C81E1E" /></View>
              <View><Text style={st.label}>OPTIMAL EVACUATION WINDOW</Text>
                <Text style={st.windowVal}>{'< 45 Minutes Before the Wind Turns'}</Text></View>
            </View>
          </View>
          <HazardBar />

          <View style={st.row}><Feather name="git-branch" size={19} color={GREEN} />
            <Text style={st.h2}>Smart Route Free from Thick Smoke</Text></View>
          <View style={st.card}>
            <View style={st.map}>
              <Image source={require('../assets/evac-map.jpg')} style={{ width: '100%', height: '100%' }} resizeMode="cover" />
              <View style={st.observed}><View style={st.obsDot} /><Text style={st.observedText}>3 Points Observed</Text></View>
            </View>
            <View style={st.routeBox}>
              <View style={st.rowBetween}>
                <View style={st.row}><Feather name="crosshair" size={16} color="#8FF0B3" />
                  <Text style={st.routeStart}>Jl. Pelang, Sei Putri (Your Point)</Text></View>
                <Text style={st.routeStartTag}>Start</Text>
              </View>
              <View style={st.routeLine} />
              <View style={st.rowBetween}>
                <View style={st.row}><Feather name="shield" size={16} color="#8FF0B3" />
                  <Text style={st.routeDest}>GOR Serbaguna Bukit Batu</Text></View>
                <Text style={st.routeDist}>0.8 km</Text>
              </View>
            </View>
            <View style={st.transportRow}>
              <View style={st.transport}>
                <View style={st.row}><MaterialCommunityIcons name="motorbike" size={18} color={GREEN} />
                  <Text style={st.transportLabel}>Motorcycle / Car</Text></View>
                <Text style={st.transportVal}>~4 Minute</Text>
                <Text style={st.small}>Via Jl. Merak (Safe)</Text>
              </View>
              <View style={st.transport}>
                <View style={st.row}><MaterialCommunityIcons name="bus" size={18} color={GREEN} />
                  <Text style={st.transportLabel}>BPBD Volunteer Truck</Text></View>
                <Text style={[st.transportVal, { color: GREEN }]}>RW 04 Alert Unit</Text>
                <Text style={st.small}>Pickups every 15 minutes</Text>
              </View>
            </View>
            <Pressable style={st.primary} onPress={() => router.push('/evacuation' as any)}>
              <Feather name="navigation" size={18} color="#8FF0B3" />
              <Text style={st.primaryText}>  Show Evacuation Route</Text></Pressable>
            <Pressable style={st.secondary} onPress={() => setShared(true)}>
              <Feather name={shared ? 'check' : 'share-2'} size={17} color={DARK} />
              <Text style={st.secondaryText}>  {shared ? 'Route Location Shared' : 'Share Route Location with Family'}</Text></Pressable>
          </View>

          <View style={st.rowBetween}>
            <View style={st.row}><Feather name="home" size={19} color={GREEN} />
              <Text style={st.h2}>Shelters & Evacuation Posts</Text></View>
            <Text style={[st.smallBold, { color: GREEN }]}>2 Active Locations</Text>
          </View>
          <View style={[st.card, st.shelterMain]}>
            <View style={st.rowBetween}>
              <Text style={st.shelterName}>GOR Patih Bangi - Posko Induk</Text>
              <View style={st.distChip}><Text style={st.distChipText}>3.4 km</Text></View>
              <View><Text style={[st.capacity, { color: GREEN }]}>420/600</Text>
                <Text style={st.small}>Capacity of the Soul</Text></View>
            </View>
            <Text style={st.body}>Jl. Sisingamangaraja, Mulia Baru, Delta Pawan</Text>
            <View style={st.progressTrack}><View style={[st.progressFill, { width: '70%' }]} /></View>
            <View style={st.facRow}>
              {['Infant & Elderly Room', 'N95 Mask Stock', 'Tagana Public Kitchen', 'Medication'].map(f => (
                <View key={f} style={st.facChip}><Text style={st.facChipText}>{f}</Text></View>
              ))}
            </View>
            <Pressable style={[st.primary, { alignSelf: 'center', paddingHorizontal: 34 }]} onPress={() => router.push('/evacuation' as any)}>
              <Feather name="navigation" size={16} color="#fff" /><Text style={st.primaryText}>  Get Directions</Text></Pressable>
          </View>
          <View style={st.card}>
            <View style={st.row}>
              <View style={st.backupChip}><Text style={st.backupText}>Backup Alternative</Text></View>
              <View style={st.distChip}><Text style={st.distChipText}>5.1 km</Text></View>
              <View style={{ marginLeft: 'auto' }}><Text style={st.capacity}>180/300</Text>
                <Text style={st.small}>Capacity of the Soul</Text></View>
            </View>
            <Text style={st.shelterName}>Aula Kantor Camat Matan Hilir Selatan</Text>
            <Text style={st.body}>Pesaguan Kiri, Matan Hilir Selatan</Text>
            <View style={st.facRow}>
              {['Clean Water Tank', 'Healthcare Workers'].map(f => (
                <View key={f} style={st.facChip}><Text style={st.facChipText}>{f}</Text></View>
              ))}
            </View>
            <Pressable style={st.secondary} onPress={() => router.push('/evacuation' as any)}>
              <Feather name="navigation" size={16} color={DARK} />
              <Text style={st.secondaryText}>  Direct to an Alternative Route</Text></Pressable>
          </View>
        </>
      )}
    </ScrollView>
  );
}

const st = StyleSheet.create({
  page: { flex: 1, backgroundColor: '#EAF3EC' },
  content: { paddingHorizontal: 20, paddingTop: 52, paddingBottom: 40, gap: 16 },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  h1: { fontFamily: 'PlusJakartaSans', fontSize: 27, fontWeight: '800', color: '#0B3D2C' },
  h2: { fontFamily: 'PlusJakartaSans', fontSize: 19, fontWeight: '800', color: '#0B3D2C' },
  subtitle: { fontFamily: 'PlusJakartaSans', fontSize: 13, color: '#3D4A42', marginLeft: 38, marginTop: -8 },
  phaseBar: { flexDirection: 'row', backgroundColor: '#fff', borderRadius: 16, padding: 6, gap: 6, shadowColor: '#0B3D2C', shadowOpacity: 0.06, shadowRadius: 12, shadowOffset: { width: 0, height: 5 }, elevation: 2 },
  phaseBtn: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 7, borderRadius: 12, paddingVertical: 13 },
  phaseText: { fontFamily: 'PlusJakartaSans', fontSize: 14, fontWeight: '700', color: '#3D4A42' },
  card: { backgroundColor: '#fff', borderRadius: 22, padding: 20, gap: 14, shadowColor: '#0B3D2C', shadowOpacity: 0.05, shadowRadius: 14, shadowOffset: { width: 0, height: 6 }, elevation: 2 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  rowBetween: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  iconSoft: { width: 44, height: 44, borderRadius: 14, backgroundColor: '#EAF3EC', alignItems: 'center', justifyContent: 'center' },
  cardTitle: { fontFamily: 'PlusJakartaSans', fontSize: 17, fontWeight: '800', color: '#0B3D2C' },
  body: { fontFamily: 'PlusJakartaSans', fontSize: 14, lineHeight: 20, color: '#3D4A42' },
  small: { fontFamily: 'PlusJakartaSans', fontSize: 12.5, color: MUTED, lineHeight: 17 },
  smallBold: { fontFamily: 'PlusJakartaSans', fontSize: 12.5, fontWeight: '700', color: DARK },
  label: { fontFamily: 'PlusJakartaSans', fontSize: 11, fontWeight: '700', letterSpacing: 0.7, color: MUTED },
  map: { height: 230, borderRadius: 16, overflow: 'hidden' },
  layerToggle: { position: 'absolute', left: 12, bottom: 12, flexDirection: 'row', backgroundColor: '#fff', borderRadius: 12, padding: 4, gap: 4 },
  layerBtn: { borderRadius: 9, paddingHorizontal: 14, paddingVertical: 8 },
  layerOn: { backgroundColor: '#0B3D2C' },
  layerText: { fontFamily: 'PlusJakartaSans', fontSize: 12.5, fontWeight: '700', color: DARK },
  radiusToggle: { position: 'absolute', right: 12, bottom: 12, flexDirection: 'row', backgroundColor: '#fff', borderRadius: 12, padding: 4, gap: 4 },
  radiusBtn: { borderRadius: 9, paddingHorizontal: 12, paddingVertical: 8 },
  radiusOn: { backgroundColor: '#8FF0B3' },
  controlled: { fontFamily: 'PlusJakartaSans', fontSize: 11.5, fontWeight: '800', letterSpacing: 1.2, color: GREEN },
  infoBox: { flexDirection: 'row', gap: 12, backgroundColor: '#EAF3EC', borderRadius: 14, padding: 14 },
  infoText: { flex: 1, fontFamily: 'PlusJakartaSans', fontSize: 13, lineHeight: 19, color: DARK },
  teleRow: { flexDirection: 'row', gap: 14, alignItems: 'flex-start' },
  teleVal: { fontFamily: 'PlusJakartaSans', fontSize: 17, fontWeight: '800', color: DARK, marginBottom: 3 },
  teleSide: { fontFamily: 'PlusJakartaSans', fontSize: 12.5, fontWeight: '700', color: GREEN, textAlign: 'right' },
  forecastRow: { flexDirection: 'row', gap: 12 },
  forecast: { flex: 1, borderRadius: 18, paddingVertical: 16, paddingHorizontal: 8, alignItems: 'center', gap: 7 },
  forecastTime: { fontFamily: 'PlusJakartaSans', fontSize: 12.5, fontWeight: '800' },
  forecastLabel: { fontFamily: 'PlusJakartaSans', fontSize: 13.5, fontWeight: '800', color: '#fff' },
  forecastSub: { fontFamily: 'PlusJakartaSans', fontSize: 11.5, fontWeight: '600', textAlign: 'center' },
  photoWrap: { height: 190, borderRadius: 16, overflow: 'hidden' },
  photoBadge: { position: 'absolute', left: 12, bottom: 12, flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: 'rgba(11,61,44,0.85)', borderRadius: 999, paddingHorizontal: 12, paddingVertical: 6 },
  photoBadgeText: { fontFamily: 'PlusJakartaSans', fontSize: 11.5, fontWeight: '700', color: '#fff' },
  primary: { backgroundColor: GREEN, borderRadius: 16, height: 56, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', shadowColor: GREEN, shadowOpacity: 0.28, shadowRadius: 14, shadowOffset: { width: 0, height: 8 }, elevation: 4 },
  primaryText: { fontFamily: 'PlusJakartaSans', fontSize: 15.5, fontWeight: '700', color: '#fff' },
  secondary: { backgroundColor: '#E3EDE4', borderRadius: 16, height: 54, flexDirection: 'row', alignItems: 'center', justifyContent: 'center' },
  secondaryText: { fontFamily: 'PlusJakartaSans', fontSize: 14.5, fontWeight: '700', color: DARK },
  highRiskHead: { backgroundColor: '#0B3D2C', marginHorizontal: -20, marginTop: -20, paddingHorizontal: 20, paddingVertical: 14, borderTopLeftRadius: 22, borderTopRightRadius: 22 },
  highRiskPill: { alignSelf: 'flex-start', flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: '#fff', borderRadius: 999, paddingHorizontal: 13, paddingVertical: 6 },
  highRiskText: { fontFamily: 'PlusJakartaSans', fontSize: 12.5, fontWeight: '800', color: '#C81E1E' },
  nearestBox: { flexDirection: 'row', alignItems: 'center', gap: 14, backgroundColor: '#EAF3EC', borderRadius: 16, padding: 16 },
  nearestVal: { fontFamily: 'PlusJakartaSans', fontSize: 21, fontWeight: '800', color: '#0B3D2C' },
  hazardRow: { flexDirection: 'row', gap: 8 },
  hazardSeg: { flex: 1, height: 10, borderRadius: 5, backgroundColor: '#DCE9DE' },
  hazardLabel: { flex: 1, textAlign: 'center', fontFamily: 'PlusJakartaSans', fontSize: 12, color: MUTED },
  sectionTitle: { fontFamily: 'PlusJakartaSans', fontSize: 15, fontWeight: '800', color: '#0B3D2C' },
  donePill: { backgroundColor: '#8FF0B3', borderRadius: 999, paddingHorizontal: 12, paddingVertical: 5 },
  donePillText: { fontFamily: 'PlusJakartaSans', fontSize: 11.5, fontWeight: '800', color: GREEN },
  progressTrack: { height: 8, borderRadius: 4, backgroundColor: '#DCE9DE', overflow: 'hidden' },
  progressFill: { height: '100%', borderRadius: 4, backgroundColor: GREEN },
  checkCard: { flexDirection: 'row', alignItems: 'center', gap: 16, backgroundColor: '#fff', borderRadius: 18, padding: 18, shadowColor: '#0B3D2C', shadowOpacity: 0.05, shadowRadius: 12, shadowOffset: { width: 0, height: 5 }, elevation: 2 },
  checkBox: { width: 38, height: 38, borderRadius: 12, backgroundColor: '#E3EDE4', alignItems: 'center', justifyContent: 'center' },
  checkBoxOn: { backgroundColor: GREEN },
  checkText: { fontFamily: 'PlusJakartaSans', fontSize: 15, fontWeight: '700', color: '#0B3D2C' },
  seeAll: { fontFamily: 'PlusJakartaSans', fontSize: 13.5, fontWeight: '700', color: DARK },
  supplyGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 14 },
  supplyCard: { width: '47.5%', backgroundColor: '#fff', borderRadius: 20, padding: 14, gap: 7, shadowColor: '#0B3D2C', shadowOpacity: 0.05, shadowRadius: 12, shadowOffset: { width: 0, height: 5 }, elevation: 2 },
  supplyImgWrap: { height: 110, borderRadius: 14, overflow: 'hidden' },
  supplyBadge: { position: 'absolute', right: 8, bottom: 8, borderRadius: 8, paddingHorizontal: 9, paddingVertical: 4 },
  supplyBadgeText: { fontFamily: 'PlusJakartaSans', fontSize: 11, fontWeight: '800' },
  supplyTitle: { fontFamily: 'PlusJakartaSans', fontSize: 15, fontWeight: '800', color: '#0B3D2C' },
  evacIcon: { width: 36, height: 36, borderRadius: 10, backgroundColor: '#C81E1E', alignItems: 'center', justifyContent: 'center' },
  warnCard: { borderLeftWidth: 6, borderLeftColor: '#C81E1E' },
  warnHead: { fontFamily: 'PlusJakartaSans', fontSize: 12.5, fontWeight: '800', color: '#C81E1E', maxWidth: 210 },
  redZone: { backgroundColor: '#FBD9D5', borderRadius: 999, paddingHorizontal: 11, paddingVertical: 5 },
  redZoneText: { fontFamily: 'PlusJakartaSans', fontSize: 10.5, fontWeight: '800', color: '#C81E1E' },
  warnTitle: { fontFamily: 'PlusJakartaSans', fontSize: 19, fontWeight: '800', color: '#0B3D2C', lineHeight: 26 },
  windowBox: { flexDirection: 'row', alignItems: 'center', gap: 14, backgroundColor: '#EAF3EC', borderRadius: 16, padding: 16 },
  windowVal: { fontFamily: 'PlusJakartaSans', fontSize: 15.5, fontWeight: '800', color: '#C81E1E' },
  observed: { position: 'absolute', right: 12, bottom: 12, flexDirection: 'row', alignItems: 'center', gap: 7, backgroundColor: '#fff', borderRadius: 999, paddingHorizontal: 13, paddingVertical: 7 },
  obsDot: { width: 9, height: 9, borderRadius: 5, backgroundColor: '#C81E1E' },
  observedText: { fontFamily: 'PlusJakartaSans', fontSize: 12, fontWeight: '800', color: DARK },
  routeBox: { backgroundColor: '#0B3D2C', borderRadius: 18, padding: 18, gap: 12 },
  routeStart: { fontFamily: 'PlusJakartaSans', fontSize: 13.5, fontWeight: '600', color: '#D9F2DF' },
  routeStartTag: { fontFamily: 'PlusJakartaSans', fontSize: 12, fontWeight: '700', color: '#8FF0B3' },
  routeLine: { height: 1, backgroundColor: 'rgba(143,240,179,0.35)' },
  routeDest: { fontFamily: 'PlusJakartaSans', fontSize: 15.5, fontWeight: '800', color: '#fff' },
  routeDist: { fontFamily: 'PlusJakartaSans', fontSize: 17, fontWeight: '800', color: '#8FF0B3' },
  transportRow: { flexDirection: 'row', gap: 12 },
  transport: { flex: 1, backgroundColor: '#EAF3EC', borderRadius: 16, padding: 16, gap: 5 },
  transportLabel: { fontFamily: 'PlusJakartaSans', fontSize: 12, fontWeight: '700', color: GREEN },
  transportVal: { fontFamily: 'PlusJakartaSans', fontSize: 17, fontWeight: '800', color: DARK },
  shelterMain: { borderWidth: 2, borderColor: GREEN },
  shelterName: { flex: 1, fontFamily: 'PlusJakartaSans', fontSize: 16.5, fontWeight: '800', color: '#0B3D2C', lineHeight: 22 },
  distChip: { backgroundColor: '#E3EDE4', borderRadius: 999, paddingHorizontal: 10, paddingVertical: 4 },
  distChipText: { fontFamily: 'PlusJakartaSans', fontSize: 11.5, fontWeight: '700', color: DARK },
  capacity: { fontFamily: 'PlusJakartaSans', fontSize: 17, fontWeight: '800', color: DARK, textAlign: 'right' },
  facRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 9 },
  facChip: { backgroundColor: '#EAF3EC', borderRadius: 999, paddingHorizontal: 12, paddingVertical: 7 },
  facChipText: { fontFamily: 'PlusJakartaSans', fontSize: 12, fontWeight: '600', color: DARK },
  backupChip: { backgroundColor: '#E3EDE4', borderRadius: 999, paddingHorizontal: 11, paddingVertical: 5 },
  backupText: { fontFamily: 'PlusJakartaSans', fontSize: 11.5, fontWeight: '700', color: DARK },
});
