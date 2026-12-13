import React from 'react';
import { StyleSheet, Text, TextStyle, View, ViewStyle } from 'react-native';
import { useAppTheme } from '../hooks';
import { AbqCrownLogo } from './AbqCrownLogo';
import { GradientSurface } from './GradientSurface';

interface AuthHeaderCardProps {
  badge: string;
  title: string;
  subtitle: string;
}

/**
 * Shared royal ABQ crown hero header used across authentication screens.
 */
export function AuthHeaderCard({ badge, title, subtitle }: AuthHeaderCardProps) {
  const { colors, radius, spacing, typography } = useAppTheme();

  const cardStyle: ViewStyle = {
    borderRadius: radius.xl,
    borderColor: colors.heroBorder,
    borderWidth: 1,
    padding: spacing.xl,
    shadowColor: colors.heroOrbGold,
  };

  const orbGoldStyle: ViewStyle = { backgroundColor: colors.heroOrbGold };
  const orbRubyStyle: ViewStyle = { backgroundColor: colors.heroOrbRuby };
  const badgeStyle: ViewStyle = { borderRadius: radius.full };
  const titleStyle: TextStyle = { color: colors.heroText };
  const subtitleStyle: TextStyle = { color: colors.heroSubtext };

  return (
    <GradientSurface stops={colors.heroStops} style={[styles.card, cardStyle]}>
      <View pointerEvents="none" style={[styles.orbGold, orbGoldStyle]} />
      <View pointerEvents="none" style={[styles.orbRuby, orbRubyStyle]} />

      <View style={styles.brandRow}>
        <View style={styles.logoWrap}>
          <AbqCrownLogo size="sm" />
        </View>
        <View style={[styles.badgePill, badgeStyle]}>
          <Text style={[typography.caption, styles.badgeText]}>{badge}</Text>
        </View>
      </View>

      <Text style={[typography.display, styles.title, titleStyle]}>{title}</Text>
      <Text style={[typography.body, subtitleStyle]}>{subtitle}</Text>
    </GradientSurface>
  );
}

const styles = StyleSheet.create({
  card: {
    marginBottom: 20,
    elevation: 8,
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.22,
    shadowRadius: 16,
  },
  orbGold: {
    position: 'absolute',
    width: 170,
    height: 170,
    borderRadius: 85,
    top: -65,
    right: -45,
    opacity: 0.22,
  },
  orbRuby: {
    position: 'absolute',
    width: 150,
    height: 150,
    borderRadius: 75,
    bottom: -70,
    left: -50,
    opacity: 0.22,
  },
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 14,
  },
  logoWrap: {
    marginLeft: -8,
    marginTop: -6,
  },
  badgePill: {
    backgroundColor: 'rgba(255, 255, 255, 0.10)',
    borderWidth: 1,
    borderColor: 'rgba(245, 196, 81, 0.30)',
    paddingHorizontal: 12,
    paddingVertical: 5,
  },
  badgeText: {
    color: '#F5C451',
  },
  title: {
    marginBottom: 6,
  },
});
