import { View, Text, TouchableOpacity, ScrollView, ActivityIndicator } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useCallback, useEffect, useRef, useState } from "react";
import { useFocusEffect, useRouter } from "expo-router";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/context/AuthContext";
import { IconSymbol } from "@/components/ui/icon-symbol";
import { useColorScheme } from "@/hooks/use-color-scheme";
import type { GrammarTopic, UserGrammarProgress } from "@repo/shared";

interface TopicWithProgress extends GrammarTopic {
  progress: UserGrammarProgress | null;
  questionCount: number;
}

export default function GrammarScreen() {
  const router = useRouter();
  const { session } = useAuth();
  const userId = session?.user?.id;
  const colorScheme = useColorScheme() ?? "light";
  const mutedColor = colorScheme === "dark" ? "#6B7280" : "#9CA3AF";
  const primaryColor = colorScheme === "dark" ? "#2DD4BF" : "#0D9488";

  const [loading, setLoading] = useState(true);
  const [topics, setTopics] = useState<TopicWithProgress[]>([]);
  const [lastGrammarTopicId, setLastGrammarTopicId] = useState<number | null>(null);
  const [isFirstTime, setIsFirstTime] = useState<boolean>(false);
  const [allCompleted, setAllCompleted] = useState(false);
  const isRefreshingRef = useRef(false);

  const load = useCallback(async (showLoading = false) => {
    if (isRefreshingRef.current) return;
    isRefreshingRef.current = true;

    if (showLoading) {
      setLoading(true);
    }

    try {
      // Fetch topics
      const { data: topicsData, error: topicsError } = await supabase
        .from("grammar_topics")
        .select("*")
        .order("order_number");
      if (topicsError) return;

      // Fetch question counts per topic
      const topicIds = (topicsData ?? []).map((t: GrammarTopic) => t.id);
      const { data: qCounts } = await supabase
        .from("grammar_questions")
        .select("grammar_topic_id")
        .in("grammar_topic_id", topicIds);

      const countMap = new Map<number, number>();
      for (const q of qCounts ?? []) {
        countMap.set(q.grammar_topic_id, (countMap.get(q.grammar_topic_id) ?? 0) + 1);
      }

      // Fetch user progress
      let progressMap = new Map<number, UserGrammarProgress>();
      if (userId) {
        const { data: progressData } = await supabase
          .from("user_grammar_progress")
          .select("*")
          .eq("user_id", userId);
        for (const p of progressData ?? []) {
          progressMap.set(p.grammar_topic_id, p as UserGrammarProgress);
        }

        // Fetch last_grammar_topic_id
        const { data: userData } = await supabase
          .from("users")
          .select("last_grammar_topic_id")
          .eq("id", userId)
          .single();

        const orderedTopics = topicsData ?? [];
        const completedTopicIds = new Set<number>(
          [...progressMap.values()]
            .filter((progress) => progress.status === "completed")
            .map((progress) => progress.grammar_topic_id)
        );

        const firstIncomplete = orderedTopics.find((topic) => !completedTopicIds.has(topic.id));

        if (completedTopicIds.size === 0) {
          setLastGrammarTopicId(orderedTopics[0]?.id ?? null);
          setIsFirstTime(Boolean(orderedTopics[0]));
          setAllCompleted(false);
        } else if (orderedTopics.length > 0 && completedTopicIds.has(orderedTopics[orderedTopics.length - 1].id)) {
          // Reached the end — last topic is completed
          setLastGrammarTopicId(null);
          setIsFirstTime(false);
          setAllCompleted(true);
        } else if (firstIncomplete) {
          const savedPointer = userData?.last_grammar_topic_id;
          const savedPointerIsValid =
            typeof savedPointer === "number" &&
            orderedTopics.some((topic) => topic.id === savedPointer) &&
            !completedTopicIds.has(savedPointer);

          setLastGrammarTopicId(savedPointerIsValid ? savedPointer : firstIncomplete.id);
          setIsFirstTime(false);
          setAllCompleted(false);
        } else {
          setLastGrammarTopicId(null);
          setIsFirstTime(false);
          setAllCompleted(false);
        }
      } else if (topicsData && topicsData.length > 0) {
        setLastGrammarTopicId(topicsData[0].id);
        setIsFirstTime(true);
        setAllCompleted(false);
      } else {
        setLastGrammarTopicId(null);
        setIsFirstTime(false);
        setAllCompleted(false);
      }

      setTopics(
        (topicsData ?? []).map((t: GrammarTopic) => ({
          ...t,
          progress: progressMap.get(t.id) ?? null,
          questionCount: countMap.get(t.id) ?? 0,
        }))
      );
    } finally {
      setLoading(false);
      isRefreshingRef.current = false;
    }
  }, [userId]);

  useEffect(() => {
    if (!userId) {
      setLoading(false);
      setTopics([]);
      setLastGrammarTopicId(null);
      setIsFirstTime(false);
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

  const getStatusLabel = (topic: TopicWithProgress) => {
    if (!topic.progress || topic.progress.status === "not_started") return null;
    if (topic.progress.status === "completed") return "✓ Voltooid"; // ✓ Completed
    return "Bezig"; // In progress
  };

  const getStatusColor = (topic: TopicWithProgress) => {
    if (topic.progress?.status === "completed") return "#10B981";
    if (topic.progress?.status === "in_progress") return primaryColor;
    return mutedColor;
  };

  return (
    <SafeAreaView className="flex-1 bg-bg">
      <ScrollView className="flex-1" contentContainerClassName="px-4 py-6">
        {/* Grammar */}
        <Text className="heading-1 mb-2">Grammatica</Text>
        <Text className={`body-text ${allCompleted ? 'mb-3' : 'mb-6'}`}>
          {/* Learn Indonesian grammar rules and practise with exercises. */}
          Leer Indonesische grammaticaregels en oefen met opdrachten.
        </Text>

        {allCompleted && (
          <Text className="text-sm font-semibold text-primary mb-5">
            {/* You've reached the end — feel free to go back and revise. */}
            Je hebt het einde bereikt — ga gerust terug om te herhalen.
          </Text>
        )}

        {loading ? (
          <ActivityIndicator className="mt-10" size="large" />
        ) : topics.length === 0 ? (
          <View className="card items-center py-10">
            {/* No grammar topics yet. */}
            <Text className="text-text-muted text-base">Nog geen grammatica-onderwerpen.</Text>
          </View>
        ) : (
          topics.map((topic) => {
            const isSuggested = topic.id === lastGrammarTopicId;
            const statusLabel = getStatusLabel(topic);

            return (
              <TouchableOpacity
                key={topic.id}
                className={`bg-surface border ${isSuggested ? 'border-primary shadow-sm shadow-primary/20' : 'border-border shadow-sm shadow-black/5'} rounded-[24px] p-5 mb-3`}
                activeOpacity={0.8}
                // @ts-ignore expo-router typed routes
                onPress={() => router.push(`/(tabs)/grammar/${topic.id}`)}
              >
                <View className="flex-row items-center justify-between gap-3">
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
                    <Text className="text-lg font-bold text-text-primary">{topic.name}</Text>
                    {topic.questionCount > 0 && (
                      <Text className="text-xs text-text-muted mt-0.5">
                        {/* questions */}
                        {topic.questionCount} vraag{topic.questionCount !== 1 ? "en" : ""}
                        {topic.progress?.xp_earned
                          ? ` · ${topic.progress.xp_earned} XP verdiend` // XP earned
                          : ""}
                      </Text>
                    )}
                  </View>

                  <View className="flex-row items-center gap-2">
                    {statusLabel && (
                      <Text style={{ color: getStatusColor(topic), fontSize: 11, fontWeight: "600" }}>
                        {statusLabel}
                      </Text>
                    )}
                    <IconSymbol name="chevron.right" size={14} color={mutedColor} />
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
