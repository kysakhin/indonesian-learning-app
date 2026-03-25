import { View, Text, TouchableOpacity, ScrollView, ActivityIndicator } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useEffect, useState } from "react";
import { useRouter } from "expo-router";

import { supabase } from "@/lib/supabase";
import type { Level, Section, Lesson } from "@repo/shared";
import { IconSymbol } from "@/components/ui/icon-symbol";
import { useColorScheme } from "@/hooks/use-color-scheme";

interface LevelWithSections extends Level {
  sections: (Section & { lessons: Lesson[] })[];
}

export default function LessonsScreen() {
  const router = useRouter();
  const colorScheme = useColorScheme() ?? "light";
  const mutedColor = colorScheme === "dark" ? "#6B7280" : "#9CA3AF";

  const [loading, setLoading] = useState(true);
  const [levels, setLevels] = useState<LevelWithSections[]>([]);

  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      setLoading(true);
      const { data, error } = await supabase
        .from("levels")
        .select("*, sections(*, lessons(*))")
        .order("order_number");

      if (cancelled) return;
      if (error) {
        console.error("Error loading lessons hierarchy:", error);
        setLevels([]);
      } else {
        const normalized: LevelWithSections[] = (data ?? []).map((l: any) => ({
          ...l,
          sections: (l.sections ?? [])
            .slice()
            .sort((a: Section, b: Section) => a.order_number - b.order_number)
            .map((s: any) => ({
              ...s,
              lessons: (s.lessons ?? []).slice().sort((a: Lesson, b: Lesson) => a.order_number - b.order_number),
            })),
        }));
        setLevels(normalized);
      }
      setLoading(false);
    };
    void load();
    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <SafeAreaView className="flex-1 bg-bg">
      <ScrollView className="flex-1" contentContainerClassName="px-4 py-6">
        <Text className="heading-1 mb-2">Lessons</Text>
        <Text className="body-text mb-6">
          Browse and study Indonesian language lessons organized by level and topic.
        </Text>

        {loading ? (
          <ActivityIndicator className="mt-10" size="large" />
        ) : levels.length === 0 ? (
          <View className="card items-center py-10">
            <Text className="text-text-muted text-base">No lessons available yet.</Text>
          </View>
        ) : (
          levels.map((level) => (
            <View key={level.id} className="mb-8">
              <View className="bg-surface border border-border rounded-3xl p-4">
                <View className="flex-row items-center justify-between">
                  <View className="flex-1 pr-3">
                    <Text className="text-xs font-semibold text-primary uppercase tracking-wider mb-1">
                      Level {level.order_number}
                    </Text>
                    <Text className="text-xl font-bold text-text-primary">{level.name}</Text>
                  </View>
                  <TouchableOpacity
                    className="bg-primary rounded-2xl px-4 py-3 flex-row items-center"
                    activeOpacity={0.8}
                    onPress={() => router.push(`/words/level/${level.id}`)}
                  >
                    <IconSymbol name="square.grid.2x2.fill" size={16} color="#ffffff" />
                    <Text className="text-white font-bold ml-2">Words</Text>
                  </TouchableOpacity>
                </View>
              </View>

              {level.sections.map((section) => (
                <View key={section.id} className="mt-4">
                  <View className="flex-row items-center justify-between mb-2">
                    <Text className="text-xs font-semibold text-text-muted uppercase tracking-wider">
                      {section.name}
                    </Text>
                    <TouchableOpacity
                      onPress={() => router.push(`/words/section/${section.id}`)}
                      activeOpacity={0.7}
                      className="flex-row items-center"
                    >
                      <IconSymbol name="text.book.closed.fill" size={14} color={mutedColor} />
                      <Text className="text-text-muted text-xs ml-1">Words</Text>
                    </TouchableOpacity>
                  </View>

                  {(section.lessons ?? []).map((lesson) => (
                    <TouchableOpacity
                      key={lesson.id}
                      className="bg-surface border border-border rounded-xl px-4 py-3 mb-2 flex-row items-center"
                      activeOpacity={0.7}
                      onPress={() => {
                        // @ts-ignore: expo-router typed routes re-generated on next bundler restart
                        router.push(`/(tabs)/lesson/${lesson.id}`);
                      }}
                    >
                      <View className="bg-primary-soft rounded-lg h-9 w-9 items-center justify-center mr-3">
                        <Text className="text-primary font-bold text-sm">{lesson.order_number}</Text>
                      </View>
                      <Text className="flex-1 text-base font-medium text-text-primary">
                        {lesson.name}
                      </Text>
                      <IconSymbol name="chevron.right" size={14} color={mutedColor} />
                    </TouchableOpacity>
                  ))}
                </View>
              ))}
            </View>
          ))
        )}
      </ScrollView>
    </SafeAreaView>
  );
}
