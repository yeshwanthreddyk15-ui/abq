import React, { useState } from 'react';
import {
  Image,
  ImageStyle,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextStyle,
  View,
  ViewStyle,
} from 'react-native';
import { useAppTheme, useGreeting } from '../hooks';
import {
  AbqCrownLogo,
  GradientSurface,
  ScreenContainer,
  WelcomeHero,
} from '../components';
import {
  APP_INFO,
  CHEF_PICK_DISHES,
  RESTAURANT_QUICK_ACTIONS,
} from '../constants';
import { QuickActionItem, UserProfile } from '../types';
import { MirroredFeatureCard } from '../components/MirroredFeatureCard';

interface HomeScreenProps {
  onReplayIntro?: () => void;
  onOpenMenu?: () => void;
  onOpenBookTable?: () => void;
  onOpenAccountMenu?: () => void;
  bookedCount?: number;
  userProfile?: UserProfile | null;
  userEmail?: string | null;
}

function getMemberInitials(name?: string, email?: string | null): string {
  const source = (name || email || 'ABQ').trim();
  const parts = source.split(/\s+/).filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  }
  return source.slice(0, 2).toUpperCase();
}

/**
 * Mirrored ABQ Restaurant Home screen - horizontally flipped UI.
 * All layout directions and components are mirrored to create a mirror view.
 */
