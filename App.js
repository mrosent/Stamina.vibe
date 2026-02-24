import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  StyleSheet,
  View,
  TextInput,
  Text,
  useWindowDimensions,
  Animated,
  Easing,
  Pressable,
} from 'react-native';
import Svg, { Circle, Line, Path } from 'react-native-svg';

const RADAR_BG = '#5a5a5a';
const SWEEP_COLOR = '#2a2a2a';
const TRAIL_EDGE = '#2a2a2a';

// Interpolate between two hex colors. t from 0 to 1.
function lerpColor(hex1, hex2, t) {
  const r1 = parseInt(hex1.slice(1, 3), 16);
  const g1 = parseInt(hex1.slice(3, 5), 16);
  const b1 = parseInt(hex1.slice(5, 7), 16);
  const r2 = parseInt(hex2.slice(1, 3), 16);
  const g2 = parseInt(hex2.slice(3, 5), 16);
  const b2 = parseInt(hex2.slice(5, 7), 16);
  const r = Math.round(r1 + (r2 - r1) * t);
  const g = Math.round(g1 + (g2 - g1) * t);
  const b = Math.round(b1 + (b2 - b1) * t);
  return `rgb(${r},${g},${b})`;
}

function RadarDisplay({ sweepSeconds, size }) {
  const rotation = useRef(new Animated.Value(0)).current;
  const loopRef = useRef(null);
  const [paused, setPaused] = useState(false);
  const pausedAtRef = useRef(0);

  const durationMs = Math.max(1, sweepSeconds) * 1000;

  const startLoop = useCallback(() => {
    if (loopRef.current) loopRef.current.stop();
    rotation.setValue(0);
    loopRef.current = Animated.loop(
      Animated.timing(rotation, {
        toValue: 1,
        duration: durationMs,
        easing: Easing.linear,
        useNativeDriver: true,
      })
    );
    loopRef.current.start();
  }, [sweepSeconds, durationMs, rotation]);

  useEffect(() => {
    if (!paused) {
      startLoop();
    }
    return () => loopRef.current?.stop();
  }, [sweepSeconds, paused, startLoop]);

  const handlePress = () => {
    if (paused) {
      const fromValue = pausedAtRef.current;
      const remaining = (1 - fromValue) * durationMs;
      if (remaining <= 0) {
        rotation.setValue(0);
        setPaused(false);
        return;
      }
      Animated.timing(rotation, {
        toValue: 1,
        duration: remaining,
        easing: Easing.linear,
        useNativeDriver: true,
      }).start(() => {
        rotation.setValue(0);
        setPaused(false);
      });
    } else {
      rotation.stopAnimation((value) => {
        pausedAtRef.current = value;
        setPaused(true);
      });
    }
  };

  const spin = rotation.interpolate({
    inputRange: [0, 1],
    outputRange: ['0deg', '360deg'],
  });

  const center = size / 2;
  const radius = size / 2 - 4;

  // Conical gradient: color depends only on angle, consistent from center to edge.
  // Sweep at -90° (top). Fade from dark to background over 360°.
  const WEDGE_COUNT = 72;
  const wedges = [];
  for (let i = 0; i < WEDGE_COUNT; i++) {
    const angle1 = (-90 + (i * 360) / WEDGE_COUNT) * (Math.PI / 180);
    const angle2 = (-90 + ((i + 1) * 360) / WEDGE_COUNT) * (Math.PI / 180);
    const midAngle = (angle1 + angle2) / 2;
    const fraction = ((midAngle * 180) / Math.PI + 90) / 360;
    const color = lerpColor(TRAIL_EDGE, RADAR_BG, fraction);
    const x1 = center + radius * Math.cos(angle1);
    const y1 = center + radius * Math.sin(angle1);
    const x2 = center + radius * Math.cos(angle2);
    const y2 = center + radius * Math.sin(angle2);
    const pathD = `M ${center} ${center} L ${x1} ${y1} A ${radius} ${radius} 0 0 1 ${x2} ${y2} Z`;
    wedges.push({ key: i, pathD, color });
  }

  return (
    <Pressable
      style={[styles.radarContainer, { width: size, height: size }]}
      onPress={handlePress}
    >
      <Animated.View style={{ transform: [{ rotate: spin }], width: size, height: size }}>
        <Svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
          {wedges.map(({ key, pathD, color }) => (
            <Path key={key} d={pathD} fill={color} />
          ))}
          {/* Sweep line */}
          <Line
            x1={center}
            y1={center}
            x2={center}
            y2={4}
            stroke={SWEEP_COLOR}
            strokeWidth={2}
            strokeLinecap="round"
          />
        </Svg>
      </Animated.View>
    </Pressable>
  );
}

