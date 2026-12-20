import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { colors, spacing } from '@alertforest/shared';
import { useLocale } from '../../src/locale';

export default function Screen() {
  const { tr } = useLocale();
  return <View style={styles.screen}><Text style={styles.title}>{tr('learnTitle')}</Text></View>;
}
const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.surface, padding: spacing.lg, paddingTop: 56 },
  title: { fontSize: 24, fontWeight: '800', color: colors.forestGreen },
});
