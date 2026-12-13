import React, { useEffect, useRef } from 'react';
import {
  Animated,
  Easing,
  StatusBar,
  StyleSheet,
  View,
  ViewStyle,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AbqCrownLogo, GradientSurface } from '../components';
import { APP_INFO, SPLASH_DURATION_MS } from '../constants';
import { useAppTheme } from '../hooks';

interface SplashScreenProps {
  onFinish: () => void;
}

/**
 * 3-second animated brand intro featuring the ABQ jeweled golden crown logo
 * before transitioning cleanly to the Home screen.
 */
export function SplashScreen({ onFinish }: SplashScreenProps) {
  const insets = useSafeAreaInsets();
  const { colors } = useAppTheme();

  const screenOpacity = useRef(new Animated.Value(1)).current;
  const taglineOpacity = useRef(new Animated.Value(0)).current;
  const dividerScaleX = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const introAnim = Animated.sequence([
      Animated.delay(850),
      Animated.parallel([
        Animated.timing(dividerScaleX, {
          toValue: 1,
          duration: 600,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }),
        Animated.timing(taglineOpacity, {
          toValue: 1,
          duration: 650,
          easing: Easing.out(Easing.ease),
          useNativeDriver: true,
        }),
      ]),
      Animated.delay(1050),
      Animated.timing(screenOpacity, {
        toValue: 0,
        duration: 420,
        easing: Easing.inOut(Easing.ease),
        useNativeDriver: true,
      }),
    ]);

    introAnim.start();

    const finishTimer = setTimeout(() => {
      onFinish();
    }, SPLASH_DURATION_MS);

    return () => {
      clearTimeout(finishTimer);
      introAnim.stop();
    };
  }, [dividerScaleX, onFinish, screenOpacity, taglineOpacity]);

  const containerPadding: ViewStyle = {
    paddingTop: insets.top,
    paddingBottom: insets.bottom + 24,
  };

  const orbGoldStyle: ViewStyle = { backgroundColor: colors.heroOrbGold };
  const orbRubyStyle: ViewStyle = { backgroundColor: colors.heroOrbRuby };

  return (
    <Animated.View style={[styles.root, { opacity: screenOpacity }]}>
      <StatusBar barStyle="light-content" />
      <GradientSurface
        stops={colors.heroStops}
        style={[styles.backdrop, containerPadding]}>
        <View pointerEvents="none" style={[styles.orbGold, orbGoldStyle]} />
        <View pointerEvents="none" style={[styles.orbRuby, orbRubyStyle]} />

        <View style={styles.centerStage}>
          <AbqCrownLogo size="lg" animated />

          <Animated.View
            style={[
              styles.divider,
              { transform: [{ scaleX: dividerScaleX }] },
            ]}
          />

          <Animated.Text
            style={[styles.subtitle, { opacity: taglineOpacity }]}>
            {APP_INFO.subtitle}
          </Animated.Text>
        </View>

        <Animated.Text
          style={[styles.footerNote, { opacity: taglineOpacity }]}>
          CRAFTED FOR ROYAL DINING
        </Animated.Text>
      </GradientSurface>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  backdrop: {
    flex: 1,
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  orbGold: {
    position: 'absolute',
    width: 280,
    height: 280,
    borderRadius: 140,
    top: '18%',
    right: -110,
    opacity: 0.16,
  },
  orbRuby: {
    position: 'absolute',
    width: 260,
    height: 260,
    borderRadius: 130,
    bottom: '12%',
    left: -100,
    opacity: 0.18,
  },
  centerStage: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  divider: {
    width: 110,
    height: 2,
    borderRadius: 1,
    backgroundColor: '#F5C451',
    marginTop: 14,
    marginBottom: 14,
  },
  subtitle: {
    color: '#F5E7C6',
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 3.4,
  },
  footerNote: {
    color: 'rgba(245, 231, 198, 0.7)',
    fontSize: 11,
    fontWeight: '600',
    letterSpacing: 2.2,
  },
});
