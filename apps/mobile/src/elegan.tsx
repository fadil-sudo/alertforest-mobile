// Bahasa visual ui-elegan: hutan dalam, tenang, sedikit kata.
// Satu momen gerak per layar (masuk perlahan), gradien hanya di hero.
import { useEffect, useRef, type ReactNode } from 'react';
import { Animated, Pressable, StyleSheet, Text, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Feather } from '@expo/vector-icons';

export const C = {
  deep: '#04382A', green: '#064E3B', leaf: '#1B7A4D', mint: '#DDEEE3',
  cream: '#F6F3EA', ink: '#16211C', muted: '#66736B', line: '#E3E0D2',
  amber: '#B7791F', amberBg: '#FAF0DA', red: '#C22E24', redBg: '#FBE9E6',
  white: '#FFFFFF',
};
export const F = 'PlusJakartaSans';

export function FadeIn({ children, delay = 0 }: { children: ReactNode; delay?: number }) {
  const v = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.timing(v, { toValue: 1, duration: 520, delay, useNativeDriver: true }).start();
  }, [v, delay]);
  return (
    <Animated.View style={{ opacity: v, transform: [{ translateY: v.interpolate({ inputRange: [0, 1], outputRange: [14, 0] }) }] }}>
      {children}
    </Animated.View>
  );
}

export function Hero({ tone = 'aman', kicker, title, sub, children }: {
  tone?: 'aman' | 'siaga' | 'bahaya'; kicker: string; title: string; sub?: string; children?: ReactNode;
}) {
  const colors = tone === 'bahaya' ? ['#7A1E16', '#C22E24'] : tone === 'siaga' ? ['#6B4A08', '#B7791F'] : [C.deep, C.leaf];
  return (
    <LinearGradient colors={colors as any} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={st.hero}>
      <View style={st.heroLeaf} />
      <Text style={st.kicker}>{kicker}</Text>
      <Text style={st.heroTitle}>{title}</Text>
      {sub ? <Text style={st.heroSub}>{sub}</Text> : null}
      {children}
    </LinearGradient>
  );
}

export function BigBtn({ label, icon, onPress, tone = 'green' }: {
  label: string; icon?: any; onPress: () => void; tone?: 'green' | 'red' | 'ghost';
}) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress}
      style={[st.btn, tone === 'red' && { backgroundColor: C.red }, tone === 'ghost' && st.btnGhost]}>
      {icon ? <Feather name={icon} size={18} color={tone === 'ghost' ? C.green : '#fff'} /> : null}
      <Text style={[st.btnText, tone === 'ghost' && { color: C.green }]}>{label}</Text>
    </Pressable>
  );
}

export function Empty({ icon, title, sub }: { icon: any; title: string; sub: string }) {
  return (
    <View style={st.empty}>
      <View style={st.emptyIcon}><Feather name={icon} size={24} color={C.leaf} /></View>
      <Text style={st.emptyTitle}>{title}</Text>
      <Text style={st.emptySub}>{sub}</Text>
    </View>
  );
}

export const st = StyleSheet.create({
  page: { flex: 1, backgroundColor: C.cream },
  content: { paddingHorizontal: 20, paddingTop: 56, paddingBottom: 40, gap: 18 },
  hero: { borderRadius: 28, padding: 24, gap: 6, overflow: 'hidden' },
  heroLeaf: { position: 'absolute', right: -46, top: -46, width: 150, height: 150, borderRadius: 75, backgroundColor: 'rgba(255,255,255,0.10)' },
  kicker: { fontFamily: F, fontSize: 12.5, fontWeight: '700', color: 'rgba(255,255,255,0.75)' },
  heroTitle: { fontFamily: F, fontSize: 30, fontWeight: '800', color: '#fff', lineHeight: 36 },
  heroSub: { fontFamily: F, fontSize: 15, color: 'rgba(255,255,255,0.88)', lineHeight: 22 },
  h2: { fontFamily: F, fontSize: 19, fontWeight: '800', color: C.ink },
  body: { fontFamily: F, fontSize: 15, color: '#3C4A42', lineHeight: 23 },
  small: { fontFamily: F, fontSize: 13, color: C.muted, lineHeight: 19 },
  card: { backgroundColor: C.white, borderRadius: 22, borderWidth: 1, borderColor: C.line, padding: 18, gap: 8 },
  btn: { minHeight: 56, borderRadius: 999, backgroundColor: C.green, flexDirection: 'row', gap: 9, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 20 },
  btnGhost: { backgroundColor: 'transparent', borderWidth: 1.5, borderColor: C.green },
  btnText: { fontFamily: F, fontSize: 16, fontWeight: '700', color: '#fff' },
  empty: { alignItems: 'center', gap: 8, paddingVertical: 26, paddingHorizontal: 18 },
  emptyIcon: { width: 56, height: 56, borderRadius: 28, backgroundColor: C.mint, alignItems: 'center', justifyContent: 'center' },
  emptyTitle: { fontFamily: F, fontSize: 17, fontWeight: '800', color: C.ink, textAlign: 'center' },
  emptySub: { fontFamily: F, fontSize: 14, color: C.muted, lineHeight: 21, textAlign: 'center' },
});
