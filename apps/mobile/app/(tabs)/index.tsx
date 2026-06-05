import { TouchableOpacity, Text, View, ScrollView } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import Svg, { Circle } from 'react-native-svg';

import { supabase } from '@/lib/supabase';
import { useAuth } from '@/context/AuthContext';
import { IconSymbol } from '@/components/ui/icon-symbol';
import { useColorScheme } from '@/hooks/use-color-scheme';
import { calculateActiveDisplayStreak } from '@/lib/progress';

interface HomeStats {
  dayStreak: number;
  totalXp: number;
}

function calculateUserLevel(totalXp: number) {
  let level = 1;
  let xpForNext = 50;
  let currentLevelBaseXp = 0;

  while (totalXp >= currentLevelBaseXp + xpForNext) {
    currentLevelBaseXp += xpForNext;
    level++;
    xpForNext = level * 50;
  }

  const xpIntoCurrentLevel = totalXp - currentLevelBaseXp;
  const progressPercentage = xpIntoCurrentLevel / xpForNext;

  return {
    level,
    xpIntoCurrentLevel,
    xpForNext,
    progressPercentage,
    currentLevelBaseXp
  };
}

export default function HomeScreen() {
  const { session } = useAuth();
  const router = useRouter();
  const colorScheme = useColorScheme() ?? 'light';
  const userId = session?.user?.id;

  const primaryColor = colorScheme === 'dark' ? '#2DD4BF' : '#0D9488';
  const mutedColor = colorScheme === 'dark' ? '#6B7280' : '#9CA3AF';

  const [stats, setStats] = useState<HomeStats>({
    dayStreak: 0,
    totalXp: 0,
  });
  const [userName, setUserName] = useState(session?.user?.user_metadata?.name || 'Learner');
  const isRefreshingRef = useRef(false);

  const loadStats = useCallback(async () => {
    if (!userId || isRefreshingRef.current) return;

    isRefreshingRef.current = true;
    try {
      const userPromise = await supabase
        .from('users')
        .select('name, total_xp, current_streak, last_activity_date')
        .eq('id', userId)
        .single();

      if (userPromise.error) throw userPromise.error;

      setUserName(userPromise.data?.name?.trim() || session?.user?.user_metadata?.name || 'Learner');
      setStats({
        dayStreak: calculateActiveDisplayStreak(
          userPromise.data?.current_streak,
          userPromise.data?.last_activity_date
        ),
        totalXp: userPromise.data?.total_xp ?? 0,
      });
    } catch (error) {
      console.error('Error loading home stats:', error);
    } finally {
      isRefreshingRef.current = false;
    }
  }, [session?.user?.user_metadata?.name, userId]);

  useEffect(() => {
    if (!userId) {
      setStats({ dayStreak: 0, totalXp: 0 });
      setUserName(session?.user?.user_metadata?.name || 'Learner');
      return;
    }
    void loadStats();
  }, [loadStats, session?.user?.user_metadata?.name, userId]);

  useFocusEffect(
    useCallback(() => {
      if (!userId) return;
      void loadStats();
    }, [loadStats, userId])
  );

  const { level, progressPercentage, xpIntoCurrentLevel, xpForNext } = calculateUserLevel(stats.totalXp);
  
  // Circle Math
  const radius = 45;
  const strokeWidth = 8;
  const circumference = 2 * Math.PI * radius;
  // Make sure at least a tiny bit of progress is shown if XP is 0
  const visualProgress = progressPercentage === 0 ? 0.01 : progressPercentage;
  const strokeDashoffset = circumference - visualProgress * circumference;

  return (
    <SafeAreaView className="flex-1 bg-bg">
      <ScrollView className="flex-1" contentContainerClassName="px-6 py-8">
        {/* Greeting */}
        <View className="mb-10">
          {/* Welcome back, */}
          <Text className="text-text-muted text-sm uppercase tracking-widest font-bold">Welkom terug,</Text>
          <Text className="text-3xl font-extrabold text-text-primary mt-1">{userName}</Text>
        </View>

        {/* Progress Highlights */}
        <View className="flex-row items-center justify-between mb-12 gap-4">
          
          {/* Level Circle */}
          <View className="flex-1 items-center justify-center">
            <View className="relative items-center justify-center mb-4">
              <Svg width="110" height="110" viewBox="0 0 120 120" style={{ transform: [{ rotate: '-90deg' }] }}>
                {/* Background Circle */}
                <Circle
                  cx="60"
                  cy="60"
                  r={radius}
                  stroke={colorScheme === 'dark' ? '#1E3835' : '#D1FAE5'}
                  strokeWidth={strokeWidth}
                  fill="transparent"
                />
                {/* Progress Circle */}
                <Circle
                  cx="60"
                  cy="60"
                  r={radius}
                  stroke={primaryColor}
                  strokeWidth={strokeWidth}
                  strokeDasharray={circumference}
                  strokeDashoffset={strokeDashoffset}
                  strokeLinecap="round"
                  fill="transparent"
                />
              </Svg>
              <View className="absolute items-center justify-center">
                {/* Level */}
                <Text className="text-text-muted text-[10px] font-bold uppercase tracking-widest">Niveau</Text>
                <Text className="text-4xl font-black text-primary -mt-1">{level}</Text>
              </View>
            </View>
            <View className="bg-primary-soft px-4 py-2 rounded-full border border-primary/20 shadow-sm shadow-black/5">
              <Text className="text-xs font-bold text-text-primary">
                {xpIntoCurrentLevel} <Text className="text-text-muted">/ {xpForNext} XP</Text>
              </Text>
            </View>
          </View>

          {/* Streak Highlights */}
          <View className="flex-1 items-center justify-center px-2">
            <View className="bg-orange-50 dark:bg-orange-950/40 border border-orange-200 dark:border-orange-900/50 rounded-[32px] p-6 items-center justify-center shadow-sm shadow-black/5 w-full aspect-square">
              <IconSymbol name="flame.fill" size={42} color="#F97316" />
              <Text className="text-4xl font-black text-text-primary mt-2">
                {stats.dayStreak}
              </Text>
              {/* Day Streak */}
              <Text className="text-[10px] text-text-muted font-bold uppercase tracking-widest mt-1 text-center">
                Dagenreeks
              </Text>
            </View>
          </View>
        </View>

        {/* Continue Learning */}
        <Text className="text-lg font-bold text-text-primary mb-4">Verder leren</Text>

        {/* Primary CTAs */}
        <View>
          <View className="flex-row gap-4 mb-4">
            {/* Lessons - Primary Focus */}
            <TouchableOpacity
              className="flex-1 bg-blue-50 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-900/50 rounded-3xl p-6 items-center shadow-sm shadow-black/5"
              activeOpacity={0.8}
              onPress={() => router.push('/lessons')}
            >
              <IconSymbol name="book.fill" size={36} color={colorScheme === 'dark' ? '#60A5FA' : '#3B82F6'} />
              {/* Lessons */}
              <Text className="text-text-primary text-lg font-bold mt-3">Lessen</Text>
            </TouchableOpacity>

            {/* Quiz - Primary Focus */}
            <TouchableOpacity
              className="flex-1 bg-purple-50 dark:bg-purple-950/40 border border-purple-200 dark:border-purple-900/50 rounded-3xl p-6 items-center shadow-sm shadow-black/5"
              activeOpacity={0.8}
              onPress={() => router.push('/practice')}
            >
              <IconSymbol name="questionmark.circle.fill" size={36} color={colorScheme === 'dark' ? '#C084FC' : '#A855F7'} />
              {/* Quiz */}
              <Text className="text-text-primary text-lg font-bold mt-3">Quiz</Text>
            </TouchableOpacity>
          </View>

          {/* Grammar - Secondary Focus */}
          <TouchableOpacity
            className="bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-900/50 rounded-3xl p-5 flex-row items-center justify-center shadow-sm shadow-black/5"
            activeOpacity={0.8}
            onPress={() => router.push('/grammar')}
          >
            <IconSymbol name="character.book.closed.fill" size={24} color={colorScheme === 'dark' ? '#34D399' : '#10B981'} />
            {/* Grammar Rules */}
            <Text className="text-text-primary text-lg font-bold ml-3">Grammaticaregels</Text>
          </TouchableOpacity>
        </View>

      </ScrollView>
    </SafeAreaView>
  );
}
