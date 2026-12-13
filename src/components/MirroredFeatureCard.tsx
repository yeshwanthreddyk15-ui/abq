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

interface MirroredFeatureCardProps {
  item: QuickActionItem;
  isSelected: boolean;
  onPress: (item: QuickActionItem) => void;
}

function getTonePalette(colors: any, accentTone: AccentTone) {
  return {
    gold: { bg: colors.goldSoft, fg: colors.gold },
    ruby: { bg: colors.rubySoft, fg: colors.ruby },
    emerald: { bg: colors.emeraldSoft, fg: colors.emerald },
    sapphire: { bg: colors.sapphireSoft, fg: colors.sapphire },
  }[accentTone];
}

export function MirroredFeatureCard({
  item,
  isSelected,
  onPress,
}: MirroredFeatureCardProps) {
  const { radius, typography } = useAppTheme();
  const tonePalette = getTonePalette(useAppTheme().colors, item.accentTone);
  const { colors } = useAppTheme();

  const accentBarStyle: ViewStyle = {
    // Also mirror the accent bar
    transform: [{ scaleX: -1 }],
    backgroundColor: tonePalette.fg,
    opacity: isSelected ? 1 : 0.45,
  };

  const badgeWrapStyle: ViewStyle = {
    // Mirror the badge wrap
    transform: [{ scaleX: -1 }],
    backgroundColor: tonePalette.bg,
    borderRadius: radius.md,
  };

  const tagPillStyle: ViewStyle = {
    // Mirror the tag pill
    transform: [{ scaleX: -1 }],
    backgroundColor: tonePalette.bg,
    borderRadius: radius.full,
  };

  const badgeTextStyle: TextStyle = { color: tonePalette.fg };
  const tagTextStyle: TextStyle = { color: tonePalette.fg };
  const titleStyle: TextStyle = { color: colors.textPrimary };
  const descStyle: TextStyle = { color: colors.textSecondary };

  return (
    <Pressable
      testID={`mirrored-feature-card-${item.id}`}
      accessibilityRole="button"
      onPress={() => onPress(item)}
      style={({ pressed }) => [
        styles.card,
        pressed && styles.pressed,
      ]}>
      <View style={[styles.accentBar, accentBarStyle]} />

      <View style={styles.cardHeader}>
        <View style={[styles.badgeWrap, badgeWrapStyle]}>
          <Text style={[styles.badgeText, badgeTextStyle]}>
            {item.badge}
          </Text>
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
    // Base card styles - the transform: scaleX(-1) will flip it
    borderWidth: 1,
    marginBottom: 12,
    overflow: 'hidden',
    elevation: 2,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.08,
    shadowRadius: 10,
    // The actual flip happens via transform in the style above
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
    // Mirror the accent bar
    transform: [{ scaleX: -1 }],
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 4,
    marginBottom: 12,
    // Mirror the header
    transform: [{ scaleX: -1 }],
  },
  badgeWrap: {
    width: 38,
    height: 38,
    alignItems: 'center',
    justifyContent: 'center',
    // Mirror the badge wrap
    transform: [{ scaleX: -1 }],
  },
  badgeText: {
    fontSize: 18,
    fontWeight: '700',
  },
  tagPill: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    // Mirror the tag pill
    transform: [{ scaleX: -1 }],
  },
  tagText: {
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 0.5,
  },
  title: {
    marginBottom: 4,
  },
});