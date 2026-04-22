import { TouchableOpacity, Text, View, ScrollView, Animated } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { useEffect, useRef, useState } from 'react';

import { supabase } from '@/lib/supabase';
import { useAuth } from '@/context/AuthContext';
import { IconSymbol } from '@/components/ui/icon-symbol';
import { useColorScheme } from '@/hooks/use-color-scheme';
import { getLevelTerms } from '@/lib/terms';
import { calculateActiveDisplayStreak } from '@/lib/progress';

interface HomeStats {
  lessonsCompleted: number;
  words: number;
  dayStreak: number;
  totalXp: number;
}

const QUICK_ACTIONS = [
  {
    href: '/lessons' as const,
    icon: 'book.fill' as const,
    title: 'Lessons',
    subtitle: 'Study structured Indonesian content',
  },
  {
    href: '/grammar' as const,
    icon: 'character.book.closed.fill' as const,
    title: 'Grammar',
    subtitle: 'Build your word bank with flashcards',
  },
  {
    href: '/practice' as const,
    icon: 'pencil' as const,
    title: 'Practice',
    subtitle: 'Test your skills with exercises',
  },
];

export default function HomeScreen() {
  const { session } = useAuth();
  const router = useRouter();
  const colorScheme = useColorScheme() ?? 'light';
  const userId = session?.user?.id;

  const primaryColor = colorScheme === 'dark' ? '#2DD4BF' : '#0D9488';
  const mutedColor = colorScheme === 'dark' ? '#6B7280' : '#9CA3AF';

  const [stats, setStats] = useState<HomeStats>({
    lessonsCompleted: 0,
    words: 0,
    dayStreak: 0,
    totalXp: 0,
  });
  const [statsLoading, setStatsLoading] = useState(true);
  const [userName, setUserName] = useState(session?.user?.user_metadata?.name || 'Learner');
  const pulse = useRef(new Animated.Value(0.55)).current;

  useEffect(() => {
    const pulseAnimation = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, {
          toValue: 1,
          duration: 700,
          useNativeDriver: true,
        }),
        Animated.timing(pulse, {
          toValue: 0.55,
          duration: 700,
          useNativeDriver: true,
        }),
      ])
    );

    pulseAnimation.start();
    return () => pulseAnimation.stop();
  }, [pulse]);

  const handleSignOut = async () => {
    try {
      await supabase.auth.signOut();
    } catch (error) {
      console.error('Error signing out:', error);
    }
  };

  useEffect(() => {
    if (!userId) {
      setStats({ lessonsCompleted: 0, words: 0, dayStreak: 0, totalXp: 0 });
      setStatsLoading(false);
      return;
    }

    let cancelled = false;
    setStatsLoading(true);

    const loadStats = async () => {
      try {
        const userPromise = supabase
          .from('users')
          .select('name, total_xp, current_streak, last_activity_date')
          .eq('id', userId)
          .single();

        const lessonCountPromise = supabase
          .from('user_lesson_progress')
          .select('lesson_id', { count: 'exact', head: true })
          .eq('user_id', userId)
          .eq('status', 'completed');

        const levelsPromise = supabase.from('levels').select('id');

        const [userRes, lessonCountRes, levelsRes] = await Promise.all([
          userPromise,
          lessonCountPromise,
          levelsPromise,
        ]);

        if (userRes.error) throw userRes.error;
        if (lessonCountRes.error) throw lessonCountRes.error;
        if (levelsRes.error) throw levelsRes.error;

        const allLevels = levelsRes.data ?? [];
        const allTerms = await Promise.all(allLevels.map((level) => getLevelTerms(level.id)));

        const uniqueTermKeys = new Set<string>();
        for (const levelTerms of allTerms) {
          for (const term of levelTerms) {
            uniqueTermKeys.add(`${term.term.trim().toLowerCase()}:${term.definition.trim().toLowerCase()}`);
          }
        }

        if (cancelled) return;

        setUserName(userRes.data?.name?.trim() || session?.user?.user_metadata?.name || 'Learner');
        setStats({
          lessonsCompleted: lessonCountRes.count ?? 0,
          words: uniqueTermKeys.size,
          dayStreak: calculateActiveDisplayStreak(
            userRes.data?.current_streak,
            userRes.data?.last_activity_date
          ),
          totalXp: userRes.data?.total_xp ?? 0,
        });
      } catch (error) {
        console.error('Error loading home stats:', error);
      } finally {
        if (!cancelled) setStatsLoading(false);
      }
    };

    void loadStats();

    return () => {
      cancelled = true;
    };
  }, [session?.user?.user_metadata?.name, userId]);

  return (
    <SafeAreaView className="flex-1 bg-bg">
      <ScrollView className="flex-1" contentContainerClassName="px-4 py-6">
        {/* Greeting */}
        <View className="mb-6">
          <View className="flex-row items-center justify-between">
            <View className="flex-1">
              <Text className="muted-text">Welcome back,</Text>
              <Text className="heading-1 mt-1">{userName}</Text>
            </View>
          </View>
        </View>

        {/* stats */}
        <View className="card mb-6 relative overflow-hidden">
          <Text className="text-sm font-medium text-text-muted mb-4">
            Your Progress
          </Text>
          {statsLoading ? (
            <Animated.View
              className="h-[52px] rounded-xl w-full"
              style={{
                backgroundColor:
                  colorScheme === 'dark'
                    ? 'rgba(45, 212, 191, 0.15)' // translucent primary green (dark mode)
                    : 'rgba(13, 148, 136, 0.1)', // translucent primary green (light mode)
                opacity: pulse,
              }}
            />
          ) : (
            <View className="flex-row justify-around">
              {[
                { value: String(stats.lessonsCompleted), label: 'Lessons' },
                { value: String(stats.words), label: 'Words' },
                { value: String(stats.dayStreak), label: 'Day Streak' },
                { value: String(stats.totalXp), label: 'XP' },
              ].map((stat) => (
                <View key={stat.label} className="items-center">
                  <Text className="text-2xl font-bold text-primary">
                    {stat.value}
                  </Text>
                  <Text className="text-xs text-text-muted mt-1">
                    {stat.label}
                  </Text>
                </View>
              ))}
            </View>
          )}
        </View>

        {/* Quick Actions */}
        <Text className="heading-2 mb-3">Continue Learning</Text>

        {QUICK_ACTIONS.map((action) => (
          <TouchableOpacity
            key={action.href}
            className="card flex-row items-center mb-3"
            activeOpacity={0.7}
            onPress={() => router.push(action.href)}
          >
            <View className="bg-primary-soft rounded-xl p-3 mr-4">
              <IconSymbol
                name={action.icon}
                size={22}
                color={primaryColor}
              />
            </View>
            <View className="flex-1">
              <Text className="text-base font-semibold text-text-primary">
                {action.title}
              </Text>
              <Text className="text-sm text-text-secondary mt-0.5">
                {action.subtitle}
              </Text>
            </View>
            <IconSymbol
              name="chevron.right"
              size={16}
              color={mutedColor}
            />
          </TouchableOpacity>
        ))}

        {/* Sign out */}
        <TouchableOpacity
          onPress={handleSignOut}
          className="mt-8 self-start"
        >
          <Text className="text-error font-semibold text-sm">Sign Out</Text>
        </TouchableOpacity>
      </ScrollView>
    </SafeAreaView>
  );
}
