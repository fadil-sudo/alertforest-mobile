// Tab tengah maskot. Lingkaran pas: gambar badge Rimba mengisi penuh
// lingkaran 64, cincin putih rata di semua sisi, label sejajar tab lain.
import { useRef } from 'react';
import { Animated, Image, Pressable, StyleSheet, Text, View } from 'react-native';
import type { SuasanaMaskot } from './ForestMascot';
import { bayangan, huruf, warna } from '../design/tokens';

const D = 64; // diameter lingkaran, satu angka untuk semua ukuran turunannya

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
        <View style={[s.lingkaran, bayangan.melayang, aktif && s.lingkaranAktif]}>
          <Image
            source={aktif ? require('../../assets/rimba.gif') : require('../../assets/rimba.png')}
            style={s.gambar}
            resizeMode="cover"
            accessibilityLabel="Rimba, maskot AlertForest"
          />
          {suasana === 'bahaya' && <View style={s.tanda} />}
        </View>
        <Text style={[s.label, aktif && { color: warna.rimba }]}>Rimba</Text>
      </Animated.View>
    </Pressable>
  );
}

const s = StyleSheet.create({
  sentuh: { flex: 1, alignItems: 'center', justifyContent: 'flex-end' },
  lingkaran: {
    width: D, height: D, borderRadius: D / 2,
    marginTop: -D / 2, // naik setengah diameter dari garis atas bar
    borderWidth: 4, borderColor: warna.kertas,
    backgroundColor: warna.rimba,
    overflow: 'hidden',
  },
  lingkaranAktif: { borderColor: warna.daunMuda },
  // Gambar badge sudah bulat; diisi penuh agar tidak ada celah cincin.
  gambar: { width: '100%', height: '100%' },
  tanda: {
    position: 'absolute', top: 4, right: 4, width: 13, height: 13,
    borderRadius: 7, backgroundColor: warna.kritis, borderWidth: 2, borderColor: warna.putih,
  },
  label: {
    fontFamily: huruf.keluarga, fontSize: 12, fontWeight: '700',
    color: '#7A8B80', marginTop: 3, lineHeight: 15,
  },
});
