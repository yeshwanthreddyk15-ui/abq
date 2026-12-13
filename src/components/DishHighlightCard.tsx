import React from 'react';
import {
  Image,
  Pressable,
  StyleSheet,
  Text,
  TextStyle,
  View,
  ViewStyle,
} from 'react-native';
import { useAppTheme } from '../hooks';
import { AccentTone, DishHighlight } from '../types';

interface DishHighlightCardProps {
  dish: DishHighlight;
  isSelected: boolean;
  onPress: (dish: DishHighlight) => void;
}

/**
 * Compact menu dish row card with Veg / Non-Veg dietary indicator for ABQ Dining.
 */
export function DishHighlightCard({
  dish,
  isSelected,
  onPress,
}: DishHighlightCardProps) {
  const { colors, radius, spacing, typography } = useAppTheme();

  const tonePalette: Record<AccentTone, { bg: string; fg: string }> = {
    gold: { bg: colors.goldSoft, fg: colors.gold },
    ruby: { bg: colors.rubySoft, fg: colors.ruby },
    emerald: { bg: colors.emeraldSoft, fg: colors.emerald },
    sapphire: { bg: colors.sapphireSoft, fg: colors.sapphire },
  };

  const tone = tonePalette[dish.accentTone];
  const isVeg = dish.category === 'veg';
  const dietaryColor = isVeg ? colors.emerald : colors.ruby;

  const cardStyle: ViewStyle = {
    backgroundColor: isSelected ? colors.surfaceElevated : colors.surface,
    borderColor: isSelected ? tone.fg : colors.border,
    borderRadius: radius.lg,
    padding: spacing.md,
  };

  const photoFrameStyle: ViewStyle = {
    backgroundColor: tone.bg,
    borderColor: isSelected ? tone.fg : colors.border,
    borderRadius: radius.md,
  };

  const dietBadgeStyle: ViewStyle = {
    backgroundColor: colors.surface,
    borderColor: dietaryColor,
  };

  const dietDotStyle: ViewStyle = {
    backgroundColor: dietaryColor,
  };

  const titleStyle: TextStyle = { color: colors.textPrimary };
  const subtitleStyle: TextStyle = { color: colors.textSecondary };
  const priceStyle: TextStyle = { color: colors.gold };

  return (
    <Pressable
      accessibilityRole="button"
      onPress={() => onPress(dish)}
      style={({ pressed }) => [
        styles.card,
        cardStyle,
        pressed && styles.pressed,
      ]}>
      <View style={[styles.photoFrame, photoFrameStyle]}>
        <Image
          testID={`dish-image-${dish.id}`}
          source={dish.image}
          resizeMode="cover"
          style={styles.photo}
        />
        <View style={[styles.dietBox, dietBadgeStyle]}>
          <View style={[styles.dietDot, dietDotStyle]} />
        </View>
      </View>

      <View style={styles.info}>
        <Text style={[typography.cardTitle, titleStyle]}>{dish.name}</Text>
        <Text style={[typography.body, subtitleStyle]}>
          {dish.course} • {dish.prepTime}
        </Text>
      </View>

      <View style={styles.meta}>
        <Text style={[typography.cardTitle, priceStyle]}>{dish.price}</Text>
        <Text style={[typography.caption, subtitleStyle]}>★ {dish.rating}</Text>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    marginBottom: 10,
  },
  pressed: {
    opacity: 0.9,
    transform: [{ scale: 0.99 }],
  },
  photoFrame: {
    width: 64,
    height: 64,
    borderWidth: 1,
    overflow: 'hidden',
    marginRight: 12,
    position: 'relative',
  },
  photo: {
    width: '100%',
    height: '100%',
  },
  dietBox: {
    position: 'absolute',
    top: 4,
    left: 4,
    width: 14,
    height: 14,
    borderRadius: 3,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dietDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  info: {
    flex: 1,
    marginRight: 8,
  },
  meta: {
    alignItems: 'flex-end',
  },
});
