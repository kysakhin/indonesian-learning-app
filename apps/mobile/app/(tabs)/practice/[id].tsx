import {
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  ActivityIndicator,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useState, useEffect, useCallback } from "react";
import { useLocalSearchParams, useRouter, useFocusEffect } from "expo-router";
import { supabase } from "@/lib/supabase";
import type { Level, Section, Lesson } from "@repo/shared";
import { IconSymbol } from "@/components/ui/icon-symbol";
import { useColorScheme } from "@/hooks/use-color-scheme";
import { useAuth } from "@/context/AuthContext";

interface SectionWithLessons extends Section {
  lessons: Lesson[];
}

export default function LevelPracticeScreen() {
  const { session } = useAuth();
  const userId = session?.user?.id;
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const colorScheme = useColorScheme() ?? "light";
  const [level, setLevel] = useState<Level | null>(null);
  const [sections, setSections] = useState<SectionWithLessons[]>([]);
  const [loading, setLoading] = useState(true);
  const [lastLessonId, setLastLessonId] = useState<number | null>(null);
  const [isFirstTime, setIsFirstTime] = useState<boolean>(false);

  const mutedColor = colorScheme === "dark" ? "#6B7280" : "#9CA3AF";
  const primaryColor = colorScheme === "dark" ? "#2DD4BF" : "#0D9488";

  const fetchData = useCallback(async () => {
    if (!id) return;

    setLoading(true);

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

      // Fetch last lesson
      if (userId) {
        const allLessonIds = sorted.flatMap((sec) =>
          sec.lessons.map((l: Lesson) => l.id)
        );

        if (allLessonIds.length > 0) {
          const { data: progressRows } = await supabase
            .from("user_lesson_progress")
            .select("lesson_id, status")
            .eq("user_id", userId)
            .in("lesson_id", allLessonIds);

          const completedIds = new Set(
            (progressRows ?? [])
              .filter((r) => r.status === "completed")
              .map((r) => r.lesson_id)
          );

          // First lesson in curriculum order (section → lesson order_number) not yet completed
          const nextLessonId = allLessonIds.find((lid) => !completedIds.has(lid));

          if (nextLessonId != null) {
            setLastLessonId(nextLessonId);
            setIsFirstTime(completedIds.size === 0);
          } else {
            // All lessons completed — highlight the last one
            setLastLessonId(allLessonIds[allLessonIds.length - 1]);
            setIsFirstTime(false);
          }
        } else {
          setIsFirstTime(true);
        }
      }
    }

    setLoading(false);
  }, [id, userId]);

  useEffect(() => {
    // Reset state when navigating to a different level
    setLevel(null);
    setSections([]);
    setLastLessonId(null);
    setIsFirstTime(false);
    void fetchData();
  }, [fetchData]);

  useFocusEffect(
    useCallback(() => {
      void fetchData();
    }, [fetchData])
  );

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
          {/* Back to Levels */}
          <Text className="text-text-muted text-sm ml-1">Terug naar niveaus</Text>
        </TouchableOpacity>

        {level && (
          <View className="mb-6">
            <Text className="text-xs font-semibold text-primary uppercase tracking-wider mb-1">
              {/* Level */}
              Niveau {level.order_number}
            </Text>
            <Text className="heading-1">{level.name}</Text>
            <TouchableOpacity
              className="mt-4 bg-primary rounded-2xl py-4 px-4 flex-row items-center justify-center"
              activeOpacity={0.8}
              onPress={() => router.push(`/words/level/${level.id}`)}
            >
              <IconSymbol name="square.grid.2x2.fill" size={18} color="#ffffff" />
              {/* View All Words */}
              <Text className="text-white font-bold text-base ml-2">Bekijk alle woorden</Text>
            </TouchableOpacity>
          </View>
        )}

        {sections.length === 0 ? (
          <View className="card items-center py-10">
            <Text className="text-text-muted text-base">
              {/* No sections or lessons available yet. */}
              Nog geen secties of lessen beschikbaar.
            </Text>
          </View>
        ) : (
          sections.map((section) => {
            if (section.lessons.length === 0) return null;

            return (
              <View key={section.id} className="mb-8">
                {/* Section Header */}
                <View className="flex-row items-center justify-between mb-3 px-2">
                  <Text className="text-sm font-bold text-text-primary uppercase tracking-widest">
                    {section.name}
                  </Text>
                  <TouchableOpacity
                    onPress={() => router.push(`/words/section/${section.id}`)}
                    activeOpacity={0.7}
                    className="flex-row items-center bg-primary/10 px-3 py-1.5 rounded-full"
                    accessibilityRole="button"
                    accessibilityLabel={`View words for ${section.name}`}
                  >
                    <IconSymbol name="text.book.closed.fill" size={14} color={primaryColor} />
                    {/* Words */}
                    <Text className="text-primary text-xs font-bold ml-1.5">Woorden</Text>
                  </TouchableOpacity>
                </View>

                {/* Continuous Section Card */}
                <View className="bg-surface border border-border rounded-[28px] overflow-hidden shadow-sm shadow-black/5">
                  {section.lessons.map((lesson, index) => {
                    const isLast = index === section.lessons.length - 1;
                    const isSuggested = lesson.id === lastLessonId;

                    return (
                      <View key={lesson.id} className={!isLast ? 'border-b border-border/60' : ''}>
                        <TouchableOpacity
                          className={`px-5 py-5 flex-row items-center ${isSuggested ? 'bg-primary/5' : ''}`}
                          activeOpacity={0.7}
                          onPress={() => {
                            // @ts-ignore: expo-router typed routes re-generated on next bundler restart
                            router.push(`/(tabs)/lesson/${lesson.id}`);
                          }}
                        >
                          <View className={`h-10 w-10 rounded-full items-center justify-center mr-4 ${isSuggested ? 'bg-primary' : 'bg-primary-soft'}`}>
                            <Text className={`font-black text-sm ${isSuggested ? 'text-white' : 'text-primary'}`}>
                              {lesson.order_number}
                            </Text>
                          </View>

                          <View className="flex-1">
                            {isSuggested && (
                              <View className="flex-row items-center mb-1">
                                <Text className="text-primary text-[10px] font-bold uppercase tracking-widest">
                                  {/* Start Here / Continue Here */}
                                  {isFirstTime ? 'Start hier' : 'Ga hier verder'}
                                </Text>
                              </View>
                            )}
                            <Text className={`text-base font-bold ${isSuggested ? 'text-primary' : 'text-text-primary'}`}>
                              {lesson.name}
                            </Text>
                          </View>

                          <IconSymbol
                            name="chevron.right"
                            size={18}
                            color={isSuggested ? primaryColor : mutedColor}
                          />
                        </TouchableOpacity>
                      </View>
                    );
                  })}
                </View>
              </View>
            );
          })
        )}
      </ScrollView>
    </SafeAreaView>
  );
}
