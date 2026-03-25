import {
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  ActivityIndicator,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useState, useEffect } from "react";
import { useLocalSearchParams, useRouter } from "expo-router";
import { supabase } from "@/lib/supabase";
import type { Level, Section, Lesson } from "@repo/shared";
import { IconSymbol } from "@/components/ui/icon-symbol";
import { useColorScheme } from "@/hooks/use-color-scheme";

interface SectionWithLessons extends Section {
  lessons: Lesson[];
}

export default function LevelPracticeScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const colorScheme = useColorScheme() ?? "light";
  const [level, setLevel] = useState<Level | null>(null);
  const [sections, setSections] = useState<SectionWithLessons[]>([]);
  const [loading, setLoading] = useState(true);

  const mutedColor = colorScheme === "dark" ? "#6B7280" : "#9CA3AF";
  const primaryColor = colorScheme === "dark" ? "#2DD4BF" : "#0D9488";

  useEffect(() => {
    if (!id) return;

    // Reset state when navigating to a different level
    setLevel(null);
    setSections([]);
    setLoading(true);

    const fetchData = async () => {
      // Fetch level info
      const { data: levelData } = await supabase
        .from("levels")
        .select("*")
        .eq("id", Number(id))
        .single();

      // Fetch sections for this level, with their lessons
      const { data: sectionsData } = await supabase
        .from("sections")
        .select("*, lessons(*)")
        .eq("level_id", Number(id))
        .order("order_number");

      setLevel(levelData);

      if (sectionsData) {
        // Sort lessons within each section
        const sorted = sectionsData.map((section: any) => ({
          ...section,
          lessons: (section.lessons ?? []).sort(
            (a: Lesson, b: Lesson) => a.order_number - b.order_number
          ),
        }));
        setSections(sorted);
      }

      setLoading(false);
    };

    fetchData();
  }, [id]);

  if (loading) {
    return (
      <SafeAreaView className="flex-1 bg-bg items-center justify-center">
        <ActivityIndicator size="large" />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView className="flex-1 bg-bg">
      <ScrollView className="flex-1" contentContainerClassName="px-4 py-6">
        {/* Back button + header */}
        <TouchableOpacity
          onPress={() => router.push("/practice")}
          className="flex-row items-center mb-4"
          activeOpacity={0.7}
        >
          <IconSymbol name="chevron.left" size={18} color={mutedColor} />
          <Text className="text-text-muted text-sm ml-1">Back to Levels</Text>
        </TouchableOpacity>

        {level && (
          <View className="mb-6">
            <Text className="text-xs font-semibold text-primary uppercase tracking-wider mb-1">
              Level {level.order_number}
            </Text>
            <Text className="heading-1">{level.name}</Text>
            <TouchableOpacity
              className="mt-4 bg-primary rounded-2xl py-4 px-4 flex-row items-center justify-center"
              activeOpacity={0.8}
              onPress={() => router.push(`/words/level/${level.id}`)}
            >
              <IconSymbol name="square.grid.2x2.fill" size={18} color="#ffffff" />
              <Text className="text-white font-bold text-base ml-2">View All Words</Text>
            </TouchableOpacity>
          </View>
        )}

        {sections.length === 0 ? (
          <View className="card items-center py-10">
            <Text className="text-text-muted text-base">
              No sections or lessons available yet.
            </Text>
          </View>
        ) : (
          sections.map((section) => (
            <View key={section.id} className="mb-6">
              {/* Section header. Conditionally render it only if it has lessons */}
              {section.lessons.length > 0 && (
                <View className="flex-row items-center mb-3">
                  <View className="h-px flex-1 bg-border" />
                  <Text className="text-xs font-semibold text-text-muted uppercase tracking-wider mx-3">
                    {section.name}
                  </Text>
                  <TouchableOpacity
                    onPress={() => router.push(`/words/section/${section.id}`)}
                    activeOpacity={0.7}
                    className="mr-3"
                    accessibilityRole="button"
                    accessibilityLabel={`View words for ${section.name}`}
                  >
                    <IconSymbol name="text.book.closed.fill" size={16} color={primaryColor} />
                  </TouchableOpacity>
                  <View className="h-px flex-1 bg-border" />
                </View>
              )}

              {/* Lessons */}
              {section.lessons.length > 0 && (
                section.lessons.map((lesson) => (
                  <TouchableOpacity
                    key={lesson.id}
                    className="bg-surface border border-border rounded-xl px-4 py-3.5 mb-2.5 flex-row items-center"
                    activeOpacity={0.7}
                    onPress={() => {
                      // @ts-ignore: expo-router typed routes re-generated on next bundler restart
                      router.push(`/(tabs)/lesson/${lesson.id}`);
                    }}
                  >
                    <View className="bg-primary-soft rounded-lg h-9 w-9 items-center justify-center mr-3">
                      <Text className="text-primary font-bold text-sm">
                        {lesson.order_number}
                      </Text>
                    </View>
                    <Text className="flex-1 text-base font-medium text-text-primary">
                      {lesson.name}
                    </Text>
                    <IconSymbol
                      name="chevron.right"
                      size={14}
                      color={mutedColor}
                    />
                  </TouchableOpacity>
                ))
              )}
            </View>
          ))
        )}
      </ScrollView>
    </SafeAreaView>
  );
}
