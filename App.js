import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  StyleSheet,
  View,
  Text,
  useWindowDimensions,
  Animated,
  Easing,
  Pressable,
  ScrollView,
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import Svg, { Circle, Line, Path } from 'react-native-svg';
import Markdown from 'react-native-markdown-display';
import { getLevelData, getMaxLevel } from './levels';
import { instructionMarkdown } from './instruction';

const LEVEL_STORAGE_KEY = '@stamena/level';

const markdownStyles = {
  body: { color: '#333', fontSize: 16, lineHeight: 24 },
  heading1: { fontSize: 28, fontWeight: '700', color: '#333', marginTop: 24, marginBottom: 12 },
  heading2: { fontSize: 22, fontWeight: '600', color: '#333', marginTop: 20, marginBottom: 8 },
  paragraph: { marginBottom: 12 },
  list_item: { marginBottom: 6 },
  strong: { fontWeight: '700' },
};
const RADAR_BG = '#5a5a5a';
const SWEEP_COLOR = '#2a2a2a';
const TRAIL_EDGE = '#2a2a2a';
const MODE_COMPLETE_COLOR = '#22c55e'; // Green
const UP_NEXT_DURATION_SEC = 5;
const UP_NEXT_SWEEP_SEC = 5; // One full revolution during Up Next
function RadarBackground({ width, radarSize, completedModes = [], children }) {
  const bgSize = width * 0.99;
  const center = bgSize / 2;
  const radius = bgSize / 2 - 2;
  const radarRadius = radarSize / 2;

  const sections = [];
  for (let i = 0; i < 6; i++) {
    const angle1 = (-90 + i * 60) * (Math.PI / 180);
    const angle2 = (-90 + (i + 1) * 60) * (Math.PI / 180);
    const x1 = center + radius * Math.cos(angle1);
    const y1 = center + radius * Math.sin(angle1);
    const x2 = center + radius * Math.cos(angle2);
    const y2 = center + radius * Math.sin(angle2);
    const pathD = `M ${center} ${center} L ${x1} ${y1} A ${radius} ${radius} 0 0 1 ${x2} ${y2} Z`;
    const fill = completedModes.includes(i) ? MODE_COMPLETE_COLOR : RADAR_BG;
    sections.push({ key: i, pathD, fill });
  }

  const dividers = [];
  for (let i = 0; i < 6; i++) {
    const angle = (-90 + i * 60) * (Math.PI / 180);
    const x1 = center + radarRadius * Math.cos(angle);
    const y1 = center + radarRadius * Math.sin(angle);
    const x2 = center + radius * Math.cos(angle);
    const y2 = center + radius * Math.sin(angle);
    dividers.push({ key: `d${i}`, x1, y1, x2, y2 });
  }

  return (
    <View style={[styles.radarBackgroundWrapper, { width: bgSize, height: bgSize }]}>
      <Svg width={bgSize} height={bgSize} viewBox={`0 0 ${bgSize} ${bgSize}`} style={StyleSheet.absoluteFill}>
        {sections.map(({ key, pathD, fill }) => (
          <Path key={key} d={pathD} fill={fill} />
        ))}
        {dividers.map(({ key, x1, y1, x2, y2 }) => (
          <Line key={key} x1={x1} y1={y1} x2={x2} y2={y2} stroke="#ffffff" strokeWidth={2} strokeLinecap="round" />
        ))}
        <Circle
          cx={center}
          cy={center}
          r={radarRadius}
          fill="none"
          stroke="#ffffff"
          strokeWidth={2}
        />
      </Svg>
      <View style={[styles.radarForeground, { width: radarSize, height: radarSize }]}>
        {children}
      </View>
    </View>
  );
}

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

function RadarDisplay({ sweepSeconds, size, overlayText, overlayCountdown, onPauseChange }) {
  const rotation = useRef(new Animated.Value(0)).current;
  const loopRef = useRef(null);
  const [paused, setPaused] = useState(false);
  const pausedAtRef = useRef(0);

  const durationMs = Math.max(0.5, sweepSeconds) * 1000;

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
        onPauseChange?.(false);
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
        onPauseChange?.(false);
      });
    } else {
      rotation.stopAnimation((value) => {
        pausedAtRef.current = value;
        setPaused(true);
        onPauseChange?.(true);
      });
    }
  };

  const spin = rotation.interpolate({
    inputRange: [0, 1],
    outputRange: ['0deg', '360deg'],
  });

  const center = size / 2;
  const radius = size / 2 - 4;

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
      {overlayText ? (
        <View style={[styles.radarOverlay, { width: size, height: size }]} pointerEvents="none">
          <Text style={styles.radarOverlayText}>{overlayText}</Text>
          {overlayCountdown != null ? (
            <Text style={styles.radarOverlayCountdown}>{overlayCountdown} seconds</Text>
          ) : null}
        </View>
      ) : null}
    </Pressable>
  );
}

