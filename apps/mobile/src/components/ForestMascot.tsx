// Rimba, maskot AlertForest: biji hutan kecil bertunas daun.
// Bentuknya sengaja sederhana agar terbaca di tab 44px dan tetap lucu
// di layar prediksi 132px. Ekspresi mengikuti keadaan, bukan hiasan.
import { useEffect, useRef } from 'react';
import { AccessibilityInfo, Animated } from 'react-native';
import Svg, { Circle, Defs, Ellipse, LinearGradient, Path, Stop } from 'react-native-svg';
import { gerak } from '../design/tokens';

export type SuasanaMaskot = 'aman' | 'waspada' | 'bahaya' | 'tidur';

const LABEL: Record<SuasanaMaskot, string> = {
  aman: 'Rimba, penjaga hutan, terlihat tenang',
  waspada: 'Rimba, penjaga hutan, terlihat waspada',
  bahaya: 'Rimba, penjaga hutan, terlihat khawatir',
  tidur: 'Rimba, penjaga hutan, sedang menunggu data',
};

export function ForestMascot({
  ukuran = 72,
  suasana = 'aman',
  bernapas = true,
}: {
  ukuran?: number;
  suasana?: SuasanaMaskot;
  bernapas?: boolean;
}) {
  const napas = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (!bernapas) return;
    let putaran: Animated.CompositeAnimation | null = null;
    let hidup = true;
    AccessibilityInfo.isReduceMotionEnabled().then((kurangi) => {
      if (!hidup || kurangi) return;
      putaran = Animated.loop(
        Animated.sequence([
          Animated.timing(napas, { toValue: 1, duration: gerak.napasMaskot / 2, useNativeDriver: true }),
          Animated.timing(napas, { toValue: 0, duration: gerak.napasMaskot / 2, useNativeDriver: true }),
        ]),
      );
      putaran.start();
    });
    return () => { hidup = false; putaran?.stop(); };
  }, [bernapas, napas]);

  const mataY = suasana === 'tidur' ? 62 : 60;
  const mulut =
    suasana === 'bahaya' ? 'M54 76 Q60 71 66 76' :
    suasana === 'waspada' ? 'M54 75 Q60 73 66 75' :
    suasana === 'tidur' ? 'M56 75 Q60 77 64 75' :
    'M53 73 Q60 79 67 73';

  return (
    <Animated.View
      accessible
      accessibilityRole="image"
      accessibilityLabel={LABEL[suasana]}
      style={{
        width: ukuran, height: ukuran,
        transform: [
          { translateY: napas.interpolate({ inputRange: [0, 1], outputRange: [0, -2.5] }) },
          { scale: napas.interpolate({ inputRange: [0, 1], outputRange: [1, 1.018] }) },
        ],
      }}
    >
      <Svg width={ukuran} height={ukuran} viewBox="0 0 120 120">
        <Defs>
          <LinearGradient id="badan" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor="#FFF8E8" />
            <Stop offset="1" stopColor="#EBD9B4" />
          </LinearGradient>
          <LinearGradient id="daun" x1="0" y1="1" x2="1" y2="0">
            <Stop offset="0" stopColor="#0B6B4F" />
            <Stop offset="1" stopColor="#35A66B" />
          </LinearGradient>
        </Defs>

        {/* bayangan tanah */}
        <Ellipse cx="60" cy="108" rx="27" ry="5" fill="#052E22" opacity="0.14" />

        {/* tunas daun, ciri Rimba */}
        <Path d="M60 34 C58 24 52 17 42 14 C44 25 50 32 60 34 Z" fill="url(#daun)" />
        <Path d="M61 34 C63 22 70 14 81 12 C80 24 73 32 61 34 Z" fill="#35A66B" />
        <Path d="M60 38 C60 32 60 27 61 21" stroke="#0B6B4F" strokeWidth="3" strokeLinecap="round" fill="none" />

        {/* badan biji membulat */}
        <Path
          d="M60 30 C82 30 94 48 94 70 C94 94 79 106 60 106 C41 106 26 94 26 70 C26 48 38 30 60 30 Z"
          fill="url(#badan)"
        />
        {/* serat biji sangat tipis */}
        <Path d="M38 52 C34 68 37 86 46 98" stroke="#D9C49A" strokeWidth="2" strokeLinecap="round" fill="none" opacity="0.55" />
        <Path d="M82 52 C86 68 83 86 74 98" stroke="#D9C49A" strokeWidth="2" strokeLinecap="round" fill="none" opacity="0.55" />

        {/* tangan kecil */}
        <Path d="M29 76 C21 79 18 85 20 90 C25 90 30 86 32 81 Z" fill="#E4CFA3" />
        <Path d="M91 76 C99 79 102 85 100 90 C95 90 90 86 88 81 Z" fill="#E4CFA3" />

        {/* pipi */}
        <Ellipse cx="42" cy="72" rx="6" ry="3.6" fill="#F2A65A" opacity={suasana === 'bahaya' ? 0.28 : 0.42} />
        <Ellipse cx="78" cy="72" rx="6" ry="3.6" fill="#F2A65A" opacity={suasana === 'bahaya' ? 0.28 : 0.42} />

        {/* mata */}
        {suasana === 'tidur' ? (
          <>
            <Path d="M43 62 Q48 65 53 62" stroke="#26332B" strokeWidth="3" strokeLinecap="round" fill="none" />
            <Path d="M67 62 Q72 65 77 62" stroke="#26332B" strokeWidth="3" strokeLinecap="round" fill="none" />
          </>
        ) : (
          <>
            <Circle cx="48" cy={mataY} r={suasana === 'bahaya' ? 4.4 : 3.8} fill="#26332B" />
            <Circle cx="72" cy={mataY} r={suasana === 'bahaya' ? 4.4 : 3.8} fill="#26332B" />
            <Circle cx="49.4" cy={mataY - 1.4} r="1.15" fill="#FFFFFF" />
            <Circle cx="73.4" cy={mataY - 1.4} r="1.15" fill="#FFFFFF" />
          </>
        )}

        {/* alis hanya saat keadaan berubah */}
        {suasana === 'waspada' && (
          <>
            <Path d="M43 52 L53 50" stroke="#7A5C33" strokeWidth="2.6" strokeLinecap="round" />
            <Path d="M77 52 L67 50" stroke="#7A5C33" strokeWidth="2.6" strokeLinecap="round" />
          </>
        )}
        {suasana === 'bahaya' && (
          <>
            <Path d="M43 50 L53 54" stroke="#7A5C33" strokeWidth="2.8" strokeLinecap="round" />
            <Path d="M77 50 L67 54" stroke="#7A5C33" strokeWidth="2.8" strokeLinecap="round" />
          </>
        )}

        <Path d={mulut} stroke="#26332B" strokeWidth="3" strokeLinecap="round" fill="none" />
      </Svg>
    </Animated.View>
  );
}