export default function App() {
  const { width } = useWindowDimensions();
  const radarSize = width * 0.8;
  const [sweepSeconds, setSweepSeconds] = useState(3);
  const [inputValue, setInputValue] = useState('3');
  const [showRadar, setShowRadar] = useState(false);
  const [countdown, setCountdown] = useState(null);
  const countdownRef = useRef(null);

  const handleSubmit = () => {
    const parsed = parseInt(inputValue, 10);
    if (!isNaN(parsed) && parsed > 0 && parsed <= 60) {
      setSweepSeconds(parsed);
    } else {
      setInputValue(String(sweepSeconds));
    }
  };

  const handleStart = () => {
    const parsed = parseInt(inputValue, 10);
    const seconds = !isNaN(parsed) && parsed > 0 && parsed <= 60 ? parsed : 3;
    setSweepSeconds(seconds);
    setInputValue(String(seconds));
    setCountdown(3);
  };

  useEffect(() => {
    if (countdown === null) return;
    if (countdown === 0) {
      setShowRadar(true);
      setCountdown(null);
      return;
    }
    countdownRef.current = setTimeout(() => setCountdown((c) => c - 1), 1000);
    return () => clearTimeout(countdownRef.current);
  }, [countdown]);

  return (
    <View style={styles.container}>
      {!showRadar ? (
        <View style={styles.startScreen}>
          <View style={[styles.inputSection, styles.inputSectionCentered]}>
            <Text style={styles.label}>Sweep revolution (seconds)</Text>
            <TextInput
              style={styles.input}
              value={inputValue}
              onChangeText={setInputValue}
              keyboardType="number-pad"
              placeholder="Enter seconds (1-60)"
              placeholderTextColor="#666"
              onSubmitEditing={handleSubmit}
              onBlur={handleSubmit}
              returnKeyType="done"
              editable={countdown === null}
            />
          </View>
          {countdown === null ? (
            <Pressable style={styles.startButton} onPress={handleStart}>
              <Text style={styles.startButtonText}>Start</Text>
            </Pressable>
          ) : (
            <Text style={styles.countdownText}>{countdown}</Text>
          )}
        </View>
      ) : (
        <>
          <View style={styles.radarWrapper}>
            <RadarDisplay sweepSeconds={sweepSeconds} size={radarSize} />
          </View>
          <View style={styles.inputSection}>
            <Text style={styles.label}>Sweep revolution (seconds)</Text>
            <TextInput
              style={styles.input}
              value={inputValue}
              onChangeText={setInputValue}
              keyboardType="number-pad"
              placeholder="Enter seconds (1-60)"
              placeholderTextColor="#666"
              onSubmitEditing={handleSubmit}
              onBlur={handleSubmit}
              returnKeyType="done"
            />
          </View>
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#3a3a3a',
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: 24,
  },
  startScreen: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    width: '80%',
    gap: 32,
  },
  radarWrapper: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  radarContainer: {
    justifyContent: 'center',
    alignItems: 'center',
  },
  inputSection: {
    width: '80%',
    paddingBottom: 48,
    gap: 8,
  },
  inputSectionCentered: {
    width: '100%',
    paddingBottom: 0,
  },
  label: {
    color: '#888',
    fontSize: 14,
    fontWeight: '500',
  },
  input: {
    backgroundColor: '#4a4a4a',
    borderWidth: 1,
    borderColor: '#666',
    borderRadius: 8,
    color: '#fff',
    fontSize: 18,
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  startButton: {
    backgroundColor: '#4a4a4a',
    borderWidth: 1,
    borderColor: '#666',
    borderRadius: 8,
    paddingHorizontal: 48,
    paddingVertical: 16,
  },
  startButtonText: {
    color: '#fff',
    fontSize: 20,
    fontWeight: '600',
  },
  countdownText: {
    color: '#fff',
    fontSize: 72,
    fontWeight: '300',
  },
});
