import { TouchableOpacity, Text, View, ScrollView } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';

import { supabase } from '@/lib/supabase';
import { useAuth } from '@/context/AuthContext';
import { IconSymbol } from '@/components/ui/icon-symbol';
import { useColorScheme } from '@/hooks/use-color-scheme';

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

  const primaryColor = colorScheme === 'dark' ? '#2DD4BF' : '#0D9488';
  const mutedColor = colorScheme === 'dark' ? '#6B7280' : '#9CA3AF';

  const handleSignOut = async () => {
    try {
      await supabase.auth.signOut();
    } catch (error) {
      console.error('Error signing out:', error);
    }
  };

  const userName = session?.user?.user_metadata?.name || 'Learner';

  return (
    <SafeAreaView className="flex-1 bg-bg">
      <ScrollView className="flex-1" contentContainerClassName="px-4 py-6">
        {/* Greeting */}
        <View className="mb-6">
          <Text className="muted-text">Welcome back,</Text>
          <Text className="heading-1 mt-1">{userName}</Text>
        </View>

        {/* stats */}
        <View className="card mb-6">
          <Text className="text-sm font-medium text-text-muted mb-4">
            Your Progress
          </Text>
          <View className="flex-row justify-around">
            {[
              { value: '0', label: 'Lessons' },
              { value: '0', label: 'Words' },
              { value: '0', label: 'Day Streak' },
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
