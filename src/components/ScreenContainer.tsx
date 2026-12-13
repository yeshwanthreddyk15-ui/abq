import React, { PropsWithChildren, useEffect, useState } from 'react';
import {
  Keyboard,
  LayoutChangeEvent,
  Platform,
  ScrollView,
  StatusBar,
  StyleSheet,
  View,
  ViewStyle,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAppTheme } from '../hooks';
import { GradientSurface } from './GradientSurface';

interface ScreenContainerProps extends PropsWithChildren {
  scrollable?: boolean;
  centered?: boolean;
  variant?: 'default' | 'royal';
}

/**
 * Safe-area, status-bar, and keyboard-aware container with ambient ABQ color-grading.
 */
export function ScreenContainer({
  children,
  scrollable = true,
  centered = false,
  variant = 'default',
}: ScreenContainerProps) {
  const insets = useSafeAreaInsets();
  const { isDark, colors, spacing } = useAppTheme();

  const [keyboardHeight, setKeyboardHeight] = useState(0);
  const [rootHeight, setRootHeight] = useState(0);
  const maxRootHeightRef = React.useRef(0);

  useEffect(() => {
    const showEvent =
      Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow';
    const hideEvent =
      Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide';

    const showSub = Keyboard.addListener(showEvent, event => {
      const nextHeight = event.endCoordinates?.height ?? 0;
      setKeyboardHeight(nextHeight);
    });
    const hideSub = Keyboard.addListener(hideEvent, () => {
      setKeyboardHeight(0);
    });

    return () => {
      showSub.remove();
      hideSub.remove();
    };
  }, []);

  const handleRootLayout = (event: LayoutChangeEvent) => {
    const nextHeight = event.nativeEvent.layout.height;
    setRootHeight(nextHeight);
    if (keyboardHeight === 0 || nextHeight > maxRootHeightRef.current) {
      maxRootHeightRef.current = nextHeight;
    }
  };

  const alreadyShrunk =
    rootHeight > 0 ? Math.max(0, maxRootHeightRef.current - rootHeight) : 0;
  const extraKeyboardPadding = Math.max(0, keyboardHeight - alreadyShrunk);
  const isKeyboardOpen = keyboardHeight > 0;
  const isRoyal = variant === 'royal';

  const containerStyle: ViewStyle = {
    backgroundColor: isRoyal ? colors.heroStops[0] : colors.background,
    paddingTop: insets.top,
  };

  const contentStyle: ViewStyle = {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
    paddingBottom: insets.bottom + spacing.xl + extraKeyboardPadding,
    ...(centered
      ? {
          flexGrow: 1,
          justifyContent: isKeyboardOpen ? 'flex-start' : 'center',
        }
      : null),
  };

  const glowPrimaryStyle: ViewStyle = {
    backgroundColor: isRoyal
      ? colors.heroOrbGold
      : colors.backgroundGlowPrimary,
    opacity: isRoyal ? 0.18 : 1,
  };

  const glowSecondaryStyle: ViewStyle = {
    backgroundColor: isRoyal
      ? colors.heroOrbRuby
      : colors.backgroundGlowSecondary,
    opacity: isRoyal ? 0.2 : 1,
  };

  const royalOrbPlumStyle: ViewStyle = {
    backgroundColor: colors.heroOrbPlum,
  };

  return (
    <View onLayout={handleRootLayout} style={[styles.root, containerStyle]}>
      <StatusBar
        barStyle={isRoyal || isDark ? 'light-content' : 'dark-content'}
      />
      {isRoyal ? (
        <GradientSurface
          stops={colors.heroStops}
          style={StyleSheet.absoluteFill}
        />
      ) : null}
      {isRoyal ? (
        <View
          pointerEvents="none"
          style={[styles.royalOrbCenter, royalOrbPlumStyle]}
        />
      ) : null}
      <View
        pointerEvents="none"
        style={[styles.glowTopRight, glowPrimaryStyle]}
      />
      <View
        pointerEvents="none"
        style={[styles.glowBottomLeft, glowSecondaryStyle]}
      />
      {scrollable ? (
        <ScrollView
          contentContainerStyle={contentStyle}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}>
          {children}
        </ScrollView>
      ) : (
        <View style={[styles.root, contentStyle]}>{children}</View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    overflow: 'hidden',
  },
  glowTopRight: {
    position: 'absolute',
    width: 280,
    height: 280,
    borderRadius: 140,
    top: -90,
    right: -90,
  },
  glowBottomLeft: {
    position: 'absolute',
    width: 300,
    height: 300,
    borderRadius: 150,
    bottom: -110,
    left: -100,
  },
  royalOrbCenter: {
    position: 'absolute',
    width: 340,
    height: 340,
    borderRadius: 170,
    top: '28%',
    left: -120,
    opacity: 0.28,
  },
});
