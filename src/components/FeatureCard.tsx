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
import { AccentTone, QuickActionItem } from '../types';
import { GradientSurface } from './GradientSurface';

interface FeatureCardProps {
  item: QuickActionItem;
  isSelected: boolean;
  fullWidth?: boolean;
  onPress: (item: QuickActionItem) => void;
}

/**
 * Interactive restaurant quick-action card with jewel-toned color grading.
 */
export function FeatureCard({
  item,
  isSelected,
  fullWidth = false,
  onPress,
}: FeatureCardProps) {
  const { colors, radius, spacing, typography } = useAppTheme();

  const tonePalette: Record<AccentTone, { bg: string; fg: string }> = {
    gold: { bg: colors.goldSoft, fg: colors.gold },
    ruby: { bg: colors.rubySoft, fg: colors.ruby },
    emerald: { bg: colors.emeraldSoft, fg: colors.emerald },
    sapphire: { bg: colors.sapphireSoft, fg: colors.sapphire },
  };

  const activeTone = tonePalette[item.accentTone];

  const cardStyle: ViewStyle = {
    backgroundColor: isSelected ? colors.surfaceElevated : colors.surface,
    borderColor: isSelected ? activeTone.fg : colors.border,
    borderRadius: radius.lg,
    padding: spacing.lg,
    shadowColor: isSelected ? activeTone.fg : '#000000',
  };

  const accentBarStyle: ViewStyle = {
    backgroundColor: activeTone.fg,
    opacity: isSelected ? 1 : 0.45,
  };

  const badgeWrapStyle: ViewStyle = {
    backgroundColor: activeTone.bg,
    borderRadius: radius.md,
  };

  const tagPillStyle: ViewStyle = {
    backgroundColor: activeTone.bg,
    borderRadius: radius.full,
  };

  const badgeTextStyle: TextStyle = { color: activeTone.fg };
  const tagTextStyle: TextStyle = { color: activeTone.fg };
  const titleStyle: TextStyle = { color: colors.textPrimary };
  const descStyle: TextStyle = { color: colors.textSecondary };
  const actionCueStyle: TextStyle = { color: colors.gold };
  const heroTitleStyle: TextStyle = { color: colors.heroText };
  const heroDescStyle: TextStyle = { color: colors.heroSubtext };
  const heroCardBorderStyle: ViewStyle = {
    borderColor: colors.heroBorder,
    borderRadius: radius.xl,
  };
  const reserveBtnStyle: ViewStyle = {
    backgroundColor: colors.gold,
    borderRadius: radius.full,
  };
  const reserveBtnTextStyle: TextStyle = { color: colors.primaryText };
  const rubyTagStyle: ViewStyle = {
    backgroundColor: 'rgba(255, 107, 139, 0.16)',
    borderColor: 'rgba(255, 107, 139, 0.35)',
    borderRadius: radius.full,
  };

  if (fullWidth) {
    return (
      <Pressable
        testID={`feature-card-${item.id}`}
        accessibilityRole="button"
        onPress={() => onPress(item)}
        style={({ pressed }) => [
          styles.fullPressable,
          pressed && styles.pressed,
        ]}>
        <GradientSurface
          stops={colors.heroStops}
          style={[styles.fullGradientCard, heroCardBorderStyle]}>
          <View style={styles.fullRow}>
            <View style={[styles.badgeWrap, styles.badgeWrapLarge, badgeWrapStyle]}>
              <Text style={[styles.badgeText, badgeTextStyle]}>
                {item.badge}
              </Text>
            </View>
            <View style={styles.fullBody}>
              <View style={styles.fullTitleRow}>
                <Text style={[typography.title, heroTitleStyle]}>
                  {item.title}
                </Text>
                <View style={[styles.tagPill, styles.rubyTagBorder, rubyTagStyle]}>
                  <Text style={[styles.tagText, tagTextStyle]}>
                    {item.tag}
                  </Text>
                </View>
              </View>
              <Text style={[typography.body, heroDescStyle]} numberOfLines={2}>
                {item.description}
              </Text>
              <View style={styles.fullFooterRow}>
                <Text style={[typography.caption, actionCueStyle]}>
                  Interactive 3D Floor &amp; Seats
                </Text>
                <View style={[styles.reserveCtaPill, reserveBtnStyle]}>
                  <Text style={[typography.caption, reserveBtnTextStyle]}>
                    Reserve →
                  </Text>
                </View>
              </View>
            </View>
          </View>
        </GradientSurface>
      </Pressable>
    );
  }

  return (
    <Pressable
      testID={`feature-card-${item.id}`}
      accessibilityRole="button"
      onPress={() => onPress(item)}
      style={({ pressed }) => [
        styles.card,
        fullWidth && styles.cardFullWidth,
        cardStyle,
        isSelected && styles.cardSelected,
        pressed && styles.pressed,
      ]}>
      <View style={[styles.accentBar, accentBarStyle]} />

      <View style={styles.cardHeader}>
        <View style={[styles.badgeWrap, badgeWrapStyle]}>
          <Text style={[styles.badgeText, badgeTextStyle]}>{item.badge}</Text>
        </View>
        <View style={[styles.tagPill, tagPillStyle]}>
          <Text style={[styles.tagText, tagTextStyle]}>{item.tag}</Text>
        </View>
      </View>

      <Text style={[typography.cardTitle, styles.title, titleStyle]}>
        {item.title}
      </Text>
      <Text style={[typography.body, descStyle]} numberOfLines={2}>
        {item.description}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    width: '48.5%',
    borderWidth: 1,
    marginBottom: 12,
    overflow: 'hidden',
    elevation: 2,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.08,
    shadowRadius: 10,
  },
  cardFullWidth: {
    width: '100%',
  },
  cardSelected: {
    elevation: 5,
    shadowOpacity: 0.22,
    shadowRadius: 14,
  },
  pressed: {
    opacity: 0.9,
    transform: [{ scale: 0.985 }],
  },
  accentBar: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: 3,
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 4,
    marginBottom: 12,
  },
  badgeWrap: {
    width: 38,
    height: 38,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badgeText: {
    fontSize: 18,
    fontWeight: '700',
  },
  tagPill: {
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  tagText: {
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 0.5,
  },
  title: {
    marginBottom: 4,
  },
  fullPressable: {
    width: '100%',
    marginBottom: 12,
  },
  fullGradientCard: {
    borderWidth: 1.2,
    padding: 16,
    elevation: 6,
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.22,
    shadowRadius: 14,
  },
  fullRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  badgeWrapLarge: {
    width: 50,
    height: 50,
  },
  fullBody: {
    flex: 1,
    gap: 5,
  },
  fullTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  rubyTagBorder: {
    borderWidth: 1,
  },
  fullFooterRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 6,
    gap: 8,
  },
  reserveCtaPill: {
    paddingHorizontal: 14,
    paddingVertical: 6,
  },
});
