import { ReactNode, useEffect, useRef } from 'react';
import { AccessibilityInfo, Animated, Pressable, StyleSheet, Text, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { bayangan, bentuk, gerak, huruf, ruang, warna } from './tokens';

export function Kartu({ children, gelap = false }: { children: ReactNode; gelap?: boolean }) {
  const muncul = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    let hidup = true;
    AccessibilityInfo.isReduceMotionEnabled().then((kurangi) => {
      if (!hidup) return;
      if (kurangi) muncul.setValue(1);
      else Animated.timing(muncul, { toValue: 1, duration: gerak.muncul, useNativeDriver: true }).start();
    });
    return () => { hidup = false; };
  }, [muncul]);
  const isi = <View style={s.isi}>{children}</View>;
  return (
    <Animated.View style={{ opacity: muncul, transform: [{ translateY: muncul.interpolate({ inputRange: [0, 1], outputRange: [10, 0] }) }] }}>
      {gelap ? (
        <LinearGradient colors={['#052E22', '#0B6B4F']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={[s.kartu, bayangan.lembut]}>{isi}</LinearGradient>
      ) : (
        <View style={[s.kartu, s.terang, bayangan.lembut]}>{isi}</View>
      )}
    </Animated.View>
  );
}

export function BarSederhana({ nilai, warnaBar = warna.daun }: { nilai: number; warnaBar?: string }) {
  const lebar = Math.max(0, Math.min(100, nilai));
  return (
    <View style={s.rel} accessibilityRole="progressbar" accessibilityValue={{ min: 0, max: 100, now: Math.round(lebar) }}>
      <View style={[s.isian, { width: `${lebar}%`, backgroundColor: warnaBar }]} />
    </View>
  );
}

export function TombolTenang({ label, onPress, utama = false }: { label: string; onPress: () => void; utama?: boolean }) {
  const skala = useRef(new Animated.Value(1)).current;
  const tekan = (ke: number) => Animated.timing(skala, { toValue: ke, duration: gerak.tekan, useNativeDriver: true }).start();
  return (
    <Pressable
      accessibilityRole="button" accessibilityLabel={label}
      onPress={onPress} onPressIn={() => tekan(0.97)} onPressOut={() => tekan(1)}
      style={{ minHeight: 48 }}
    >
      <Animated.View style={[s.tombol, utama ? s.tombolUtama : s.tombolBiasa, { transform: [{ scale: skala }] }]}>
        <Text style={[s.tombolTeks, utama && { color: warna.putih }]}>{label}</Text>
      </Animated.View>
    </Pressable>
  );
}

const s = StyleSheet.create({
  kartu: { ...bentuk.kartu, overflow: 'hidden' },
  terang: { backgroundColor: warna.putih, borderWidth: 1, borderColor: '#E2E8DF' },
  isi: { padding: ruang.l, gap: ruang.s },
  rel: { height: 8, borderRadius: 999, backgroundColor: '#E4EAE2', overflow: 'hidden' },
  isian: { height: '100%', borderRadius: 999 },
  tombol: { minHeight: 48, borderRadius: 999, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 20 },
  tombolUtama: { backgroundColor: warna.rimba },
  tombolBiasa: { backgroundColor: warna.kabut },
  tombolTeks: { fontFamily: huruf.keluarga, ...huruf.kecil, color: warna.rimba, fontSize: 14 },
});
