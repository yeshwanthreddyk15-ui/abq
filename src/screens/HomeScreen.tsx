import React, { useState } from 'react';
import {
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextStyle,
  View,
  ViewStyle,
} from 'react-native';
import {
  AbqCrownLogo,
  FeatureCard,
  GradientSurface,
  ScreenContainer,
  WelcomeHero,
} from '../components';
import {
  APP_INFO,
  CHEF_PICK_DISHES,
  RESTAURANT_QUICK_ACTIONS,
} from '../constants';
import { useAppTheme, useGreeting } from '../hooks';
import { QuickActionItem, UserProfile } from '../types';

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
 * ABQ Restaurant Home screen featuring Chef's Picks & Best Sellers,
 * dining services, Explore Menu, and top-right Account & Hub entry.
 */
export function HomeScreen({
  onReplayIntro,
  onOpenMenu,
  onOpenBookTable,
  onOpenAccountMenu,
  bookedCount = 0,
  userProfile,
  userEmail,
}: HomeScreenProps) {
  const { colors, radius, typography } = useAppTheme();
  const { greeting, liveHoursStatus } = useGreeting();
  const [selectedAction, setSelectedAction] = useState<QuickActionItem>(
    RESTAURANT_QUICK_ACTIONS[0],
  );

  const logoPillStyle: ViewStyle = {
    borderRadius: radius.lg,
    borderColor: colors.heroBorder,
    borderWidth: 1,
  };

  const menuPillStyle: ViewStyle = {
    backgroundColor: colors.heroStops[1],
    borderColor: colors.heroBorder,
    borderRadius: radius.full,
  };

  const initialsBadgeStyle: ViewStyle = {
    backgroundColor: colors.gold,
    borderRadius: radius.full,
  };

  const imageScrimStyle: ViewStyle = {
    backgroundColor: 'rgba(18, 12, 16, 0.34)',
  };

  const priceChipStyle: ViewStyle = {
    backgroundColor: colors.goldSoft,
    borderColor: 'rgba(245, 196, 81, 0.35)',
    borderRadius: radius.full,
  };

  const menuCountBadgeStyle: ViewStyle = {
    backgroundColor: colors.emeraldSoft,
    borderRadius: radius.full,
  };

  const sectionPillStyle: ViewStyle = {
    backgroundColor: colors.goldSoft,
    borderRadius: radius.full,
  };

  const pickCardStyle: ViewStyle = {
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderRadius: radius.lg,
  };

  const pickTagPillStyle: ViewStyle = {
    backgroundColor: colors.heroStops[1],
    borderColor: colors.heroBorder,
    borderWidth: 1,
    borderRadius: radius.full,
  };

  const pickTagTextStyle: TextStyle = {
    color: colors.heroOrbGold,
  };
  const initialsTextStyle: TextStyle = { color: colors.primaryText };
  const menuCountTextStyle: TextStyle = { color: colors.emerald };

  const vegBadgeStyle: ViewStyle = {
    backgroundColor: colors.surface,
    borderColor: colors.emerald,
  };

  const nonVegBadgeStyle: ViewStyle = {
    backgroundColor: colors.surface,
    borderColor: colors.ruby,
  };

  const vegDotStyle: ViewStyle = {
    backgroundColor: colors.emerald,
  };

  const nonVegDotStyle: ViewStyle = {
    backgroundColor: colors.ruby,
  };

  const dividerStyle: ViewStyle = {
    borderColor: colors.border,
  };

  const textPrimaryStyle: TextStyle = { color: colors.textPrimary };
  const textSecondaryStyle: TextStyle = { color: colors.textSecondary };
  const textGoldStyle: TextStyle = { color: colors.gold };

  const displayName = userProfile?.fullName?.trim() || undefined;
  const displayEmail = userProfile?.email || userEmail || '';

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
      <View style={styles.topBar}>
        <Pressable
          testID="home-top-brand"
          accessibilityRole="button"
          onPress={onReplayIntro}
          style={({ pressed }) => [styles.brandRow, pressed && styles.pressed]}>
          <GradientSurface
            stops={colors.heroStops}
            style={[styles.logoContainer, logoPillStyle]}>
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
            menuPillStyle,
            pressed && styles.pressed,
          ]}>
          <View style={[styles.initialsCircle, initialsBadgeStyle]}>
            {userProfile?.photoUri ? (
              <Image
                testID="home-top-avatar-image"
                source={{ uri: userProfile.photoUri }}
                resizeMode="cover"
                style={styles.initialsImage}
              />
            ) : (
              <Text style={[styles.initialsText, initialsTextStyle]}>
                {getMemberInitials(displayName, displayEmail)}
              </Text>
            )}
          </View>
          {bookedCount > 0 ? (
            <View style={[styles.menuCountBadge, menuCountBadgeStyle]}>
              <Text style={[styles.menuCountText, menuCountTextStyle]}>
                {bookedCount}
              </Text>
            </View>
          ) : null}
        </Pressable>
      </View>

      <WelcomeHero
        greeting={greeting}
        guestName={displayName}
        appName={APP_INFO.name}
        hours={liveHoursStatus}
        tagline={APP_INFO.tagline}
        ctaLabel="Explore Royal Menu"
        onPressCta={handleExploreMenu}
      />

      <View testID="home-chefs-picks" style={styles.picksSection}>
        <View style={styles.sectionHeader}>
          <View style={styles.sectionHeaderCopy}>
            <Text style={[typography.caption, textGoldStyle]}>
              CHEF&apos;S SIGNATURES
            </Text>
            <Text style={[typography.title, textPrimaryStyle]}>
              Chef&apos;s Picks &amp; Best Sellers
            </Text>
          </View>
          <View style={[styles.sectionPill, sectionPillStyle]}>
            <Text style={[typography.caption, textGoldStyle]}>MOST SOLD</Text>
          </View>
        </View>

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.picksScrollContent}>
          {CHEF_PICK_DISHES.map(({ dish, tag }) => {
            const isVeg = dish.category === 'veg';
            return (
              <Pressable
                key={dish.id}
                testID={`chef-pick-${dish.id}`}
                accessibilityRole="button"
                onPress={handleExploreMenu}
                style={({ pressed }) => [
                  styles.pickCard,
                  pickCardStyle,
                  pressed && styles.pressed,
                ]}>
                <View style={styles.pickImageWrap}>
                  <Image
                    source={dish.image}
                    resizeMode="cover"
                    style={styles.pickImage}
                  />
                  <View pointerEvents="none" style={[styles.pickImageScrim, imageScrimStyle]} />
                  <View
                    style={[
                      styles.dietBadge,
                      isVeg ? vegBadgeStyle : nonVegBadgeStyle,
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
          <Text style={[typography.caption, textGoldStyle]}>
            CONCIERGE RESERVATION
          </Text>
          <Text style={[typography.title, textPrimaryStyle]}>
            Dining Services
          </Text>
        </View>
        <View style={[styles.sectionPill, sectionPillStyle]}>
          <Text style={[typography.caption, textGoldStyle]}>
            {RESTAURANT_QUICK_ACTIONS.length === 1
              ? '1 OPTION'
              : `${RESTAURANT_QUICK_ACTIONS.length} OPTIONS`}
          </Text>
        </View>
      </View>

      <View style={styles.grid}>
        {RESTAURANT_QUICK_ACTIONS.map(item => (
          <FeatureCard
            key={item.id}
            item={item}
            isSelected={selectedAction.id === item.id}
            fullWidth={RESTAURANT_QUICK_ACTIONS.length === 1}
            onPress={handleQuickActionPress}
          />
        ))}
      </View>

      <Text style={[typography.caption, styles.footerNote, textSecondaryStyle]}>
        ABQ Royal Kitchen &amp; Dining • Freshly crafted to order
      </Text>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 18,
  },
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  pressed: {
    opacity: 0.85,
  },
  logoContainer: {
    width: 90,
    height: 48,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  topMenuButton: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1.2,
    padding: 5,
    gap: 7,
  },
  initialsCircle: {
    width: 36,
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  initialsImage: {
    width: '100%',
    height: '100%',
  },
  initialsText: {
    fontSize: 13,
    fontWeight: '700',
  },
  menuCountBadge: {
    paddingHorizontal: 7,
    paddingVertical: 2,
    marginRight: 2,
  },
  menuCountText: {
    fontSize: 11,
    fontWeight: '700',
  },
  picksSection: {
    marginTop: 6,
  },
  picksScrollContent: {
    gap: 14,
    paddingRight: 4,
  },
  pickCard: {
    width: 256,
    borderWidth: 1,
    overflow: 'hidden',
    elevation: 4,
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.16,
    shadowRadius: 12,
  },
  pickImageWrap: {
    width: '100%',
    height: 132,
    position: 'relative',
  },
  pickImage: {
    width: '100%',
    height: '100%',
  },
  pickImageScrim: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    height: 36,
  },
  dietBadge: {
    position: 'absolute',
    top: 8,
    left: 8,
    width: 16,
    height: 16,
    borderRadius: 4,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dietDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
  },
  pickTagPill: {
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
    textAlign: 'center',
    marginTop: 6,
    marginBottom: 14,
    opacity: 0.7,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    marginTop: 22,
    marginBottom: 12,
    gap: 10,
  },
  sectionHeaderCopy: {
    flex: 1,
    gap: 2,
  },
  sectionPill: {
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    paddingBottom: 12,
  },
});
