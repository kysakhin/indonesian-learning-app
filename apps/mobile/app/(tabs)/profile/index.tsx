import { useCallback, useEffect, useState, useMemo, useRef } from 'react';
import { ActivityIndicator, ScrollView, Text, TouchableOpacity, View, Dimensions, Image } from 'react-native';
import { LineChart } from 'react-native-chart-kit';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect, useRouter } from 'expo-router';

import { useAuth } from '@/context/AuthContext';
import { supabase } from '@/lib/supabase';
import { calculateActiveDisplayStreak } from '@/lib/progress';
import { IconSymbol } from '@/components/ui/icon-symbol';
import { useColorScheme } from '@/hooks/use-color-scheme';
import type { User, WeeklyLeaderboardRow } from '@repo/shared';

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
  const router = useRouter();
  const userId = session?.user?.id;
  const colorScheme = useColorScheme() ?? 'light';
  const primaryColor = colorScheme === 'dark' ? '#2DD4BF' : '#0D9488';
  const mutedColor = colorScheme === 'dark' ? '#6B7280' : '#9CA3AF';

  const [loading, setLoading] = useState(true);
  const [profile, setProfile] = useState<User | null>(null);
  const [stats, setStats] = useState<ProfileStats>({
    lessonsCompleted: 0,
    lessonsInProgress: 0,
    grammarCompleted: 0,
    grammarInProgress: 0,
  });
  const [recentHistory, setRecentHistory] = useState<StreakEntry[]>([]);
  const [weeklyLeaderboardRow, setWeeklyLeaderboardRow] = useState<WeeklyLeaderboardRow | null>(null);
  const [historyRange, setHistoryRange] = useState<'7d' | '1m' | '3m' | '6m'>('7d');
  const [historyLoading, setHistoryLoading] = useState(false);
  const isRefreshingRef = useRef(false);

  const loadProfile = useCallback(async (showLoading = false) => {
    if (!userId || isRefreshingRef.current) return;

    isRefreshingRef.current = true;
    if (showLoading) {
      setLoading(true);
    }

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

      const leaderboardPromise = supabase.rpc('get_weekly_leaderboard', { p_limit: 25 });

      const [
        profileRes,
        lessonCompletedRes,
        lessonInProgressRes,
        grammarCompletedRes,
        grammarInProgressRes,
        leaderboardRes,
      ] = await Promise.all([
        profilePromise,
        lessonCompletedPromise,
        lessonInProgressPromise,
        grammarCompletedPromise,
        grammarInProgressPromise,
        leaderboardPromise,
      ]);

      if (profileRes.error) throw profileRes.error;
      if (lessonCompletedRes.error) throw lessonCompletedRes.error;
      if (lessonInProgressRes.error) throw lessonInProgressRes.error;
      if (grammarCompletedRes.error) throw grammarCompletedRes.error;
      if (grammarInProgressRes.error) throw grammarInProgressRes.error;

      setProfile(profileRes.data as User);
      if (leaderboardRes.error) {
        console.error('Error loading weekly leaderboard preview:', leaderboardRes.error);
        setWeeklyLeaderboardRow(null);
      } else {
        const rows = (leaderboardRes.data ?? []) as WeeklyLeaderboardRow[];
        setWeeklyLeaderboardRow(rows.find((row) => row.is_current_user) ?? null);
      }
      setStats({
        lessonsCompleted: lessonCompletedRes.count ?? 0,
        lessonsInProgress: lessonInProgressRes.count ?? 0,
        grammarCompleted: grammarCompletedRes.count ?? 0,
        grammarInProgress: grammarInProgressRes.count ?? 0,
      });
    } catch (error) {
      console.error('Error loading profile:', error);
    } finally {
      setLoading(false);
      isRefreshingRef.current = false;
    }
  }, [userId]);

  const loadHistory = useCallback(async (showLoading = true) => {
    if (!userId) return;

    if (showLoading) {
      setHistoryLoading(true);
    }
    const thresholdDate = new Date();
    if (historyRange === '7d') thresholdDate.setDate(thresholdDate.getDate() - 6);
    else if (historyRange === '1m') thresholdDate.setDate(thresholdDate.getDate() - 28);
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

    if (!error) {
      setRecentHistory((data || []) as StreakEntry[]);
    }
    setHistoryLoading(false);
  }, [historyRange, userId]);

  useEffect(() => {
    if (!userId) {
      setLoading(false);
      setProfile(null);
      setRecentHistory([]);
      setWeeklyLeaderboardRow(null);
      setStats({
        lessonsCompleted: 0,
        lessonsInProgress: 0,
        grammarCompleted: 0,
        grammarInProgress: 0,
      });
      return;
    }
    void loadProfile();
  }, [loadProfile, userId]);

  useEffect(() => {
    if (!userId) {
      setRecentHistory([]);
      return;
    }

    void loadHistory(true);
  }, [loadHistory, userId, historyRange]);

  useFocusEffect(
    useCallback(() => {
      if (!userId) return;
      void Promise.all([loadProfile(false), loadHistory(false)]);
    }, [loadHistory, loadProfile, userId])
  );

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
      <ScrollView className="flex-1" contentContainerClassName="px-6 py-8">

        {/* Profile Header */}
        <View className="items-center mb-10">
          <View className="h-28 w-28 bg-surface items-center justify-center rounded-full mb-4 shadow-sm shadow-black/5 border-[3px] border-border overflow-hidden">
            {profile?.avatar_url ? (
              <Image 
                source={{ uri: supabase.storage.from('avatars').getPublicUrl(profile.avatar_url).data.publicUrl }}
                className="w-full h-full"
                resizeMode="cover"
              />
            ) : (
              <Text className="text-5xl font-black text-primary">
                {(profile?.name || session?.user?.email || 'L').charAt(0).toUpperCase()}
              </Text>
            )}
          </View>
          <Text className="text-3xl font-extrabold text-text-primary tracking-tight">
            {/* Learner */}
            {profile?.name || 'Leerder'}
          </Text>
          <Text className="text-sm font-bold text-text-muted mt-1">
            {profile?.email || session?.user?.email}
          </Text>
        </View>

        {/* Account Actions */}
        <View className="flex-row gap-4 mb-10">
          <TouchableOpacity
            onPress={() => router.push('/profile/edit')}
            activeOpacity={0.8}
            className="flex-1 bg-surface border border-border rounded-[20px] py-4 items-center justify-center shadow-sm shadow-black/5 flex-row"
          >
            <IconSymbol name="pencil" color={colorScheme === 'dark' ? '#9CA3AF' : '#6B7280'} size={20} />
            {/* Edit Profile */}
            <Text className="text-text-primary font-bold text-sm ml-2">Profiel bewerken</Text>
          </TouchableOpacity>

          <TouchableOpacity
            onPress={signOut}
            activeOpacity={0.8}
            className="flex-1 bg-error/10 border border-error/20 rounded-[20px] py-4 items-center justify-center shadow-sm shadow-black/5 flex-row"
          >
            {/* Sign Out */}
            <Text className="text-error font-bold text-sm ml-2">Uitloggen</Text>
          </TouchableOpacity>
        </View>

        {/* Performance */}
        <Text className="text-lg font-bold text-text-primary mb-4">Prestaties</Text>

        {/* Stats Grid */}
        <View className="flex-row gap-4 mb-8">
          <View className="flex-1 bg-surface border border-border rounded-[28px] p-5 items-center justify-center shadow-sm shadow-black/5 aspect-square">
            <IconSymbol name="star.fill" size={32} color={primaryColor} />
            <Text className="text-3xl font-black text-text-primary mt-2">{profile?.total_xp ?? 0}</Text>
            {/* Total XP */}
            <Text className="text-[10px] text-text-muted font-bold uppercase tracking-widest mt-1 text-center">Totaal XP</Text>
          </View>

          <View className="flex-1 bg-surface border border-border rounded-[28px] p-5 items-center justify-center shadow-sm shadow-black/5 aspect-square">
            <IconSymbol name="flame.fill" size={32} color="#F97316" />
            <Text className="text-3xl font-black text-text-primary mt-2">
              {calculateActiveDisplayStreak(profile?.current_streak, profile?.last_activity_date)}
            </Text>
            {/* Day Streak */}
            <Text className="text-[10px] text-text-muted font-bold uppercase tracking-widest mt-1 text-center">Dagenreeks</Text>
          </View>

          <View className="flex-1 bg-surface border border-border rounded-[28px] p-5 items-center justify-center shadow-sm shadow-black/5 aspect-square">
            <IconSymbol name="flame.fill" size={32} color={mutedColor} />
            <Text className="text-3xl font-black text-text-primary mt-2">{profile?.longest_streak ?? 0}</Text>
            {/* Best Streak */}
            <Text className="text-[10px] text-text-muted font-bold uppercase tracking-widest mt-1 text-center">Beste reeks</Text>
          </View>
        </View>

        <TouchableOpacity
          onPress={() => router.push('/(tabs)/profile/leaderboard' as any)}
          activeOpacity={0.8}
          className="bg-surface border border-border rounded-[24px] p-5 mb-8 shadow-sm shadow-black/5"
        >
          <View className="flex-row items-center">
            <View className="h-12 w-12 rounded-2xl bg-primary-soft items-center justify-center mr-4">
              <IconSymbol name="trophy.fill" size={26} color={primaryColor} />
            </View>
            <View className="flex-1">
              {/* Weekly leaderboard */}
              <Text className="text-text-primary text-base font-extrabold">Wekelijks klassement</Text>
              <Text className="text-text-muted text-sm mt-1">
                {/* Rank X · Y XP this week / Complete a lesson or grammar topic to join this week */}
                {weeklyLeaderboardRow
                  ? `Rang ${weeklyLeaderboardRow.rank} · ${weeklyLeaderboardRow.weekly_xp} XP deze week`
                  : 'Voltooi een les of grammatica-onderwerp om deze week mee te doen'}
              </Text>
            </View>
            <IconSymbol name="chevron.right" size={22} color={mutedColor} />
          </View>
        </TouchableOpacity>

        {/* Study Progress */}
        <Text className="text-lg font-bold text-text-primary mb-4">Studievoortgang</Text>
        
        {/* Progress Grid */}
        <View className="flex-row gap-4 mb-4">
          <View className="flex-1 bg-surface border border-border rounded-[28px] p-6 items-center shadow-sm shadow-black/5">
            <IconSymbol name="book.fill" color={primaryColor} size={32} />
            <Text className="text-3xl font-black text-text-primary mt-3">{stats.lessonsCompleted}</Text>
            {/* Lessons Done */}
            <Text className="text-[10px] text-text-muted font-bold uppercase tracking-widest mt-1 text-center">Lessen{'\n'}Klaar</Text>
          </View>

          <View className="flex-1 bg-surface border border-border rounded-[28px] p-6 items-center shadow-sm shadow-black/5">
            <IconSymbol name="pencil" color={mutedColor} size={32} />
            <Text className="text-3xl font-black text-text-primary mt-3">{stats.lessonsInProgress}</Text>
            {/* Lessons Active */}
            <Text className="text-[10px] text-text-muted font-bold uppercase tracking-widest mt-1 text-center">Lessen{'\n'}Actief</Text>
          </View>
        </View>

        <View className="flex-row gap-4 mb-10">
          <View className="flex-1 bg-surface border border-border rounded-[28px] p-6 items-center shadow-sm shadow-black/5">
            <IconSymbol name="character.book.closed.fill" color={primaryColor} size={32} />
            <Text className="text-3xl font-black text-text-primary mt-3">{stats.grammarCompleted}</Text>
            {/* Grammar Done */}
            <Text className="text-[10px] text-text-muted font-bold uppercase tracking-widest mt-1 text-center">Grammatica{'\n'}Klaar</Text>
          </View>

          <View className="flex-1 bg-surface border border-border rounded-[28px] p-6 items-center shadow-sm shadow-black/5">
            <IconSymbol name="square.grid.2x2.fill" color={mutedColor} size={32} />
            <Text className="text-3xl font-black text-text-primary mt-3">{stats.grammarInProgress}</Text>
            {/* Grammar Active */}
            <Text className="text-[10px] text-text-muted font-bold uppercase tracking-widest mt-1 text-center">Grammatica{'\n'}Actief</Text>
          </View>
        </View>

        {/* Recent History Graph */}
        {/* XP History */}
        <Text className="text-lg font-bold text-text-primary mb-4">XP-geschiedenis</Text>
        <View className="flex-row justify-between items-center mb-4">
          <View className="flex-1 flex-row bg-surface rounded-2xl p-1.5 border border-border shadow-sm shadow-black/5">
            {(['7d', '1m', '3m', '6m'] as const).map((r) => (
              <TouchableOpacity
                key={r}
                onPress={() => setHistoryRange(r)}
                className={`flex-1 items-center justify-center py-2 rounded-xl ${historyRange === r ? 'bg-bg shadow-sm shadow-black/5' : ''}`}
              >
                <Text className={`text-xs font-bold ${historyRange === r ? 'text-primary' : 'text-text-muted'}`}>
                  {r.toUpperCase()}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>

        <View className="bg-surface border border-border rounded-[28px] overflow-hidden mb-10 pt-6 pb-2 shadow-sm shadow-black/5">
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
