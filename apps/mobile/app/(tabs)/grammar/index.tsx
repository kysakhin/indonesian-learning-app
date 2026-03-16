import { SafeAreaView } from 'react-native-safe-area-context';
import { View, Text } from 'react-native';

export default function GrammarScreen() {
  return (
    <SafeAreaView className='flex-1 bg-bg'>
      <View className='page'>
        <View className='container-page'>
          <Text className='heading-1'>Grammar</Text>
          <Text className='body-text mt-2'>
            Learn Indonesian grammar rules and practice with examples.
          </Text>
        </View>
      </View>
    </SafeAreaView>
  );
}