export default function App() {
  const { width, height } = useWindowDimensions();
  const radarSize = width * 0.8;

  const [level, setLevel] = useState(1);
  const [showRadar, setShowRadar] = useState(false);
  const [countdown, setCountdown] = useState(null);
  const [phase, setPhase] = useState('idle'); // idle | countdown | up_next | mode_active | mode_rest | finished
  const [modeIndex, setModeIndex] = useState(0);
  const [repeatIndex, setRepeatIndex] = useState(0);
  const [sweepSeconds, setSweepSeconds] = useState(2);
  const [overlayText, setOverlayText] = useState(null);
  const [overlayCountdown, setOverlayCountdown] = useState(null);
  const [statusMessage, setStatusMessage] = useState('');
  const [levelData, setLevelData] = useState(null);
  const [completedModes, setCompletedModes] = useState([]);
  const [screen, setScreen] = useState('main'); // main | settings | instructions
  const [paused, setPaused] = useState(false);

  const timerRef = useRef(null);
  const upNextTimerRef = useRef(null);
  const countdownIntervalRef = useRef(null);
  const wasPausedRef = useRef(false);
  const overlayCountdownRef = useRef(overlayCountdown);
  overlayCountdownRef.current = overlayCountdown;

  useEffect(() => {
    AsyncStorage.getItem(LEVEL_STORAGE_KEY).then((stored) => {
      const val = stored ? parseInt(stored, 10) : 1;
      setLevel(Math.max(1, Math.min(val, getMaxLevel())));
    });
  }, []);

  const saveLevel = (l) => {
    AsyncStorage.setItem(LEVEL_STORAGE_KEY, String(l));
  };

  const startWorkout = () => {
    const data = getLevelData(level);
    setLevelData(data);
    setModeIndex(0);
    setRepeatIndex(0);
    setCompletedModes([]);
    setPhase('countdown');
    setCountdown(3);
    setPaused(false);
  };

  useEffect(() => {
    if (phase !== 'countdown' || countdown === null) return;
    if (countdown === 0) {
      setShowRadar(true);
      setCountdown(null);
      setPhase('mode_active');
      setModeIndex(0);
      setRepeatIndex(0);
      setPaused(false);
      return;
    }
    timerRef.current = setTimeout(() => setCountdown((c) => c - 1), 1000);
    return () => clearTimeout(timerRef.current);
  }, [phase, countdown, levelData]);

  useEffect(() => {
    if (phase !== 'mode_active' && phase !== 'mode_rest') return;
    if (!levelData) return;
    if (paused) {
      wasPausedRef.current = true;
      return () => clearTimeout(timerRef.current);
    }

    const mode = levelData.modes[modeIndex];
    if (!mode) return;

    const isActive = phase === 'mode_active';
    const durationSec = isActive ? mode.activeSec : mode.restSec;
    const isResuming = wasPausedRef.current;

    if (!isResuming) {
      setSweepSeconds(durationSec);
      setOverlayText(isActive ? mode.lineLabel : 'Rest');
      setOverlayCountdown(durationSec);
      setStatusMessage(`${mode.repeat - repeatIndex} ${mode.modeLabel} ${mode.lineLabel}`);
    }
    wasPausedRef.current = false;

    const delayMs = isResuming ? Math.max(0, overlayCountdownRef.current ?? 0) * 1000 : durationSec * 1000;

    timerRef.current = setTimeout(() => {
      if (isActive) {
        setPhase('mode_rest');
      } else {
        if (repeatIndex + 1 >= mode.repeat) {
          setCompletedModes((prev) => [...prev, modeIndex]);
          if (modeIndex + 1 >= levelData.modes.length) {
            setPhase('finished');
            setOverlayText(null);
            setOverlayCountdown(null);
            return;
          }
          setPhase('up_next');
          setSweepSeconds(UP_NEXT_SWEEP_SEC);
          setOverlayCountdown(UP_NEXT_DURATION_SEC);
          const nextMode = levelData.modes[modeIndex + 1];
          setOverlayText(`Up Next: ${nextMode.repeat} ${nextMode.modeLabel} ${nextMode.lineLabel}`);
          setStatusMessage('');
        } else {
          setRepeatIndex((r) => r + 1);
          setPhase('mode_active');
        }
      }
    }, delayMs);

    return () => clearTimeout(timerRef.current);
  }, [phase, modeIndex, repeatIndex, levelData, paused]);

  useEffect(() => {
    if (phase !== 'up_next' || paused) return () => clearTimeout(upNextTimerRef.current);
    const delayMs = Math.max(0, overlayCountdownRef.current ?? UP_NEXT_DURATION_SEC) * 1000;
    upNextTimerRef.current = setTimeout(() => {
      setModeIndex((i) => i + 1);
      setRepeatIndex(0);
      setPhase('mode_active');
    }, delayMs);
    return () => clearTimeout(upNextTimerRef.current);
  }, [phase, paused]);

  useEffect(() => {
    if (overlayCountdown == null || overlayCountdown < 0 || paused) return;
    countdownIntervalRef.current = setInterval(() => {
      setOverlayCountdown((n) => (n <= 0 ? 0 : n - 1));
    }, 1000);
    return () => clearInterval(countdownIntervalRef.current);
  }, [phase, modeIndex, repeatIndex, paused]);

  const handleFinished = () => {
    setShowRadar(false);
    setPhase('idle');
    setOverlayText(null);
    setOverlayCountdown(null);
    setStatusMessage('');
    setCompletedModes([]);
    setPaused(false);
  };

  const handleWorkoutPress = () => setScreen('main');
  const handleSettingsPress = () => setScreen('settings');
  const handleInstructionsPress = () => setScreen('instructions');

  const bottomIcons = (
    <View style={styles.bottomIcons}>
      <Pressable style={styles.bottomIcon} onPress={handleWorkoutPress}>
        <Text style={styles.bottomIconSymbol}>🏋️</Text>
        <Text style={styles.bottomIconLabel}>Workout</Text>
      </Pressable>
      <Pressable style={styles.bottomIcon} onPress={handleSettingsPress}>
        <Text style={styles.bottomIconSymbol}>⚙️</Text>
        <Text style={styles.bottomIconLabel}>Settings</Text>
      </Pressable>
      <Pressable style={styles.bottomIcon} onPress={handleInstructionsPress}>
        <Text style={styles.bottomIconSymbol}>📖</Text>
        <Text style={styles.bottomIconLabel}>Instructions</Text>
      </Pressable>
    </View>
  );

  if (screen === 'settings') {
    return (
      <View style={styles.container}>
        <View style={styles.settingsScreen}>
          <Text style={styles.settingsTitle}>Settings</Text>
          <View style={styles.settingsRow}>
            <Text style={styles.settingsLabel}>Level</Text>
            <View style={styles.levelButtons}>
              {Array.from({ length: getMaxLevel() }, (_, i) => i + 1).map((l) => (
                <Pressable
                  key={l}
                  style={[styles.levelButton, level === l && styles.levelButtonActive]}
                  onPress={() => {
                    setLevel(l);
                    saveLevel(l);
                  }}
                >
                  <Text style={[styles.levelButtonText, level === l && styles.levelButtonTextActive]}>{l}</Text>
                </Pressable>
              ))}
            </View>
          </View>
          <Pressable style={styles.backButton} onPress={() => setScreen('main')}>
            <Text style={styles.backButtonText}>Back</Text>
          </Pressable>
        </View>
        {bottomIcons}
      </View>
    );
  }

  if (screen === 'instructions') {
    return (
      <View style={styles.container}>
        <View style={styles.instructionsScreen}>
          <ScrollView
            style={styles.instructionsScroll}
            contentContainerStyle={styles.instructionsContent}
            showsVerticalScrollIndicator={true}
          >
            <Markdown style={markdownStyles}>{instructionMarkdown}</Markdown>
          </ScrollView>
          <Pressable style={styles.backButton} onPress={() => setScreen('main')}>
            <Text style={styles.backButtonText}>Back</Text>
          </Pressable>
        </View>
        {bottomIcons}
      </View>
    );
  }

  return (
    <View style={styles.container}>
      {!showRadar ? (
        <View style={styles.startScreen}>
          <Text style={styles.levelLabel}>Level {level}</Text>
          <View style={styles.startScreenCenter}>
            {countdown !== null ? (
              <Text style={[styles.countdownText, { fontSize: Math.min(width, height) * 0.25 }]}>{countdown}</Text>
            ) : phase === 'idle' ? (
              <Pressable style={styles.startButton} onPress={startWorkout}>
                <Text style={styles.startButtonText}>Start</Text>
              </Pressable>
            ) : null}
          </View>
          {bottomIcons}
        </View>
      ) : phase === 'finished' ? (
        <View style={styles.finishedScreen}>
          <Text style={styles.finishedTitle}>Finished</Text>
          <Pressable style={styles.startButton} onPress={handleFinished}>
            <Text style={styles.startButtonText}>Done</Text>
          </Pressable>
        </View>
      ) : (
        <View style={styles.workoutScreen}>
          <View style={styles.radarSection}>
            <View style={styles.radarWrapper}>
              <RadarBackground width={width} radarSize={radarSize} completedModes={completedModes}>
                <RadarDisplay
                  sweepSeconds={sweepSeconds}
                  size={radarSize}
                  overlayText={overlayText}
                  overlayCountdown={overlayCountdown}
                  onPauseChange={setPaused}
                />
              </RadarBackground>
            </View>
            {statusMessage ? (
              <Text style={styles.statusMessage}>{statusMessage}</Text>
            ) : null}
          </View>
          {bottomIcons}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#ffffff',
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: 24,
  },
  startScreen: {
    flex: 1,
    justifyContent: 'space-between',
    alignItems: 'center',
    width: '100%',
    paddingVertical: 24,
  },
  startScreenCenter: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    width: '80%',
  },
  levelLabel: {
    fontSize: 24,
    fontWeight: '600',
    color: '#333',
  },
  workoutScreen: {
    flex: 1,
    justifyContent: 'space-between',
    alignItems: 'center',
    width: '100%',
    paddingVertical: 24,
  },
  radarSection: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    width: '100%',
  },
  radarWrapper: {
    justifyContent: 'center',
    alignItems: 'center',
  },
  radarBackgroundWrapper: {
    justifyContent: 'center',
    alignItems: 'center',
    position: 'relative',
  },
  radarForeground: {
    position: 'absolute',
    justifyContent: 'center',
    alignItems: 'center',
  },
  radarContainer: {
    justifyContent: 'center',
    alignItems: 'center',
    position: 'relative',
  },
  radarOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    justifyContent: 'center',
    alignItems: 'center',
  },
  radarOverlayText: {
    color: '#ffffff',
    fontSize: 32,
    fontWeight: '700',
    textShadowColor: 'rgba(0,0,0,0.8)',
    textShadowOffset: { width: 1, height: 1 },
    textShadowRadius: 4,
  },
  radarOverlayCountdown: {
    color: '#ffffff',
    fontSize: 18,
    fontWeight: '500',
    marginTop: 8,
    textShadowColor: 'rgba(0,0,0,0.8)',
    textShadowOffset: { width: 1, height: 1 },
    textShadowRadius: 4,
  },
  statusMessage: {
    fontSize: 27,
    color: '#333',
    marginTop: 16,
    paddingHorizontal: 24,
    textAlign: 'center',
  },
  startButton: {
    backgroundColor: '#333',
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
    color: '#333',
    fontWeight: '300',
  },
  finishedScreen: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    gap: 32,
  },
  finishedTitle: {
    fontSize: 36,
    fontWeight: '700',
    color: '#333',
  },
  bottomIcons: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    alignItems: 'center',
    width: '100%',
    paddingHorizontal: 24,
    gap: 16,
  },
  bottomIcon: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 12,
  },
  bottomIconSymbol: {
    fontSize: 28,
  },
  bottomIconLabel: {
    fontSize: 12,
    color: '#555',
    marginTop: 4,
  },
  settingsScreen: {
    flex: 1,
    paddingHorizontal: 24,
    paddingTop: 24,
    alignItems: 'center',
  },
  settingsTitle: {
    fontSize: 28,
    fontWeight: '700',
    color: '#333',
    marginBottom: 32,
  },
  settingsRow: {
    width: '100%',
    marginBottom: 24,
  },
  settingsLabel: {
    fontSize: 18,
    fontWeight: '600',
    color: '#333',
    marginBottom: 12,
  },
  levelButtons: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
  },
  levelButton: {
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: 8,
    backgroundColor: '#eee',
  },
  levelButtonActive: {
    backgroundColor: '#333',
  },
  levelButtonText: {
    fontSize: 18,
    fontWeight: '600',
    color: '#333',
  },
  levelButtonTextActive: {
    color: '#fff',
  },
  backButton: {
    marginTop: 24,
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 8,
    backgroundColor: '#333',
  },
  backButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
  },
  instructionsScreen: {
    flex: 1,
    paddingHorizontal: 24,
    paddingTop: 24,
  },
  instructionsScroll: {
    flex: 1,
  },
  instructionsContent: {
    flexGrow: 1,
    paddingBottom: 24,
  },
});
