import { useEffect, useState, useMemo } from 'react';
import { ActivityIndicator, ScrollView, Text, TouchableOpacity, View, Dimensions } from 'react-native';
import { LineChart } from 'react-native-chart-kit';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useAuth } from '@/context/AuthContext';
import { supabase } from '@/lib/supabase';
import { calculateActiveDisplayStreak } from '@/lib/progress';
import { IconSymbol } from '@/components/ui/icon-symbol';
import { useColorScheme } from '@/hooks/use-color-scheme';
import type { User } from '@repo/shared';

interface ProfileStats {
  lessonsCompleted: number;
  lessonsInProgress: number;
  grammarCompleted: number;
  grammarInProgress: number;
}

interface StreakEntry {
  activity_date: string;
  xp_earned_that_day: number;
}

export default function ProfileScreen() {
  const { session, signOut } = useAuth();
  const userId = session?.user?.id;
  const colorScheme = useColorScheme() ?? 'light';
  const primaryColor = colorScheme === 'dark' ? '#2DD4BF' : '#0D9488';

  const [loading, setLoading] = useState(true);
  const [profile, setProfile] = useState<User | null>(null);
  const [stats, setStats] = useState<ProfileStats>({
    lessonsCompleted: 0,
    lessonsInProgress: 0,
    grammarCompleted: 0,
    grammarInProgress: 0,
  });
  const [recentHistory, setRecentHistory] = useState<StreakEntry[]>([]);
  const [historyRange, setHistoryRange] = useState<'7d' | '1m' | '3m' | '6m'>('7d');
  const [historyLoading, setHistoryLoading] = useState(false);

  useEffect(() => {
    if (!userId) {
      setLoading(false);
      return;
    }

    let cancelled = false;

    const loadProfile = async () => {
      setLoading(true);
      try {
        const profilePromise = supabase.from('users').select('*').eq('id', userId).single();

        const lessonCompletedPromise = supabase
          .from('user_lesson_progress')
          .select('lesson_id', { count: 'exact', head: true })
          .eq('user_id', userId)
          .eq('status', 'completed');

        const lessonInProgressPromise = supabase
          .from('user_lesson_progress')
          .select('lesson_id', { count: 'exact', head: true })
          .eq('user_id', userId)
          .eq('status', 'in_progress');

        const grammarCompletedPromise = supabase
          .from('user_grammar_progress')
          .select('grammar_topic_id', { count: 'exact', head: true })
          .eq('user_id', userId)
          .eq('status', 'completed');

        const grammarInProgressPromise = supabase
          .from('user_grammar_progress')
          .select('grammar_topic_id', { count: 'exact', head: true })
          .eq('user_id', userId)
          .eq('status', 'in_progress');

        const [
          profileRes,
          lessonCompletedRes,
          lessonInProgressRes,
          grammarCompletedRes,
          grammarInProgressRes,
        ] = await Promise.all([
          profilePromise,
          lessonCompletedPromise,
          lessonInProgressPromise,
          grammarCompletedPromise,
          grammarInProgressPromise,
        ]);

        if (profileRes.error) throw profileRes.error;
        if (lessonCompletedRes.error) throw lessonCompletedRes.error;
        if (lessonInProgressRes.error) throw lessonInProgressRes.error;
        if (grammarCompletedRes.error) throw grammarCompletedRes.error;
        if (grammarInProgressRes.error) throw grammarInProgressRes.error;

        if (cancelled) return;

        setProfile(profileRes.data as User);
        setStats({
          lessonsCompleted: lessonCompletedRes.count ?? 0,
          lessonsInProgress: lessonInProgressRes.count ?? 0,
          grammarCompleted: grammarCompletedRes.count ?? 0,
          grammarInProgress: grammarInProgressRes.count ?? 0,
        });
      } catch (error) {
        console.error('Error loading profile:', error);
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    void loadProfile();

    return () => {
      cancelled = true;
    };
  }, [userId]);

  useEffect(() => {
    if (!userId) return;
    let cancelled = false;

    const loadHistory = async () => {
      setHistoryLoading(true);
      const thresholdDate = new Date();
      if (historyRange === '7d') thresholdDate.setDate(thresholdDate.getDate() - 6);
      else if (historyRange === '1m') thresholdDate.setDate(thresholdDate.getDate() - 28); // Load 28 days roughly
      else if (historyRange === '3m') thresholdDate.setMonth(thresholdDate.getMonth() - 3);
      else if (historyRange === '6m') thresholdDate.setMonth(thresholdDate.getMonth() - 6);

      const toYMD = (d: Date) => {
        const y = d.getFullYear();
        const m = String(d.getMonth() + 1).padStart(2, '0');
        const day = String(d.getDate()).padStart(2, '0');
        return `${y}-${m}-${day}`;
      };

      const dateStr = toYMD(thresholdDate);

      const { data, error } = await supabase
        .from('user_streak_history')
        .select('activity_date, xp_earned_that_day')
        .eq('user_id', userId)
        .gte('activity_date', dateStr)
        .order('activity_date', { ascending: true });

      if (!error && !cancelled) {
        setRecentHistory((data || []) as StreakEntry[]);
      }
      if (!cancelled) setHistoryLoading(false);
    };

    void loadHistory();
    return () => { cancelled = true; };
  }, [userId, historyRange]);

  const chartData = useMemo(() => {
    const rangeDaysMap = {
      '7d': 7,
      '1m': 28,
      '3m': 84,
      '6m': 168,
    };

    const getBucketSize = (range: typeof historyRange) => {
      switch (range) {
        case '7d': return 1;
        case '1m': return 7;
        case '3m': return 7;
        case '6m': return 14;
      }
    };

    const data = recentHistory;
    const days = rangeDaysMap[historyRange];
    const bucketSize = getBucketSize(historyRange);

    const buckets: { label: string; xp: number }[] = [];
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const parseYMD = (dateStr: string) => {
      const parts = dateStr.split('-');
      return new Date(parseInt(parts[0], 10), parseInt(parts[1], 10) - 1, parseInt(parts[2], 10));
    };

    let end = new Date(today);

    while (buckets.length < Math.ceil(days / bucketSize)) {
      const start = new Date(end);
      start.setDate(end.getDate() - (bucketSize - 1));
      start.setHours(0, 0, 0, 0);

      let sum = 0;

      data.forEach(r => {
        const d = parseYMD(r.activity_date);
        if (d >= start && d <= end) {
          sum += r.xp_earned_that_day;
        }
      });

      let label = '';
      if (bucketSize === 1) {
        label = start.toLocaleDateString(undefined, { weekday: 'short' });
      } else {
        const m = start.toLocaleDateString(undefined, { month: 'short' });
        label = `${start.getDate()} ${m}`;
      }

      buckets.unshift({ label, xp: sum });

      end = new Date(start);
      end.setDate(end.getDate() - 1);
    }

    const rawLabels = buckets.map(b => b.label);
    const xpData = buckets.map(b => b.xp);
    
    // Decimate labels to prevent text overlapping for high-density buckets
    const labels = rawLabels.map((lbl, i) => {
      // 6 or fewer items easily fit on screen without overlapping
      if (rawLabels.length <= 6) return lbl; 
      
      // Always show first and last labels
      if (i === 0 || i === rawLabels.length - 1) return lbl;
      
      // For 12 items, step will be 3. Shows roughly ~4-5 evenly spaced interior labels
      const step = Math.ceil(rawLabels.length / 4);
      return (i % step === 0) ? lbl : '';
    });
    
    // Ensure chart has at least 2 points to render properly in react-native-chart-kit
    if (xpData.length === 0) {
      labels.push(''); xpData.push(0);
    } else if (xpData.length === 1) {
      labels.unshift(''); xpData.unshift(0);
    }

    return { labels, xpData };
  }, [recentHistory, historyRange]);

  if (loading) {
    return (
      <SafeAreaView className="flex-1 bg-bg items-center justify-center">
        <ActivityIndicator size="large" />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView className="flex-1 bg-bg">
      <ScrollView className="flex-1" contentContainerClassName="px-4 py-8">

        {/* Profile Header */}
        <View className="items-center mb-10 mt-2">
          <View className="h-28 w-28 bg-primary-soft items-center justify-center rounded-full mb-4 shadow-sm border-4 border-surface">
            <Text className="text-5xl font-bold text-primary">
              {(profile?.name || session?.user?.email || 'L').charAt(0).toUpperCase()}
            </Text>
          </View>
          <Text className="text-2xl font-bold text-text-primary tracking-tight">
            {profile?.name || 'Learner'}
          </Text>
          <Text className="text-base text-text-muted mt-1">
            {profile?.email || session?.user?.email}
          </Text>
        </View>

        {/* Account Actions */}
        <View className="flex-row justify-between mb-8">
          <TouchableOpacity
            activeOpacity={0.7}
            className="flex-1 mr-2 bg-surface border border-border/60 rounded-xl py-3.5 items-center justify-center shadow-sm flex-row"
          >
            <IconSymbol name="pencil" color={colorScheme === 'dark' ? '#9CA3AF' : '#6B7280'} size={18} />
            <Text className="text-text-primary font-bold text-sm ml-2">Edit Profile</Text>
          </TouchableOpacity>

          <TouchableOpacity
            onPress={signOut}
            activeOpacity={0.7}
            className="flex-1 ml-2 bg-surface border border-error/30 rounded-xl py-3.5 items-center justify-center shadow-sm flex-row"
          >
            <Text className="text-error font-bold text-sm ml-2">Sign Out</Text>
          </TouchableOpacity>
        </View>

        {/* Stats Flex Card */}
        <Text className="text-sm uppercase tracking-wider font-bold text-text-muted mb-3 ml-1">
          Performance
        </Text>
        <View className="card flex-row justify-between py-5 mb-8">
          <View className="items-center flex-1">
            <Text className="text-3xl font-bold text-primary mb-1">{profile?.total_xp ?? 0}</Text>
            <Text className="text-xs font-medium text-text-muted mt-1">Total XP</Text>
          </View>
          <View className="w-[1px] bg-border opacity-50" />
          <View className="items-center flex-1">
            <Text className="text-3xl font-bold text-primary mb-1">
              {calculateActiveDisplayStreak(profile?.current_streak, profile?.last_activity_date)}
            </Text>
            <Text className="text-xs font-medium text-text-muted mt-1">Day Streak</Text>
          </View>
          <View className="w-[1px] bg-border opacity-50" />
          <View className="items-center flex-1">
            <Text className="text-3xl font-bold text-primary mb-1">{profile?.longest_streak ?? 0}</Text>
            <Text className="text-xs font-medium text-text-muted mt-1">Best Streak</Text>
          </View>
        </View>

        {/* Progress Grid */}
        <Text className="text-sm uppercase tracking-wider font-bold text-text-muted mb-3 ml-1">
          Study Progress
        </Text>
        <View className="flex-row flex-wrap justify-between mb-8">
          <View className="w-[48%] card mb-4 pt-4 pb-5 items-center justify-center">
            <View className="h-10 w-10 bg-primary-soft rounded-full items-center justify-center mb-3">
              <IconSymbol name="book.fill" color={primaryColor} size={20} />
            </View>
            <Text className="text-2xl font-bold text-text-primary">{stats.lessonsCompleted}</Text>
            <Text className="text-xs text-text-muted mt-1 text-center">Lessons{'\n'}Completed</Text>
          </View>

          <View className="w-[48%] card mb-4 pt-4 pb-5 items-center justify-center">
            <View className="h-10 w-10 bg-primary-soft rounded-full items-center justify-center mb-3">
              <IconSymbol name="pencil" color={primaryColor} size={20} />
            </View>
            <Text className="text-2xl font-bold text-text-primary">{stats.lessonsInProgress}</Text>
            <Text className="text-xs text-text-muted mt-1 text-center">Lessons{'\n'}In Progress</Text>
          </View>

          <View className="w-[48%] card pt-4 pb-5 items-center justify-center">
            <View className="h-10 w-10 bg-primary-soft rounded-full items-center justify-center mb-3">
              <IconSymbol name="character.book.closed.fill" color={primaryColor} size={20} />
            </View>
            <Text className="text-2xl font-bold text-text-primary">{stats.grammarCompleted}</Text>
            <Text className="text-xs text-text-muted mt-1 text-center">Grammar{'\n'}Completed</Text>
          </View>

          <View className="w-[48%] card pt-4 pb-5 items-center justify-center">
            <View className="h-10 w-10 bg-primary-soft rounded-full items-center justify-center mb-3">
              <IconSymbol name="square.grid.2x2.fill" color={primaryColor} size={20} />
            </View>
            <Text className="text-2xl font-bold text-text-primary">{stats.grammarInProgress}</Text>
            <Text className="text-xs text-text-muted mt-1 text-center">Grammar{'\n'}In Progress</Text>
          </View>
        </View>

        {/* Recent History Graph */}
        <View className="flex-row justify-between items-center mb-3 px-1">
          <Text className="text-sm uppercase tracking-wider font-bold text-text-muted">
            XP History
          </Text>
          <View className="flex-row bg-surface rounded-lg p-1 border border-border/40">
            {(['7d', '1m', '3m', '6m'] as const).map((r) => (
              <TouchableOpacity
                key={r}
                onPress={() => setHistoryRange(r)}
                className={`px-3 py-1 rounded-md ${historyRange === r ? 'bg-primary-soft' : ''}`}
              >
                <Text className={`text-xs font-bold ${historyRange === r ? 'text-primary' : 'text-text-muted'}`}>
                  {r.toUpperCase()}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>

        <View className="card p-0 overflow-hidden mb-10 pt-4 pb-1">
          {historyLoading ? (
            <View className="h-[220px] items-center justify-center">
              <ActivityIndicator color={primaryColor} />
            </View>
          ) : (
            <LineChart
              key={historyRange}
              data={{
                labels: chartData.labels,
                datasets: [{ data: chartData.xpData }]
              }}
              width={Dimensions.get('window').width - 32} // padding 16*2
              height={220}
              withInnerLines={false}
              withOuterLines={false}
              withVerticalLines={false}
              withHorizontalLines={true}
              yAxisSuffix=""
              yAxisInterval={1}
              chartConfig={{
                backgroundGradientFromOpacity: 0,
                backgroundGradientToOpacity: 0,
                decimalPlaces: 0,
                color: (opacity = 1) => colorScheme === 'dark' ? `rgba(45, 212, 191, ${opacity})` : `rgba(13, 148, 136, ${opacity})`,
                labelColor: (opacity = 1) => colorScheme === 'dark' ? `rgba(156, 163, 175, ${opacity})` : `rgba(107, 114, 128, ${opacity})`,
                style: {
                  borderRadius: 16
                },
                propsForDots: {
                  r: "4",
                  strokeWidth: "2",
                  stroke: colorScheme === 'dark' ? '#1E293B' : '#FFFFFF'
                }
              }}
              bezier
              style={{
                marginVertical: 8,
                borderRadius: 16,
              }}
            />
          )}
        </View>

      </ScrollView>
    </SafeAreaView>
  );
}
