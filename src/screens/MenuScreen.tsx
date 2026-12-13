import React, { useMemo, useState } from 'react';
import {
  Image,
  Pressable,
  SectionList,
  StyleSheet,
  Text,
  TextStyle,
  View,
  ViewStyle,
} from 'react-native';
import { DishHighlightCard, ScreenContainer } from '../components';
import {
  MENU_COURSE_FILTERS,
  NON_VEG_DISHES,
  SIGNATURE_DISHES,
  VEG_DISHES,
} from '../constants';
import { useAppTheme } from '../hooks';
import type { DishHighlight, MenuCourseCategory } from '../types';

interface MenuScreenProps {
  onBack: () => void;
}

interface MenuSection {
  key: 'veg' | 'non-veg';
  title: string;
  badge: string;
  data: DishHighlight[];
}

/**
 * Dedicated Explore Royal Menu screen displaying 50+ Veg (first) and Non-Veg (second)
 * dishes across starters, snacks, course meals, fruit salads, milkshakes, and desserts.
 */
export function MenuScreen({ onBack }: MenuScreenProps) {
  const { colors, radius, spacing, typography } = useAppTheme();

  const [dietFilter, setDietFilter] = useState<'all' | 'veg' | 'non-veg'>('all');
  const [courseFilter, setCourseFilter] = useState<'all' | MenuCourseCategory>(
    'all',
  );
  const [selectedDish, setSelectedDish] = useState<DishHighlight>(
    SIGNATURE_DISHES[0],
  );

  const filteredVeg = useMemo(() => {
    if (dietFilter === 'non-veg') {
      return [];
    }
    return courseFilter === 'all'
      ? VEG_DISHES
      : VEG_DISHES.filter(dish => dish.courseCategory === courseFilter);
  }, [courseFilter, dietFilter]);

  const filteredNonVeg = useMemo(() => {
    if (dietFilter === 'veg') {
      return [];
    }
    return courseFilter === 'all'
      ? NON_VEG_DISHES
      : NON_VEG_DISHES.filter(dish => dish.courseCategory === courseFilter);
  }, [courseFilter, dietFilter]);

  const sections = useMemo<MenuSection[]>(() => {
    const nextSections: MenuSection[] = [];
    if (filteredVeg.length > 0) {
      nextSections.push({
        key: 'veg',
        title: 'Veg Menu',
        badge: `PURE VEG • ${filteredVeg.length}`,
        data: filteredVeg,
      });
    }
    if (filteredNonVeg.length > 0) {
      nextSections.push({
        key: 'non-veg',
        title: 'Non-Veg Menu',
        badge: `NON-VEG • ${filteredNonVeg.length}`,
        data: filteredNonVeg,
      });
    }
    return nextSections;
  }, [filteredNonVeg, filteredVeg]);

  const totalVisibleCount = filteredVeg.length + filteredNonVeg.length;

  const backBtnStyle: ViewStyle = {
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderRadius: radius.full,
  };

  const countPillStyle: ViewStyle = {
    backgroundColor: colors.goldSoft,
    borderRadius: radius.full,
  };

  const selectedBannerStyle: ViewStyle = {
    backgroundColor: colors.surface,
    borderColor:
      selectedDish.category === 'veg' ? colors.emerald : colors.ruby,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
  };

  const selectedThumbFrameStyle: ViewStyle = {
    borderColor:
      selectedDish.category === 'veg' ? colors.emerald : colors.ruby,
    borderRadius: radius.md,
  };

  const filterPillBaseStyle: ViewStyle = {
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderRadius: radius.full,
  };

  const filterPillAllActiveStyle: ViewStyle = {
    backgroundColor: colors.goldSoft,
    borderColor: colors.gold,
    borderRadius: radius.full,
  };

  const filterPillVegActiveStyle: ViewStyle = {
    backgroundColor: colors.emeraldSoft,
    borderColor: colors.emerald,
    borderRadius: radius.full,
  };

  const filterPillNonVegActiveStyle: ViewStyle = {
    backgroundColor: colors.rubySoft,
    borderColor: colors.ruby,
    borderRadius: radius.full,
  };

  const emeraldPillStyle: ViewStyle = {
    backgroundColor: colors.emeraldSoft,
    borderRadius: radius.full,
  };

  const rubyPillStyle: ViewStyle = {
    backgroundColor: colors.rubySoft,
    borderRadius: radius.full,
  };

  const emptyCardStyle: ViewStyle = {
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderRadius: radius.lg,
    padding: spacing.xl,
  };

  const textPrimaryStyle: TextStyle = { color: colors.textPrimary };
  const textSecondaryStyle: TextStyle = { color: colors.textSecondary };
  const textGoldStyle: TextStyle = { color: colors.gold };
  const textEmeraldStyle: TextStyle = { color: colors.emerald };
  const textRubyStyle: TextStyle = { color: colors.ruby };

  return (
    <ScreenContainer scrollable={false}>
      <View testID="menu-screen" style={styles.container}>
        <View style={styles.topBar}>
          <View style={styles.topLeft}>
            <Pressable
              testID="menu-back-button"
              accessibilityRole="button"
              onPress={onBack}
              style={({ pressed }) => [
                styles.backButton,
                backBtnStyle,
                pressed && styles.pressed,
              ]}>
              <Text style={[typography.caption, textPrimaryStyle]}>← Back</Text>
            </Pressable>
          </View>

          <Text
            style={[typography.title, styles.topTitle, textPrimaryStyle]}>
            Royal Menu
          </Text>

          <View style={styles.topRight}>
            <View style={[styles.countPill, countPillStyle]}>
              <Text style={[typography.caption, textGoldStyle]}>
                {totalVisibleCount} ITEMS
              </Text>
            </View>
          </View>
        </View>

        <View style={[styles.selectedBanner, selectedBannerStyle]}>
          <View style={[styles.selectedThumbFrame, selectedThumbFrameStyle]}>
            <Image
              testID="menu-selected-image"
              source={selectedDish.image}
              resizeMode="cover"
              style={styles.selectedThumb}
            />
          </View>
          <View style={styles.selectedInfo}>
            <View style={styles.selectedTopRow}>
              <Text style={[typography.caption, textGoldStyle]}>
                SELECTED • {selectedDish.category === 'veg' ? 'VEG' : 'NON-VEG'}
              </Text>
              <Text style={[typography.caption, textGoldStyle]}>
                {selectedDish.price}
              </Text>
            </View>
            <Text
              numberOfLines={1}
              style={[typography.cardTitle, textPrimaryStyle]}>
              {selectedDish.name}
            </Text>
            <Text
              numberOfLines={1}
              style={[typography.body, textSecondaryStyle]}>
              {selectedDish.course} • {selectedDish.prepTime}
            </Text>
          </View>
        </View>

        <View style={styles.dietFilterRow}>
          <Pressable
            testID="menu-filter-all"
            accessibilityRole="button"
            onPress={() => setDietFilter('all')}
            style={[
              styles.dietPill,
              dietFilter === 'all'
                ? filterPillAllActiveStyle
                : filterPillBaseStyle,
            ]}>
            <Text
              style={[
                typography.caption,
                dietFilter === 'all' ? textGoldStyle : textSecondaryStyle,
              ]}>
              ALL ({SIGNATURE_DISHES.length})
            </Text>
          </Pressable>

          <Pressable
            testID="menu-filter-veg"
            accessibilityRole="button"
            onPress={() => setDietFilter('veg')}
            style={[
              styles.dietPill,
              dietFilter === 'veg'
                ? filterPillVegActiveStyle
                : filterPillBaseStyle,
            ]}>
            <Text
              style={[
                typography.caption,
                dietFilter === 'veg' ? textEmeraldStyle : textSecondaryStyle,
              ]}>
              VEG ({VEG_DISHES.length})
            </Text>
          </Pressable>

          <Pressable
            testID="menu-filter-nonveg"
            accessibilityRole="button"
            onPress={() => setDietFilter('non-veg')}
            style={[
              styles.dietPill,
              dietFilter === 'non-veg'
                ? filterPillNonVegActiveStyle
                : filterPillBaseStyle,
            ]}>
            <Text
              style={[
                typography.caption,
                dietFilter === 'non-veg' ? textRubyStyle : textSecondaryStyle,
              ]}>
              NON-VEG ({NON_VEG_DISHES.length})
            </Text>
          </Pressable>
        </View>

        <View testID="menu-course-filters" style={styles.courseGrid}>
          {MENU_COURSE_FILTERS.map(course => {
            const isActive = courseFilter === course.id;
            return (
              <Pressable
                key={course.id}
                testID={`menu-course-${course.id}`}
                accessibilityRole="button"
                onPress={() => setCourseFilter(course.id)}
                style={[
                  styles.coursePill,
                  isActive ? filterPillAllActiveStyle : filterPillBaseStyle,
                ]}>
                <Text
                  style={[
                    typography.caption,
                    isActive ? textGoldStyle : textSecondaryStyle,
                  ]}>
                  {course.label}
                </Text>
              </Pressable>
            );
          })}
        </View>

        {sections.length > 0 ? (
          <SectionList
            testID="menu-section-list"
            style={styles.list}
            sections={sections}
            keyExtractor={item => item.id}
            stickySectionHeadersEnabled={false}
            showsVerticalScrollIndicator={false}
            contentContainerStyle={styles.listContent}
            renderSectionHeader={({ section }) => (
              <View
                testID={
                  section.key === 'veg'
                    ? 'menu-section-veg'
                    : 'menu-section-nonveg'
                }
                style={styles.sectionHeader}>
                <Text style={[typography.title, textPrimaryStyle]}>
                  {section.title}
                </Text>
                <View
                  style={[
                    styles.sectionBadge,
                    section.key === 'veg' ? emeraldPillStyle : rubyPillStyle,
                  ]}>
                  <Text
                    style={[
                      typography.caption,
                      section.key === 'veg' ? textEmeraldStyle : textRubyStyle,
                    ]}>
                    {section.badge}
                  </Text>
                </View>
              </View>
            )}
            renderItem={({ item }) => (
              <DishHighlightCard
                dish={item}
                isSelected={selectedDish.id === item.id}
                onPress={setSelectedDish}
              />
            )}
          />
        ) : (
          <View style={[styles.emptyCard, emptyCardStyle]}>
            <Text style={[typography.cardTitle, textPrimaryStyle]}>
              No Non-Veg items in this course
            </Text>
            <Text style={[typography.body, textSecondaryStyle]}>
              Fruit Salads, Milkshakes, and Desserts are under our Pure Veg
              selection. Switch to ALL or VEG to browse them.
            </Text>
          </View>
        )}
      </View>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
    flexShrink: 0,
  },
  topLeft: {
    flex: 1,
    alignItems: 'flex-start',
  },
  topTitle: {
    textAlign: 'center',
  },
  topRight: {
    flex: 1,
    alignItems: 'flex-end',
  },
  backButton: {
    borderWidth: 1,
    paddingHorizontal: 14,
    paddingVertical: 7,
  },
  pressed: {
    opacity: 0.85,
  },
  countPill: {
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  selectedBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderWidth: 1,
    marginBottom: 10,
    flexShrink: 0,
  },
  selectedThumbFrame: {
    width: 56,
    height: 56,
    borderWidth: 1,
    overflow: 'hidden',
  },
  selectedThumb: {
    width: '100%',
    height: '100%',
  },
  selectedInfo: {
    flex: 1,
  },
  selectedTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 2,
  },
  dietFilterRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 10,
    flexShrink: 0,
  },
  dietPill: {
    flex: 1,
    borderWidth: 1,
    paddingVertical: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  courseGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 8,
    flexShrink: 0,
  },
  coursePill: {
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
  list: {
    flex: 1,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 8,
    marginBottom: 10,
  },
  sectionBadge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  listContent: {
    paddingBottom: 24,
  },
  emptyCard: {
    borderWidth: 1,
    marginTop: 12,
    gap: 6,
  },
});
