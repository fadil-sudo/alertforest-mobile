// Tab tengah maskot. Rimba naik sedikit dari bar, seperti mengintip,
// dan menjadi pintu ke layar prediksi. Label tetap ada agar warga baru
// tidak perlu menebak fungsi ikon lucu ini.
import { useRef } from 'react';
import { Animated, Pressable, StyleSheet, Text, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { ForestMascot, SuasanaMaskot } from './ForestMascot';
import { bayangan, gerak, huruf, warna } from '../design/tokens';

export function MascotTabButton({
  aktif = false,
  suasana = 'aman',
  onPress,
}: {
  aktif?: boolean;
  suasana?: SuasanaMaskot;
  onPress: () => void;
}) {
  const skala = useRef(new Animated.Value(1)).current;
  const tekan = (ke: number) =>
    Animated.spring(skala, { toValue: ke, useNativeDriver: true, speed: 24, bounciness: 5 }).start();

  return (
    <Pressable
      accessibilityRole="tab"
      accessibilityState={{ selected: aktif }}
      accessibilityLabel="Tanya Rimba, lihat perkiraan keadaan hutan"
      accessibilityHint="Membuka ringkasan perkiraan dalam bahasa sederhana"
      onPress={onPress}
      onPressIn={() => tekan(0.94)}
      onPressOut={() => tekan(1)}
      style={s.sentuh}
    >
      <Animated.View style={{ transform: [{ scale: skala }], alignItems: 'center' }}>
        <LinearGradient
          colors={aktif ? ['#052E22', '#0B6B4F'] : ['#0B6B4F', '#35A66B']}
          start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}
          style={[s.lingkaran, bayangan.melayang]}
        >
          <View style={s.maskot}>
            <ForestMascot ukuran={46} suasana={suasana} bernapas={aktif} />
          </View>
          {suasana === 'bahaya' && <View style={s.tanda} />}
        </LinearGradient>
        <Text style={[s.label, aktif && { color: warna.rimba }]}>Rimba</Text>
      </Animated.View>
    </Pressable>
  );
}

const s = StyleSheet.create({
  sentuh: { flex: 1, minHeight: 64, alignItems: 'center', justifyContent: 'flex-end' },
  lingkaran: {
    width: 62, height: 62, borderRadius: 31, marginTop: -26,
    borderWidth: 4, borderColor: warna.kertas,
    alignItems: 'center', justifyContent: 'center', overflow: 'visible',
  },
  maskot: { marginTop: 8 },
  tanda: {
    position: 'absolute', top: 2, right: 2, width: 13, height: 13,
    borderRadius: 7, backgroundColor: warna.kritis, borderWidth: 2, borderColor: warna.putih,
  },
  label: {
    fontFamily: huruf.keluarga, fontSize: 12, fontWeight: '700',
    color: '#7A8B80', marginTop: 3,
  },
});
