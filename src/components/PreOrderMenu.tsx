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
import { MENU_COURSE_FILTERS, NON_VEG_DISHES, SIGNATURE_DISHES, VEG_DISHES } from '../constants';
import { useAppTheme } from '../hooks';
import type { DishHighlight, MenuCourseCategory } from '../types';

type DietFilter = 'all' | 'veg' | 'non-veg';

interface PreOrderSection {
  key: 'veg' | 'non-veg';
  title: string;
  data: DishHighlight[];
}

interface PreOrderMenuProps {
  quantities: Readonly<Record<string, number>>;
  onChangeQuantity: (dishId: string, change: 1 | -1) => void;
  footer?: React.ReactNode;
}

export function PreOrderMenu({
  quantities,
  onChangeQuantity,
  footer,
}: PreOrderMenuProps) {
  const { colors, radius, typography } = useAppTheme();
  const [dietFilter, setDietFilter] = useState<DietFilter>('all');
  const [courseFilter, setCourseFilter] = useState<
    'all' | MenuCourseCategory
  >('all');

  const sections = useMemo(() => {
    const filterDishes = (dishes: DishHighlight[]) =>
      dishes.filter(
        dish =>
          courseFilter === 'all' || dish.courseCategory === courseFilter,
      );
    const nextSections: PreOrderSection[] = [];

    if (dietFilter !== 'non-veg') {
      const dishes = filterDishes(VEG_DISHES);
      if (dishes.length > 0) {
        nextSections.push({ key: 'veg', title: 'Veg Menu', data: dishes });
      }
    }

    if (dietFilter !== 'veg') {
      const dishes = filterDishes(NON_VEG_DISHES);
      if (dishes.length > 0) {
        nextSections.push({
          key: 'non-veg',
          title: 'Non-Veg Menu',
          data: dishes,
        });
      }
    }

    return nextSections;
  }, [courseFilter, dietFilter]);

  const itemCount = Object.values(quantities).reduce(
    (total, quantity) => total + quantity,
    0,
  );

  const pillBaseStyle: ViewStyle = {
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderRadius: radius.full,
  };
  const pillActiveStyle: ViewStyle = {
    backgroundColor: colors.goldSoft,
    borderColor: colors.gold,
    borderRadius: radius.full,
  };
  const textPrimaryStyle: TextStyle = { color: colors.textPrimary };
  const textSecondaryStyle: TextStyle = { color: colors.textSecondary };
  const textGoldStyle: TextStyle = { color: colors.gold };
  const textEmeraldStyle: TextStyle = { color: colors.emerald };
  const textRubyStyle: TextStyle = { color: colors.ruby };

  return (
    <View testID="preorder-menu" style={styles.container}>
      <View style={styles.filterControls}>
        <View style={styles.dietFilterRow}>
          {([
            ['all', `ALL (${SIGNATURE_DISHES.length})`],
            ['veg', `VEG (${VEG_DISHES.length})`],
            ['non-veg', `NON-VEG (${NON_VEG_DISHES.length})`],
          ] as const).map(([filter, label]) => {
            const isActive = dietFilter === filter;
            const activeTextStyle =
              filter === 'veg'
                ? textEmeraldStyle
                : filter === 'non-veg'
                ? textRubyStyle
                : textGoldStyle;

            return (
              <Pressable
                key={filter}
                testID={`preorder-diet-${filter}`}
                accessibilityRole="button"
                onPress={() => setDietFilter(filter)}
                style={[
                  styles.dietPill,
                  isActive ? pillActiveStyle : pillBaseStyle,
                ]}>
                <Text
                  style={[
                    typography.caption,
                    isActive ? activeTextStyle : textSecondaryStyle,
                  ]}>
                  {label}
                </Text>
              </Pressable>
            );
          })}
        </View>

        <View style={styles.courseGrid}>
          {MENU_COURSE_FILTERS.map(course => {
            const isActive = courseFilter === course.id;
            return (
              <Pressable
                key={course.id}
                testID={`preorder-course-${course.id}`}
                accessibilityRole="button"
                onPress={() => setCourseFilter(course.id)}
                style={[
                  styles.coursePill,
                  isActive ? pillActiveStyle : pillBaseStyle,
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

        <Text testID="preorder-item-count" style={[typography.caption, textGoldStyle]}>
          {itemCount === 0
            ? 'No dishes selected'
            : `${itemCount} ${itemCount === 1 ? 'item' : 'items'} selected`}
        </Text>
      </View>

      <SectionList
        testID="preorder-section-list"
        style={styles.list}
        sections={sections}
        keyExtractor={dish => dish.id}
        stickySectionHeadersEnabled={false}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[
          styles.listContent,
          sections.length === 0 && styles.emptyListContent,
        ]}
        ListEmptyComponent={
          <Text style={[typography.body, textSecondaryStyle]}>
            No dishes in this course. Try another course or choose All Courses.
          </Text>
        }
        ListFooterComponent={
          footer ? <View style={styles.footerWrap}>{footer}</View> : undefined
        }
        renderSectionHeader={({ section }) => (
          <Text style={[typography.cardTitle, styles.sectionTitle, textPrimaryStyle]}>
            {section.title}
          </Text>
        )}
        renderItem={({ item }) => {
          const quantity = quantities[item.id] ?? 0;
          const dishCardStyle: ViewStyle = {
            backgroundColor: colors.surface,
            borderColor: colors.border,
            borderRadius: radius.md,
          };
          const imageFrameStyle: ViewStyle = {
            borderColor:
              item.category === 'veg' ? colors.emerald : colors.ruby,
            borderRadius: radius.sm,
          };
          const quantityButtonStyle: ViewStyle = {
            backgroundColor: colors.surfaceElevated,
            borderColor: colors.gold,
            borderRadius: radius.full,
          };

          return (
            <View
              testID={`preorder-item-${item.id}`}
              style={[styles.dishRow, dishCardStyle]}>
              <View style={[styles.imageFrame, imageFrameStyle]}>
                <Image
                  source={item.image}
                  resizeMode="cover"
                  style={styles.image}
                />
              </View>

              <View style={styles.dishInfo}>
                <Text
                  numberOfLines={2}
                  style={[typography.caption, textPrimaryStyle]}>
                  {item.name}
                </Text>
                <Text
                  numberOfLines={1}
                  style={[styles.dishSubtitle, textSecondaryStyle]}>
                  {item.price} · {item.prepTime}
                </Text>
              </View>

              <View style={styles.quantityControls}>
                <Pressable
                  testID={`preorder-remove-${item.id}`}
                  accessibilityRole="button"
                  accessibilityLabel={`Remove one ${item.name}`}
                  disabled={quantity === 0}
                  onPress={() => onChangeQuantity(item.id, -1)}
                  style={[styles.quantityButton, quantityButtonStyle]}>
                  <Text style={[typography.cardTitle, textGoldStyle]}>−</Text>
                </Pressable>
                <Text
                  testID={`preorder-quantity-${item.id}`}
                  style={[typography.caption, textPrimaryStyle]}>
                  {quantity}
                </Text>
                <Pressable
                  testID={`preorder-add-${item.id}`}
                  accessibilityRole="button"
                  accessibilityLabel={`Add one ${item.name}`}
                  onPress={() => onChangeQuantity(item.id, 1)}
                  style={[styles.quantityButton, quantityButtonStyle]}>
                  <Text style={[typography.cardTitle, textGoldStyle]}>+</Text>
                </Pressable>
              </View>
            </View>
          );
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  filterControls: {
    gap: 8,
    marginBottom: 8,
    flexShrink: 0,
  },
  footerWrap: {
    paddingTop: 8,
  },
  dietFilterRow: {
    flexDirection: 'row',
    gap: 8,
  },
  dietPill: {
    flex: 1,
    borderWidth: 1,
    paddingVertical: 7,
    alignItems: 'center',
  },
  courseGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  coursePill: {
    borderWidth: 1,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  list: {
    flex: 1,
  },
  listContent: {
    paddingBottom: 12,
  },
  emptyListContent: {
    flexGrow: 1,
  },
  sectionTitle: {
    marginBottom: 8,
    marginTop: 6,
  },
  dishRow: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    padding: 8,
    marginBottom: 8,
    gap: 8,
  },
  imageFrame: {
    width: 52,
    height: 52,
    overflow: 'hidden',
    borderWidth: 1,
  },
  image: {
    width: '100%',
    height: '100%',
  },
  dishInfo: {
    flex: 1,
    gap: 4,
  },
  dishSubtitle: {
    fontSize: 11,
  },
  quantityControls: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  quantityButton: {
    width: 30,
    height: 30,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
