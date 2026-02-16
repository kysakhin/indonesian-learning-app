import { Platform, StyleSheet, TouchableOpacity } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Link } from 'expo-router';
import { supabase } from '@/lib/supabase';
import { SafeAreaView } from 'react-native-safe-area-context';

export default function HomeScreen() {

  const handleSignOut = async () => {
    try {
      await supabase.auth.signOut();
    } catch (error) {
      console.error('Error signing out:', error);
    }
  };

  return (
    <SafeAreaView className='min-h-full w-full' >
      <ThemedView style={styles.stepContainer}>
        <ThemedText type="subtitle">Get started by exploring the app:</ThemedText>
        <Link href="/lessons" style={{ paddingVertical: 10 }}>
          <ThemedText type="link">Browse Lessons</ThemedText>
        </Link>
        <Link href="/vocabulary" style={{ paddingVertical: 10 }}>
          <ThemedText type="link">Review Vocabulary</ThemedText>
        </Link>
        <Link href="/practice" style={{ paddingVertical: 10 }}>
          <ThemedText type="link">Practice Exercises</ThemedText>
        </Link>
      </ThemedView>

      <TouchableOpacity onPress={handleSignOut}>
        <ThemedText className="text-red-600 font-semibold">Sign Out</ThemedText>
      </TouchableOpacity>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  titleContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  stepContainer: {
    gap: 8,
    marginBottom: 8,
  },
  reactLogo: {
    height: 178,
    width: 290,
    bottom: 0,
    left: 0,
    position: 'absolute',
  },
});


