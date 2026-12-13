import React from 'react';
import {
  Image,
  ImageSourcePropType,
  StyleSheet,
  Text,
  TextStyle,
  View,
  ViewStyle,
} from 'react-native';
import { useAppTheme } from '../hooks';
import type { DiningTableSpec } from '../types';

interface TablePhotoPreviewProps {
  table: DiningTableSpec;
  guestCount: number;
  confirmed?: boolean;
}

const TABLE_PHOTOS: Record<number, ImageSourcePropType> = {
  2: require('../assets/images/tables/table-2-seater.jpg'),
  4: require('../assets/images/tables/table-4-seater.jpg'),
  6: require('../assets/images/tables/table-6-seater.jpg'),
  8: require('../assets/images/tables/table-8-seater.jpg'),
};

export function TablePhotoPreview({
  table,
  guestCount,
  confirmed = false,
}: TablePhotoPreviewProps) {
  const { colors, radius, spacing, typography } = useAppTheme();
  const image = TABLE_PHOTOS[table.capacity];

  if (!image) {
    throw new Error(`No table photo is configured for ${table.capacity} seats.`);
  }

  const cardStyle: ViewStyle = {
    backgroundColor: colors.surfaceElevated,
    borderColor: confirmed ? colors.emerald : colors.heroBorder,
    borderRadius: radius.xl,
    padding: spacing.md,
  };
  const imageFrameStyle: ViewStyle = {
    borderColor: 'rgba(245, 196, 81, 0.28)',
    borderRadius: radius.lg,
  };
  const statusPillStyle: ViewStyle = {
    backgroundColor: confirmed ? colors.emeraldSoft : colors.goldSoft,
    borderColor: confirmed ? colors.emerald : colors.gold,
    borderRadius: radius.full,
  };
  const footerDividerStyle: ViewStyle = {
    borderColor: colors.border,
  };
  const titleStyle: TextStyle = { color: colors.textPrimary };
  const captionStyle: TextStyle = { color: colors.textSecondary };
  const accentStyle: TextStyle = { color: colors.gold };
  const emeraldStyle: TextStyle = { color: colors.emerald };

  return (
    <View testID="table-photo-preview" style={[styles.card, cardStyle]}>
      <View style={styles.heading}>
        <View style={styles.headingText}>
          <Text style={[typography.caption, confirmed ? emeraldStyle : accentStyle]}>
            {confirmed ? 'BOOKED TABLE' : 'SELECTED TABLE'}
          </Text>
          <Text style={[typography.title, titleStyle]}>
            Table {table.code} · {table.capacity} seats
          </Text>
        </View>
        <View style={[styles.zonePill, statusPillStyle]}>
          <Text style={[typography.caption, confirmed ? emeraldStyle : accentStyle]}>
            {table.zone}
          </Text>
        </View>
      </View>

      <View style={[styles.imageFrame, imageFrameStyle]}>
        <Image
          testID="table-photo-image"
          accessible
          accessibilityLabel={`${table.capacity}-seat restaurant table in the ${table.zone}`}
          source={image}
          resizeMode="cover"
          style={styles.image}
        />
        <View style={styles.photoBadge}>
          <Text style={[typography.caption, styles.photoBadgeText]}>
            {table.zone} · Table {table.code}
          </Text>
          <Text style={[typography.caption, accentStyle]}>
            {table.shape === 'round' ? 'Round Bay' : 'Royal Table'}
          </Text>
        </View>
      </View>

      <View style={[styles.footerMeta, footerDividerStyle]}>
        <Text style={[typography.body, styles.perksCopy, captionStyle]}>
          ✦ {table.perks}
        </Text>
        <Text style={[typography.caption, accentStyle]}>
          Reserved for {guestCount} {guestCount === 1 ? 'guest' : 'guests'}
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderWidth: 1,
    gap: 10,
    marginVertical: 8,
  },
  heading: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  headingText: {
    flex: 1,
    gap: 2,
  },
  zonePill: {
    borderWidth: 1,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  imageFrame: {
    width: '100%',
    aspectRatio: 1.55,
    overflow: 'hidden',
    borderWidth: 1,
    position: 'relative',
  },
  image: {
    width: '100%',
    height: '100%',
  },
  photoBadge: {
    position: 'absolute',
    left: 10,
    right: 10,
    bottom: 10,
    backgroundColor: 'rgba(16, 10, 14, 0.80)',
    borderRadius: 10,
    borderWidth: 1,
    borderColor: 'rgba(245, 196, 81, 0.25)',
    paddingHorizontal: 12,
    paddingVertical: 7,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  photoBadgeText: {
    color: '#FFFFFF',
  },
  footerMeta: {
    borderTopWidth: 1,
    paddingTop: 8,
    gap: 4,
  },
  perksCopy: {
    lineHeight: 20,
  },
});
