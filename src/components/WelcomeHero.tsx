import React from 'react';
import {
  Pressable,
  StyleSheet,
  Text,
  TextStyle,
  View,
  ViewStyle,
} from 'react-native';
import { useAppTheme } from '../hooks';
import { GradientSurface } from './GradientSurface';

interface WelcomeHeroProps {
  greeting: string;
  guestName?: string;
  appName: string;
  hours: string;
  tagline: string;
  ctaLabel: string;
  onPressCta: () => void;
}

/**
 * Royal restaurant welcome hero banner displayed at the top of the Home screen.
 */
export function WelcomeHero({
  greeting,
  guestName,
  appName,
  hours,
  tagline,
  ctaLabel,
  onPressCta,
}: WelcomeHeroProps) {
  const { colors, radius, spacing, typography } = useAppTheme();

  const cardThemeStyle: ViewStyle = {
    borderRadius: radius.xl,
    borderColor: colors.heroBorder,
    borderWidth: 1.2,
    padding: spacing.xl,
    shadowColor: colors.heroOrbGold,
  };

  const orbGoldStyle: ViewStyle = { backgroundColor: colors.heroOrbGold };
  const orbRubyStyle: ViewStyle = { backgroundColor: colors.heroOrbRuby };
  const orbPlumStyle: ViewStyle = { backgroundColor: colors.heroOrbPlum };
  const pillStyle: ViewStyle = { borderRadius: radius.full };
  const dotStyle: ViewStyle = { backgroundColor: colors.emerald };
  const accentRuleStyle: ViewStyle = { backgroundColor: colors.heroOrbGold };
  const highlightChipStyle: ViewStyle = {
    backgroundColor: 'rgba(255, 255, 255, 0.06)',
    borderColor: 'rgba(245, 196, 81, 0.20)',
    borderRadius: radius.full,
  };

  const ctaButtonStyle: ViewStyle = {
    backgroundColor: colors.gold,
    borderRadius: radius.full,
    shadowColor: colors.gold,
  };

  const titleTextStyle: TextStyle = { color: colors.heroText };
  const subtitleTextStyle: TextStyle = { color: colors.heroSubtext };
  const salutationAccentStyle: TextStyle = { color: colors.heroOrbGold };
  const highlightTextStyle: TextStyle = { color: colors.heroSubtext };
  const firstName =
    guestName?.trim().split(/\s+/).filter(Boolean)[0] || 'Guest';

  return (
    <GradientSurface
      stops={colors.heroStops}
      style={[styles.card, cardThemeStyle]}>
      <View pointerEvents="none" style={[styles.orbPlum, orbPlumStyle]} />
      <View pointerEvents="none" style={[styles.orbGold, orbGoldStyle]} />
      <View pointerEvents="none" style={[styles.orbRuby, orbRubyStyle]} />

      <View style={styles.topRow}>
        <View style={[styles.statusPill, pillStyle]}>
          <View style={[styles.statusDot, dotStyle]} />
          <Text style={[typography.caption, styles.statusText]}>{hours}</Text>
        </View>
      </View>

      <Text
        testID="welcome-salutation"
        style={[
          typography.display,
          styles.greetingText,
          salutationAccentStyle,
        ]}>
        {greeting}, {firstName}
      </Text>
      <Text style={[typography.display, styles.titleText, titleTextStyle]}>
        Welcome to {appName} Dining
      </Text>
      <View style={[styles.accentRule, accentRuleStyle]} />

      <Text style={[typography.body, styles.subtitleText, subtitleTextStyle]}>
        {tagline}
      </Text>

      <View style={styles.highlightsRow}>
        <View style={[styles.highlightChip, highlightChipStyle]}>
          <Text style={[typography.caption, highlightTextStyle]}>
            ✦ 56+ Royal Dishes
          </Text>
        </View>
        <View style={[styles.highlightChip, highlightChipStyle]}>
          <Text style={[typography.caption, highlightTextStyle]}>
            ♛ 3D Live Seating
          </Text>
        </View>
      </View>

      <View style={styles.actionsRow}>
        <Pressable
          testID="welcome-explore-menu-button"
          accessibilityRole="button"
          onPress={onPressCta}
          style={({ pressed }) => [
            styles.ctaButton,
            ctaButtonStyle,
            pressed && styles.ctaPressed,
          ]}>
          <Text style={styles.ctaLabel}>{ctaLabel}</Text>
          <View style={styles.ctaArrowBadge}>
            <Text style={styles.ctaArrow}>→</Text>
          </View>
        </Pressable>
      </View>
    </GradientSurface>
  );
}

const styles = StyleSheet.create({
  card: {
    elevation: 8,
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.25,
    shadowRadius: 18,
  },
  orbPlum: {
    position: 'absolute',
    width: 240,
    height: 240,
    borderRadius: 120,
    top: -120,
    left: -80,
    opacity: 0.08,
  },
  orbGold: {
    position: 'absolute',
    width: 220,
    height: 220,
    borderRadius: 110,
    top: -85,
    right: -75,
    opacity: 0.08,
  },
  orbRuby: {
    position: 'absolute',
    width: 190,
    height: 190,
    borderRadius: 95,
    bottom: -105,
    right: -20,
    opacity: 0.09,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 14,
  },
  statusPill: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.07)',
    borderWidth: 1,
    borderColor: 'rgba(245, 196, 81, 0.24)',
    paddingHorizontal: 12,
    paddingVertical: 5,
  },
  statusDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
    marginRight: 7,
  },
  statusText: {
    color: '#FFFDF7',
  },
  greetingText: {
    marginBottom: 2,
  },
  titleText: {
    marginBottom: 10,
  },
  accentRule: {
    width: 44,
    height: 2.5,
    borderRadius: 2,
    marginBottom: 10,
    opacity: 0.85,
  },
  subtitleText: {
    marginBottom: 14,
    maxWidth: '98%',
  },
  highlightsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 18,
  },
  highlightChip: {
    borderWidth: 1,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  actionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  ctaButton: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingLeft: 18,
    paddingRight: 8,
    paddingVertical: 8,
    elevation: 4,
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.35,
    shadowRadius: 10,
  },
  ctaPressed: {
    opacity: 0.9,
    transform: [{ scale: 0.98 }],
  },
  ctaLabel: {
    color: '#1A1205',
    fontSize: 14,
    fontWeight: '700',
    marginRight: 10,
  },
  ctaArrowBadge: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: 'rgba(26, 18, 5, 0.16)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  ctaArrow: {
    color: '#1A1205',
    fontSize: 15,
    fontWeight: '700',
  },
});
