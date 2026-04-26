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
      const { data: levelsData, error } = await supabase
        .from("levels")
        .select("*")
        .order("order_number");

      if (error) {
        console.error("Error fetching levels:", error);
      } else {
        setLevels(levelsData ?? []);
      }

      if (userId) {
        const { data: userData } = await supabase
          .from("users")
          .select("last_lesson_id")
          .eq("id", userId)
          .single();

        if (userData?.last_lesson_id) {
          const { data: lessonData } = await supabase
            .from("lessons")
            .select("section_id")
            .eq("id", userData.last_lesson_id)
            .single();

          if (lessonData?.section_id) {
            const { data: sectionData } = await supabase
              .from("sections")
              .select("level_id")
              .eq("id", lessonData.section_id)
              .single();

            if (sectionData?.level_id) {
              setLastLevelId(sectionData.level_id);
              setIsFirstTime(false);
            }
          }
        } else if (levelsData && levelsData.length > 0) {
          // If no last lesson, default to first level
          setLastLevelId(levelsData[0].id);
          setIsFirstTime(true);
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
        <Text className="heading-1 mb-2">Quiz</Text>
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
                          {isFirstTime ? 'Start Here' : 'Continue Here'}
                        </Text>
                      </View>
                    </View>
                  )}
                  <Text className="text-xs font-bold text-text-muted uppercase tracking-widest mb-1">
                    Level {level.order_number}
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
