import { useEffect, useState } from 'react';
import { Image, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { router } from 'expo-router';
import { GREEN, DARK, s, TopBar, PrimaryBtn, Chip } from '../src/ui';
import InteractiveMap from '../src/InteractiveMap';
import { loadSavedPlace, FALLBACK_PLACE, refreshPlaceName, type UserPlace } from '../src/location';
import { computeRisk, type RiskResult } from '../src/risk';
import { fetchHotspots } from '../src/hotspots';
import { fetchSmokeSpread } from '../src/smoke';
import { guardedRoute, rerouteBanner, type GuardedRoute } from '../src/route-guard';

type Step = 'home' | 'find' | 'detail' | 'preview' | 'nav' | 'arrival' | 'safety';
const POINTS = [
  ['GOR Serbaguna Bukit Batu', '0.8 km', '4 mnt motorcycle ride · 12 min on foot', 'Capacity: 45/180', 'No.12 Jenderal Sudirman Street', ['Medical Tent', 'Clean Water', 'N95 Masks', 'Generator']],
  ['Masjid Raya Al Muhajirin', '1.6 km', '7 min by car', 'Capacity: 120/300 people', 'Pertanian Barat Street', ['Air Conditioning']],
  ['SDN 04 Posko Lapangan', '2.4 km', '11 min by car', 'Capacity: 60/150 people', 'Parit Bugis Street', ['Mask Distribution']],
];
const HOME_PT = { lat: 0.5071, lon: 101.4478 };
const SAFE_PT = { lat: 0.5145, lon: 101.4555 }; // GOR Bukit Batu (contoh)
const ROUTE = [HOME_PT, { lat: 0.5098, lon: 101.4502 }, { lat: 0.5122, lon: 101.4508 }, { lat: 0.5138, lon: 101.4536 }, SAFE_PT];
function MapBox({ h = 240, mode = '2d', children, place, guarded }: any) {
  const home = { lat: place.lat, lon: place.lon };
  const safe = { lat: place.lat + 0.0074, lon: place.lon + 0.0077 };
  const route = guarded?.route ?? [home, safe];
  const polygons = (guarded?.zones ?? []).flatMap((z: any, i: number) => [
    { id: `core-${i}`, coordinates: z.core, color: '#E52421', opacity: 0.18 },
    ...(z.cone ? [{ id: `cone-${i}`, coordinates: z.cone, color: '#FF6B00', opacity: 0.14, dashed: true }] : []),
  ]);
  const fireMarkers = (guarded?.zones ?? []).map((z: any, i: number) => ({
    id: `fire-${i}`, lat: z.fire.lat, lon: z.fire.lon, kind: 'fire' as const, color: '#E52421',
    label: `Api ${(z.fire.frpMw ?? 0).toFixed(1).replace('.', ',')} MW`,
  }));
  return (
    <View style={[st.map, { height: h }]}>
      <InteractiveMap center={{ lat: place.lat + 0.0037, lon: place.lon + 0.0038 }} zoom={14} mode={mode}
        userLocation={home} route={mode === '3d-nav' ? route : undefined} polygons={polygons}
        markers={[{ id: 'safe', lat: safe.lat, lon: safe.lon, kind: 'safe', label: 'Titik aman contoh' }, ...fireMarkers]}
        style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 }} />
      {children}
    </View>
  );
}
export default function Evacuation() {
  const [step, setStep] = useState<Step>('home');
  const [place, setPlace] = useState<UserPlace>(() => loadSavedPlace() ?? FALLBACK_PLACE);
  const [risk, setRisk] = useState<RiskResult | null>(null);
  useEffect(() => { refreshPlaceName(place).then(setPlace); }, []);
  useEffect(() => { computeRisk(place).then(setRisk).catch(() => {}); }, [place.lat, place.lon]);
  const [safe, setSafe] = useState(false);
  const [guarded, setGuarded] = useState<GuardedRoute | null>(null);
  // Rute dijaga mesin: hotspot FIRMS asli + angin asap -> zona bahaya ->
  // cek garis rute, reroute otomatis bila api memasuki jalur.
  useEffect(() => {
    (async () => {
      const [fires, smoke] = await Promise.all([fetchHotspots(place, 50), fetchSmokeSpread(place)]);
      const DIRS_ID = ['Utara','Timur Laut','Timur','Tenggara','Selatan','Barat Daya','Barat','Barat Laut'];
      const wind = smoke ? { towardDeg: Math.max(0, DIRS_ID.indexOf(smoke.wind.toward)) * 45, speedKmh: smoke.wind.speedKmh } : null;
      const dest = { lat: place.lat + 0.0074, lon: place.lon + 0.0077 };
      setGuarded(await guardedRoute({ lat: place.lat, lon: place.lon }, dest, fires, wind));
    })().catch(() => setGuarded(null));
  }, [place.lat, place.lon]);
  const banner = rerouteBanner(guarded);
  if (step === 'home') return (
    <ScrollView style={s.page} contentContainerStyle={s.content}>
      <TopBar title="Evacuation Assistance" />
      <Text style={s.body}>Find the nearest safe location and a smoke-free route.</Text>
      <View style={s.card}>
        <Text style={s.label}>Your Current Location</Text>
        <Text style={s.h2}>{place.name}, {place.region}</Text>
        <Text style={{ fontFamily: 'PlusJakartaSans', fontWeight: '800', color: '#8A5A00' }}>{risk ? `Skor risiko ${risk.score}/100 · ${risk.level.toUpperCase()}` : 'Menghitung risiko…'}</Text>
        <Text style={s.body}>{risk ? `Angin ${Math.round(risk.windKmh)} km/jam dari ${risk.windDir}. Titik aman di bawah masih contoh, data aslinya menyusul backend.` : ''}</Text>
      </View>
      <Text style={s.label}>EVACUATION CORRIDOR MAP · 2 Routes · Wind 14 km/h NW</Text>
      <MapBox place={place}>
        <View style={[st.tag, { top: 16, left: 16 }]}><Text style={st.tagText}>Radius pantau lokasimu</Text></View>
        <View style={[st.tag, { bottom: 52, right: 16 }]}><Text style={st.tagText}>Titik aman contoh • 1,2 km</Text></View>
        <View style={[st.tag, { bottom: 16, left: 16 }]}><Text style={st.tagText}>◎ Your Position</Text></View>
      </MapBox>
      <View style={s.card}>
        <Text style={{ fontFamily: 'PlusJakartaSans', fontWeight: '800', color: GREEN }}>✓ Main Route Clear of Thick Smoke</Text>
        <Text style={s.h2}>GOR Bukit Batu</Text>
        <Text style={s.body}>Capacity: 140/300 people · 1.2 km · ~4 min by car</Text>
      </View>
      <PrimaryBtn label="Find a Safe Point Now" onPress={() => setStep('find')} />
      <Pressable style={st.secondary} onPress={() => router.push('/report-safe' as any)}>
        <Text style={st.secondaryText}>Report / Register a Community Safe Point</Text>
      </Pressable>
      <Text style={[s.small, { textAlign: 'center' }]}>Stay calm, close your home's ventilation, and follow the field officers' instructions.</Text>
    </ScrollView>
  );
  if (step === 'find') return (
    <ScrollView style={s.page} contentContainerStyle={s.content}>
      <TopBar title="Find Safe Points" sub={place.label} />
      <MapBox h={260} place={place}>
        <View style={[st.tag, { top: 16, left: 16 }]}><Text style={st.tagText}>◎ Your Location</Text></View>
        <View style={[st.tag, { top: 60, right: 16 }]}><Text style={st.tagText}>GOR Serbaguna • 0.8 km (Open)</Text></View>
        <View style={[st.tag, { bottom: 60, left: 16 }]}><Text style={st.tagText}>Masjid Raya • 1.6 km</Text></View>
        <View style={[st.tag, { bottom: 16, right: 16 }]}><Text style={[st.tagText, { color: '#B3261E' }]}>🔥 Forest Fire Danger Zone 1.8 km</Text></View>
      </MapBox>
      <Text style={s.h2}>3 Verified Safe Points · On Standby</Text>
      <Text style={s.small}>All posts are equipped with clean air filters & emergency logistics.</Text>
      {POINTS.map(([name, dist, time, cap, addr, fac]: any, i) => (
        <View key={name} style={s.card}>
          <Text style={[s.label, { color: GREEN }]}>Verified Safe • Open</Text>
          <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 8 }}>
            <Text style={[s.h2, { flex: 1 }]}>{name}</Text><Text style={st.dist}>{dist}</Text>
          </View>
          <Text style={s.small}>{time} · {cap}</Text>
          <Text style={s.small}>{addr}</Text>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>{fac.map((f: string) => <Chip key={f} label={f} />)}</View>
          {i === 0
            ? <PrimaryBtn label="View Evacuation Route" onPress={() => setStep('detail')} />
            : <Pressable style={st.secondary} onPress={() => setStep('detail')}><Text style={st.secondaryText}>Details</Text></Pressable>}
        </View>
      ))}
      <View style={s.card}>
        <Text style={s.h2}>Know of a community-run post nearby?</Text>
        <Text style={s.body}>Report a community facility for verification by the volunteer team.</Text>
        <Pressable style={st.secondary} onPress={() => router.push('/report-safe' as any)}><Text style={st.secondaryText}>Report</Text></Pressable>
      </View>
    </ScrollView>
  );
  if (step === 'detail') return (
    <ScrollView style={s.page} contentContainerStyle={s.content}>
      <TopBar title="Safe Point Details" />
      <Text style={s.h1}>GOR Serbaguna Bukit Batu</Text>
      <Text style={s.body}>Indoor Sports Hall • Smoke Sealed & Filtered · 0.8 km from your location · ~10 min on foot</Text>
      <MapBox h={220} place={place}>
        <View style={[st.tag, { top: 16, left: 16 }]}><Text style={st.tagText}>Safe Entry Route: Gate 2 (North)</Text></View>
        <View style={[st.tag, { bottom: 16, right: 16 }]}><Text style={st.tagText}>Gate 2 - Main Entry (Smoke Curtain Active)</Text></View>
      </MapBox>
      <Text style={s.body}>No. 12 Jenderal Sudirman Street, Sungai Pakning Subdistrict, Bukit Batu, Bengkalis, Riau</Text>
      <View style={{ flexDirection: 'row', gap: 10 }}>
        <Chip label="⧉ Copy Address" /><Chip label="Open in Google Maps" />
      </View>
      <View style={[s.card, { backgroundColor: '#E7F3EC' }]}>
        <Text style={{ fontFamily: 'PlusJakartaSans', fontWeight: '800', color: GREEN }}>● Open & Ready to Receive Residents · 25% Full</Text>
        <Text style={s.body}>Bed Capacity 45 / 180 People · Low Density (Very Spacious) · 135 Beds Remaining</Text>
        <View style={st.bar}><View style={[st.barFill, { width: '25%' }]} /></View>
      </View>
      <Text style={s.h2}>Room Facility Conditions</Text>
      <Text style={s.small}>Updated Today · Residents' Rest Area · Air Filtration System</Text>
      {[['Air Quality & Protection', 'Free N95 mask distribution and 6 active HEPA filter units, with safe indoor AQI (<30).'],
        ['Medical Post & Oxygen', 'Doctor on standby 24 hours, oxygen concentrators for breathing difficulty (ARI), and first aid.'],
        ['Community Kitchen & Clean Water', 'Daily warm meals from Tagana, sealed gallon bottled drinking water, and emergency nutrition biscuits.'],
        ['Satellite WiFi & Generator', 'BPBD–Kominfo emergency connection stays active when the signal is out, plus a phone charging station.'],
        ['Quiet Room for Mothers & Babies', 'A quiet, isolated area for breastfeeding mothers, toddlers, the elderly, and diaper supplies.']].map(([t, b]) => (
        <View key={t} style={s.card}><Text style={st.facTitle}>✓ {t}</Text><Text style={s.body}>{b}</Text></View>
      ))}
      <PrimaryBtn label="START ROUTE" onPress={() => setStep('preview')} />
      <Pressable onPress={() => setStep('find')}><Text style={st.link}>Back to Monitoring Map</Text></Pressable>
    </ScrollView>
  );
  if (step === 'preview') return (
    <ScrollView style={s.page} contentContainerStyle={s.content}>
      <TopBar title="Route Preview" />
      <MapBox h={340} mode="3d-nav" place={place} guarded={guarded}>
        <View style={[st.tag, { top: 16, left: 16 }]}><Text style={st.tagText}>◎ Your Position</Text></View>
        <View style={[st.tag, { bottom: 60, right: 16 }]}><Text style={st.tagText}>GOR Bukit Batu · 1.2 km</Text></View>
        <View style={[st.tag, { bottom: 16, left: 16 }]}><Text style={[st.tagText, { color: GREEN }]}>✓ Smoke-free corridor · Wind 14 km/h NW</Text></View>
      </MapBox>
      {banner ? (
        <View style={[s.card, { borderColor: banner.color, backgroundColor: '#FFF4E5' }]}>
          <Text style={{ fontFamily: 'PlusJakartaSans', fontWeight: '800', color: banner.color }}>{banner.title}</Text>
          <Text style={s.body}>{banner.body}</Text>
        </View>
      ) : guarded ? (
        <View style={s.card}><Text style={{ fontFamily: 'PlusJakartaSans', fontWeight: '800', color: GREEN }}>✓ Rute bersih dari zona bahaya</Text>
        <Text style={s.body}>{guarded.decision.reason}</Text></View>
      ) : null}
      <View style={s.card}>
        <Text style={s.h2}>Main Route — Jl. Jenderal Sudirman</Text>
        <Text style={s.body}>1.2 km · ~4 min by car · 12 min on foot. Route avoids the fire danger zone (1.8 km) and thick smoke drift.</Text>
      </View>
      <PrimaryBtn label="Start Live Navigation" onPress={() => setStep('nav')} />
      <Pressable onPress={() => setStep('detail')}><Text style={st.link}>Back to Safe Point Details</Text></Pressable>
    </ScrollView>
  );
  if (step === 'nav') return (
    <ScrollView style={s.page} contentContainerStyle={s.content}>
      <TopBar title="Live Evacuation Navigation" />
      <MapBox h={360} mode="3d-nav" place={place} guarded={guarded}>
        <View style={[st.tag, { top: 16, left: 16 }]}><Text style={[st.tagText, { color: '#B3261E' }]}>🔥 ACTIVE FIREPOINT · Radius 1.8 km West</Text></View>
        <View style={[st.tag, { top: 56, right: 16 }]}><Text style={st.tagText}>SMOKE · 12 km/h NE · +3 min</Text></View>
        <View style={[st.tag, { bottom: 16, left: 16 }]}><Text style={st.tagText}>◎ Your Position · 28 KM/H</Text></View>
        <View style={[st.tag, { bottom: 16, right: 16 }]}><Text style={st.tagText}>GOR Bukit Batu</Text></View>
      </MapBox>
      {banner ? (
        <View style={[s.card, { borderColor: banner.color, backgroundColor: '#FDECEA' }]}>
          <Text style={{ fontFamily: 'PlusJakartaSans', fontWeight: '800', color: banner.color }}>{banner.title}</Text>
          <Text style={s.body}>{banner.body}</Text>
        </View>
      ) : null}
      <View style={[s.card, { backgroundColor: GREEN }]}>
        <Text style={{ color: '#F6C87E', fontFamily: 'PlusJakartaSans', fontWeight: '800' }}>250 m · TURN RIGHT</Text>
        <Text style={{ color: '#fff', fontFamily: 'PlusJakartaSans', fontSize: 20, fontWeight: '800' }}>Jenderal Sudirman Street</Text>
        <Text style={{ color: '#D7E8DC', fontFamily: 'PlusJakartaSans' }}>Then continue straight for 500 m toward the post.</Text>
      </View>
      <View style={{ flexDirection: 'row', gap: 12 }}>
        {[['REMAINING DISTANCE', '550 m'], ['ESTIMATED ARRIVAL', '4 min'], ['ARRIVAL TIME', '14:28 WIB']].map(([l, v]) => (
          <View key={l} style={st.metric}><Text style={s.label}>{l}</Text><Text style={st.metricVal}>{v}</Text></View>
        ))}
      </View>
      <View style={s.card}>
        <Text style={{ fontFamily: 'PlusJakartaSans', fontWeight: '800', color: GREEN }}>✓ OFFLINE ROUTE SAVED</Text>
        <Text style={s.body}>If you lose signal in thick smoke, keep following Sudirman Street toward the BPBD post. The route is clear of blockades.</Text>
      </View>
      <PrimaryBtn label="I Have Arrived" onPress={() => setStep('arrival')} />
      <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
        <Pressable onPress={() => setStep('preview')}><Text style={st.link}>Change route</Text></Pressable>
        <Pressable onPress={() => setStep('home')}><Text style={[st.link, { color: '#B3261E' }]}>End Navigation</Text></Pressable>
      </View>
    </ScrollView>
  );
  if (step === 'arrival') return (
    <ScrollView style={s.page} contentContainerStyle={s.content}>
      <TopBar title="Arrival Confirmation" />
      <View style={[s.card, { alignItems: 'center', paddingVertical: 28 }]}>
        <View style={st.bigIcon}><Feather name="check" size={36} color="#fff" /></View>
        <Text style={s.h1}>You Have Arrived!</Text>
        <Text style={[s.body, { textAlign: 'center' }]}>Arrived at Post · Safe Area, Green Zone • Free of Direct Smoke</Text>
      </View>
      {['Park your vehicle in the designated area', 'Head to the registration desk in the main lobby', 'Physical & Logistics Check'].map(t => (
        <View key={t} style={[s.card, { flexDirection: 'row', gap: 12, alignItems: 'center' }]}>
          <Feather name="check-circle" size={20} color={GREEN} /><Text style={[s.body, { flex: 1 }]}>{t}</Text>
        </View>
      ))}
      <View style={s.card}>
        <Text style={s.label}>Evacuation Post Details · Active 24 Hours</Text>
        <Text style={s.h2}>Shelter Name: GOR Serbaguna Bukit Batu</Text>
        <Text style={s.body}>Priority for the elderly & children: report to the Triage Post on the right side of the lobby. For special medication needs: consult directly with the medical team.</Text>
      </View>
      <PrimaryBtn label="CONFIRM ARRIVAL & CHECK-UP" onPress={() => setStep('safety')} />
      <Pressable onPress={() => router.replace('/(tabs)/home' as any)}><Text style={st.link}>Back to Home</Text></Pressable>
      <Text style={[s.small, { textAlign: 'center' }]}>AlertForest • Protecting Every Life Together</Text>
    </ScrollView>
  );
  return (
    <ScrollView style={s.page} contentContainerStyle={s.content}>
      <TopBar title="Safety Check" />
      <Text style={[s.label, { color: GREEN }]}>RESIDENT CONDITION CHECK</Text>
      <Text style={s.h1}>Are you & your family safe right now?</Text>
      <Text style={s.body}>Connected directly to BPBD & the medical team to speed up emergency aid and shelter needs.</Text>
      <View style={s.card}>
        <Text style={s.h2}>GOR Tribuana Evacuation Post</Text>
        <Text style={s.body}>Available Capacity: 142 Beds · Oxygen Room Active</Text>
      </View>
      <Pressable style={[s.card, safe && { borderColor: GREEN, backgroundColor: '#E7F3EC' }]} onPress={() => setSafe(!safe)}>
        <Text style={[s.label, { color: GREEN }]}>CONDITION UNDER CONTROL</Text>
        <Text style={s.h2}>{safe ? '☑' : '☐'} My Family and I Are Safe</Text>
        <Text style={s.body}>Already at a safe post, free from smoke exposure, and in no need of emergency medical help.</Text>
      </Pressable>
      {safe ? <Text style={{ fontFamily: 'PlusJakartaSans', fontWeight: '800', color: GREEN, textAlign: 'center' }}>✓ Status aman tercatat. Terima kasih sudah melapor.</Text> : null}
      <PrimaryBtn label="Confirm Safe Status" onPress={() => setSafe(true)} />
      <Pressable onPress={() => router.replace('/(tabs)/home' as any)}><Text style={st.link}>Back to Home</Text></Pressable>
    </ScrollView>
  );
}
const st = StyleSheet.create({
  map: { borderRadius: 22, overflow: 'hidden', borderWidth: 1, borderColor: '#E5E7EB' },
  tag: { position: 'absolute', backgroundColor: 'rgba(255,255,255,0.95)', borderRadius: 10, paddingHorizontal: 10, paddingVertical: 6 },
  tagText: { fontFamily: 'PlusJakartaSans', fontSize: 11.5, fontWeight: '700', color: DARK },
  secondary: { borderWidth: 1.5, borderColor: GREEN, borderRadius: 999, height: 52, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 16 },
  secondaryText: { fontFamily: 'PlusJakartaSans', fontWeight: '800', color: GREEN, textAlign: 'center' },
  dist: { fontFamily: 'IBMPlexSans', fontSize: 20, fontWeight: '800', color: GREEN },
  bar: { height: 10, borderRadius: 5, backgroundColor: '#D7E8DC', overflow: 'hidden' },
  barFill: { height: 10, borderRadius: 5, backgroundColor: GREEN },
  facTitle: { fontFamily: 'PlusJakartaSans', fontSize: 15, fontWeight: '800', color: DARK },
  metric: { flex: 1, backgroundColor: '#fff', borderRadius: 16, borderWidth: 1, borderColor: '#E5E7EB', padding: 14, gap: 4 },
  metricVal: { fontFamily: 'IBMPlexSans', fontSize: 18, fontWeight: '800', color: DARK },
  bigIcon: { width: 76, height: 76, borderRadius: 38, backgroundColor: GREEN, alignItems: 'center', justifyContent: 'center' },
  link: { fontFamily: 'PlusJakartaSans', fontWeight: '800', color: GREEN, textAlign: 'center' },
});
