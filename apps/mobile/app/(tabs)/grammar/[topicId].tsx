import { View, Text, TouchableOpacity, ActivityIndicator, useWindowDimensions, Animated } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useEffect, useState, useRef, useCallback } from "react";
import { useLocalSearchParams, useRouter, Stack, useFocusEffect } from "expo-router";
import RenderHtml from "react-native-render-html";
import { supabase } from "@/lib/supabase";
import { IconSymbol } from "@/components/ui/icon-symbol";
import { useColorScheme } from "@/hooks/use-color-scheme";
import type { GrammarTopic } from "@repo/shared";
import { useAuth } from "@/context/AuthContext";

export default function GrammarTopicScreen() {
  const { topicId } = useLocalSearchParams<{ topicId: string }>();
  const id = Number(topicId);
  const router = useRouter();
  const colorScheme = useColorScheme() ?? "light";
  const mutedColor = colorScheme === "dark" ? "#6B7280" : "#9CA3AF";
  const { width } = useWindowDimensions();

  const [loading, setLoading] = useState(true);
  const [topic, setTopic] = useState<GrammarTopic | null>(null);
  const [questionCount, setQuestionCount] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [hasStarted, setHasStarted] = useState<boolean>(false);

  const { session } = useAuth();
  const userId = session?.user?.id;

  // Scroll logic for floating CTA button
  const [bottomButtonY, setBottomButtonY] = useState(0);
  const [viewportHeight, setViewportHeight] = useState(0);
  const scrollViewRef = useRef<any>(null);
  const scrollY = useRef(new Animated.Value(0)).current;

  // We only show the floating button if the content is tall enough to push the real CTA off-screen
  const isContentScrollable = bottomButtonY > 0 && viewportHeight > 0 && bottomButtonY > viewportHeight - 50;

  const floatingOpacity = scrollY.interpolate({
    inputRange: [
      -100,
      0,
      Math.max(0, bottomButtonY - viewportHeight - 20),
      Math.max(0, bottomButtonY - viewportHeight + 10)
    ],
    outputRange: [1, 1, 1, 0],
    extrapolate: "clamp",
  });

  const floatingTranslateY = scrollY.interpolate({
    inputRange: [
      Math.max(0, bottomButtonY - viewportHeight - 20),
      Math.max(0, bottomButtonY - viewportHeight + 10)
    ],
    outputRange: [0, 20],
    extrapolate: "clamp",
  });

  const loadProgress = useCallback(async () => {
    if (!userId || !Number.isFinite(id)) return;
    const { data: progressData } = await supabase
      .from("user_grammar_progress")
      .select("status")
      .eq("grammar_topic_id", id)
      .eq("user_id", userId)
      .single();
    setHasStarted(!!progressData && progressData.status !== "not_started");
  }, [id, userId]);

  useEffect(() => {
    if (!Number.isFinite(id)) return;
    let cancelled = false;

    const load = async () => {
      setLoading(true);
      setError(null);
      try {
        const { data: t, error: topicErr } = await supabase
          .from("grammar_topics")
          .select("*")
          .eq("id", id)
          .single();

        if (topicErr) throw topicErr;
        if (cancelled) return;
        setTopic(t as GrammarTopic);

        const { count } = await supabase
          .from("grammar_questions")
          .select("id", { count: "exact", head: true })
          .eq("grammar_topic_id", id);
        if (!cancelled) setQuestionCount(count ?? 0);

        if (userId) {
          const { data: progressData } = await supabase
            .from("user_grammar_progress")
            .select("status")
            .eq("grammar_topic_id", id)
            .eq("user_id", userId)
            .single();

          if (!cancelled && progressData && progressData.status !== "not_started") {
            setHasStarted(true);
          }
        }
      } catch {
        // Could not load this topic.
        if (!cancelled) setError("Kan dit onderwerp niet laden.");
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    void load();
    return () => { cancelled = true; };
  }, [id]);

  // Re-check progress whenever this screen regains focus (e.g. returning from a practice session)
  useFocusEffect(
    useCallback(() => {
      void loadProgress();
    }, [loadProgress])
  );

  // Tailwind-compatible HTML rendering styles
  const isDark = colorScheme === "dark";
  const htmlBaseStyle = {
    color: isDark ? "#F9FAFB" : "#111827",
    fontSize: 15,
    lineHeight: 24,
  };
  const tagsStyles: Record<string, object> = {
    h1: { fontSize: 22, fontWeight: "800", marginTop: 18, marginBottom: 8, color: isDark ? "#F3F4F6" : "#1F2937" },
    h2: { fontSize: 18, fontWeight: "700", marginTop: 16, marginBottom: 6, color: isDark ? "#F3F4F6" : "#1F2937" },
    h3: { fontSize: 16, fontWeight: "600", marginTop: 12, marginBottom: 4, color: isDark ? "#F3F4F6" : "#1F2937" },
    h4: { fontSize: 15, fontWeight: "600", marginTop: 10, marginBottom: 4, color: isDark ? "#F3F4F6" : "#1F2937" },
    p: { marginBottom: 8 },
    li: { marginBottom: 4 },
    blockquote: {
      borderLeftWidth: 3,
      borderLeftColor: "#0D9488",
      paddingLeft: 12,
      color: isDark ? "#9CA3AF" : "#6B7280",
      marginVertical: 8,
    },
    code: {
      backgroundColor: isDark ? "#1F2937" : "#F3F4F6",
      borderRadius: 4,
      paddingHorizontal: 4,
      fontSize: 13,
    },
    strong: { fontWeight: "700" },
    em: { fontStyle: "italic" },
  };

  if (loading) {
    return (
      <SafeAreaView className="flex-1 bg-bg items-center justify-center">
        <ActivityIndicator size="large" />
      </SafeAreaView>
    );
  }

  if (error || !topic) {
    return (
      <SafeAreaView className="flex-1 bg-bg items-center justify-center px-6">
        {/* Topic not found. */}
        <Text className="text-text-primary font-semibold mb-4">{error ?? "Onderwerp niet gevonden."}</Text>
        <TouchableOpacity className="bg-primary rounded-xl px-5 py-3" onPress={() => router.back()}>
          {/* Go Back */}
          <Text className="text-white font-bold">Ga terug</Text>
        </TouchableOpacity>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView className="flex-1 bg-bg">
      <Stack.Screen options={{ headerShown: false }} />

      {/* Back nav */}
      <View className="px-4 pt-2 pb-1 flex-row items-center">
        <TouchableOpacity onPress={() => router.back()} className="flex-row items-center" activeOpacity={0.7}>
          <IconSymbol name="chevron.left" size={18} color={mutedColor} />
          {/* Grammar */}
          <Text className="text-text-muted text-sm ml-1">Grammatica</Text>
        </TouchableOpacity>
      </View>

      <Animated.ScrollView
        ref={scrollViewRef}
        className="flex-1" 
        contentContainerClassName="px-4 pb-10"
        onLayout={(event) => {
          const height = event.nativeEvent.layout.height;
          setViewportHeight(height);
        }}
        onScroll={Animated.event(
          [{ nativeEvent: { contentOffset: { y: scrollY } } }],
          { useNativeDriver: true }
        )}
        scrollEventThrottle={16}
      >
        {/* Header */}
        <Text className="text-xs font-semibold text-primary uppercase tracking-wider mb-1 mt-2">
          {/* Grammar Topic */}
          Grammatica-onderwerp
        </Text>
        <Text className="text-2xl font-bold text-text-primary mb-4">{topic.name}</Text>

        {/* Explanation */}
        {topic.explanation_html ? (
          <View className="bg-surface border border-border rounded-2xl p-4 mb-6">
            <RenderHtml
              contentWidth={width - 64}
              source={{ html: topic.explanation_html }}
              baseStyle={htmlBaseStyle}
              tagsStyles={tagsStyles}
            />
          </View>
        ) : (
          <View className="bg-surface border border-border rounded-2xl p-4 mb-6 items-center">
            {/* No explanation written yet. */}
            <Text className="text-text-muted text-sm">Nog geen uitleg geschreven.</Text>
          </View>
        )}

        {/* Start Practice CTA */}
        {questionCount > 0 ? (
          <TouchableOpacity
            onLayout={(e) => {
              const y = e.nativeEvent.layout.y;
              setBottomButtonY(y);
            }}
            className="bg-primary rounded-[20px] py-4 items-center mb-4 shadow-sm shadow-black/5"
            activeOpacity={0.8}
            onPress={() => router.push(`/(tabs)/grammar/practice/${id}` as any)}
          >
            <Text className="text-white font-bold text-base">
              {/* Start Quiz / Continue Quiz / questions */}
              {hasStarted ? 'Verdergaan' : 'Start Quiz'} · {questionCount} vraag{questionCount !== 1 ? "en" : ""}
            </Text>
          </TouchableOpacity>
        ) : (
          <View className="bg-surface border border-border rounded-2xl py-4 items-center mb-4">
            {/* No practice questions yet. */}
            <Text className="text-text-muted">Nog geen oefenvragen.</Text>
          </View>
        )}
      </Animated.ScrollView>

      {/* Floating Start Practice Button */}
      {isContentScrollable && questionCount > 0 && (
        <Animated.View 
          className="absolute bottom-6 left-4 right-4 z-50 pointer-events-box-none"
          style={{ 
            opacity: floatingOpacity,
            transform: [{ translateY: floatingTranslateY }]
          }}
        >
          <TouchableOpacity
            className="bg-primary rounded-[20px] py-4 items-center shadow-lg"
            activeOpacity={0.9}
            style={{ shadowColor: "#000", shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.3, shadowRadius: 8, elevation: 5 }}
            onPress={() => router.push(`/(tabs)/grammar/practice/${id}` as any)}
          >
            <Text className="text-white font-bold text-base">
              {/* Start Quiz / Continue Quiz / questions */}
              {hasStarted ? 'Verdergaan' : 'Start Quiz'} · {questionCount} vraag{questionCount !== 1 ? "en" : ""}
            </Text>
          </TouchableOpacity>
        </Animated.View>
      )}
    </SafeAreaView>
  );
}
