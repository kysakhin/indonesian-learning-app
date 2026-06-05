import { View, Text, TouchableOpacity, ActivityIndicator, FlatList } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useCallback, useEffect, useState, useRef } from "react";
import { useFocusEffect, useRouter } from "expo-router";

import { supabase } from "@/lib/supabase";
import { useAuth } from "@/context/AuthContext";
import type { Level, Section, Lesson } from "@repo/shared";
import { IconSymbol } from "@/components/ui/icon-symbol";
import { useColorScheme } from "@/hooks/use-color-scheme";

interface LevelWithSections extends Level {
  sections: (Section & { lessons: Lesson[] })[];
}

type FlatListItem = 
  | { type: 'header' }
  | { type: 'level_header'; level: LevelWithSections }
  | { type: 'section_header'; section: Section; levelId: number }
  | { type: 'lesson'; lesson: Lesson; isFirst: boolean; isLast: boolean; isSuggested: boolean; isFirstTime: boolean; sectionId: number };

export default function LessonsScreen() {
  const router = useRouter();
  const { session } = useAuth();
  const userId = session?.user?.id;
  const colorScheme = useColorScheme() ?? "light";
  const mutedColor = colorScheme === "dark" ? "#6B7280" : "#9CA3AF";
  const primaryColor = colorScheme === "dark" ? "#2DD4BF" : "#0D9488";

  const [loading, setLoading] = useState(true);
  const [flatData, setFlatData] = useState<FlatListItem[]>([]);
  const [activeLessonIndex, setActiveLessonIndex] = useState<number | null>(null);
  const [allCompleted, setAllCompleted] = useState(false);
  const flatListRef = useRef<FlatList>(null);
  const isRefreshingRef = useRef(false);

  const load = useCallback(async (showLoading = false) => {
    if (isRefreshingRef.current) return;
    isRefreshingRef.current = true;

    if (showLoading) {
      setLoading(true);
    }

    try {
      const { data, error } = await supabase
        .from("levels")
        .select("*, sections(*, lessons(*))")
        .order("order_number");

      if (error) {
        console.error("Error loading lessons hierarchy:", error);
        setFlatData([{ type: 'header' }]);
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

        const orderedLessons = normalized.flatMap((level) =>
          level.sections.flatMap((section) => section.lessons)
        );

        let lastLessonId: number | null = null;
        let isFirstTime = false;

        if (userId) {
          const { data: completedRows } = await supabase
            .from("user_lesson_progress")
            .select("lesson_id")
            .eq("user_id", userId)
            .eq("status", "completed");

          const completedLessonIds = new Set<number>((completedRows ?? []).map((row: { lesson_id: number }) => row.lesson_id));
          const highestCompletedIndex = orderedLessons.reduce((maxIdx, lesson, index) => {
            if (!completedLessonIds.has(lesson.id)) return maxIdx;
            return Math.max(maxIdx, index);
          }, -1);

          // New learner: always suggest the very first lesson.
          if (completedLessonIds.size === 0) {
            lastLessonId = orderedLessons[0]?.id ?? null;
            isFirstTime = true;
            setAllCompleted(false);
          } else if (orderedLessons.length > 0 && completedLessonIds.has(orderedLessons[orderedLessons.length - 1].id)) {
            // Reached the end — last lesson is completed
            lastLessonId = null;
            isFirstTime = false;
            setAllCompleted(true);
          } else if (highestCompletedIndex >= 0) {
            const nextLessonIndex = Math.min(highestCompletedIndex + 1, orderedLessons.length - 1);
            lastLessonId = orderedLessons[nextLessonIndex]?.id ?? null;
            isFirstTime = false;
            setAllCompleted(false);
          } else {
            // Progress rows can contain stale lesson IDs that are no longer in the current lesson list.
            lastLessonId = orderedLessons[0]?.id ?? null;
            isFirstTime = true;
            setAllCompleted(false);
          }
        }

        const newFlatData: FlatListItem[] = [{ type: 'header' }];
        let activeIdx: number | null = null;

        normalized.forEach((level) => {
          newFlatData.push({ type: 'level_header', level });
          level.sections.forEach((section) => {
            if (section.lessons.length === 0) return;
            newFlatData.push({ type: 'section_header', section, levelId: level.id });

            section.lessons.forEach((lesson, index) => {
              const isFirst = index === 0;
              const isLast = index === section.lessons.length - 1;
              const isSuggested = lesson.id === lastLessonId;

              newFlatData.push({
                type: 'lesson',
                lesson,
                isFirst,
                isLast,
                isSuggested,
                isFirstTime,
                sectionId: section.id
              });

              if (isSuggested) {
                activeIdx = newFlatData.length - 1;
              }
            });
          });
        });

        setFlatData(newFlatData);
        setActiveLessonIndex(activeIdx);
      }
    } finally {
      setLoading(false);
      isRefreshingRef.current = false;
    }
  }, [userId]);

  useEffect(() => {
    if (!userId) {
      setFlatData([{ type: 'header' }]);
      setLoading(false);
      setActiveLessonIndex(null);
      setAllCompleted(false);
      return;
    }

    void load(true);
  }, [load, userId]);

  useFocusEffect(
    useCallback(() => {
      if (!userId) return;
      void load(false);
    }, [load, userId])
  );

  useEffect(() => {
    if (!loading && activeLessonIndex !== null && flatListRef.current) {
      setTimeout(() => {
        flatListRef.current?.scrollToIndex({ 
          index: activeLessonIndex, 
          animated: true, 
          viewPosition: 0.3 // Scroll so it's comfortably near the top/middle
        });
      }, 600);
    }
  }, [loading, activeLessonIndex]);

  const renderItem = ({ item }: { item: FlatListItem }) => {
    if (item.type === 'header') {
      return (
        <View className="mb-6">
          {/* Lessons */}
          <Text className="heading-1 mb-2">Lessen</Text>
          <Text className="body-text">
            {/* Browse and study Indonesian language lessons organized by level and topic. */}
            Bekijk en bestudeer Indonesische taallessen, georganiseerd op niveau en onderwerp.
          </Text>
          {allCompleted && (
            <Text className="text-sm font-semibold text-primary mt-4">
              {/* You've reached the end — feel free to go back and revise. */}
              Je hebt het einde bereikt — ga gerust terug om te herhalen.
            </Text>
          )}
        </View>
      );
    }

    if (item.type === 'level_header') {
      const { level } = item;
      return (
        <View className="flex-row items-center justify-between mb-4 mt-8 px-2">
          <View>
            <Text className="text-sm font-bold text-primary uppercase tracking-widest mb-1">
              {/* Level */}
              Niveau {level.order_number}
            </Text>
            <Text className="text-3xl font-black text-text-primary">{level.name}</Text>
          </View>
          <TouchableOpacity
            className="bg-primary/10 rounded-full px-4 py-2 flex-row items-center"
            activeOpacity={0.8}
            onPress={() => router.push(`/words/level/${level.id}`)}
          >
            <IconSymbol name="text.book.closed.fill" size={16} color={primaryColor} />
            {/* All Words */}
            <Text className="text-primary font-bold ml-2">Alle woorden</Text>
          </TouchableOpacity>
        </View>
      );
    }

    if (item.type === 'section_header') {
      const { section } = item;
      return (
        <View className="flex-row items-center justify-between mb-3 mt-4 px-2">
          <Text className="text-sm font-bold text-text-primary uppercase tracking-widest">
            {section.name}
          </Text>
          <TouchableOpacity
            onPress={() => router.push(`/words/section/${section.id}`)}
            activeOpacity={0.7}
            className="flex-row items-center bg-primary/10 px-3 py-1.5 rounded-full"
          >
            <IconSymbol name="text.book.closed.fill" size={14} color={primaryColor} />
            {/* Words */}
            <Text className="text-primary text-xs font-bold ml-1.5">Woorden</Text>
          </TouchableOpacity>
        </View>
      );
    }

    if (item.type === 'lesson') {
      const { lesson, isFirst, isLast, isSuggested, isFirstTime } = item;
      
      // We manually handle the border radius and borders since they are flattened
      // But FlatList items are individual. So we draw the borders carefully.
      return (
        <View className="px-1">
          <View className={`bg-surface border-l border-r ${isSuggested ? 'bg-primary/5' : ''} ${isFirst ? 'border-t rounded-t-[28px]' : ''} ${!isLast ? 'border-b border-border/60' : 'border-b rounded-b-[28px] shadow-sm shadow-black/5'} border-border`}>
            <TouchableOpacity
              className="px-5 py-5 flex-row items-center"
              activeOpacity={0.7}
              onPress={() => {
                router.push(`/words/lesson/${lesson.id}`);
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
                      {/* Start Here / Current Lesson */}
                      {isFirstTime ? 'Start hier' : 'Huidige les'}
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
        </View>
      );
    }
    
    return null;
  };

  return (
    <SafeAreaView className="flex-1 bg-bg">
      {loading ? (
        <View className="flex-1 items-center justify-center">
          <ActivityIndicator size="large" />
        </View>
      ) : flatData.length <= 1 ? (
        <View className="flex-1 items-center justify-center px-4">
          <View className="card items-center py-10 w-full">
            {/* No lessons available yet. */}
            <Text className="text-text-muted text-base">Nog geen lessen beschikbaar.</Text>
          </View>
        </View>
      ) : (
        <FlatList
          ref={flatListRef}
          data={flatData}
          keyExtractor={(item, index) => {
            if (item.type === 'header') return 'header';
            if (item.type === 'level_header') return `level_${item.level.id}`;
            if (item.type === 'section_header') return `section_${item.section.id}`;
            return `lesson_${item.lesson.id}`;
          }}
          renderItem={renderItem}
          contentContainerClassName="px-4 py-6 pb-20"
          showsVerticalScrollIndicator={false}
          onScrollToIndexFailed={(info) => {
            // FlatList might fail if index is off-screen. Wait and retry.
            setTimeout(() => {
              flatListRef.current?.scrollToIndex({ index: info.index, animated: true, viewPosition: 0.3 });
            }, 500);
          }}
        />
      )}
    </SafeAreaView>
  );
}