export function MirroredHomeScreen({
  onReplayIntro,
  onOpenMenu,
  onOpenBookTable,
  onOpenAccountMenu,
  bookedCount = 0,
  userProfile,
  userEmail: _userEmail,
}: HomeScreenProps) {
  const { colors, radius, typography } = useAppTheme();
  const { greeting, liveHoursStatus } = useGreeting();
  const [selectedAction, setSelectedAction] = useState<QuickActionItem>(
    RESTAURANT_QUICK_ACTIONS[0],
  );

  const priceChipStyle: ViewStyle = {
    backgroundColor: colors.goldSoft,
    borderColor: 'rgba(245, 196, 81, 0.35)',
    borderRadius: radius.full,
  };

  // Mirror all layout directions - reverse flex directions and alignments
  const topBarStyle: ViewStyle = {
    // Mirrored: reverse flex direction
    flexDirection: 'row-reverse',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 18,
  };

  const logoContainerStyle: ViewStyle = {
    // Mirrored: reverse align items
    alignItems: 'flex-start',
    overflow: 'hidden',
  };

  const initialsCircleStyle: ViewStyle = {
    // Mirrored: reverse align items
    alignItems: 'flex-start',
    width: 36,
    height: 36,
    overflow: 'hidden',
  };

  const initialsTextStyle: TextStyle = { color: colors.primaryText, textAlign: 'right' };

  const menuCountBadgeStyleMirror: ViewStyle = {
    // Mirrored: reverse padding
    paddingHorizontal: 7,
    paddingVertical: 2,
    marginLeft: 2,  // reversed from right
  };

  const menuCountTextStyle: TextStyle = { color: colors.emerald, textAlign: 'right' };

  const picksSectionStyle: ViewStyle = {
    // Mirrored: reverse margin
    marginTop: 6,
    marginRight: 0,  // reversed from left in LTR
  };

  const picksScrollContentStyle: ViewStyle = {
    // Mirrored: reverse flex direction
    flexDirection: 'row-reverse',
    gap: 14,
    paddingLeft: 4,  // reversed from right
    paddingRight: 0,
  };

  const pickCardStyle: ViewStyle = {
    // Mirrored: reverse width calculation
    width: '48.5%',
    borderWidth: 1,
    marginBottom: 12,
    overflow: 'hidden',
    elevation: 2,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.08,
    shadowRadius: 10,
    // Mirror the card
    transform: [{ scaleX: -1 }],
  };

  const pickImageWrapStyle: ViewStyle = {
    // Mirrored: reverse position
    position: 'relative',
    // Also mirror
    transform: [{ scaleX: -1 }],
  };

  const pickImageStyle: ImageStyle = {
    // Mirrored: full width
    width: '100%',
    height: 132,
  };

  const pickImageScrimStyle: ViewStyle = {
    // Mirrored: reverse position
    position: 'absolute',
    // Also mirror
    transform: [{ scaleX: -1 }],
    left: 0,
    right: 0,
    bottom: 0,
    height: 36,
  };

  const pickTagPillStyle: ViewStyle = {
    // Mirrored: reverse position
    position: 'absolute',
    // Also mirror
    transform: [{ scaleX: -1 }],
    top: 8,
    right: 8,
    paddingHorizontal: 8,
    paddingVertical: 3,
  };

  const pickTagTextStyle: TextStyle = {
    color: colors.heroOrbGold,
    textAlign: 'right',
  };

  const initialsImageStyle: ImageStyle = {
    width: '100%',
    height: '100%',
  };

  const vegBadgeStyle: ViewStyle = {
    // Mirrored: reverse position
    position: 'absolute',
    // Also mirror
    transform: [{ scaleX: -1 }],
    top: 8,
    right: 8,
    width: 16,
    height: 16,
    borderRadius: 4,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  };

  const vegDotStyle: ViewStyle = {
    // Mirrored: reverse position
    backgroundColor: colors.emerald,
    // Also mirror
    transform: [{ scaleX: -1 }],
  };

  const nonVegDotStyle: ViewStyle = {
    // Mirrored: reverse position
    backgroundColor: colors.ruby,
    // Also mirror
    transform: [{ scaleX: -1 }],
  };

  const dividerStyle: ViewStyle = {
    // Mirrored: reverse
    borderColor: colors.border,
  };

  const textPrimaryStyle: TextStyle = { color: colors.textPrimary, textAlign: 'right' };
  const textSecondaryStyle: TextStyle = { color: colors.textSecondary, textAlign: 'right' };
  const textGoldStyle: TextStyle = { color: colors.gold, textAlign: 'right' };

  const footerNoteStyle: TextStyle = {
    textAlign: 'right',
    marginTop: 6,
    marginBottom: 14,
    opacity: 0.7,
  };

  const sectionPillStyleMirror: ViewStyle = {
    // Mirrored: reverse padding
    paddingHorizontal: 10,
    paddingVertical: 4,
  };

  const gridStyle: ViewStyle = {
    // Mirrored: reverse flex direction
    flexDirection: 'row-reverse',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    paddingBottom: 12,
  };

  const handleExploreMenu = () => {
    onOpenMenu?.();
  };

  const handleQuickActionPress = (picked: QuickActionItem) => {
    setSelectedAction(picked);
    if (picked.id === 'menu') {
      onOpenMenu?.();
    } else if (picked.id === 'reserve') {
      onOpenBookTable?.();
    }
  };

  return (
    <ScreenContainer>
      <View style={topBarStyle}>
        <Pressable
          testID="home-top-brand"
          accessibilityRole="button"
          onPress={onReplayIntro}
          style={({ pressed }) => [styles.brandRow, pressed && pressed && styles.pressed]}>
          <GradientSurface
            stops={colors.heroStops}
            style={[styles.logoContainer, logoContainerStyle]}>
            <AbqCrownLogo size="sm" />
          </GradientSurface>
        </Pressable>

        <Pressable
          testID="home-top-menu-button"
          accessibilityRole="button"
          accessibilityLabel="Open account details, bookings, and past orders menu"
          onPress={onOpenAccountMenu}
          style={({ pressed }) => [
            styles.topMenuButton,
            pressed && pressed && styles.pressed,
          ]}>
          <View style={[styles.initialsCircle, initialsCircleStyle]}>
            {userProfile?.photoUri ? (
              <Image
                testID="home-top-avatar-image"
                source={{ uri: userProfile.photoUri }}
                resizeMode="cover"
                style={initialsImageStyle}
              />
            ) : (
              <Text style={[styles.initialsText, initialsTextStyle]}>
                {getMemberInitials(userProfile?.fullName, userProfile?.email)}
              </Text>
            )}
          </View>
          {bookedCount > 0 ? (
            <View style={[styles.menuCountBadge, menuCountBadgeStyleMirror]}>
              <Text style={[styles.menuCountText, menuCountTextStyle]}>
                {bookedCount}
              </Text>
            </View>
          ) : null}
        </Pressable>
      </View>

      <WelcomeHero
        greeting={greeting}
        guestName={userProfile?.fullName?.trim() || undefined}
        appName={APP_INFO.name}
        hours={liveHoursStatus}
        tagline={APP_INFO.tagline}
        ctaLabel="Explore Royal Menu"
        onPressCta={handleExploreMenu}
      />

      <View style={picksSectionStyle}>
        <View style={styles.sectionHeader}>
          <View style={styles.sectionHeaderCopy}>
            <Text style={[typography.caption, textGoldStyle]}>CHEF'S SIGNATURES</Text>
            <Text style={[typography.title, textPrimaryStyle]}>
              Chef's Picks & Best Sellers
            </Text>
          </View>
          <View style={[styles.sectionPill, sectionPillStyleMirror]}>
            <Text style={[typography.caption, textGoldStyle]}>MOST SOLD</Text>
          </View>
        </View>

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={picksScrollContentStyle}>
          {CHEF_PICK_DISHES.map(({ dish, tag }) => {
            const isVeg = dish.category === 'veg';
            return (
              <Pressable
                key={dish.id}
                testID={`chef-pick-${dish.id}`}
                accessibilityRole="button"
                onPress={handleExploreMenu}
                style={({ pressed }) => [
                  pickCardStyle,
                  pressed && styles.pressed,
                ]}>
                <View style={[styles.pickImageWrap, pickImageWrapStyle]}>
                  <Image
                    source={dish.image}
                    resizeMode="cover"
                    style={pickImageStyle}
                  />
                  <View pointerEvents="none" style={[styles.pickImageScrim, pickImageScrimStyle]} />
                  <View
                    style={[
                      vegBadgeStyle,
                      isVeg ? vegDotStyle : nonVegDotStyle,
                    ]}>
                    <View
                      style={[
                        styles.dietDot,
                        isVeg ? vegDotStyle : nonVegDotStyle,
                      ]}
                    />
                  </View>
                  <View style={[styles.pickTagPill, pickTagPillStyle]}>
                    <Text style={[typography.caption, pickTagTextStyle]}>
                      {tag}
                    </Text>
                  </View>
                </View>

                <View style={styles.pickBody}>
                  <Text
                    numberOfLines={1}
                    style={[typography.cardTitle, textPrimaryStyle]}>
                    {dish.name}
                  </Text>
                  <Text
                    numberOfLines={1}
                    style={[typography.caption, textSecondaryStyle]}>
                    {dish.course}
                  </Text>
                  <View style={[styles.pickFooter, dividerStyle]}>
                    <View style={[styles.pricePill, priceChipStyle]}>
                      <Text style={[typography.cardTitle, textGoldStyle]}>
                        {dish.price}
                      </Text>
                    </View>
                    <Text style={[typography.caption, textSecondaryStyle]}>
                      ★ {dish.rating} • {dish.prepTime}
                    </Text>
                  </View>
                </View>
              </Pressable>
            );
          })}
        </ScrollView>
      </View>

      <View style={styles.sectionHeader}>
        <View style={styles.sectionHeaderCopy}>
          <Text style={[typography.caption, textGoldStyle]}>CONCIERGE RESERVATION</Text>
          <Text style={[typography.title, textPrimaryStyle]}>
            Dining Services
          </Text>
        </View>
        <View style={[styles.sectionPill, sectionPillStyleMirror]}>
          <Text style={[typography.caption, textGoldStyle]}>
            {RESTAURANT_QUICK_ACTIONS.length === 1 ? '1 OPTION' : `${RESTAURANT_QUICK_ACTIONS.length} OPTIONS`}
          </Text>
        </View>
      </View>

      <View style={gridStyle}>
        {RESTAURANT_QUICK_ACTIONS.map(item => (
          <MirroredFeatureCard
            key={item.id}
            item={item}
            isSelected={selectedAction.id === item.id}
            onPress={handleQuickActionPress}
          />
        ))}
      </View>

      <Text style={footerNoteStyle}>
        ABQ Royal Kitchen & Dining • Freshly crafted to order
      </Text>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  brandRow: {
    // Mirrored: reverse flex direction
    flexDirection: 'row-reverse',
    alignItems: 'center',
  },
  pressed: {
    opacity: 0.85,
  },
  logoContainer: {
    // Mirrored: reverse align items
    alignItems: 'flex-start',
    overflow: 'hidden',
  },
  topMenuButton: {
    // Mirrored: reverse flex direction
    flexDirection: 'row-reverse',
    alignItems: 'center',
    borderWidth: 1.2,
    padding: 5,
    gap: 7,
  },
  initialsCircle: {
    // Mirrored: reverse align items
    alignItems: 'flex-start',
    width: 36,
    height: 36,
    overflow: 'hidden',
  },
  initialsText: {
    fontSize: 13,
    fontWeight: '700',
    textAlign: 'right',
  },
  menuCountBadge: {
    // Mirrored: reverse padding
    paddingHorizontal: 7,
    paddingVertical: 2,
    marginLeft: 2,
  },
  menuCountText: {
    fontSize: 11,
    fontWeight: '700',
    textAlign: 'right',
  },
  picksSection: {
    // Mirrored: move margin to right
    marginTop: 6,
    marginRight: 0,
  },
  picksScrollContent: {
    // Mirrored: reverse flex direction
    flexDirection: 'row-reverse',
    gap: 14,
    paddingLeft: 4,
    paddingRight: 0,
  },
  pickCard: {
    // Mirrored: the transform: scaleX(-1) is applied inline via component style
    width: '48.5%',
    borderWidth: 1,
    marginBottom: 12,
    overflow: 'hidden',
    elevation: 2,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.08,
    shadowRadius: 10,
  },
  pickImageWrap: {
    // Mirrored: reverse position
    position: 'relative',
  },
  pickImage: {
    // Mirrored: full width
    width: '100%',
    height: 132,
  },
  pickImageScrim: {
    // Mirrored: reverse position
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    height: 36,
  },
  dietBadge: {
    // Mirrored: reverse position
    position: 'absolute',
    top: 8,
    right: 8,
    width: 16,
    height: 16,
    borderRadius: 4,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dietDot: {
    // Mirrored: reverse position
    width: 7,
    height: 7,
    borderRadius: 4,
  },
  pickTagPill: {
    // Mirrored: reverse position
    position: 'absolute',
    top: 8,
    right: 8,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  pickBody: {
    padding: 12,
    gap: 4,
  },
  pickFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderTopWidth: 1,
    paddingTop: 9,
    marginTop: 4,
  },
  pricePill: {
    borderWidth: 1,
    paddingHorizontal: 10,
    paddingVertical: 3,
  },
  footerNote: {
    textAlign: 'right',
    marginTop: 6,
    marginBottom: 14,
    opacity: 0.7,
  },
  sectionHeader: {
    // Mirrored: reverse flex direction
    flexDirection: 'row-reverse',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    marginTop: 22,
    marginBottom: 12,
    gap: 10,
  },
  sectionHeaderCopy: {
    // Mirrored: reverse flex
    flex: 1,
    gap: 2,
  },
  sectionPill: {
    // Mirrored: reverse padding
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  grid: {
    // Mirrored: reverse flex direction
    flexDirection: 'row-reverse',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    paddingBottom: 12,
  },
});