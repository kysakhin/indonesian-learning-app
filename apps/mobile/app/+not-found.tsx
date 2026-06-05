import { Link, Stack } from 'expo-router';
import { View, Text } from 'react-native';

export default function NotFoundScreen() {
  return (
    <>
      {/* Not Found */}
      <Stack.Screen options={{ title: 'Niet gevonden' }} />
      <View className="flex-1 bg-bg items-center justify-center p-6">
        {/* Page not found */}
        <Text className="heading-1 mb-4">Pagina niet gevonden</Text>
        <Link href="/" className="text-primary font-semibold text-base">
          {/* Go to home */}
          Ga naar start
        </Link>
      </View>
    </>
  );
}
