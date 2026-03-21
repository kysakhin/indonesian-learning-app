import { Link, Stack } from 'expo-router';
import { View, Text } from 'react-native';

export default function NotFoundScreen() {
  return (
    <>
      <Stack.Screen options={{ title: 'Not Found' }} />
      <View className="flex-1 bg-bg items-center justify-center p-6">
        <Text className="heading-1 mb-4">Page not found</Text>
        <Link href="/" className="text-primary font-semibold text-base">
          Go to home
        </Link>
      </View>
    </>
  );
}
