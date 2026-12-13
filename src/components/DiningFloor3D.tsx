import React, { useState } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextStyle,
  View,
  ViewStyle,
} from 'react-native';
import { DINING_ZONES } from '../constants';
import { useAppTheme } from '../hooks';
import type { DiningTableSpec, DiningZone } from '../types';
import { GradientSurface } from './GradientSurface';

interface DiningFloor3DProps {
  tables: readonly DiningTableSpec[];
  partySize: number;
  reservedTableIds: ReadonlySet<string>;
  selectedTableId: string | null;
  onSelectTable: (table: DiningTableSpec) => void;
}

type ChairSide = 'top' | 'bottom' | 'left' | 'right';

interface SeatPlacement {
  x: number;
  y: number;
  side: ChairSide;
}

const FLOOR_WIDTH = 296;
const FLOOR_HEIGHT = 304;

function getTableDimensions(capacity: number, shape: DiningTableSpec['shape']) {
  if (capacity <= 2) {
    return { width: 42, height: 42, isRound: shape === 'round' };
  }
  if (capacity <= 4) {
    return shape === 'round'
      ? { width: 48, height: 48, isRound: true }
      : { width: 56, height: 42, isRound: false };
  }
  if (capacity <= 6) {
    return { width: 68, height: 44, isRound: false };
  }
  return { width: 80, height: 48, isRound: false };
}

function computeSeatPlacements(
  capacity: number,
  tableW: number,
  tableH: number,
): SeatPlacement[] {
  const halfW = tableW / 2;
  const halfH = tableH / 2;
  const gap = 9;

  if (capacity === 2) {
    return [
      { x: -(halfW + gap), y: 0, side: 'left' },
      { x: halfW + gap, y: 0, side: 'right' },
    ];
  }

  if (capacity === 4) {
    return [
      { x: -13, y: -(halfH + gap), side: 'top' },
      { x: 13, y: -(halfH + gap), side: 'top' },
      { x: -13, y: halfH + gap, side: 'bottom' },
      { x: 13, y: halfH + gap, side: 'bottom' },
    ];
  }

  if (capacity === 6) {
    return [
      { x: -19, y: -(halfH + gap), side: 'top' },
      { x: 0, y: -(halfH + gap), side: 'top' },
      { x: 19, y: -(halfH + gap), side: 'top' },
      { x: -19, y: halfH + gap, side: 'bottom' },
      { x: 0, y: halfH + gap, side: 'bottom' },
      { x: 19, y: halfH + gap, side: 'bottom' },
    ];
  }

  return [
    { x: -22, y: -(halfH + gap), side: 'top' },
    { x: -7, y: -(halfH + gap), side: 'top' },
    { x: 7, y: -(halfH + gap), side: 'top' },
    { x: 22, y: -(halfH + gap), side: 'top' },
    { x: -22, y: halfH + gap, side: 'bottom' },
    { x: -7, y: halfH + gap, side: 'bottom' },
    { x: 7, y: halfH + gap, side: 'bottom' },
    { x: 22, y: halfH + gap, side: 'bottom' },
  ];
}

function getBackrestStyle(side: ChairSide, color: string): ViewStyle {
  if (side === 'top') {
    return { borderTopWidth: 4, borderTopColor: color };
  }
  if (side === 'bottom') {
    return { borderBottomWidth: 4, borderBottomColor: color };
  }
  if (side === 'left') {
    return { borderLeftWidth: 4, borderLeftColor: color };
  }
  return { borderRightWidth: 4, borderRightColor: color };
}

interface Table3DNodeProps {
  table: DiningTableSpec;
  partySize: number;
  isReserved: boolean;
  isSelected: boolean;
  isDimmedByZone: boolean;
  onSelect: (table: DiningTableSpec) => void;
}

