import React, { useEffect, useRef, useState } from 'react';
import { Animated, Image, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useRouter } from 'expo-router';
import * as Location from 'expo-location';
import { Feather } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useLocale } from '../src/locale';
import InteractiveMap from '../src/InteractiveMap';
import { detectGpsPlace, lastGpsError, loadSavedPlace, savePlace, reverseGeocode, FALLBACK_PLACE, type UserPlace, refreshPlaceName, searchPlaces, type PlaceSuggestion } from '../src/location';

// Irisan 1 — Splash → Onboarding → Intel Risk → Izin GPS → Pilih lokasi.
// Ukuran/warna/font dari struktur node Figma (figma-ref/irisan1-frames.json).
type Step = 'splash' | 'onboarding' | 'intel' | 'permission' | 'current' | 'manual' | 'detail' | 'error';
const GREEN = '#064E3B';
const DARK = '#173B2E';
const MINT = '#E7F3EC';

export default function EntryFlow() {
  const { tr } = useLocale();
  const router = useRouter();
  const [step, setStep] = useState<Step>('splash');
  const [expanded, setExpanded] = useState(false);
  const [coords, setCoords] = useState(() => { const p0 = loadSavedPlace() ?? FALLBACK_PLACE; return `${Math.abs(p0.lat).toFixed(4)}° ${p0.lat < 0 ? 'S' : 'N'}, ${p0.lon.toFixed(4)}° E`; });
  const [place, setPlace] = useState<UserPlace>(() => loadSavedPlace() ?? FALLBACK_PLACE);
  useEffect(() => { refreshPlaceName(place).then(setPlace); }, []);
  const [picked, setPicked] = useState({ lat: place.lat, lon: place.lon });
  const [query, setQuery] = useState('');
  const [suggestions, setSuggestions] = useState<PlaceSuggestion[]>([]);
  const [searching, setSearching] = useState(false);
  useEffect(() => {
    if (query.trim().length < 2) { setSuggestions([]); return; }
    setSearching(true);
    const t = setTimeout(() => { searchPlaces(query).then((r) => { setSuggestions(r); setSearching(false); }); }, 250);
    return () => clearTimeout(t);
  }, [query]);
  const chooseSuggestion = (sg: PlaceSuggestion) => {
    const np: UserPlace = { lat: sg.lat, lon: sg.lon, name: sg.name, region: sg.region, label: `${sg.name}, ${sg.region}`, source: 'manual' };
    setPicked({ lat: sg.lat, lon: sg.lon });
    setCoords(`${Math.abs(sg.lat).toFixed(4)}° ${sg.lat < 0 ? 'S' : 'N'}, ${sg.lon.toFixed(4)}° E`);
    setPlace(np); savePlace(np); setSuggestions([]); setQuery('');
  };
  const fade = useRef(new Animated.Value(0)).current;
  const scale = useRef(new Animated.Value(0.7)).current;

  const pulse = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (step !== 'permission') return;
    pulse.setValue(0);
    const loop = Animated.loop(Animated.timing(pulse, { toValue: 1, duration: 2400, useNativeDriver: true }));
    loop.start();
    return () => loop.stop();
  }, [step, pulse]);

  useEffect(() => {
    if (step !== 'splash') return;
    Animated.sequence([
      Animated.parallel([
        Animated.timing(fade, { toValue: 1, duration: 900, useNativeDriver: true }),
        Animated.timing(scale, { toValue: 1, duration: 900, useNativeDriver: true }),
      ]),
      Animated.delay(900),
    ]).start(() => setStep('onboarding'));
  }, [step, fade, scale]);

  const finish = () => router.replace('/(tabs)/home');
  const [gpsBusy, setGpsBusy] = useState(false);
  const [gpsSecs, setGpsSecs] = useState(0);
  useEffect(() => {
    if (!gpsBusy) { setGpsSecs(0); return; }
    const t = setInterval(() => setGpsSecs((v) => v + 1), 1000);
    return () => clearInterval(t);
  }, [gpsBusy]);
  const useGps = async () => {
    if (gpsBusy) return;
    setGpsBusy(true);
    try {
      const p = await detectGpsPlace();
      if (!p) return setStep('error');
      setPlace(p);
      setPicked({ lat: p.lat, lon: p.lon });
      setCoords(`${Math.abs(p.lat).toFixed(4)}° ${p.lat < 0 ? 'S' : 'N'}, ${p.lon.toFixed(4)}° E`);
      setStep('current');
    } catch { setStep('error'); } finally { setGpsBusy(false); }
  };

  if (step === 'splash') return (
    <LinearGradient colors={['#2D5F46', '#173B2E', '#214D3A']} locations={[0, 0.45, 1]} start={{ x: 1, y: 0 }} end={{ x: 0.2, y: 1 }} style={styles.splash}>
      <Animated.View style={{ opacity: fade, transform: [{ scale }], alignItems: 'center' }}>
        <Image source={require('../assets/logo.png')} style={{ width: 170, height: 160 }} resizeMode="contain" />
        <Text style={styles.splashName}>AlertForest</Text>
        <Text style={styles.splashTag}>Know the Risk. Prepare Early.</Text>
      </Animated.View>
      <Text style={styles.splashIdentity}>Indonesian Forest & Peatland Watch</Text>
    </LinearGradient>
  );

  if (step === 'onboarding') return (
    <View style={styles.page}>
      <View style={styles.brandRow}>
        <Image source={require('../assets/logo.png')} style={{ width: 40, height: 40 }} resizeMode="contain" />
        <View>
          <Text style={styles.brandName}>AlertForest</Text>
          <Text style={styles.brandTag}>Know the Risk. Prepare Early.</Text>
        </View>
      </View>
      <Text style={styles.h1}>{tr('stayAware')}</Text>
      <Text style={styles.body}>{tr('onboardingBody')}</Text>
      <Image source={require('../assets/mascot-onboarding.png')} style={styles.mascot} resizeMode="contain" />
      <Pressable style={styles.primaryBtn} onPress={() => setStep('intel')}>
        <Text style={styles.primaryText}>{tr('getStarted')}</Text>
      </Pressable>
      <View style={styles.noteRow}>
        <Feather name="shield" size={16} color="#4B6358" />
        <Text style={styles.note}>{tr('noAccount')}</Text>
      </View>
    </View>
  );

  if (step === 'intel') return (
    <View style={styles.page}>
      <Text style={[styles.h1, { marginTop: 64 }]}>{tr('intelTitle')}</Text>
      <Text style={styles.body}>{tr('intelBody')}</Text>
      <Image source={require('../assets/mascot-intel.png')} style={styles.mascotIntel} resizeMode="contain" />
      <Pressable style={styles.primaryBtn} onPress={() => setStep('permission')}>
        <Text style={styles.primaryText}>{tr('setMonitoringArea')}</Text>
      </Pressable>
    </View>
  );

  if (step === 'permission') return (
    <View style={[styles.page, { backgroundColor: '#FAF8F2', alignItems: 'center' }]}>
      <Text style={[styles.h1, { fontSize: 28, textAlign: 'center', marginTop: 56 }]}>{tr('monitorRisk')}</Text>
      <Text style={[styles.body, { textAlign: 'center' }]}>{tr('locationBody')}</Text>
      <View style={styles.rings}>
        {[300, 240, 180, 124].map((size, i) => {
          const phase = Animated.modulo(Animated.add(pulse, i * 0.25), 1);
          return (
            <Animated.View key={size} style={[styles.ring, {
              width: size, height: size,
              backgroundColor: ['#F3F6F1', '#EBF1E8', '#E0EADF', '#D4E3D2'][i],
              opacity: phase.interpolate({ inputRange: [0, 0.7, 1], outputRange: [0.25, 1, 0.25] }),
              transform: [{ scale: phase.interpolate({ inputRange: [0, 1], outputRange: [0.92, 1.08] }) }],
            }]} />
          );
        })}
        <View style={styles.pinBadge}><Feather name="map-pin" size={30} color="#FAF8F2" /></View>
      </View>
      <Pressable style={[styles.primaryBtn, { alignSelf: 'stretch', opacity: gpsBusy ? 0.65 : 1 }]} onPress={useGps}>
        <Text style={styles.primaryText}>{gpsBusy ? `Mendeteksi lokasi… ${gpsSecs} dtk` : tr('useCurrentLocation')}</Text>
      </Pressable>
      <Pressable style={styles.secondaryBtn} onPress={() => setStep('manual')}>
        <Text style={styles.secondaryText}>{tr('chooseManually')}</Text>
      </Pressable>
      <View style={styles.noteRow}>
        <Feather name="shield" size={14} color="#5C665F" />
        <Text style={styles.note}>{tr('locationNote')}</Text>
      </View>
    </View>
  );

  if (step === 'error') return (
    <ScrollView style={{ backgroundColor: MINT }} contentContainerStyle={styles.page}>
      <Text style={styles.errorTitle}>ERROR</Text>
      <View style={styles.errorBadge}><Feather name="map-pin" size={42} color="#B3261E" /></View>
      <Text style={styles.errorHead}>GPS Offline</Text>
      <Text style={styles.note}>Location Unavailable</Text>
      <Text style={[styles.body, { textAlign: 'center' }]}>
        We couldn't detect your exact coordinates. Verify device permissions or specify your forest precinct manually.
      </Text>
      {lastGpsError ? <Text style={[styles.bodySmall, { textAlign: 'center', color: '#B3261E', fontWeight: '700' }]}>{lastGpsError}</Text> : null}
      <Text style={[styles.cardTitle, { alignSelf: 'flex-start', marginTop: 12 }]}>Recommended Diagnostics</Text>
      {['Enable Location Services and Precise GPS in System Settings',
        'Allow Alert Forest to access location "While using the app"',
        'Ensure cellular or satellite data connectivity is reachable'].map(t => (
        <View key={t} style={styles.diagRow}><Feather name="check" size={16} color={DARK} /><Text style={styles.bodySmall}>{t}</Text></View>
      ))}
      <Pressable style={[styles.primaryBtn, { alignSelf: 'stretch', marginTop: 16 }]} onPress={useGps}>
        <Text style={styles.primaryText}>{tr('tryAgain')}</Text>
      </Pressable>
      <Pressable style={styles.secondaryBtn} onPress={() => setStep('manual')}>
        <Text style={[styles.secondaryText, { color: GREEN }]}>{tr('chooseManually')}</Text>
      </Pressable>
    </ScrollView>
  );

  if (step === 'manual') return (
    <View style={[styles.page, { backgroundColor: MINT }]}>
      <View style={styles.topRow}>
        <Pressable style={styles.backBtn} onPress={() => setStep('permission')}><Feather name="chevron-left" size={18} color={DARK} /></Pressable>
        <Text style={styles.topTitle}>{tr('chooseLocation')}</Text>
        <View style={{ width: 32 }} />
      </View>
      <View style={styles.searchBar}>
        <Feather name="search" size={16} color={DARK} />
        <TextInput placeholder="Cari desa, kota, atau daerah…" placeholderTextColor="#8A978E"
          style={[styles.searchInput, { flex: 1 }]} value={query} onChangeText={setQuery} returnKeyType="search" />
        {query ? <Pressable onPress={() => setQuery('')}><Feather name="x" size={17} color="#8A978E" /></Pressable> : null}
      </View>
      {query.trim().length >= 2 && !suggestions.length ? (
        <Text style={styles.bodySmall}>{searching ? 'Mencari lokasi…' : 'Tidak ada hasil. Coba nama kota lain, atau ketuk peta.'}</Text>
      ) : null}
      {suggestions.length ? (
        <View style={styles.suggestCard}>
          {suggestions.map((sg, i) => (
            <Pressable key={`${sg.lat}-${sg.lon}-${i}`} style={styles.suggestRow} onPress={() => chooseSuggestion(sg)}>
              <Feather name="map-pin" size={16} color={GREEN} />
              <View style={{ flex: 1 }}>
                <Text style={styles.suggestName}>{sg.name}</Text>
                <Text style={styles.bodySmall}>{sg.region}</Text>
              </View>
            </Pressable>
          ))}
        </View>
      ) : null}
      <View style={styles.mapCard}>
        <InteractiveMap center={picked} zoom={13} mode="2d" userLocation={picked} radiusKm={3}
          markers={[{ id: 'pick', lat: picked.lat, lon: picked.lon, kind: 'pin', color: '#064E3B', label: 'Titik pantau' }]}
          onMapClick={async (lat, lon) => { setPicked({ lat, lon }); setCoords(`${Math.abs(lat).toFixed(4)}° ${lat < 0 ? 'S' : 'N'}, ${lon.toFixed(4)}° E`); const g = await reverseGeocode(lat, lon); const np: UserPlace = { lat, lon, name: g.name, region: g.region, label: `${g.name}, ${g.region}`, source: 'manual' }; setPlace(np); savePlace(np); }}
          style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 }} />
        <View style={styles.mapControls}>
          <View style={styles.mapCtlBtn}><Feather name="crosshair" size={17} color={DARK} /></View>
          <View style={styles.mapCtlBtn}><Feather name="layers" size={17} color={DARK} /></View>
        </View>
        <View style={styles.coordBadge}><Text style={styles.coordText}>{coords}</Text></View>
      </View>
      <Pressable style={[styles.areaCard, expanded && { flexDirection: 'column', alignItems: 'stretch', gap: 12 }]} onPress={() => setExpanded(!expanded)}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          {!expanded ? <Feather name="map-pin" size={20} color={DARK} /> : null}
          <View style={{ flex: 1 }}>
            <Text style={styles.cardTitle}>{place.name}</Text>
            <Text style={styles.bodySmall}>{place.region}</Text>
          </View>
          <Feather name={expanded ? 'chevron-up' : 'chevron-down'} size={18} color={DARK} />
        </View>
        {expanded ? (
          <View style={styles.statRow}>
            <View style={styles.statBox}><Text style={styles.statLabel}>Koordinat</Text><Text style={[styles.statVal, { color: '#C66A32' }]}>{Math.abs(place.lat).toFixed(4)}°, {place.lon.toFixed(4)}°</Text></View>
            <View style={styles.statBox}><Text style={styles.statLabel}>Sumber lokasi</Text><Text style={styles.statVal}>{place.source === 'gps' ? 'GPS perangkat' : place.source === 'manual' ? 'Pilihan manual' : 'Fallback demo'}</Text></View>
          </View>
        ) : null}
      </Pressable>
      <Pressable style={styles.primaryBtn} onPress={async () => {
        const g = place.lat === picked.lat && place.lon === picked.lon ? place : await reverseGeocode(picked.lat, picked.lon).then((r) => ({ lat: picked.lat, lon: picked.lon, name: r.name, region: r.region, label: `${r.name}, ${r.region}`, source: 'manual' as const }));
        const mp: UserPlace = { ...g, source: 'manual' };
        setPlace(mp); savePlace(mp); setStep('detail');
      }}>
        <Text style={styles.primaryText}>{tr('confirmLocation')}</Text>
      </Pressable>
    </View>
  );

  if (step === 'detail') return (
    <ScrollView style={{ backgroundColor: MINT }} contentContainerStyle={styles.page}>
      <View style={styles.topRow}>
        <Pressable style={styles.backBtn} onPress={() => setStep('manual')}><Feather name="chevron-left" size={18} color={DARK} /></Pressable>
        <Text style={styles.topTitle}>{tr('chooseArea')}</Text>
        <View style={{ width: 32 }} />
      </View>
      <Text style={styles.label}>Administrative Region</Text>
      <View style={styles.searchBar}>
        <Feather name="search" size={16} color={DARK} />
        <Text style={styles.searchInput}>{place.label}</Text>
      </View>
      <View style={styles.jurisHead}>
        <Text style={styles.jurisLabel}>JURISDICTION PATH</Text>
        <Text style={[styles.jurisLabel, { color: '#3F7958' }]}>● 3 LEVELS LOCKED</Text>
      </View>
      {[['PROVINCE', place.region, 'map'], ['REGENCY / KABUPATEN', place.name, 'home'], ['DISTRICT / KECAMATAN', place.name, 'map-pin']].map(([k, v, ic]: any) => (
        <View key={k} style={styles.jurisRow}>
          <View style={styles.jurisIcon}><Feather name={ic} size={16} color={DARK} /></View>
          <View style={{ flex: 1 }}><Text style={styles.jurisKey}>{k}</Text><Text style={styles.jurisVal}>{v}</Text></View>
          <Text style={styles.active}>✓ Active</Text>
        </View>
      ))}
      <View style={styles.overviewCard}>
        <Text style={styles.overviewTitle}>{place.name}</Text>
        <Text style={styles.note}>{place.region}</Text>
        <View style={styles.statRow}>
          <View style={styles.statBox}><Text style={styles.statLabel}>Koordinat</Text><Text style={[styles.statVal, { color: '#C66A32' }]}>{Math.abs(place.lat).toFixed(4)}°, {place.lon.toFixed(4)}°</Text></View>
          <View style={styles.statBox}><Text style={styles.statLabel}>Sumber lokasi</Text><Text style={styles.statVal}>{place.source === 'gps' ? 'GPS perangkat' : place.source === 'manual' ? 'Pilihan manual' : 'Fallback demo'}</Text></View>
        </View>
      </View>
      <View style={{ marginTop: 24, gap: 14 }}>
        <Pressable onPress={finish}><Text style={styles.skip}>{tr('skipForNow')}</Text></Pressable>
        <Pressable style={[styles.primaryBtn, { marginTop: 0 }]} onPress={finish}>
          <Text style={styles.primaryText}>{tr('reviewArea')}</Text>
        </Pressable>
      </View>
    </ScrollView>
  );

  // current
  return (
    <View style={[styles.page, { backgroundColor: MINT }]}>
      <View style={[styles.topRow, { marginTop: 40 }]}>
        <Pressable style={styles.backBtn} onPress={() => setStep('permission')}><Feather name="chevron-left" size={18} color={DARK} /></Pressable>
        <Text style={styles.topTitle}>{tr('yourMonitoringLocation')}</Text>
        <View style={{ width: 32 }} />
      </View>
      <View style={[styles.mapCard, { height: 220 }]}>
        <InteractiveMap center={picked} zoom={14} mode="2d" userLocation={picked} radiusKm={1}
          style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 }} />
        <View style={styles.gpsBadge}><Feather name="compass" size={13} color={DARK} /><Text style={styles.gpsText}>GPS READY</Text></View>
      </View>
      <Pressable style={[styles.areaCard, expanded && { flexDirection: 'column', alignItems: 'stretch', gap: 12 }]} onPress={() => setExpanded(!expanded)}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          {!expanded ? <Feather name="map-pin" size={20} color={DARK} /> : null}
          <View style={{ flex: 1 }}>
            <Text style={styles.cardTitle}>{place.name}</Text>
            <Text style={styles.bodySmall}>{place.region}</Text>
          </View>
          <Feather name={expanded ? 'chevron-up' : 'chevron-down'} size={18} color={DARK} />
        </View>
        {expanded ? (
          <View style={styles.statRow}>
            <View style={styles.statBox}><Text style={styles.statLabel}>Koordinat</Text><Text style={[styles.statVal, { color: '#C66A32' }]}>{Math.abs(place.lat).toFixed(4)}°, {place.lon.toFixed(4)}°</Text></View>
            <View style={styles.statBox}><Text style={styles.statLabel}>Sumber lokasi</Text><Text style={styles.statVal}>{place.source === 'gps' ? 'GPS perangkat' : place.source === 'manual' ? 'Pilihan manual' : 'Fallback demo'}</Text></View>
          </View>
        ) : null}
      </Pressable>
      <View style={{ flexDirection: 'row', gap: 10, paddingHorizontal: 4 }}>
        <Feather name="feather" size={18} color={DARK} style={{ marginTop: 2 }} />
        <Text style={[styles.bodySmall, { flex: 1 }]}>Risiko area ini dihitung dari cuaca dan kualitas udara realtime di titik ini.</Text>
      </View>
      <View style={{ marginTop: 'auto', gap: 18 }}>
        <Pressable onPress={finish}><Text style={styles.skip}>{tr('skipForNow')}</Text></Pressable>
        <Pressable style={[styles.primaryBtn, { marginTop: 0, borderRadius: 999 }]} onPress={finish}>
          <Text style={styles.primaryText}>{tr('startMonitoring')}</Text>
        </Pressable>
        <Pressable onPress={() => setStep('manual')}>
          <Text style={[styles.secondaryText, { textAlign: 'center', fontSize: 16 }]}>{tr('changeLocation')}</Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  splash: { flex: 1, backgroundColor: '#0B3D2C', alignItems: 'center', justifyContent: 'center' },
  splashName: { fontFamily: 'Inter', fontSize: 28, fontWeight: '700', color: MINT, marginTop: 8 },
  splashTag: { fontFamily: 'Inter', fontSize: 12, color: MINT, marginTop: 8 },
  splashIdentity: { position: 'absolute', bottom: 46, fontFamily: 'Inter', fontSize: 10, color: MINT, opacity: 0.85 },
  page: { flex: 1, backgroundColor: '#FFFFFF', paddingHorizontal: 28, paddingTop: 52, paddingBottom: 28, gap: 14 },
  brandRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  brandName: { fontFamily: 'Inter', fontSize: 20, fontWeight: '700', color: GREEN },
  brandTag: { fontFamily: 'PlusJakartaSans', fontSize: 11, fontWeight: '500', color: '#4B6358' },
  h1: { fontFamily: 'PlusJakartaSans', fontSize: 34, fontWeight: '800', color: '#10231B', lineHeight: 40 },
  body: { fontFamily: 'PlusJakartaSans', fontSize: 14, fontWeight: '500', color: '#3D5A50', lineHeight: 21 },
  bodySmall: { fontFamily: 'PlusJakartaSans', fontSize: 14, color: DARK },
  mascot: { width: 268, height: 363, alignSelf: 'center' },
  mascotIntel: { width: 310, height: 323, alignSelf: 'center' },
  primaryBtn: { backgroundColor: GREEN, borderRadius: 14, height: 56, alignItems: 'center', justifyContent: 'center', marginTop: 'auto' },
  primaryText: { fontFamily: 'PlusJakartaSans', fontSize: 16, fontWeight: '600', color: '#FFFFFF' },
  secondaryBtn: { backgroundColor: '#F4F3ED', borderRadius: 14, height: 50, alignItems: 'center', justifyContent: 'center', alignSelf: 'stretch' },
  secondaryText: { fontFamily: 'PlusJakartaSans', fontSize: 14, fontWeight: '500', color: DARK },
  noteRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, alignSelf: 'stretch', paddingHorizontal: 12 },
  note: { fontFamily: 'PlusJakartaSans', fontSize: 12, fontWeight: '500', color: '#4B6358', textAlign: 'center', flexShrink: 1 },
  rings: { width: 320, height: 320, alignItems: 'center', justifyContent: 'center', marginVertical: 12 },
  ring: { position: 'absolute', borderRadius: 999 },
  pinBadge: { width: 64, height: 64, borderRadius: 32, backgroundColor: DARK, alignItems: 'center', justifyContent: 'center' },
  topRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  backBtn: { width: 32, height: 32, borderRadius: 16, backgroundColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center' },
  topTitle: { fontFamily: 'PlusJakartaSans', fontSize: 16, fontWeight: '600', color: DARK },
  searchBar: { flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: '#FFFFFF', borderRadius: 12, height: 46, paddingHorizontal: 14 },
  searchInput: { flex: 1, fontFamily: 'PlusJakartaSans', fontSize: 16, color: DARK },
  suggestCard: { backgroundColor: '#FFFFFF', borderRadius: 16, paddingVertical: 6, marginTop: 8 },
  suggestRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, paddingVertical: 11 },
  suggestName: { fontFamily: 'PlusJakartaSans', fontSize: 15, fontWeight: '800', color: DARK },
  quickRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 8 },
  quickChip: { backgroundColor: '#FFFFFF', borderRadius: 999, paddingHorizontal: 14, paddingVertical: 8 },
  quickText: { fontFamily: 'PlusJakartaSans', fontSize: 13, fontWeight: '700', color: GREEN },
  mapCard: { height: 460, borderRadius: 18, overflow: 'hidden', backgroundColor: '#FFFFFF' },
  mapPin: { position: 'absolute', alignSelf: 'center', top: '42%', width: 40, height: 40, borderRadius: 20, backgroundColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center' },
  coordBadge: { position: 'absolute', top: 14, right: 14, backgroundColor: '#FFFFFF', borderRadius: 999, paddingHorizontal: 16, paddingVertical: 7 },
  coordText: { fontFamily: 'IBMPlexSans', fontSize: 16, color: DARK },
  mapControls: { position: 'absolute', top: 14, left: 12, gap: 10 },
  mapCtlBtn: { width: 36, height: 36, borderRadius: 18, backgroundColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center', shadowColor: '#000', shadowOpacity: 0.15, shadowRadius: 4, shadowOffset: { width: 0, height: 2 } },
  gpsBadge: { position: 'absolute', top: 12, right: 12, flexDirection: 'row', gap: 5, alignItems: 'center', backgroundColor: '#FFFFFF', borderRadius: 999, paddingHorizontal: 10, paddingVertical: 6 },
  gpsText: { fontFamily: 'PlusJakartaSans', fontSize: 11, color: DARK },
  areaCard: { flexDirection: 'row', alignItems: 'center', gap: 14, backgroundColor: '#FFFFFF', borderRadius: 16, padding: 16 },
  cardTitle: { fontFamily: 'PlusJakartaSans', fontSize: 16, fontWeight: '600', color: DARK },
  label: { fontFamily: 'PlusJakartaSans', fontSize: 12, fontWeight: '600', color: DARK },
  jurisHead: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 6 },
  jurisLabel: { fontFamily: 'PlusJakartaSans', fontSize: 11, fontWeight: '700', color: '#5C665F' },
  jurisRow: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: '#FFFFFF', borderRadius: 14, padding: 13 },
  jurisIcon: { width: 28, height: 28, borderRadius: 8, backgroundColor: '#E8EEE5', alignItems: 'center', justifyContent: 'center' },
  jurisKey: { fontFamily: 'PlusJakartaSans', fontSize: 10, fontWeight: '600', color: '#5C665F' },
  jurisVal: { fontFamily: 'PlusJakartaSans', fontSize: 12, fontWeight: '700', color: DARK },
  active: { fontFamily: 'PlusJakartaSans', fontSize: 12, fontWeight: '600', color: '#3F7958' },
  overviewCard: { backgroundColor: '#FFFFFF', borderRadius: 16, padding: 16, gap: 8 },
  overviewTitle: { fontFamily: 'PlusJakartaSans', fontSize: 18, fontWeight: '600', color: DARK },
  statRow: { flexDirection: 'row', gap: 10, marginTop: 6 },
  statBox: { flex: 1, backgroundColor: '#FAF8F2', borderRadius: 12, padding: 10, alignItems: 'center', gap: 4 },
  statLabel: { fontFamily: 'PlusJakartaSans', fontSize: 10, color: '#5C665F' },
  statVal: { fontFamily: 'IBMPlexSans', fontSize: 12, fontWeight: '700', color: DARK },
  skip: { fontFamily: 'PlusJakartaSans', fontSize: 12, color: GREEN, textAlign: 'center', paddingVertical: 6 },
  errorTitle: { fontFamily: 'PlusJakartaSans', fontSize: 18, fontWeight: '700', color: '#B3261E', textAlign: 'center' },
  errorBadge: { width: 96, height: 96, borderRadius: 48, backgroundColor: '#F9E2E0', alignItems: 'center', justifyContent: 'center', alignSelf: 'center' },
  errorHead: { fontFamily: 'PlusJakartaSans', fontSize: 18, fontWeight: '700', color: '#14221B', textAlign: 'center' },
  diagRow: { flexDirection: 'row', gap: 10, alignItems: 'flex-start' },
});
