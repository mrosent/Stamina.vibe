import React, { useEffect, useRef } from 'react';
import {
  StyleSheet,
  View,
  Dimensions,
  Animated,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import Svg, { Defs, LinearGradient, Stop, Path } from 'react-native-svg';

const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } = Dimensions.get('window');
const CIRCLE_SIZE = SCREEN_WIDTH * 0.8;
const RADIUS = CIRCLE_SIZE / 2;
const CENTER = RADIUS;

export default function App() {
  const spinValue = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const animation = Animated.loop(
      Animated.timing(spinValue, {
        toValue: 1,
        duration: 1000,
        useNativeDriver: true,
      })
    );
    animation.start();
    return () => animation.stop();
  }, []);

  const spin = spinValue.interpolate({
    inputRange: [0, 1],
    outputRange: ['0deg', '360deg'],
  });

  return (
    <SafeAreaProvider>
      <SafeAreaView style={styles.container} edges={['top', 'bottom']}>
        <StatusBar style="light" />
        <View style={styles.circleWrapper}>
        <View style={styles.circle}>
          {/* Radar grid rings */}
          {[0.25, 0.5, 0.75].map((scale) => (
            <View
              key={scale}
              style={[
                styles.ring,
                {
                  width: CIRCLE_SIZE * scale,
                  height: CIRCLE_SIZE * scale,
                  borderRadius: (CIRCLE_SIZE * scale) / 2,
                },
              ]}
            />
          ))}
          {/* Cross lines */}
          <View style={[styles.crossLine, styles.crossH]} />
          <View style={[styles.crossLine, styles.crossV]} />
          {/* Sweeping radar wedge - animated */}
          <Animated.View
            style={[
              styles.sweepContainer,
              {
                width: CIRCLE_SIZE,
                height: CIRCLE_SIZE,
                transform: [{ rotate: spin }],
              },
            ]}
          >
            <Svg width={CIRCLE_SIZE} height={CIRCLE_SIZE} style={styles.svg}>
              <Defs>
                <LinearGradient id="sweepGradient" x1="0" y1="0" x2="1" y2="0">
                  <Stop offset="0" stopColor="rgba(0, 255, 136, 0.85)" stopOpacity="1" />
                  <Stop offset="1" stopColor="rgba(0, 255, 136, 0)" stopOpacity="0" />
                </LinearGradient>
              </Defs>
              {/* 15-degree sweep wedge - triangle from center to edge */}
              <Path
                d={`M ${CENTER} ${CENTER} L ${CENTER + RADIUS} ${CENTER} L ${CENTER + RADIUS * Math.cos(Math.PI / 12)} ${CENTER - RADIUS * Math.sin(Math.PI / 12)} Z`}
                fill="url(#sweepGradient)"
              />
            </Svg>
          </Animated.View>
        </View>
      </View>
    </SafeAreaView>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0a0a0a',
    alignItems: 'center',
    justifyContent: 'center',
  },
  circleWrapper: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  circle: {
    width: CIRCLE_SIZE,
    height: CIRCLE_SIZE,
    borderRadius: CIRCLE_SIZE / 2,
    backgroundColor: 'rgba(0, 20, 15, 0.95)',
    borderWidth: 2,
    borderColor: 'rgba(0, 255, 136, 0.4)',
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  ring: {
    position: 'absolute',
    borderWidth: 1,
    borderColor: 'rgba(0, 255, 136, 0.25)',
  },
  crossLine: {
    position: 'absolute',
    backgroundColor: 'rgba(0, 255, 136, 0.2)',
    width: 1,
    height: 1,
  },
  crossH: {
    width: CIRCLE_SIZE,
    height: 1,
  },
  crossV: {
    width: 1,
    height: CIRCLE_SIZE,
  },
  sweepContainer: {
    position: 'absolute',
  },
  svg: {
    position: 'absolute',
  },
});