function Table3DNode({
  table,
  partySize,
  isReserved,
  isSelected,
  isDimmedByZone,
  onSelect,
}: Table3DNodeProps) {
  const { colors, typography } = useAppTheme();
  const isTooSmall = !isReserved && table.capacity < partySize;
  const isAvailable = !isReserved && !isTooSmall;

  const { width, height, isRound } = getTableDimensions(
    table.capacity,
    table.shape,
  );
  const seats = computeSeatPlacements(table.capacity, width, height);

  const centerX = (table.leftPct / 100) * FLOOR_WIDTH;
  const centerY = (table.topPct / 100) * FLOOR_HEIGHT;
  const clusterW = width + 36;
  const clusterH = height + 36;

  let opacity = 1;
  if (isTooSmall) {
    opacity = 0.36;
  } else if (isDimmedByZone && !isSelected) {
    opacity = 0.34;
  }

  const clusterPosStyle: ViewStyle = {
    width: clusterW,
    height: clusterH,
    left: centerX - clusterW / 2,
    top: centerY - clusterH / 2,
    opacity,
    transform: [{ translateY: isSelected ? -6 : 0 }],
    zIndex: isSelected ? 20 : 5,
  };

  let tableBg = '#2B1D24';
  let tableBorder = colors.emerald;
  let tableDepth = '#065F46';
  let codeColor = colors.heroText;
  let candleColor = colors.emerald;

  if (isReserved) {
    tableBg = '#31141E';
    tableBorder = colors.ruby;
    tableDepth = '#881337';
    codeColor = '#FDA4AF';
    candleColor = colors.ruby;
  } else if (isTooSmall) {
    tableBg = '#1E161B';
    tableBorder = 'rgba(255,255,255,0.20)';
    tableDepth = '#140E12';
    codeColor = colors.textMuted;
    candleColor = 'rgba(255,255,255,0.22)';
  } else if (isSelected) {
    tableBg = '#3B2314';
    tableBorder = colors.goldBright;
    tableDepth = colors.goldDeep;
    codeColor = colors.heroText;
    candleColor = colors.heroOrbGold;
  }

  const tabletopStyle: ViewStyle = {
    width,
    height,
    borderRadius: isRound ? width / 2 : 11,
    backgroundColor: tableBg,
    borderColor: tableBorder,
    borderWidth: isSelected ? 2.5 : 1.5,
    borderBottomWidth: 6,
    borderBottomColor: tableDepth,
  };

  const shadowPadStyle: ViewStyle = {
    width: width + 10,
    height: height + 8,
    borderRadius: isRound ? (width + 10) / 2 : 14,
  };

  const innerRimStyle: ViewStyle = {
    width: Math.max(20, width - 10),
    height: Math.max(20, height - 10),
    borderRadius: isRound ? Math.max(20, width - 10) / 2 : 7,
    borderColor: isSelected
      ? 'rgba(255, 243, 196, 0.45)'
      : isReserved
      ? 'rgba(251, 113, 133, 0.25)'
      : 'rgba(245, 196, 81, 0.22)',
  };

  const candleHaloStyle: ViewStyle = {
    backgroundColor: isSelected
      ? 'rgba(245, 196, 81, 0.26)'
      : isReserved
      ? 'rgba(244, 63, 94, 0.16)'
      : 'rgba(52, 211, 153, 0.16)',
  };

  const candleGlowStyle: ViewStyle = {
    backgroundColor: candleColor,
  };

  const selectedAuraStyle: ViewStyle = {
    width: clusterW + 6,
    height: clusterH + 6,
    borderRadius: isRound ? (clusterW + 6) / 2 : 18,
    borderColor: 'rgba(245, 196, 81, 0.48)',
    backgroundColor: 'rgba(245, 196, 81, 0.08)',
  };

  const labelStyle: TextStyle = { color: codeColor };
  const capTextStyle: TextStyle = {
    color: isSelected ? colors.goldBright : colors.heroSubtext,
  };

  return (
    <Pressable
      testID={`floor-table-${table.id}`}
      accessibilityRole="button"
      accessibilityLabel={`Table ${table.code}, ${table.capacity} seats, ${
        isReserved ? 'Reserved' : isTooSmall ? 'Too small' : 'Available'
      }`}
      disabled={!isAvailable}
      onPress={() => onSelect(table)}
      style={[styles.tableCluster, clusterPosStyle]}>
      {isSelected ? (
        <View pointerEvents="none" style={[styles.selectedAura, selectedAuraStyle]} />
      ) : null}
      <View style={[styles.tableFloorShadow, shadowPadStyle]} />

      {seats.map((placement, seatIndex) => {
        const isAssignedSeat = isSelected && seatIndex < partySize;
        let seatBg = '#0F3D31';
        let seatBorder = colors.emerald;
        let backColor = '#34D399';

        if (isReserved) {
          seatBg = '#4C1022';
          seatBorder = colors.ruby;
          backColor = '#FB7185';
        } else if (isTooSmall) {
          seatBg = '#241B20';
          seatBorder = 'rgba(255,255,255,0.18)';
          backColor = 'rgba(255,255,255,0.25)';
        } else if (isAssignedSeat) {
          seatBg = colors.gold;
          seatBorder = colors.goldBright;
          backColor = '#FFF3C4';
        } else if (isSelected) {
          seatBg = '#124637';
          seatBorder = colors.emerald;
          backColor = '#6EE7B7';
        }

        const seatStyle: ViewStyle = {
          left: clusterW / 2 + placement.x - 7,
          top: clusterH / 2 + placement.y - 7,
          backgroundColor: seatBg,
          borderColor: seatBorder,
          ...getBackrestStyle(placement.side, backColor),
        };

        return (
          <View
            key={`${table.id}-s${seatIndex + 1}`}
            testID={`floor-seat-${table.id}-${seatIndex + 1}`}
            style={[styles.chair3D, seatStyle]}
          />
        );
      })}

      <View style={[styles.tableTop, tabletopStyle]}>
        <View pointerEvents="none" style={[styles.tableInnerRim, innerRimStyle]} />
        <View style={[styles.candleHalo, candleHaloStyle]}>
          <View style={[styles.candleGlow, candleGlowStyle]} />
        </View>
        <Text style={[typography.caption, labelStyle]}>{table.code}</Text>
        <Text style={[styles.capText, capTextStyle]}>{table.capacity}P</Text>
      </View>
    </Pressable>
  );
}

