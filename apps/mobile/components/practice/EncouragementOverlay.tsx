import React, { useEffect, useRef, useState } from 'react';
import { View, Text, Animated } from 'react-native';
import LottieView from 'lottie-react-native';
import { IconSymbol } from '@/components/ui/icon-symbol';

const MESSAGES = [
  "Wow! {streak} in a row!",
  "You're on fire! {streak} correct answers!",
  "Amazing focus! That's {streak} in a row!",
  "Unstoppable! {streak} right!",
  "Great job! Keep this {streak} streak going!",
  "You're doing fantastic! {streak} in a row!",
  "Perfect! {streak} in a row!"
];

interface Props {
  visible: boolean;
  streak: number;
  onFinish: () => void;
}

export function EncouragementOverlay({ visible, streak, onFinish }: Props) {
  const [message, setMessage] = useState("");

  const scaleAnim = useRef(new Animated.Value(0.8)).current;
  const opacityAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (!visible) {
      scaleAnim.setValue(0.8);
      opacityAnim.setValue(0);
      return;
    }

    const randomMsg =
      MESSAGES[Math.floor(Math.random() * MESSAGES.length)];

    setMessage(randomMsg.replace('{streak}', streak.toString()));

    // Entrance animation
    Animated.parallel([
      Animated.timing(opacityAnim, {
        toValue: 1,
        duration: 180,
        useNativeDriver: true,
      }),
      Animated.spring(scaleAnim, {
        toValue: 1,
        friction: 6,
        tension: 50,
        useNativeDriver: true,
      }),
    ]).start();

    const timer = setTimeout(() => {
      // Exit animation
      Animated.parallel([
        Animated.timing(opacityAnim, {
          toValue: 0,
          duration: 250,
          useNativeDriver: true,
        }),
        Animated.timing(scaleAnim, {
          toValue: 0.85,
          duration: 250,
          useNativeDriver: true,
        }),
      ]).start(onFinish);
    }, 2000);

    return () => clearTimeout(timer);
  }, [visible, streak]);

  if (!visible) return null;

  return (
    <Animated.View
      className="absolute inset-0 items-center justify-center bg-black/30 z-50"
      style={{ opacity: opacityAnim }}
      pointerEvents="none"
    >
      <Animated.View
        className="bg-emerald-500 px-8 py-8 rounded-3xl items-center max-w-[80%] shadow-lg"
        style={{
          transform: [{ scale: scaleAnim }],
        }}
      >
        {/* 🔥 Option 1: Lottie animation (recommended) */}
        <LottieView
          source={require('@/assets/animations/confetti.json')}
          autoPlay
          loop={false}
          style={{ width: 120, height: 120 }}
        />

        {/* 🔥 Fallback icon (keep this if animation fails) */}
        {/* <IconSymbol name="star.fill" size={64} color="#FCD34D" /> */}

        <Text className="text-white text-xl font-bold text-center mt-4">
          {message}
        </Text>
      </Animated.View>
    </Animated.View>
  );
}