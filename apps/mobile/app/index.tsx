// Onboarding elegan: splash logo, kenalan Rimba semi-3D besar tengah
// (progres atas, judul tengah, manfaat ringkas, Mulai bawah), lokasi radar.
// Bahasa Indonesia awam. GPS hanya dari tombol.
import React, { useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, Animated, Easing, Image, PanResponder, Pressable, ScrollView, StyleSheet, Text, TextInput, View, useWindowDimensions } from 'react-native';
import { useRouter } from 'expo-router';
import { Feather, MaterialCommunityIcons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { C, F, FadeIn, BigBtn, st } from '../src/elegan';
import InteractiveMap from '../src/InteractiveMap';
import { detectGpsPlace, lastGpsError, loadSavedPlace, savePlace, reverseGeocode, FALLBACK_PLACE, type UserPlace, refreshPlaceName, searchPlaces, type PlaceSuggestion } from '../src/location';

type Step = 'splash' | 'onboarding' | 'permission' | 'current' | 'manual' | 'error';

function Hero({ pill, title, sub }: { pill: string; title: string; sub: string }) {
  return (
    <LinearGradient colors={['#064E3B', '#15803D', '#BFE3CD', '#F6F3EA'] as any}
      locations={[0, 0.55, 0.85, 1]} start={{ x: 0, y: 0 }} end={{ x: 0.4, y: 1 }} style={s.hero}>
      <View style={s.pill}><Feather name="map-pin" size={14} color={C.green} /><Text style={s.pillText}>{pill}</Text></View>
      <Text style={s.headline}>{title}</Text>
      <View style={s.subPill}><Text style={s.sub}>{sub}</Text></View>
      <View pointerEvents="none" style={{ position: 'absolute', left: -24, top: -24, opacity: 0.12 }}>
        <MaterialCommunityIcons name="leaf" size={150} color="#FFFFFF" />
      </View>
    </LinearGradient>
  );
}


function RadarPulse() {
  const pulses = useRef([new Animated.Value(0), new Animated.Value(0), new Animated.Value(0)]).current;
  useEffect(() => {
    const anims = pulses.map((v, i) =>
      Animated.loop(
        Animated.sequence([
          Animated.delay(i * 700),
          Animated.timing(v, { toValue: 1, duration: 2100, useNativeDriver: true }),
          Animated.timing(v, { toValue: 0, duration: 0, useNativeDriver: true }),
        ]),
      ),
    );
    anims.forEach((a) => a.start());
    return () => anims.forEach((a) => a.stop());
  }, [pulses]);
  return (
    <View style={s.radar} accessibilityLabel="Ilustrasi pemantauan lokasi">
      {pulses.map((v, i) => (
        <Animated.View key={i} pointerEvents="none" style={[s.pulse, {
          opacity: v.interpolate({ inputRange: [0, 0.15, 1], outputRange: [0, 0.45, 0] }),
          transform: [{ scale: v.interpolate({ inputRange: [0, 1], outputRange: [0.35, 1] }) }],
        }]} />
      ))}
      <View style={s.radarPin}>
        <Feather name="map-pin" size={30} color="#FFFFFF" />
      </View>
    </View>
  );
}

export default function EntryFlow() {
  const router = useRouter();
  const [step, setStep] = useState<Step>('splash');
  const [place, setPlace] = useState<UserPlace>(() => loadSavedPlace() ?? FALLBACK_PLACE);
  useEffect(() => { refreshPlaceName(place).then(setPlace); }, []);
  const [picked, setPicked] = useState({ lat: place.lat, lon: place.lon });
  const [query, setQuery] = useState('');
  const [suggestions, setSuggestions] = useState<PlaceSuggestion[]>([]);
  const [searching, setSearching] = useState(false);
  const [gpsBusy, setGpsBusy] = useState(false);
  const [gpsSecs, setGpsSecs] = useState(0);
  const fade = useRef(new Animated.Value(0)).current;
  const scale = useRef(new Animated.Value(0.9)).current;
  const nameIn = useRef(new Animated.Value(0)).current;
  const tagIn = useRef(new Animated.Value(0)).current;
  const sway = useRef(new Animated.Value(0)).current;
  const dragY = useRef(new Animated.Value(0)).current;
  const press = useRef(new Animated.Value(1)).current;
  const splashDone = useRef(false);
  const { height: winH } = useWindowDimensions();

  useEffect(() => {
    if (query.trim().length < 2) { setSuggestions([]); return; }
    setSearching(true);
    const t = setTimeout(() => { searchPlaces(query).then((r) => { setSuggestions(r); setSearching(false); }); }, 250);
    return () => clearTimeout(t);
  }, [query]);

  // Keluar dari splash: panel krem naik menutup layar, lalu onboarding
  // (yang latarnya krem/mint) muncul dari balik panel yang sama.
  const leaveSplash = useRef(() => {});
  leaveSplash.current = () => {
    if (splashDone.current) return;
    splashDone.current = true;
    Animated.timing(dragY, {
      toValue: -(winH - 118), duration: 460, easing: Easing.out(Easing.cubic), useNativeDriver: true,
    }).start(({ finished }) => { if (finished) setStep('onboarding'); });
  };

  useEffect(() => {
    if (step !== 'splash') return;
    // Splash unslop: bidang hijau pekat rata, tanpa halo/gradasi dekorasi.
    // Logo jatuh berayun seperti daun lalu diam; wordmark editorial di
    // kiri-bawah; panel krem di dasar layar bisa digeser naik oleh jari
    // (logo dan teks bergerak paralaks) atau naik sendiri setelah jeda.
    let cancelled = false;
    let auto: ReturnType<typeof setTimeout> | undefined;
    AccessibilityInfo.isReduceMotionEnabled().then((reduce) => {
      if (cancelled) return;
      if (reduce) {
        fade.setValue(1); scale.setValue(1); nameIn.setValue(1); tagIn.setValue(1);
        auto = setTimeout(() => leaveSplash.current(), 1400);
        return;
      }
      Animated.parallel([
        Animated.timing(fade, { toValue: 1, duration: 420, useNativeDriver: true }),
        Animated.spring(scale, { toValue: 1, speed: 8, bounciness: 5, useNativeDriver: true }),
        Animated.sequence([
          Animated.timing(sway, { toValue: 1, duration: 520, easing: Easing.out(Easing.quad), useNativeDriver: true }),
          Animated.timing(sway, { toValue: -0.55, duration: 460, easing: Easing.inOut(Easing.quad), useNativeDriver: true }),
          Animated.timing(sway, { toValue: 0.25, duration: 380, easing: Easing.inOut(Easing.quad), useNativeDriver: true }),
          Animated.timing(sway, { toValue: 0, duration: 320, easing: Easing.out(Easing.quad), useNativeDriver: true }),
        ]),
        Animated.sequence([Animated.delay(300),
          Animated.spring(nameIn, { toValue: 1, speed: 11, bounciness: 2, useNativeDriver: true })]),
        Animated.sequence([Animated.delay(460),
          Animated.spring(tagIn, { toValue: 1, speed: 11, bounciness: 2, useNativeDriver: true })]),
      ]).start();
      auto = setTimeout(() => leaveSplash.current(), 3100);
    });
    return () => { cancelled = true; if (auto) clearTimeout(auto); };
  }, [step, fade, scale, nameIn, tagIn, sway, dragY, winH]);

  // Geser ke atas untuk masuk: panel mengikuti jari, lepas di atas ambang
  // atau dengan hentakan naik untuk melanjutkan, selain itu memantul balik.
  const splashPan = useRef(PanResponder.create({
    onMoveShouldSetPanResponder: (_, g) => Math.abs(g.dy) > 6 && Math.abs(g.dy) > Math.abs(g.dx),
    onPanResponderMove: (_, g) => {
      if (!splashDone.current) dragY.setValue(Math.max(-(winH - 118), Math.min(0, g.dy)));
    },
    onPanResponderRelease: (_, g) => {
      if (splashDone.current) return;
      if (g.dy < -110 || g.vy < -0.55) leaveSplash.current();
      else Animated.spring(dragY, { toValue: 0, speed: 14, bounciness: 6, useNativeDriver: true }).start();
    },
    onPanResponderTerminate: () => {
      if (!splashDone.current) Animated.spring(dragY, { toValue: 0, speed: 14, bounciness: 6, useNativeDriver: true }).start();
    },
  })).current;

  useEffect(() => {
    if (!gpsBusy) { setGpsSecs(0); return; }
    const t = setInterval(() => setGpsSecs((v) => v + 1), 1000);
    return () => clearInterval(t);
  }, [gpsBusy]);

  const finish = () => router.replace('/(tabs)/home');
  const useGps = async () => {
    if (gpsBusy) return;
    setGpsBusy(true);
    try {
      const p = await detectGpsPlace();
      if (!p) return setStep('error');
      setPlace(p); setPicked({ lat: p.lat, lon: p.lon }); setStep('current');
    } catch { setStep('error'); } finally { setGpsBusy(false); }
  };
  const chooseSuggestion = (sg: PlaceSuggestion) => {
    const np: UserPlace = { lat: sg.lat, lon: sg.lon, name: sg.name, region: sg.region, label: `${sg.name}, ${sg.region}`, source: 'manual' };
    setPicked({ lat: sg.lat, lon: sg.lon }); setPlace(np); savePlace(np); setSuggestions([]); setQuery('');
  };

  if (step === 'splash') {
    const slideIn = (v: Animated.Value) => ({
      opacity: v,
      transform: [{ translateX: v.interpolate({ inputRange: [0, 1], outputRange: [-30, 0] }) }],
    });
    return (
    <View style={s.splash} {...splashPan.panHandlers}>
      <Animated.View style={[s.splashLogoWrap, {
        opacity: dragY.interpolate({ inputRange: [-winH * 0.7, 0], outputRange: [0, 1], extrapolate: 'clamp' }),
        transform: [
          { translateY: dragY.interpolate({ inputRange: [-winH, 0], outputRange: [-winH * 0.18, 0] }) },
        ],
      }]}>
        <Pressable
          accessibilityRole="button" accessibilityLabel="Logo AlertForest, ketuk untuk masuk"
          onPressIn={() => Animated.spring(press, { toValue: 0.94, speed: 30, bounciness: 4, useNativeDriver: true }).start()}
          onPressOut={() => Animated.spring(press, { toValue: 1, speed: 12, bounciness: 9, useNativeDriver: true }).start()}
          onPress={() => leaveSplash.current()}>
          <Animated.Image source={require('../assets/logo-2d.png')} resizeMode="contain"
            style={[s.splashLogo, {
              opacity: fade,
              transform: [
                { scale: Animated.multiply(scale, press) },
                { translateY: sway.interpolate({ inputRange: [-1, 0, 1], outputRange: [10, 0, -34] }) },
                { rotate: sway.interpolate({ inputRange: [-1, 0, 1], outputRange: ['4deg', '0deg', '-7deg'] }) },
              ],
            }]} />
        </Pressable>
      </Animated.View>

      <Animated.View style={[s.splashWords, {
        opacity: dragY.interpolate({ inputRange: [-winH * 0.55, 0], outputRange: [0, 1], extrapolate: 'clamp' }),
        transform: [
          { translateY: dragY.interpolate({ inputRange: [-winH, 0], outputRange: [-winH * 0.45, 0] }) },
        ],
      }]}>
        <Animated.Text style={[s.splashName, slideIn(nameIn)]}>AlertForest</Animated.Text>
        <Animated.Text style={[s.splashTag, slideIn(tagIn)]}>Tahu risikonya. Siap lebih awal.</Animated.Text>
      </Animated.View>

      {/* Panel krem: digeser naik oleh jari, atau naik sendiri */}
      <Animated.View style={[s.splashPanel, {
        height: winH,
        transform: [{ translateY: Animated.add(dragY, winH - 118) }],
      }]}>
        <Animated.View style={[s.splashPanelHint, {
          opacity: dragY.interpolate({ inputRange: [-160, 0], outputRange: [0, 1], extrapolate: 'clamp' }),
        }]}>
          <Feather name="chevrons-up" size={20} color={C.green} />
          <Text style={s.splashPanelText}>Geser ke atas untuk mulai</Text>
        </Animated.View>
      </Animated.View>
    </View>
    );
  }

  if (step === 'onboarding') return (
    <LinearGradient colors={['#DDEEE3', '#F6F3EA', '#F6F3EA'] as any} locations={[0, 0.45, 1]}
      start={{ x: 0, y: 0 }} end={{ x: 0, y: 1 }} style={s.onbPage}>
      {/* Indikator progres: langkah 1 dari 3 (kenalan, lokasi, daerah) */}

      {/* Maskot semi-3D besar di tengah, mengisi ruang fleksibel */}
      <FadeIn delay={60}>
        <View style={s.onbMascotWrap}>
          <View style={s.onbArch}>
            <Image source={require('../assets/rimba-semi3d-aman.png')} style={s.onbMascot} resizeMode="cover"
              accessibilityLabel="Rimba, maskot AlertForest" />
          </View>
          <View style={s.onbChipSat}><Feather name="radio" size={13} color={C.green} /><Text style={s.onbChipText}>Satelit</Text></View>
          <View style={s.onbChipAi}><Feather name="cpu" size={13} color={C.green} /><Text style={s.onbChipText}>AI risiko</Text></View>
        </View>
      </FadeIn>

      <FadeIn delay={140}>
        <Text style={s.onbTitle}>Halo, aku Rimba.</Text>
        <Text style={s.onbSub}>Aku membantu memantau api dan asap di sekitarmu.</Text>
        <View style={s.onbBenefits}>
          {[
            ['radio', 'Satelit memantau titik api.'],
            ['cpu', 'AI menilai risiko daerahmu.'],
            ['bell', 'Kamu diperingatkan lebih awal.'],
          ].map(([icon, t]) => (
            <View key={t} style={s.onbBenefit}>
              <View style={s.onbBenefitIcon}><Feather name={icon as any} size={15} color={C.leaf} /></View>
              <Text style={s.onbBenefitText}>{t}</Text>
            </View>
          ))}
        </View>
      </FadeIn>

      <FadeIn delay={220}>
        <BigBtn label="Mulai" icon="arrow-right" onPress={() => setStep('permission')} />
        <Text style={s.onbNoAccount}>Tanpa akun. Warga bisa langsung memakai.</Text>
      </FadeIn>
    </LinearGradient>
  );

  if (step === 'permission') return (
    <View style={[st.page, s.permPage]}>
      <FadeIn delay={80}>
        <View style={s.permHead}>
          <Text style={s.locTitle}>Pantau risiko{'\n'}di sekitarmu</Text>
          <Text style={s.locSub}>
            Izinkan lokasi supaya AlertForest bisa menunjukkan risiko api dan kejadian terdekat di daerahmu.
          </Text>
        </View>
      </FadeIn>
      <View style={s.permRadarWrap}>
        <RadarPulse />
      </View>
      <FadeIn delay={160}>
        <View style={{ gap: 12 }}>
          <BigBtn label={gpsBusy ? `Mendeteksi lokasi… ${gpsSecs} detik` : 'Pakai lokasi saya'} icon="navigation" onPress={useGps} />
          <BigBtn label="Pilih sendiri di peta" icon="map" tone="ghost" onPress={() => setStep('manual')} />
        </View>
        <Text style={[st.small, s.privacyText]}>
          <Feather name="shield" size={13} color={C.muted} /> Lokasi hanya diambil saat kamu menekan tombol. Pilihan manualmu tidak akan ditimpa GPS.
        </Text>
      </FadeIn>
    </View>
  );

  if (step === 'error') return (
    <ScrollView style={st.page} contentContainerStyle={[st.content, s.content]} showsVerticalScrollIndicator={false}>
      <Hero pill={place.name} title={'Lokasi belum\nterdeteksi.'} sub="Tidak apa-apa, kamu bisa memilih sendiri." />
      <FadeIn delay={80}>
        {lastGpsError ? <Text style={[st.body, { color: C.red, marginBottom: 12 }]}>{lastGpsError}</Text> : null}
        {['Nyalakan layanan lokasi di pengaturan HP.', 'Izinkan AlertForest memakai lokasi saat aplikasi dibuka.'].map((t) => (
          <View key={t} style={[s.line, { marginBottom: 8 }]}>
            <Feather name="check" size={16} color={C.leaf} />
            <Text style={[st.body, { flex: 1 }]}>{t}</Text>
          </View>
        ))}
        <View style={{ gap: 12, marginTop: 16 }}>
          <BigBtn label="Coba lagi" icon="refresh-cw" onPress={useGps} />
          <BigBtn label="Pilih sendiri di peta" icon="map" tone="ghost" onPress={() => setStep('manual')} />
        </View>
      </FadeIn>
    </ScrollView>
  );

  if (step === 'manual') return (
    <ScrollView style={st.page} contentContainerStyle={[st.content, s.content]} showsVerticalScrollIndicator={false}>
      <Hero pill={place.name} title={'Pilih daerahmu.'} sub="Cari nama desa atau ketuk peta." />
      <FadeIn delay={80}>
        <View style={s.searchBar}>
          <Feather name="search" size={16} color={C.ink} />
          <TextInput placeholder="Cari desa, kota, atau daerah…" placeholderTextColor={C.muted}
            style={s.searchInput} value={query} onChangeText={setQuery} returnKeyType="search" />
          {query ? (
            <Pressable onPress={() => setQuery('')} accessibilityRole="button" accessibilityLabel="Hapus pencarian">
              <Feather name="x" size={17} color={C.muted} />
            </Pressable>
          ) : null}
        </View>
        {query.trim().length >= 2 && !suggestions.length ? (
          <Text style={[st.small, { marginTop: 8 }]}>{searching ? 'Mencari lokasi…' : 'Tidak ada hasil. Coba nama lain, atau ketuk peta.'}</Text>
        ) : null}
        {suggestions.length ? (
          <View style={[st.card, { marginTop: 10, paddingVertical: 6 }]}>
            {suggestions.map((sg, i) => (
              <Pressable key={`${sg.lat}-${sg.lon}-${i}`} style={s.suggestRow} onPress={() => chooseSuggestion(sg)}
                accessibilityRole="button" accessibilityLabel={sg.name}>
                <Feather name="map-pin" size={16} color={C.green} />
                <View style={{ flex: 1 }}>
                  <Text style={s.suggestName}>{sg.name}</Text>
                  <Text style={st.small}>{sg.region}</Text>
                </View>
              </Pressable>
            ))}
          </View>
        ) : null}
        <View style={s.mapWrap}>
          <InteractiveMap center={picked} zoom={13} mode="2d" userLocation={picked} radiusKm={3}
            markers={[{ id: 'pick', lat: picked.lat, lon: picked.lon, kind: 'pin', color: '#064E3B', label: 'Daerahmu' }]}
            onMapClick={async (lat, lon) => {
              setPicked({ lat, lon });
              const g = await reverseGeocode(lat, lon);
              const np: UserPlace = { lat, lon, name: g.name, region: g.region, label: `${g.name}, ${g.region}`, source: 'manual' };
              setPlace(np); savePlace(np);
            }}
            style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 }} />
        </View>
        <View style={[st.card, { marginTop: 12 }]}>
          <Text style={st.h2}>{place.name}</Text>
          <Text style={st.small}>{place.region}</Text>
        </View>
        <View style={{ marginTop: 14 }}>
          <BigBtn label="Pakai daerah ini" icon="check" onPress={async () => {
            const g = place.lat === picked.lat && place.lon === picked.lon ? place
              : await reverseGeocode(picked.lat, picked.lon).then((r) => ({ lat: picked.lat, lon: picked.lon, name: r.name, region: r.region, label: `${r.name}, ${r.region}`, source: 'manual' as const }));
            const mp: UserPlace = { ...g, source: 'manual' };
            setPlace(mp); savePlace(mp); setStep('current');
          }} />
        </View>
      </FadeIn>
    </ScrollView>
  );

  return (
    <ScrollView style={st.page} contentContainerStyle={[st.content, s.content]} showsVerticalScrollIndicator={false}>
      <Hero pill={place.name} title={'Daerahmu\nsudah dipilih.'} sub="Rimba mulai memantau dari sini." />
      <FadeIn delay={80}>
        <View style={s.mapWrap}>
          <InteractiveMap center={picked} zoom={14} mode="2d" userLocation={picked} radiusKm={1}
            style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 }} />
        </View>
        <View style={[st.card, { marginTop: 12 }]}>
          <Text style={st.h2}>{place.name}</Text>
          <Text style={st.small}>{place.region} · {place.source === 'gps' ? 'dari GPS HP-mu' : 'pilihanmu sendiri'}</Text>
          <Text style={st.body}>Risiko daerah ini dihitung dari satelit, cuaca, dan udara di titik ini.</Text>
        </View>
        <View style={{ gap: 12, marginTop: 16 }}>
          <BigBtn label="Mulai memantau" icon="eye" onPress={finish} />
          <BigBtn label="Ganti daerah" icon="map" tone="ghost" onPress={() => setStep('manual')} />
        </View>
      </FadeIn>
    </ScrollView>
  );
}

