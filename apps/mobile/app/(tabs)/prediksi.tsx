// Layar "Tanya Rimba": semua perkiraan AI diterjemahkan jadi empat
// jawaban pendek. Angka tetap ada untuk yang ingin tahu, tetapi kalimat
// awam selalu lebih dulu dan lebih besar.
import { useCallback, useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { router, useLocalSearchParams } from 'expo-router';
import { Feather, MaterialCommunityIcons } from '@expo/vector-icons';

import { ForestMascot, SuasanaMaskot } from '../../src/components/ForestMascot';
import { BarSederhana, Kartu, TombolTenang } from '../../src/design/ElegantCard';
import { bahasaAwam, gradien, huruf, ruang, warna } from '../../src/design/tokens';
import { FALLBACK_PLACE, loadSavedPlace } from '../../src/location';
import { computeRisk, RiskResult } from '../../src/risk';
import { fetchSmokeSpread, SmokeResult } from '../../src/smoke';
import { fetchAlertAssess, AlertResult } from '../../src/alert';
import { TEST_LEVEL_LABEL, useTestLevel } from '../../src/testLevel';

type Keadaan = {
  risiko: RiskResult | null;
  asap: SmokeResult | null;
  peringatan: AlertResult | null;
};

function suasanaDari(k: Keadaan | null): SuasanaMaskot {
  if (!k) return 'menunggu';
  if (k.peringatan?.level === 'critical' || k.peringatan?.level === 'peringatan') return 'bahaya';
  if (k.peringatan?.level === 'siaga' || (k.risiko?.score ?? 0) >= 40 || (k.asap?.smokeIndex ?? 0) >= 70) return 'waspada';
  return 'aman';
}

function sapaan(k: Keadaan | null): string {
  if (!k) return 'Rimba sedang melihat keadaan sekitar…';
  switch (k.peringatan?.level) {
    case 'critical': return 'Api sangat dekat. Pergi ke tempat aman sekarang.';
    case 'peringatan': return 'Api dekat. Bersiap pergi, jangan menunggu.';
    case 'siaga': return 'Ada api yang mendekat. Siapkan tas darurat.';
    default:
      return (k.risiko?.score ?? 0) >= 40
        ? 'Belum ada api dekat, tetapi lahan mulai kering.'
        : 'Sekitar sini tenang. Tetap jaga api dan lahan.';
  }
}

// Alasan dari mesin dibersihkan dari istilah teknis sebelum tampil.
function alasanAwam(k: Keadaan): string[] {
  const mentah = [...(k.peringatan?.reasons ?? []), ...(k.risiko?.reasons ?? [])];
  const bersih = mentah
    .map((t) => t
      .replace(/model LightGBM/gi, 'perkiraan cuaca')
      .replace(/PM2\.5/gi, 'debu asap halus')
      .replace(/CAMS|FIRMS|NO2|CO\b/gi, 'satelit dan udara')
      .replace(/\s+/g, ' ')
      .trim())
    .filter((t, i, a) => t && a.indexOf(t) === i);
  return bersih.slice(0, 3);
}

export default function PrediksiScreen() {
  const tempat = useMemo(() => loadSavedPlace() ?? FALLBACK_PLACE, []);
  const params = useLocalSearchParams<{ asapFoto?: string; apiFoto?: string }>();
  const asapFoto = params.asapFoto != null ? Number(params.asapFoto) : null;
  const apiFoto = params.apiFoto != null ? Number(params.apiFoto) : null;
  const adaFoto = Number.isFinite(asapFoto) && Number.isFinite(apiFoto);

  const [keadaan, setKeadaan] = useState<Keadaan | null>(null);
  const [memuat, setMemuat] = useState(true);
  const [gagal, setGagal] = useState(false);
  const [rinci, setRinci] = useState(false);
  const ujiMode = useTestLevel();

  const muat = useCallback(async () => {
    setMemuat(true);
    setGagal(false);
    const [risiko, asap, peringatan] = await Promise.all([
      computeRisk(tempat).catch(() => null),
      fetchSmokeSpread(tempat),
      fetchAlertAssess(tempat),
    ]);
    if (!risiko && !asap && !peringatan) setGagal(true);
    setKeadaan({ risiko, asap, peringatan });
    setMemuat(false);
  }, [tempat]);

  useEffect(() => { muat(); }, [muat]);

  // Mode uji global mengganti suasana/sapaan presentasi saja; empat
  // jawaban dan angka di bawah tetap data asli.
  const suasana = ujiMode === 'bahaya' ? 'bahaya' : ujiMode === 'siaga' ? 'waspada' : suasanaDari(memuat ? null : keadaan);
  const gelapHero = suasana === 'bahaya';

  return (
    <ScrollView style={s.layar} contentContainerStyle={s.isi} showsVerticalScrollIndicator={false}>
      <LinearGradient
        colors={gelapHero ? ['#7A1E16', '#C2410C', '#F4F3ED'] : suasana === 'waspada' ? ['#7A4A00', '#FFB800', '#FFE9B8', '#F4F3ED'] : ['#064E3B', '#15803D', '#BFE3CD', '#F4F3ED']}
        locations={[0, 0.55, 0.85, 1]}
        start={{ x: 0, y: 0 }} end={{ x: 0.4, y: 1 }}
        style={s.hero}
      >
        <View pointerEvents="none" style={{ position: 'absolute', left: -24, top: -24, opacity: 0.12 }}>
          <MaterialCommunityIcons name="leaf" size={150} color="#FFFFFF" />
        </View>
        <View style={s.pill}><Feather name="map-pin" size={14} color={warna.rimba} /><Text style={s.pillTeks}>{tempat.name}</Text></View>
        {ujiMode ? <View style={[s.ujiPill, ujiMode === 'bahaya' && s.ujiPillBahaya]}><Feather name="alert-triangle" size={13} color={ujiMode === 'bahaya' ? '#B42318' : '#7A4A00'} /><Text style={[s.ujiPillTeks, ujiMode === 'bahaya' && s.ujiPillTeksBahaya]}>{TEST_LEVEL_LABEL[ujiMode]}</Text></View> : null}
        <View style={s.heroBaris}>
          <View style={s.heroTeks}>
            <Text style={s.sapa}>{ujiMode === 'bahaya' ? 'Mode uji: api sangat dekat. Pergi ke tempat aman sekarang.' : ujiMode === 'siaga' ? 'Mode uji: ada api yang mendekat. Siapkan tas darurat.' : sapaan(memuat ? null : keadaan)}</Text>
            <View style={s.subPill}><Text style={s.heroKecil}>{memuat ? 'Sebentar, Rimba memeriksa sekitar.' : 'Membantu bersiap, bukan pengganti petugas.'}</Text></View>
          </View>
          <ForestMascot ukuran={118} suasana={suasana} bernapas />
        </View>
      </LinearGradient>

      {gagal && !memuat ? (
        <Kartu>
          <Text style={s.judulKartu}>Rimba belum bisa melihat</Text>
          <Text style={s.badan}>Jaringan atau layanan perkiraan sedang tidak menjawab. Tidak ada angka yang dikarang di sini.</Text>
          <TombolTenang label="Coba lagi" utama onPress={muat} />
        </Kartu>
      ) : memuat ? (
        <Kartu>
          <View style={s.memuat}>
            <ActivityIndicator color={warna.lumut} />
            <Text style={s.badan}>Memeriksa lahan, udara, dan titik api…</Text>
          </View>
        </Kartu>
      ) : keadaan && (
        <>
          <Kartu>
            <Baris
              ikon="thermometer" judul="Keadaan lahan"
              kalimat={keadaan.risiko ? bahasaAwam.risiko(keadaan.risiko.score) : 'Belum ada kabar'}
              nilai={keadaan.risiko?.score ?? null}
              warnaBar={(keadaan.risiko?.score ?? 0) >= 75 ? warna.kritis : (keadaan.risiko?.score ?? 0) >= 40 ? warna.waspada : warna.daun}
            />
            <Pembatas />
            <Baris
              ikon="wind" judul="Udara dan asap"
              kalimat={keadaan.asap ? bahasaAwam.asap(keadaan.asap.smokeIndex, keadaan.asap.industrialPollutionLikely) : 'Belum ada kabar'}
              nilai={keadaan.asap?.smokeIndex ?? null}
              warnaBar={(keadaan.asap?.smokeIndex ?? 0) >= 70 ? warna.bahaya : warna.fajar}
            />
            <Pembatas />
            <Baris
              ikon="map-pin" judul="Api terdekat"
              kalimat={bahasaAwam.jarakApi(keadaan.peringatan?.nearestKm ?? keadaan.risiko?.nearestKm ?? null)}
              nilai={null}
              warnaBar={warna.kritis}
            />
            <Pembatas />
            <Baris
              ikon="camera" judul="Foto laporan terakhir"
              kalimat={adaFoto ? bahasaAwam.foto(asapFoto!, apiFoto!) : 'Belum ada foto yang dinilai'}
              nilai={adaFoto ? Math.max(asapFoto!, apiFoto!) : null}
              warnaBar={warna.lumut}
            />
          </Kartu>

          <Pressable
            accessibilityRole="button"
            accessibilityState={{ expanded: rinci }}
            accessibilityLabel={rinci ? 'Tutup alasan Rimba' : 'Lihat alasan Rimba'}
            onPress={() => setRinci((v) => !v)}
            style={s.rinciTombol}
          >
            <Text style={s.rinciTeks}>{rinci ? 'Tutup alasan' : 'Kenapa Rimba bilang begitu?'}</Text>
            <Feather name={rinci ? 'chevron-up' : 'chevron-down'} size={20} color={warna.rimba} />
          </Pressable>

          {rinci && (
            <Kartu>
              {alasanAwam(keadaan).map((a) => (
                <View key={a} style={s.alasan}>
                  <View style={s.titik} />
                  <Text style={[s.badan, { flex: 1 }]}>{a}</Text>
                </View>
              ))}
              <Text style={s.sumber}>Dilihat dari satelit titik api, keadaan udara, dan cuaca beberapa hari terakhir.</Text>
            </Kartu>
          )}

          <View style={s.aksi}>
            <View style={{ flex: 1 }}>
              <TombolTenang label="Lihat peta" utama onPress={() => router.push('/(tabs)/map' as any)} />
            </View>
            <View style={{ flex: 1 }}>
              <TombolTenang label="Lapor asap / api" onPress={() => router.push('/(tabs)/report' as any)} />
            </View>
          </View>
        </>
      )}
    </ScrollView>
  );
}

function Baris({ ikon, judul, kalimat, nilai, warnaBar }: {
  ikon: string; judul: string; kalimat: string; nilai: number | null; warnaBar: string;
}) {
  return (
    <View style={s.baris}>
      <View style={s.ikon}>
        <Feather name={ikon as any} size={20} color={warna.rimba} />
      </View>
      <View style={{ flex: 1, gap: 5 }}>
        <View style={s.barisAtas}>
          <Text style={s.judulBaris}>{judul}</Text>
          {nilai != null && <Text style={s.nilai}>{Math.round(nilai)}</Text>}
        </View>
        <Text style={s.kalimat}>{kalimat}</Text>
        {nilai != null && <BarSederhana nilai={nilai} warnaBar={warnaBar} />}
      </View>
    </View>
  );
}

function Pembatas() {
  return <View style={s.pembatas} />;
}

const s = StyleSheet.create({
  layar: { flex: 1, backgroundColor: warna.kertas },
  isi: { paddingHorizontal: 20, paddingBottom: 120, gap: ruang.m },
  hero: {
    marginHorizontal: -20, paddingTop: 58, paddingHorizontal: 20, paddingBottom: 64,
    borderBottomLeftRadius: 36, borderBottomRightRadius: 36, gap: 22, overflow: 'hidden',
  },
  pill: { alignSelf: 'flex-end', flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: 'rgba(255,255,255,0.92)', borderRadius: 999, paddingHorizontal: 14, paddingVertical: 8, shadowColor: '#052E22', shadowOpacity: 0.15, shadowRadius: 12, shadowOffset: { width: 0, height: 6 }, elevation: 4 },
  pillTeks: { fontFamily: huruf.keluarga, fontSize: 13, fontWeight: '700', color: warna.tinta },
  ujiPill: { alignSelf: 'flex-start', flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: '#FFF3D6', borderRadius: 999, paddingHorizontal: 12, paddingVertical: 7 },
  ujiPillBahaya: { backgroundColor: '#FEE4E2' },
  ujiPillTeks: { fontFamily: huruf.keluarga, fontSize: 11.5, fontWeight: '800', color: '#7A4A00' },
  ujiPillTeksBahaya: { color: '#B42318' },
  heroBaris: { flexDirection: 'row', alignItems: 'center', gap: ruang.s },
  heroTeks: { flex: 1, gap: 8 },
  tempat: { fontFamily: huruf.keluarga, ...huruf.kecil, color: warna.daunMuda },
  sapa: { fontFamily: huruf.keluarga, fontSize: 25, lineHeight: 32, fontWeight: '800', color: warna.putih, letterSpacing: -0.3 },
  subPill: { alignSelf: 'flex-start', backgroundColor: 'rgba(3,43,32,0.66)', borderRadius: 16, paddingHorizontal: 14, paddingVertical: 9, marginTop: 10 },
  heroKecil: { fontFamily: huruf.keluarga, fontSize: 13, lineHeight: 19, color: '#fff' },
  judulKartu: { fontFamily: huruf.keluarga, ...huruf.judul, color: warna.tinta },
  badan: { fontFamily: huruf.keluarga, ...huruf.badan, color: '#405047' },
  memuat: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 8 },
  baris: { flexDirection: 'row', gap: 14, alignItems: 'flex-start' },
  ikon: { width: 44, height: 44, borderRadius: 16, backgroundColor: warna.kabut, alignItems: 'center', justifyContent: 'center' },
  barisAtas: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', gap: 12 },
  judulBaris: { fontFamily: huruf.keluarga, fontSize: 13, lineHeight: 17, fontWeight: '700', color: warna.redup },
  nilai: { fontFamily: huruf.keluarga, fontSize: 24, lineHeight: 26, fontWeight: '800', color: warna.tinta },
  kalimat: { fontFamily: huruf.keluarga, fontSize: 17, lineHeight: 23, fontWeight: '700', color: warna.tinta },
  pembatas: { height: 1, backgroundColor: '#E7ECE4', marginLeft: 58 },
  rinciTombol: { minHeight: 48, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6 },
  rinciTeks: { fontFamily: huruf.keluarga, fontSize: 15, fontWeight: '700', color: warna.rimba },
  alasan: { flexDirection: 'row', gap: 10, alignItems: 'flex-start' },
  titik: { width: 8, height: 8, borderRadius: 4, backgroundColor: warna.daun, marginTop: 8 },
  sumber: { fontFamily: huruf.keluarga, fontSize: 12.5, lineHeight: 18, color: warna.redup },
  aksi: { flexDirection: 'row', gap: 12 },
});
