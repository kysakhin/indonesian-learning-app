import { DarkTheme, DefaultTheme, ThemeProvider } from '@react-navigation/native';
import { Stack, useRouter, useSegments } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, AppState, View } from 'react-native';
import 'react-native-reanimated';
import './global.css';

import { AccessBlockedView } from '@/components/AccessBlockedView';
import { AuthProvider, useAuth } from '@/context/AuthContext';
import { useColorScheme } from '@/hooks/use-color-scheme';
import { parseAppAccessRpcPayload } from '@/lib/appAccess';
import { supabase } from '@/lib/supabase';
import type { AppAccessResult } from '@repo/shared';
import { isRefreshTokenError } from '@/lib/authError';

function RootNavigator() {
  const { session, loading, signOut } = useAuth();
  const segments = useSegments();
  const router = useRouter();
  const colorScheme = useColorScheme();
  const [accessChecking, setAccessChecking] = useState(false);
  const [hasCheckedAccess, setHasCheckedAccess] = useState(false);
  const [accessAllowed, setAccessAllowed] = useState(false);
  const [accessResult, setAccessResult] = useState<AppAccessResult | null>(null);

  const verifyAccess = useCallback(async () => {
    if (!session) {
      setAccessChecking(false);
      setHasCheckedAccess(false);
      setAccessAllowed(false);
      setAccessResult(null);
      return;
    }
    setAccessChecking(true);
    const { data, error } = await supabase.rpc('get_my_app_access');
    if (error) {
      if (isRefreshTokenError(error) || (error as { status?: number }).status === 401) {
        await signOut();
      } else {
        setAccessAllowed(false);
        setAccessResult(null);
      }
    } else {
      const parsed = parseAppAccessRpcPayload(data);
      setAccessResult(parsed);
      setAccessAllowed(parsed.allowed);
    }
    setHasCheckedAccess(true);
    setAccessChecking(false);
  }, [session, signOut]);

  useEffect(() => {
    void verifyAccess();
  }, [session?.user?.id, verifyAccess]);

  useEffect(() => {
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active' && session) void verifyAccess();
    });
    return () => sub.remove();
  }, [session, verifyAccess]);

  useEffect(() => {
    if (loading || accessChecking) return;
    if (session && !hasCheckedAccess) return;

    const inAuthGroup = segments[0] === '(auth)';
    const inTabsGroup = segments[0] === '(tabs)';

    if (!session && !inAuthGroup) {
      router.replace('/(auth)/login');
    } else if (session && accessAllowed && !inTabsGroup) {
      router.replace('/(tabs)');
    }
  }, [session, loading, accessChecking, accessAllowed, segments, router]);

  if (loading || (session && !hasCheckedAccess)) {
    return (
      <View className='flex-1 items-center justify-center bg-bg'>
        <ActivityIndicator size="large" color={colorScheme === 'dark' ? '#2DD4BF' : '#0D9488'} />
      </View>
    );
  }

  if (session && !accessAllowed) {
    return (
      <ThemeProvider value={colorScheme === 'dark' ? DarkTheme : DefaultTheme}>
        <AccessBlockedView result={accessResult} onSignOut={signOut} />
        <StatusBar style="auto" />
      </ThemeProvider>
    );
  }

  return (
    <ThemeProvider value={colorScheme === 'dark' ? DarkTheme : DefaultTheme}>
      <Stack>
        <Stack.Screen name="(auth)" options={{ headerShown: false }} />
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
      </Stack>
      <StatusBar style="auto" />
    </ThemeProvider>
  );
}

export default function RootLayout() {
  return (
    <AuthProvider>
      <RootNavigator />
    </AuthProvider>
  );
}