const s = StyleSheet.create({
  content: { paddingTop: 0, paddingHorizontal: 20, paddingBottom: 60 },
  splash: { flex: 1, overflow: 'hidden', backgroundColor: '#04382A' },
  splashLogoWrap: { position: 'absolute', left: 26, top: '16%' },
  splashLogo: { width: 196, height: 182 },
  splashWords: { position: 'absolute', left: 28, right: 28, bottom: 168 },
  splashTag: { fontFamily: F, fontSize: 15.5, lineHeight: 22, fontWeight: '600', color: 'rgba(255,255,255,0.82)', marginTop: 10 },
  splashPanel: { position: 'absolute', left: 0, right: 0, top: 0, backgroundColor: '#F6F3EA', borderTopLeftRadius: 34, borderTopRightRadius: 34 },
  splashPanelHint: { alignItems: 'center', gap: 2, paddingTop: 16 },
  splashPanelText: { fontFamily: F, fontSize: 13.5, fontWeight: '700', color: C.green },
  splashName: { fontFamily: F, fontSize: 46, lineHeight: 50, letterSpacing: -1, fontWeight: '800', color: '#fff' },
  hero: { marginHorizontal: -20, paddingTop: 58, paddingHorizontal: 20, paddingBottom: 30, borderBottomLeftRadius: 36, borderBottomRightRadius: 36, gap: 10, overflow: 'hidden' },
  pill: { flexDirection: 'row', alignSelf: 'flex-end', alignItems: 'center', gap: 6, backgroundColor: 'rgba(255,255,255,0.92)', borderRadius: 999, paddingHorizontal: 14, paddingVertical: 8 },
  pillText: { fontFamily: F, fontSize: 13, fontWeight: '700', color: C.ink },
  headline: { fontFamily: F, fontSize: 34, lineHeight: 40, fontWeight: '800', color: '#fff', letterSpacing: -0.5, marginTop: 10, textShadowColor: 'rgba(3,43,32,0.45)', textShadowOffset: { width: 0, height: 1 }, textShadowRadius: 6 },
  subPill: { alignSelf: 'flex-start', backgroundColor: 'rgba(3,43,32,0.66)', borderRadius: 16, paddingHorizontal: 14, paddingVertical: 9 },
  sub: { fontFamily: F, fontSize: 14.5, lineHeight: 21, fontWeight: '600', color: '#fff' },
  rimbaRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  rimba: { width: 138, height: 146 },
  line: { flexDirection: 'row', alignItems: 'flex-start', gap: 9 },
  searchBar: { flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: C.white, borderRadius: 999, minHeight: 56, paddingHorizontal: 18, borderWidth: 1, borderColor: C.line },
  searchInput: { flex: 1, fontFamily: F, fontSize: 15, color: C.ink },
  suggestRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 11 },
  suggestName: { fontFamily: F, fontSize: 15, fontWeight: '800', color: C.ink },
  mapWrap: { height: 300, borderRadius: 24, overflow: 'hidden', borderWidth: 1, borderColor: C.line, marginTop: 14 },
  heroBand: { marginHorizontal: -20, paddingTop: 58, paddingHorizontal: 20, paddingBottom: 44, borderBottomLeftRadius: 36, borderBottomRightRadius: 36, overflow: 'hidden' },
  permPage: { flex: 1, paddingHorizontal: 20, paddingTop: 64, paddingBottom: 36, justifyContent: 'space-between' },
  permHead: { gap: 4 },
  permRadarWrap: { flex: 1, alignItems: 'center', justifyContent: 'center', minHeight: 260 },
  locTitle: { fontFamily: F, fontSize: 32, lineHeight: 39, fontWeight: '800', color: C.ink, letterSpacing: -0.5, textAlign: 'center' },
  locSub: { fontFamily: F, fontSize: 15, lineHeight: 23, color: C.muted, textAlign: 'center', marginTop: 12, paddingHorizontal: 8 },
  radar: { width: 288, height: 288, alignSelf: 'center', alignItems: 'center', justifyContent: 'center' },
  pulse: { position: 'absolute', width: 288, height: 288, borderRadius: 144, borderWidth: 2, borderColor: C.leaf, backgroundColor: 'rgba(21,128,61,0.10)' },
  ring: { position: 'absolute', borderRadius: 999, borderWidth: 1, borderColor: 'rgba(27,122,77,0.14)' },
  ring1: { width: 288, height: 288, backgroundColor: 'rgba(221,238,227,0.45)' },
  ring2: { width: 222, height: 222, backgroundColor: 'rgba(221,238,227,0.65)' },
  ring3: { width: 156, height: 156, backgroundColor: C.mint },
  radarPin: { width: 76, height: 76, borderRadius: 38, backgroundColor: C.green, alignItems: 'center', justifyContent: 'center', shadowColor: C.deep, shadowOpacity: 0.28, shadowRadius: 14, shadowOffset: { width: 0, height: 8 }, elevation: 6 },
  privacyRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 7, marginTop: 16, paddingHorizontal: 12 },
  privacyText: { textAlign: 'center', marginTop: 18, paddingHorizontal: 12 },
  onbPage: { flex: 1, paddingHorizontal: 24, paddingTop: 58, paddingBottom: 34, justifyContent: 'space-between' },
  progressRow: { flexDirection: 'row', gap: 6, alignSelf: 'center', width: 132 },
  progressSeg: { flex: 1, height: 4, borderRadius: 999, backgroundColor: 'rgba(6,78,59,0.16)' },
  progressOn: { backgroundColor: C.green },
  onbMascotWrap: { alignItems: 'center', justifyContent: 'center', marginTop: 6, width: 320, alignSelf: 'center' },
  onbArch: { width: 252, height: 272, borderTopLeftRadius: 126, borderTopRightRadius: 126, borderBottomLeftRadius: 36, borderBottomRightRadius: 36, overflow: 'hidden', borderWidth: 1, borderColor: 'rgba(6,78,59,0.10)', backgroundColor: '#FEF3E0' },
  onbMascot: { width: '100%', height: '100%' },
  onbChipSat: { position: 'absolute', left: 6, top: 64, flexDirection: 'row', alignItems: 'center', gap: 5, backgroundColor: 'rgba(255,255,255,0.94)', borderRadius: 999, paddingHorizontal: 11, paddingVertical: 7, shadowColor: C.deep, shadowOpacity: 0.12, shadowRadius: 8, shadowOffset: { width: 0, height: 3 }, elevation: 3 },
  onbChipAi: { position: 'absolute', right: 2, bottom: 58, flexDirection: 'row', alignItems: 'center', gap: 5, backgroundColor: 'rgba(255,255,255,0.94)', borderRadius: 999, paddingHorizontal: 11, paddingVertical: 7, shadowColor: C.deep, shadowOpacity: 0.12, shadowRadius: 8, shadowOffset: { width: 0, height: 3 }, elevation: 3 },
  onbChipText: { fontFamily: F, fontSize: 12, fontWeight: '700', color: C.ink },
  onbTitle: { fontFamily: F, fontSize: 32, lineHeight: 38, fontWeight: '800', color: C.ink, letterSpacing: -0.5, textAlign: 'center' },
  onbSub: { fontFamily: F, fontSize: 15, lineHeight: 22, color: C.muted, textAlign: 'center', marginTop: 8, paddingHorizontal: 16 },
  onbBenefits: { marginTop: 18, gap: 9, alignSelf: 'center', width: '100%', maxWidth: 330 },
  onbBenefit: { flexDirection: 'row', alignItems: 'center', gap: 11, backgroundColor: 'rgba(255,255,255,0.78)', borderWidth: 1, borderColor: C.line, borderRadius: 999, paddingHorizontal: 14, paddingVertical: 9 },
  onbBenefitIcon: { width: 30, height: 30, borderRadius: 15, backgroundColor: C.mint, alignItems: 'center', justifyContent: 'center' },
  onbBenefitText: { fontFamily: F, fontSize: 14.5, fontWeight: '600', color: '#3C4A42', flex: 1 },
  onbNoAccount: { fontFamily: F, fontSize: 13, color: C.muted, textAlign: 'center', marginTop: 13 },
});
