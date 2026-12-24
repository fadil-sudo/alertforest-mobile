import { Image } from 'react-native';
export type SuasanaMaskot = 'aman' | 'waspada' | 'bahaya' | 'menunggu';
export function ForestMascot({ ukuran = 96, bernapas = false }: { ukuran?: number; suasana?: SuasanaMaskot; bernapas?: boolean }) {
  return <Image source={bernapas ? require('../../assets/rimba.gif') : require('../../assets/rimba.png')} style={{ width: ukuran, height: ukuran, borderRadius: ukuran / 2 }} resizeMode="cover" accessibilityLabel="Rimba, maskot AlertForest" />;
}
