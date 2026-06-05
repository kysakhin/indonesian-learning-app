import { useCallback, useState } from 'react';
import { ActivityIndicator, Image, ScrollView, Text, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Stack, useFocusEffect, useRouter } from 'expo-router';

import { IconSymbol } from '@/components/ui/icon-symbol';
import { useColorScheme } from '@/hooks/use-color-scheme';
import { supabase } from '@/lib/supabase';
import type { WeeklyLeaderboardRow } from '@repo/shared';

function Avatar({ row }: { row: WeeklyLeaderboardRow }) {
  if (row.avatar_url) {
    return (
      <Image
        source={{ uri: supabase.storage.from('avatars').getPublicUrl(row.avatar_url).data.publicUrl }}
        className="h-11 w-11 rounded-full bg-bg"
        resizeMode="cover"
      />
    );
  }

  return (
    <View className="h-11 w-11 rounded-full bg-bg items-center justify-center border border-border">
      <Text className="text-primary text-lg font-black">
        {(row.name || 'L').charAt(0).toUpperCase()}
      </Text>
    </View>
  );
}

function LeaderboardRow({ row }: { row: WeeklyLeaderboardRow }) {
  const colorScheme = useColorScheme() ?? 'light';
  const primaryColor = colorScheme === 'dark' ? '#2DD4BF' : '#0D9488';
  const mutedColor = colorScheme === 'dark' ? '#6B7280' : '#9CA3AF';

  return (
    <View
      className={`flex-row items-center rounded-[22px] border px-4 py-3 mb-3 shadow-sm shadow-black/5 ${
        row.is_current_user
          ? 'bg-primary-soft border-primary/30'
          : 'bg-surface border-border'
      }`}
    >
      <View className="w-9 items-center mr-2">
        {row.rank <= 3 ? (
          <IconSymbol name="trophy.fill" size={22} color={row.is_current_user ? primaryColor : mutedColor} />
        ) : (
          <Text className="text-text-muted text-sm font-black">{row.rank}</Text>
        )}
      </View>

      <Avatar row={row} />

      <View className="flex-1 ml-3">
        <Text className="text-text-primary text-base font-bold" numberOfLines={1}>
          {row.name}
        </Text>
        {row.is_current_user ? (
          /* You */
          <Text className="text-primary text-xs font-bold mt-0.5">Jij</Text>
        ) : null}
      </View>

      <View className="items-end">
        <Text className="text-text-primary text-lg font-black">{row.weekly_xp}</Text>
        <Text className="text-text-muted text-[10px] font-bold uppercase tracking-widest">XP</Text>
      </View>
    </View>
  );
}

export default function WeeklyLeaderboardScreen() {
  const router = useRouter();
  const colorScheme = useColorScheme() ?? 'light';
  const primaryColor = colorScheme === 'dark' ? '#2DD4BF' : '#0D9488';
  const headerBackground = colorScheme === 'dark' ? '#0C1716' : '#F6FAF9';
  const headerText = colorScheme === 'dark' ? '#E0F2F1' : '#134E4A';

  const [loading, setLoading] = useState(true);
  const [rows, setRows] = useState<WeeklyLeaderboardRow[]>([]);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const loadLeaderboard = useCallback(async () => {
    setLoading(true);
    setErrorMessage(null);

    const { data, error } = await supabase.rpc('get_weekly_leaderboard', { p_limit: 25 });

    if (error) {
      console.error('Error loading weekly leaderboard:', error);
      setRows([]);
      // Could not load the leaderboard right now.
      setErrorMessage('Kan het klassement momenteel niet laden.');
    } else {
      setRows((data ?? []) as WeeklyLeaderboardRow[]);
    }

    setLoading(false);
  }, []);

  useFocusEffect(
    useCallback(() => {
      void loadLeaderboard();
    }, [loadLeaderboard])
  );

  return (
    <SafeAreaView className="flex-1 bg-bg" edges={['bottom']}>
      <Stack.Screen
        options={{
          /* Leaderboard */
          title: 'Klassement',
          headerShown: true,
          headerStyle: { backgroundColor: headerBackground },
          headerTintColor: headerText,
          headerShadowVisible: false,
          headerLeft: () => (
            <TouchableOpacity onPress={() => router.back()} className="mr-4">
              <IconSymbol name="chevron.left" size={24} color={headerText} />
            </TouchableOpacity>
          ),
        }}
      />

      <ScrollView className="flex-1" contentContainerClassName="px-6 py-8">
        <View className="mb-6">
          {/* This week */}
          <Text className="text-text-muted text-sm uppercase tracking-widest font-bold">Deze week</Text>
          {/* Weekly leaderboard */}
          <Text className="text-3xl font-extrabold text-text-primary mt-1">Wekelijks klassement</Text>
        </View>

        {loading ? (
          <View className="h-48 items-center justify-center">
            <ActivityIndicator size="large" color={primaryColor} />
          </View>
        ) : errorMessage ? (
          <View className="bg-surface border border-border rounded-[24px] p-6 items-center">
            <Text className="text-text-muted text-center">{errorMessage}</Text>
          </View>
        ) : rows.length === 0 ? (
          <View className="bg-surface border border-border rounded-[24px] p-6 items-center">
            <IconSymbol name="trophy.fill" size={34} color={primaryColor} />
            {/* No scores yet this week */}
            <Text className="text-text-primary text-lg font-bold mt-3">Nog geen scores deze week</Text>
            {/* Complete a lesson or grammar topic to appear here. */}
            <Text className="text-text-muted text-center mt-2">
              Voltooi een les of grammatica-onderwerp om hier te verschijnen.
            </Text>
          </View>
        ) : (
          <View>
            {rows.map((row) => (
              <LeaderboardRow key={row.user_id} row={row} />
            ))}
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}
