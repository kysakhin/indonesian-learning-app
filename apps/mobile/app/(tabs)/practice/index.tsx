import {
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  ActivityIndicator,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useCallback, useEffect, useRef, useState } from "react";
import { useFocusEffect, useRouter } from "expo-router";
import { supabase } from "@/lib/supabase";
import type { Level } from "@repo/shared";

import { useAuth } from "@/context/AuthContext";
import { IconSymbol } from "@/components/ui/icon-symbol";

export default function PracticeScreen() {
  const { session } = useAuth();
  const userId = session?.user?.id;
  const [levels, setLevels] = useState<Level[]>([]);
  const [lastLevelId, setLastLevelId] = useState<number | null>(null);
  const [isFirstTime, setIsFirstTime] = useState<boolean>(false);
  const [allCompleted, setAllCompleted] = useState(false);
  const [loading, setLoading] = useState(true);
  const router = useRouter();
  const isRefreshingRef = useRef(false);

  const fetchLevelsAndProgress = useCallback(async (showLoading = false) => {
    if (isRefreshingRef.current) return;
    isRefreshingRef.current = true;

    if (showLoading) {
      setLoading(true);
    }

    try {
      // Fetch levels with their full section → lesson hierarchy
      const { data: levelsRaw, error } = await supabase
        .from("levels")
        .select("*, sections(*, lessons(*))")
        .order("order_number");

      if (error) {
        console.error("Error fetching levels:", error);
      }

      // Normalize and sort nested data
      const levelsData: Level[] = (levelsRaw ?? []).map((l: any) => ({
        ...l,
        sections: undefined, // strip nested data from the Level objects
      }));
      setLevels(levelsData);

      // Build an ordered list of all lessons and a map from lesson id → level id
      const lessonToLevelId = new Map<number, number>();
      const orderedLessons: { id: number; levelId: number }[] = [];

      for (const l of levelsRaw ?? []) {
        const sections = (l.sections ?? [])
          .slice()
          .sort((a: any, b: any) => a.order_number - b.order_number);
        for (const s of sections) {
          const lessons = (s.lessons ?? [])
            .slice()
            .sort((a: any, b: any) => a.order_number - b.order_number);
          for (const lesson of lessons) {
            orderedLessons.push({ id: lesson.id, levelId: l.id });
            lessonToLevelId.set(lesson.id, l.id);
          }
        }
      }

      if (userId) {
        // Compute the suggested level from actual completion data
        const { data: completedRows } = await supabase
          .from("user_lesson_progress")
          .select("lesson_id")
          .eq("user_id", userId)
          .eq("status", "completed");

        const completedIds = new Set<number>(
          (completedRows ?? []).map((r: { lesson_id: number }) => r.lesson_id)
        );

        if (completedIds.size === 0) {
          setLastLevelId(levelsData[0]?.id ?? null);
          setIsFirstTime(true);
          setAllCompleted(false);
        } else if (orderedLessons.length > 0 && completedIds.has(orderedLessons[orderedLessons.length - 1].id)) {
          // Reached the end — last lesson is completed
          setLastLevelId(null);
          setIsFirstTime(false);
          setAllCompleted(true);
        } else {
          const highestCompletedIndex = orderedLessons.reduce(
            (maxIdx, lesson, index) =>
              completedIds.has(lesson.id) ? Math.max(maxIdx, index) : maxIdx,
            -1
          );

          const nextIndex = Math.min(highestCompletedIndex + 1, orderedLessons.length - 1);
          const nextLesson = orderedLessons[nextIndex];
          setLastLevelId(nextLesson?.levelId ?? levelsData[0]?.id ?? null);
          setIsFirstTime(false);
          setAllCompleted(false);
        }
      } else {
        setLastLevelId(levelsData?.[0]?.id ?? null);
        setIsFirstTime(Boolean(levelsData?.length));
      }
    } finally {
      setLoading(false);
      isRefreshingRef.current = false;
    }
  }, [userId]);

  useEffect(() => {
    if (!userId) {
      setLoading(false);
      setLastLevelId(null);
      setLevels([]);
      setIsFirstTime(false);
      setAllCompleted(false);
      return;
    }

    void fetchLevelsAndProgress(true);
  }, [fetchLevelsAndProgress, userId]);

  useFocusEffect(
    useCallback(() => {
      if (!userId) return;
      void fetchLevelsAndProgress(false);
    }, [fetchLevelsAndProgress, userId])
  );

  return (
    <SafeAreaView className="flex-1 bg-bg">
      <ScrollView className="flex-1" contentContainerClassName="px-4 py-6">
        {/* Quiz */}
        <Text className="heading-1 mb-2">Quiz</Text>
        <Text className={`body-text ${allCompleted ? 'mb-3' : 'mb-6'}`}>
          {/* Choose a level to practice your Indonesian skills. */}
          Kies een niveau om je Indonesische vaardigheden te oefenen.
        </Text>

        {allCompleted && (
          <Text className="text-sm font-semibold text-primary mb-5">
            {/* You've reached the end — feel free to go back and practise. */}
            Je hebt het einde bereikt — ga gerust terug om te oefenen.
          </Text>
        )}

        {loading ? (
          <ActivityIndicator className="mt-10" size="large" />
        ) : levels.length === 0 ? (
          <View className="card items-center py-10">
            <Text className="text-text-muted text-base">
              {/* No levels available yet. */}
              Nog geen niveaus beschikbaar.
            </Text>
          </View>
        ) : (
          levels.map((level) => {
            const isSuggested = level.id === lastLevelId;

            return (
              <TouchableOpacity
                key={level.id}
                className={`bg-surface border ${isSuggested ? 'border-primary shadow-sm shadow-primary/20' : 'border-border shadow-sm shadow-black/5'} rounded-3xl p-6 mb-4 flex-row items-center justify-between`}
                activeOpacity={0.8}
                onPress={() => router.push(`/practice/${level.id}`)}
              >
                <View className="flex-1">
                  {isSuggested && (
                    <View className="flex-row items-center mb-2 self-start">
                      <View className="bg-primary/10 border border-primary/20 rounded-full px-2.5 py-1 flex-row items-center">
                        <IconSymbol name="star.fill" size={10} color="#0D9488" />
                        <Text className="text-primary text-[10px] font-bold uppercase tracking-widest ml-1">
                          {/* Start Here / Continue Here */}
                          {isFirstTime ? 'Start hier' : 'Ga hier verder'}
                        </Text>
                      </View>
                    </View>
                  )}
                  <Text className="text-xs font-bold text-text-muted uppercase tracking-widest mb-1">
                    {/* Level */}
                    Niveau {level.order_number}
                  </Text>
                  <Text className="text-2xl font-black text-text-primary">
                    {level.name}
                  </Text>
                </View>
                <View className="ml-4">
                  <View className="bg-bg h-12 w-12 rounded-full items-center justify-center">
                    <IconSymbol name="chevron.right" size={24} color="#9CA3AF" />
                  </View>
                </View>
              </TouchableOpacity>
            );
          })
        )}
      </ScrollView>
    </SafeAreaView>
  );
}
