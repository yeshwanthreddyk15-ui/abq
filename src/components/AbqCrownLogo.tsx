import React, { useEffect, useRef } from 'react';
import {
  Animated,
  Easing,
  Platform,
  StyleSheet,
  View,
} from 'react-native';

interface AbqCrownLogoProps {
  size?: 'sm' | 'lg';
  animated?: boolean;
}

const SERIF_FONT = Platform.select({
  ios: 'Georgia',
  android: 'serif',
  default: 'serif',
});

/**
 * Brand logo featuring "ABQ" with a jeweled, golden-shining crown perched on the "Q".
 * Supports an orchestrated entrance where letters glide from the left and the crown
 * descends from the upper-right before a golden shine sweeps across.
 */
export function AbqCrownLogo({
  size = 'lg',
  animated = false,
}: AbqCrownLogoProps) {
  const isLarge = size === 'lg';
  const scaleFactor = isLarge ? 1 : 0.36;

  const letterAProgress = useRef(new Animated.Value(animated ? 0 : 1)).current;
  const letterBProgress = useRef(new Animated.Value(animated ? 0 : 1)).current;
  const letterQProgress = useRef(new Animated.Value(animated ? 0 : 1)).current;
  const crownProgress = useRef(new Animated.Value(animated ? 0 : 1)).current;
  const shineProgress = useRef(new Animated.Value(animated ? 0 : 0.5)).current;
  const sparklePulse = useRef(new Animated.Value(0.35)).current;

  useEffect(() => {
    if (!animated) {
      const shimmerLoop = Animated.loop(
        Animated.sequence([
          Animated.timing(sparklePulse, {
            toValue: 0.95,
            duration: 1400,
            easing: Easing.inOut(Easing.ease),
            useNativeDriver: true,
          }),
          Animated.timing(sparklePulse, {
            toValue: 0.35,
            duration: 1400,
            easing: Easing.inOut(Easing.ease),
            useNativeDriver: true,
          }),
        ]),
      );
      shimmerLoop.start();
      return () => shimmerLoop.stop();
    }

    const enterSequence = Animated.sequence([
      Animated.parallel([
        Animated.stagger(110, [
          Animated.timing(letterAProgress, {
            toValue: 1,
            duration: 720,
            easing: Easing.out(Easing.cubic),
            useNativeDriver: true,
          }),
          Animated.timing(letterBProgress, {
            toValue: 1,
            duration: 720,
            easing: Easing.out(Easing.cubic),
            useNativeDriver: true,
          }),
          Animated.timing(letterQProgress, {
            toValue: 1,
            duration: 760,
            easing: Easing.out(Easing.cubic),
            useNativeDriver: true,
          }),
        ]),
        Animated.timing(crownProgress, {
          toValue: 1,
          duration: 1050,
          easing: Easing.out(Easing.back(1.15)),
          useNativeDriver: true,
        }),
      ]),
      Animated.parallel([
        Animated.timing(shineProgress, {
          toValue: 1,
          duration: 950,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
        Animated.sequence([
          Animated.timing(sparklePulse, {
            toValue: 1,
            duration: 500,
            useNativeDriver: true,
          }),
          Animated.timing(sparklePulse, {
            toValue: 0.45,
            duration: 500,
            useNativeDriver: true,
          }),
        ]),
      ]),
    ]);

    enterSequence.start();
    return () => enterSequence.stop();
  }, [
    animated,
    crownProgress,
    letterAProgress,
    letterBProgress,
    letterQProgress,
    shineProgress,
    sparklePulse,
  ]);

  const makeLetterAnimStyle = (progress: Animated.Value, startOffset: number) => ({
    opacity: progress,
    transform: [
      {
        translateX: progress.interpolate({
          inputRange: [0, 1],
          outputRange: [startOffset, 0],
        }),
      },
      {
        scale: progress.interpolate({
          inputRange: [0, 1],
          outputRange: [0.88, 1],
        }),
      },
    ],
  });

  const crownAnimStyle = {
    opacity: crownProgress,
    transform: [
      {
        translateX: crownProgress.interpolate({
          inputRange: [0, 1],
          outputRange: [115, 0],
        }),
      },
      {
        translateY: crownProgress.interpolate({
          inputRange: [0, 1],
          outputRange: [-78, 0],
        }),
      },
      {
        rotate: crownProgress.interpolate({
          inputRange: [0, 1],
          outputRange: ['20deg', '-7deg'],
        }),
      },
      {
        scale: crownProgress.interpolate({
          inputRange: [0, 1],
          outputRange: [0.68, 1],
        }),
      },
    ],
  };

  const shineTranslate = {
    opacity: shineProgress.interpolate({
      inputRange: [0, 0.25, 0.75, 1],
      outputRange: [0, 0.85, 0.85, 0],
    }),
    transform: [
      {
        translateX: shineProgress.interpolate({
          inputRange: [0, 1],
          outputRange: [-80, 120],
        }),
      },
      { rotate: '22deg' },
    ],
  };

  const wrapperSizeStyle = {
    transform: [{ scale: scaleFactor }],
  };

  const letterSizeStyle = isLarge ? undefined : styles.smallLetter;

  const logoTree = (
    <View style={[styles.root, !isLarge && styles.smallRoot, wrapperSizeStyle]}>
      <View style={styles.wordmarkRow}>
        <Animated.Text
          style={[
            styles.letterBase,
            letterSizeStyle,
            makeLetterAnimStyle(letterAProgress, -95),
          ]}>
          A
        </Animated.Text>
        <Animated.Text
          style={[
            styles.letterBase,
            letterSizeStyle,
            makeLetterAnimStyle(letterBProgress, -80),
          ]}>
          B
        </Animated.Text>

        <View style={styles.qCluster}>
          <Animated.View style={[styles.crownAnchor, crownAnimStyle]}>
            <View style={styles.crownAura} />

            <View style={styles.crownContainer}>
              {/* Left, Center, Right Finial Pearls */}
              <View style={[styles.finial, styles.finialLeft]} />
              <View style={[styles.finial, styles.finialCenter]} />
              <View style={[styles.finial, styles.finialRight]} />

              {/* Three Royal Crown Spires */}
              <View style={styles.peaksRow}>
                <View style={styles.sidePeakLeft} />
                <View style={styles.centerPeak} />
                <View style={styles.sidePeakRight} />
              </View>

              {/* Crown Gold Rim & Jewel Band */}
              <View style={styles.crownBand}>
                <View style={styles.crownBandHighlight} />
                <View style={styles.jewelsRow}>
                  <View style={[styles.jewelBezel, styles.emeraldGem]}>
                    <View style={styles.gemGlint} />
                  </View>
                  <View style={[styles.jewelBezel, styles.rubyGem]}>
                    <View style={styles.gemGlintLarge} />
                  </View>
                  <View style={[styles.jewelBezel, styles.sapphireGem]}>
                    <View style={styles.gemGlint} />
                  </View>
                </View>
              </View>

              {/* Golden Shine Sweep */}
              <Animated.View
                pointerEvents="none"
                style={[styles.shineSweep, shineTranslate]}
              />
            </View>

            {/* Twinkling Golden Sparkles */}
            <Animated.Text
              style={[
                styles.sparkleTopRight,
                { opacity: sparklePulse },
              ]}>
              ✦
            </Animated.Text>
            <Animated.Text
              style={[
                styles.sparkleTopLeft,
                { opacity: sparklePulse },
              ]}>
              ✦
            </Animated.Text>
          </Animated.View>

          <Animated.Text
            style={[
              styles.letterBase,
              letterSizeStyle,
              styles.letterQ,
              makeLetterAnimStyle(letterQProgress, -65),
            ]}>
            Q
          </Animated.Text>
        </View>
      </View>
    </View>
  );

  if (!isLarge) {
    return (
      <View testID="abq-crown-logo-sm" style={styles.smallContainer}>
        <View style={styles.smallStage}>{logoTree}</View>
      </View>
    );
  }

  return logoTree;
}

const styles = StyleSheet.create({
  smallContainer: {
    width: 84,
    height: 46,
    alignItems: 'center',
    justifyContent: 'center',
  },
  smallStage: {
    width: 210,
    height: 112,
    alignItems: 'center',
    justifyContent: 'center',
  },
  root: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingTop: 36,
  },
  smallRoot: {
    paddingTop: 38,
    paddingBottom: 2,
  },
  smallLetter: {
    lineHeight: 68,
    includeFontPadding: false,
  },
  wordmarkRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    flexWrap: 'nowrap',
  },
  letterBase: {
    fontFamily: SERIF_FONT,
    fontSize: 64,
    fontWeight: '700',
    color: '#FFF9EC',
    letterSpacing: 6,
    textShadowColor: 'rgba(245, 196, 81, 0.45)',
    textShadowOffset: { width: 0, height: 2 },
    textShadowRadius: 12,
  },
  letterQ: {
    color: '#F8D46A',
    letterSpacing: 0,
  },
  qCluster: {
    position: 'relative',
    alignItems: 'center',
    justifyContent: 'flex-end',
  },
  crownAnchor: {
    position: 'absolute',
    top: -42,
    alignItems: 'center',
    zIndex: 10,
  },
  crownAura: {
    position: 'absolute',
    width: 78,
    height: 46,
    borderRadius: 39,
    backgroundColor: 'rgba(245, 196, 81, 0.25)',
    top: 4,
  },
  crownContainer: {
    width: 66,
    alignItems: 'center',
    overflow: 'hidden',
    paddingTop: 6,
  },
  finial: {
    position: 'absolute',
    borderRadius: 99,
    backgroundColor: '#FFF2BD',
    borderWidth: 1,
    borderColor: '#D4AF37',
    zIndex: 4,
  },
  finialLeft: {
    width: 7,
    height: 7,
    top: 8,
    left: 5,
  },
  finialCenter: {
    width: 9,
    height: 9,
    top: 1,
    left: 28.5,
  },
  finialRight: {
    width: 7,
    height: 7,
    top: 8,
    right: 5,
  },
  peaksRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'center',
    width: 62,
    height: 24,
  },
  sidePeakLeft: {
    width: 0,
    height: 0,
    borderLeftWidth: 8,
    borderRightWidth: 12,
    borderBottomWidth: 18,
    borderLeftColor: 'transparent',
    borderRightColor: 'transparent',
    borderBottomColor: '#E5B940',
    marginRight: -5,
  },
  centerPeak: {
    width: 0,
    height: 0,
    borderLeftWidth: 14,
    borderRightWidth: 14,
    borderBottomWidth: 24,
    borderLeftColor: 'transparent',
    borderRightColor: 'transparent',
    borderBottomColor: '#FFE082',
    zIndex: 2,
  },
  sidePeakRight: {
    width: 0,
    height: 0,
    borderLeftWidth: 12,
    borderRightWidth: 8,
    borderBottomWidth: 18,
    borderLeftColor: 'transparent',
    borderRightColor: 'transparent',
    borderBottomColor: '#D4A12A',
    marginLeft: -5,
  },
  crownBand: {
    width: 58,
    height: 15,
    backgroundColor: '#D4A12A',
    borderTopWidth: 1.5,
    borderTopColor: '#FFF3C4',
    borderBottomWidth: 2,
    borderBottomColor: '#8C6209',
    borderRadius: 4,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: -1,
  },
  crownBandHighlight: {
    position: 'absolute',
    top: 1,
    left: 4,
    right: 4,
    height: 3,
    backgroundColor: 'rgba(255, 248, 214, 0.45)',
    borderRadius: 2,
  },
  jewelsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    width: 40,
  },
  jewelBezel: {
    borderWidth: 1,
    borderColor: '#FFF2BD',
    alignItems: 'center',
    justifyContent: 'center',
  },
  emeraldGem: {
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: '#10B981',
  },
  rubyGem: {
    width: 9,
    height: 9,
    borderRadius: 5,
    backgroundColor: '#E11D48',
  },
  sapphireGem: {
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: '#38BDF8',
  },
  gemGlint: {
    width: 2,
    height: 2,
    borderRadius: 1,
    backgroundColor: '#FFFFFF',
    transform: [{ translateX: -1 }, { translateY: -1 }],
  },
  gemGlintLarge: {
    width: 2.5,
    height: 2.5,
    borderRadius: 1.5,
    backgroundColor: '#FFFFFF',
    transform: [{ translateX: -1.5 }, { translateY: -1.5 }],
  },
  shineSweep: {
    position: 'absolute',
    top: -10,
    bottom: -10,
    width: 18,
    backgroundColor: 'rgba(255, 250, 224, 0.7)',
    zIndex: 8,
  },
  sparkleTopRight: {
    position: 'absolute',
    top: -4,
    right: -12,
    color: '#FFE89E',
    fontSize: 13,
  },
  sparkleTopLeft: {
    position: 'absolute',
    top: 2,
    left: -10,
    color: '#F5C451',
    fontSize: 10,
  },
});
