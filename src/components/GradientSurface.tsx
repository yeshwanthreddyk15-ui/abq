import React, { PropsWithChildren } from 'react';
import { StyleProp, StyleSheet, View, ViewStyle } from 'react-native';

interface GradientSurfaceProps extends PropsWithChildren {
  stops: readonly [string, string, string, string];
  style?: StyleProp<ViewStyle>;
}

/**
 * Pure React Native multi-stop layered color gradient surface.
 */
export function GradientSurface({
  stops,
  style,
  children,
}: GradientSurfaceProps) {
  return (
    <View style={[styles.container, { backgroundColor: stops[0] }, style]}>
      <View pointerEvents="none" style={StyleSheet.absoluteFill}>
        <View style={[styles.bandTwo, { backgroundColor: stops[1] }]} />
        <View style={[styles.bandThree, { backgroundColor: stops[2] }]} />
        <View style={[styles.bandFour, { backgroundColor: stops[3] }]} />
      </View>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    overflow: 'hidden',
    position: 'relative',
  },
  bandTwo: {
    position: 'absolute',
    top: '20%',
    left: -30,
    right: -30,
    bottom: -20,
    opacity: 0.72,
    borderTopLeftRadius: 120,
  },
  bandThree: {
    position: 'absolute',
    top: '44%',
    left: -10,
    right: -40,
    bottom: -30,
    opacity: 0.65,
    borderTopLeftRadius: 150,
  },
  bandFour: {
    position: 'absolute',
    top: '68%',
    left: '22%',
    right: -40,
    bottom: -40,
    opacity: 0.68,
    borderTopLeftRadius: 160,
  },
});