/**
 * Interactive 3D architectural dining room diorama showing live table zones and individual seats.
 */
export function DiningFloor3D({
  tables,
  partySize,
  reservedTableIds,
  selectedTableId,
  onSelectTable,
}: DiningFloor3DProps) {
  const { colors, radius, typography } = useAppTheme();
  const [zoneFilter, setZoneFilter] = useState<'all' | DiningZone>('all');

  const floorTransformStyle: ViewStyle = {
    transform: [
      { perspective: 980 },
      { rotateX: '42deg' },
      { rotateZ: '-14deg' },
      { scale: 0.88 },
    ],
  };

  const stageBackdropStyle: ViewStyle = {
    borderColor: colors.heroBorder,
    borderRadius: radius.xl,
  };

  const floorSlabStyle: ViewStyle = {
    borderColor: colors.heroBorder,
    borderBottomColor: colors.goldDeep,
    borderRadius: radius.lg,
  };

  const zoneActiveStyle: ViewStyle = {
    backgroundColor: colors.goldSoft,
    borderColor: colors.gold,
    borderRadius: radius.full,
  };

  const zoneIdleStyle: ViewStyle = {
    backgroundColor: 'rgba(255, 255, 255, 0.05)',
    borderColor: 'rgba(255, 255, 255, 0.14)',
    borderRadius: radius.full,
  };

  const dotAvailableStyle: ViewStyle = { backgroundColor: colors.emerald };
  const dotSelectedStyle: ViewStyle = { backgroundColor: colors.gold };
  const dotReservedStyle: ViewStyle = { backgroundColor: colors.ruby };
  const dotSmallStyle: ViewStyle = { backgroundColor: colors.textMuted };

  const heroTextStyle: TextStyle = { color: colors.heroText };
  const subTextStyle: TextStyle = { color: colors.heroSubtext };
  const goldTextStyle: TextStyle = { color: colors.heroOrbGold };

  return (
    <GradientSurface
      stops={colors.heroStops}
      style={[styles.stageWrapper, stageBackdropStyle]}>
      <View testID="dining-floor-3d">
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.zoneFilterRow}>
          {DINING_ZONES.map(zone => {
            const isActive = zone.id === zoneFilter;
            return (
              <Pressable
                key={zone.id}
                testID={`floor-zone-${zone.id.toLowerCase().replace(/\s+/g, '-')}`}
                accessibilityRole="button"
                onPress={() => setZoneFilter(zone.id)}
                style={[
                  styles.zoneChip,
                  isActive ? zoneActiveStyle : zoneIdleStyle,
                ]}>
                <Text
                  style={[
                    typography.caption,
                    isActive ? goldTextStyle : subTextStyle,
                  ]}>
                  {zone.label}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>

        <View style={styles.viewport}>
          <View style={[styles.floorSlab, floorSlabStyle, floorTransformStyle]}>
            <View style={styles.windowBayInlay} />
            <View style={styles.royalCarpetInlay}>
              <View style={styles.chandelierGlowTop} />
              <View style={styles.chandelierGlowBottom} />
            </View>
            <View style={styles.vipBoothInlay} />
            <View style={styles.gardenDeckInlay} />

            <View style={styles.kitchenStage}>
              <Text style={[styles.kitchenLabel, goldTextStyle]}>
                ♛ ROYAL OPEN KITCHEN &amp; CHEF PASS
              </Text>
            </View>

            <Text style={[styles.leftZoneLabel, subTextStyle]}>ARCH WINDOWS</Text>
            <Text style={[styles.rightZoneLabel, goldTextStyle]}>VIP MAJLIS</Text>

            {tables.map(table => (
              <Table3DNode
                key={table.id}
                table={table}
                partySize={partySize}
                isReserved={reservedTableIds.has(table.id)}
                isSelected={selectedTableId === table.id}
                isDimmedByZone={
                  zoneFilter !== 'all' && table.zone !== zoneFilter
                }
                onSelect={onSelectTable}
              />
            ))}
          </View>
        </View>

        <View style={styles.legendRow}>
          <View style={styles.legendItem}>
            <View style={[styles.legendDot, dotAvailableStyle]} />
            <Text style={[typography.caption, heroTextStyle]}>Available</Text>
          </View>
          <View style={styles.legendItem}>
            <View style={[styles.legendDot, dotSelectedStyle]} />
            <Text style={[typography.caption, heroTextStyle]}>Your Seats</Text>
          </View>
          <View style={styles.legendItem}>
            <View style={[styles.legendDot, dotReservedStyle]} />
            <Text style={[typography.caption, heroTextStyle]}>Reserved</Text>
          </View>
          <View style={styles.legendItem}>
            <View style={[styles.legendDot, dotSmallStyle]} />
            <Text style={[typography.caption, heroTextStyle]}>Too Small</Text>
          </View>
        </View>
      </View>
    </GradientSurface>
  );
}

const styles = StyleSheet.create({
  stageWrapper: {
    borderWidth: 1,
    padding: 12,
    marginBottom: 14,
  },
  zoneFilterRow: {
    gap: 6,
    paddingBottom: 6,
  },
  zoneChip: {
    borderWidth: 1,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  viewport: {
    height: 312,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  floorSlab: {
    width: FLOOR_WIDTH,
    height: FLOOR_HEIGHT,
    backgroundColor: '#1E1419',
    borderWidth: 1.5,
    borderBottomWidth: 11,
    position: 'relative',
    elevation: 10,
  },
  windowBayInlay: {
    position: 'absolute',
    top: 38,
    bottom: 62,
    left: 10,
    width: 78,
    borderRadius: 10,
    backgroundColor: 'rgba(56, 189, 248, 0.08)',
    borderLeftWidth: 3,
    borderLeftColor: 'rgba(56, 189, 248, 0.45)',
  },
  royalCarpetInlay: {
    position: 'absolute',
    top: 44,
    bottom: 64,
    left: 98,
    width: 100,
    borderRadius: 12,
    backgroundColor: 'rgba(190, 18, 60, 0.16)',
    borderWidth: 1,
    borderColor: 'rgba(245, 196, 81, 0.25)',
    alignItems: 'center',
    justifyContent: 'space-around',
    paddingVertical: 18,
  },
  chandelierGlowTop: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: 'rgba(245, 196, 81, 0.10)',
    borderWidth: 1,
    borderColor: 'rgba(245, 196, 81, 0.18)',
  },
  chandelierGlowBottom: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: 'rgba(245, 196, 81, 0.10)',
    borderWidth: 1,
    borderColor: 'rgba(245, 196, 81, 0.18)',
  },
  vipBoothInlay: {
    position: 'absolute',
    top: 38,
    bottom: 18,
    right: 10,
    width: 82,
    borderRadius: 12,
    backgroundColor: 'rgba(245, 196, 81, 0.09)',
    borderWidth: 1,
    borderColor: 'rgba(245, 196, 81, 0.34)',
  },
  gardenDeckInlay: {
    position: 'absolute',
    left: 10,
    right: 100,
    bottom: 14,
    height: 56,
    borderRadius: 10,
    backgroundColor: 'rgba(16, 185, 129, 0.09)',
    borderWidth: 1,
    borderColor: 'rgba(16, 185, 129, 0.24)',
  },
  kitchenStage: {
    position: 'absolute',
    top: 8,
    left: 18,
    right: 18,
    height: 22,
    borderRadius: 7,
    backgroundColor: '#2B1721',
    borderWidth: 1,
    borderBottomWidth: 3,
    borderColor: 'rgba(245, 196, 81, 0.42)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  kitchenLabel: {
    fontSize: 9,
    fontWeight: '700',
    letterSpacing: 1.1,
  },
  leftZoneLabel: {
    position: 'absolute',
    left: -18,
    top: 146,
    fontSize: 8,
    fontWeight: '700',
    letterSpacing: 1,
    transform: [{ rotate: '-90deg' }],
  },
  rightZoneLabel: {
    position: 'absolute',
    right: -14,
    top: 146,
    fontSize: 8,
    fontWeight: '700',
    letterSpacing: 1,
    transform: [{ rotate: '90deg' }],
  },
  tableCluster: {
    position: 'absolute',
    alignItems: 'center',
    justifyContent: 'center',
  },
  selectedAura: {
    position: 'absolute',
    borderWidth: 1,
  },
  tableFloorShadow: {
    position: 'absolute',
    backgroundColor: 'rgba(0, 0, 0, 0.42)',
    transform: [{ translateY: 7 }],
  },
  tableTop: {
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 6,
    position: 'relative',
  },
  tableInnerRim: {
    position: 'absolute',
    borderWidth: 1,
  },
  candleHalo: {
    width: 11,
    height: 11,
    borderRadius: 6,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 1,
  },
  candleGlow: {
    width: 5,
    height: 5,
    borderRadius: 3,
  },
  chair3D: {
    position: 'absolute',
    width: 14,
    height: 14,
    borderRadius: 6,
    borderWidth: 1,
  },
  capText: {
    fontSize: 9,
    fontWeight: '700',
  },
  legendRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
    marginTop: 8,
    flexWrap: 'wrap',
    gap: 8,
  },
  legendItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  legendDot: {
    width: 9,
    height: 9,
    borderRadius: 5,
  },
});
