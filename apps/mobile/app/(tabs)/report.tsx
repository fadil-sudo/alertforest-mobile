import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { colors, radius, spacing } from '@alertforest/shared';
import { useLocale } from '../../src/locale';

// Tab Report membuka dua pilihan (sesuai prototype Popup Report).
export default function ReportScreen() {
  const { tr } = useLocale();
  return (
    <View style={styles.screen}>
      <Text style={styles.title}>{tr('tabReport')}</Text>
      <Pressable style={styles.btn}><Text style={styles.btnText}>{tr('reportIncident')}</Text></Pressable>
      <Pressable style={[styles.btn, styles.btnAlt]}><Text style={styles.btnText}>{tr('reportSafePoint')}</Text></Pressable>
    </View>
  );
}
const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.surface, padding: spacing.lg, paddingTop: 56, gap: spacing.md },
  title: { fontSize: 24, fontWeight: '800', color: colors.forestGreen },
  btn: { backgroundColor: colors.forestGreen, borderRadius: radius.md, paddingVertical: 14, alignItems: 'center' },
  btnAlt: { backgroundColor: colors.forestSurface },
  btnText: { color: colors.white, fontWeight: '700' },
});
