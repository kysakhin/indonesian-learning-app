import { View, Text } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

export default function LessonsScreen() {
  return (
    <SafeAreaView className="flex-1 bg-bg">
      <View className="page">
        <View className="container-page">
          <Text className="heading-1">Lessons</Text>
          <Text className="body-text mt-2">
            Browse and study Indonesian language lessons organized by level and
            topic.
          </Text>
        </View>
      </View>
    </SafeAreaView>
  );
}
