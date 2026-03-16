import {
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  ActivityIndicator,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useState, useEffect } from "react";
import { useRouter } from "expo-router";
import { supabase } from "@/lib/supabase";
import type { Level } from "@repo/shared";

export default function PracticeScreen() {
  const [levels, setLevels] = useState<Level[]>([]);
  const [loading, setLoading] = useState(true);
  const router = useRouter();

  useEffect(() => {
    const fetchLevels = async () => {
      const { data, error } = await supabase
        .from("levels")
        .select("*")
        .order("order_number");
      setLoading(false);
      if (error) {
        console.error("Error fetching levels:", error);
      } else {
        setLevels(data ?? []);
      }
    };

    fetchLevels();
  }, []);

  return (
    <SafeAreaView className="flex-1 bg-bg">
      <ScrollView className="flex-1" contentContainerClassName="px-4 py-6">
        <Text className="heading-1 mb-2">Practice</Text>
        <Text className="body-text mb-6">
          Choose a level to practice your Indonesian skills.
        </Text>

        {loading ? (
          <ActivityIndicator className="mt-10" size="large" />
        ) : levels.length === 0 ? (
          <View className="card items-center py-10">
            <Text className="text-text-muted text-base">
              No levels available yet.
            </Text>
          </View>
        ) : (
          levels.map((level) => (
            <TouchableOpacity
              key={level.id}
              className="bg-surface border border-border rounded-3xl py-8 px-4 mb-4"
              activeOpacity={0.7}
              onPress={() => router.push(`/practice/${level.id}`)}
            >
              <Text className="text-xs font-semibold text-primary uppercase tracking-wider mb-1">
                Level {level.order_number}
              </Text>
              <Text className="text-xl font-bold text-text-primary">
                {level.name}
              </Text>
            </TouchableOpacity>
          ))
        )}
      </ScrollView>
    </SafeAreaView>
  );
}
