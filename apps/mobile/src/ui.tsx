import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { router } from 'expo-router';

export const GREEN = '#064E3B';
export const GREEN2 = '#006855';
export const DARK = '#17211D';
export const MINT = '#E7F3EC';
export const CREAM = '#FAF8F2';
export const MUTED = '#5C665F';

export function TopBar({ title, sub }: { title: string; sub?: string }) {
  return (
    <View style={s.topRow}>
      <Pressable style={s.backBtn} onPress={() => router.back()}><Feather name="chevron-left" size={18} color={DARK} /></Pressable>
      <View style={{ flex: 1 }}>
        <Text style={s.topTitle}>{title}</Text>
        {sub ? <Text style={s.topSub}>{sub}</Text> : null}
      </View>
      <View style={{ width: 32 }} />
    </View>
  );
}
export function PrimaryBtn({ label, onPress, color = GREEN }: { label: string; onPress: () => void; color?: string }) {
  return <Pressable style={[s.primary, { backgroundColor: color }]} onPress={onPress}><Text style={s.primaryText}>{label}</Text></Pressable>;
}
export function Chip({ label, active, onPress }: { label: string; active?: boolean; onPress?: () => void }) {
  return <Pressable onPress={onPress} style={[s.chip, active && s.chipActive]}><Text style={[s.chipText, active && { color: '#fff' }]}>{label}</Text></Pressable>;
}
export const s = StyleSheet.create({
  page: { flex: 1, backgroundColor: CREAM },
  content: { paddingHorizontal: 24, paddingTop: 52, paddingBottom: 36, gap: 16 },
  topRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  backBtn: { width: 32, height: 32, borderRadius: 16, backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: '#E5E7EB' },
  topTitle: { fontFamily: 'PlusJakartaSans', fontSize: 17, fontWeight: '700', color: DARK, textAlign: 'center' },
  topSub: { fontFamily: 'PlusJakartaSans', fontSize: 12, color: MUTED, textAlign: 'center', marginTop: 2 },
  h1: { fontFamily: 'PlusJakartaSans', fontSize: 26, fontWeight: '800', color: DARK, lineHeight: 32 },
  h2: { fontFamily: 'PlusJakartaSans', fontSize: 19, fontWeight: '800', color: DARK },
  body: { fontFamily: 'PlusJakartaSans', fontSize: 14, color: '#3D5A50', lineHeight: 21 },
  small: { fontFamily: 'PlusJakartaSans', fontSize: 12.5, color: MUTED, lineHeight: 18 },
  card: { backgroundColor: '#fff', borderRadius: 18, borderWidth: 1, borderColor: '#E5E7EB', padding: 18, gap: 8 },
  primary: { borderRadius: 999, height: 54, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 20 },
  primaryText: { fontFamily: 'PlusJakartaSans', fontSize: 15, fontWeight: '700', color: '#fff' },
  chip: { borderRadius: 999, borderWidth: 1, borderColor: '#CBD5CE', paddingHorizontal: 14, paddingVertical: 8, backgroundColor: '#fff' },
  chipActive: { backgroundColor: GREEN, borderColor: GREEN },
  chipText: { fontFamily: 'PlusJakartaSans', fontSize: 12.5, fontWeight: '600', color: DARK },
  label: { fontFamily: 'PlusJakartaSans', fontSize: 11, fontWeight: '800', letterSpacing: 1, color: MUTED },
  input: { backgroundColor: '#fff', borderWidth: 1, borderColor: '#E5E7EB', borderRadius: 14, paddingHorizontal: 16, height: 52, fontFamily: 'PlusJakartaSans', fontSize: 14, color: DARK },
});
