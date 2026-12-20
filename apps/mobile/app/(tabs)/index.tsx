import React from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { colors, radius, riskColors, spacing } from '@alertforest/shared';
import { useLocale } from '../../src/locale';

// Dashboard risiko — data simulasi Harjosari; diganti API /risk/current tahap berikut.
const risk = { score: 52, level: 'moderate' as const, nearestKm: 3.3, count: 2, radiusKm: 5 };

export default function HomeScreen() {
  const { locale, setLocale, tr } = useLocale();
  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      <View style={styles.header}>
        <View>
          <Text style={styles.wordmark}>AlertForest</Text>
          <Text style={styles.tagline}>{tr('appTagline')}</Text>
        </View>
        <Pressable style={styles.langBtn} onPress={() => setLocale(locale === 'id' ? 'en' : 'id')}>
          <Text style={styles.langText}>{locale === 'id' ? 'EN' : 'ID'}</Text>
        </Pressable>
      </View>
      <View style={styles.card}>
        <Text style={styles.overline}>{tr('currentAreaRisk').toUpperCase()}</Text>
        <Text style={[styles.level, { color: riskColors[risk.level] }]}>{tr(risk.level).toUpperCase()}</Text>
        <Text style={styles.score}>{risk.score}<Text style={styles.scoreMax}>/100</Text></Text>
        <Text style={styles.meta}>Harjosari, Pekanbaru</Text>
        <Text style={styles.meta}>{tr('nearestHotspot')}: {risk.nearestKm} km · {risk.count} {tr('hotspotsInRadius')} {risk.radiusKm} km</Text>
        <Pressable style={styles.cta}><Text style={styles.ctaText}>{tr('viewRiskDetails')}</Text></Pressable>
      </View>
    </ScrollView>
  );
}
const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.surface },
  content: { padding: spacing.lg, paddingTop: 56, gap: spacing.lg },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' },
  wordmark: { fontSize: 24, fontWeight: '800', color: colors.forestGreen },
  tagline: { fontSize: 13, color: colors.secondaryNeutral },
  langBtn: { backgroundColor: colors.backgroundMint, borderRadius: radius.pill, paddingHorizontal: 12, paddingVertical: 6 },
  langText: { fontWeight: '700', color: colors.forestGreen },
  card: { backgroundColor: colors.white, borderRadius: radius.lg, padding: spacing.lg, gap: spacing.sm, borderWidth: 1, borderColor: colors.border },
  overline: { fontSize: 11, fontWeight: '700', letterSpacing: 1, color: colors.secondaryNeutral },
  level: { fontSize: 28, fontWeight: '800' },
  score: { fontSize: 40, fontWeight: '800', color: colors.text },
  scoreMax: { fontSize: 16, color: colors.secondaryNeutral },
  meta: { fontSize: 14, color: colors.text },
  cta: { backgroundColor: colors.forestGreen, borderRadius: radius.md, paddingVertical: 12, alignItems: 'center', marginTop: spacing.sm },
  ctaText: { color: colors.white, fontWeight: '700' },
});
