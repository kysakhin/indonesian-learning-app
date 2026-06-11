import { View, Text, ActivityIndicator, TouchableOpacity, Alert } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useState, useEffect, useRef } from "react";
import { useLocalSearchParams, useRouter, Stack } from "expo-router";
import { supabase } from "@/lib/supabase";
import { IconSymbol } from "@/components/ui/icon-symbol";
import { useColorScheme } from "@/hooks/use-color-scheme";
import { useAuth } from "@/context/AuthContext";
import type { GrammarQuestionWithData } from "@repo/shared";
import { cleanupAudioCache, configureAudioUrls } from "@/lib/audio";
import { recordWeeklyLeaderboardScore, updateUserActivity } from "@/lib/progress";

// Reuse the same question UI components as lessons
import { McqQuestion } from "@/components/practice/McqQuestion";
import { FillInBlankQuestion } from "@/components/practice/FillInBlankQuestion";
import { ConstructSentenceQuestion } from "@/components/practice/ConstructSentenceQuestion";
import { TypingQuestion } from "@/components/practice/TypingQuestion";
import { MatchPairsQuestion } from "@/components/practice/MatchPairsQuestion";
import { EncouragementOverlay } from "@/components/practice/EncouragementOverlay";

export default function GrammarPracticeSession() {
  const { topicId } = useLocalSearchParams<{ topicId: string }>();
  const id = Number(topicId);
  const router = useRouter();
  const colorScheme = useColorScheme() ?? "light";
  const { session } = useAuth();
  const userId = session?.user?.id;
  const mutedColor = colorScheme === "dark" ? "#6B7280" : "#9CA3AF";

  const [loading, setLoading] = useState(true);
  const [questions, setQuestions] = useState<GrammarQuestionWithData[]>([]);
  const [currentIdx, setCurrentIdx] = useState(0);
  const [xp, setXp] = useState(0);
  const [streak, setStreak] = useState(0);
  const [correctCount, setCorrectCount] = useState(0);
  const [isFinished, setIsFinished] = useState(false);
  const [saving, setSaving] = useState(false);
  const [topicName, setTopicName] = useState("");
  const [showEncouragement, setShowEncouragement] = useState(false);

  // Refs to avoid stale-state reads in finishSession (React batches setState)
  const xpRef = useRef(0);
  const streakRef = useRef(0);
  const correctCountRef = useRef(0);

  useEffect(() => {
    if (!id) return;

    setQuestions([]);
    setCurrentIdx(0);
    setXp(0);
    xpRef.current = 0;
    setStreak(0);
    streakRef.current = 0;
    setCorrectCount(0);
    correctCountRef.current = 0;
    setIsFinished(false);
    setSaving(false);
    setShowEncouragement(false);

    const fetch = async () => {
      setLoading(true);

      // Fetch topic name
      const { data: topicData } = await supabase
        .from("grammar_topics")
        .select("name")
        .eq("id", id)
        .single();
      // Grammar Practice
      setTopicName(topicData?.name ?? "Grammatica-oefening");

      // Fetch grammar questions with all satellite data
      const { data, error } = await supabase
        .from("grammar_questions")
        .select(`
          *,
          mcq_options(*),
          fill_in_blank_data(*),
          construct_sentence_word_bank(*),
          typing_data(*),
          match_pairs_data(*)
        `)
        .eq("grammar_topic_id", id)
        .order("order_number");

      if (error) {
        console.error("Error fetching grammar questions:", error);
        // Could not load grammar questions
        Alert.alert("Fout", "Kan grammaticavragen niet laden");
      } else if (data) {
        // Normalise one-to-one relations (Supabase returns arrays for them)
        const normalised: GrammarQuestionWithData[] = data.map((q: any) => {
          const base = { ...q };
          if (q.question_type === "fill_in_blank" && Array.isArray(q.fill_in_blank_data)) {
            base.fill_in_blank_data = q.fill_in_blank_data[0];
          }
          if (q.question_type === "typing" && Array.isArray(q.typing_data)) {
            base.typing_data = q.typing_data[0];
          }
          return base as GrammarQuestionWithData;
        });
        setQuestions(normalised);
      }
      setLoading(false);
    };

    void fetch();
    void configureAudioUrls();
    return () => { void cleanupAudioCache(); };
  }, [id]);

  const handleCorrectAnswer = () => {
    xpRef.current += 10;
    correctCountRef.current += 1;
    setXp(xpRef.current);
    setCorrectCount(correctCountRef.current);
  };

  const getTriggerPoints = (lessonLength: number) => {
    if (lessonLength <= 7) {
      return [3];
    }
    const percentages = [0.35, 0.6, 0.85];

    const dynamic = percentages.map(p => Math.round(lessonLength * p));
    return [...new Set([...dynamic])].sort((a, b) => a - b);
  };

  const triggerPoints = getTriggerPoints(questions.length);

  const handleFirstAnswer = (isCorrect: boolean) => {
    if (isCorrect) {
      streakRef.current += 1;
      if (triggerPoints.includes(streakRef.current)) {
        setShowEncouragement(true);
      }
    } else {
      streakRef.current = 0;
    }
    setStreak(streakRef.current);
  };

  const nextQuestion = () => {
    if (currentIdx < questions.length - 1) {
      setCurrentIdx((prev) => prev + 1);
    } else {
      setIsFinished(true);
      void finishSession();
      setCurrentIdx(0);
    }
  };

  const getNextGrammarTopicId = async (currentTopicId: number) => {
    const { data, error } = await supabase
      .from("grammar_topics")
      .select("id")
      .order("order_number");

    if (error || !data || data.length === 0) {
      return currentTopicId;
    }

    const orderedTopicIds = data.map((topic) => topic.id);
    const currentIdx = orderedTopicIds.indexOf(currentTopicId);

    if (currentIdx < 0) {
      return orderedTopicIds[0];
    }

    return orderedTopicIds[Math.min(currentIdx + 1, orderedTopicIds.length - 1)];
  };

  const finishSession = async () => {
    if (!userId) {
      // Session error. Please log in again
      alert("Sessiefout. Log opnieuw in");
      return;
    }

    setSaving(true);
    try {
      // Check completion threshold: ≥25% correct
      const threshold = Math.ceil(questions.length * 0.25);
      const finalCorrect = correctCountRef.current;
      const finalXpEarned = xpRef.current;
      const status = finalCorrect >= threshold ? "completed" : "in_progress";

      // Upsert user_grammar_progress, keep highest XP
      const { data: existing, error: existingError } = await supabase
        .from("user_grammar_progress")
        .select("xp_earned")
        .eq("user_id", userId)
        .eq("grammar_topic_id", id)
        .single();

      const finalXp = Math.max(finalXpEarned, existing?.xp_earned ?? 0);

      const { error: upsertError } = await supabase.from("user_grammar_progress").upsert({
        user_id: userId,
        grammar_topic_id: id,
        status,
        xp_earned: finalXp,
        completed_at: status === "completed" ? new Date().toISOString() : null,
      });

      if ((existingError && existingError.code !== "PGRST116") || upsertError) {
        // Error saving progress
        alert("Fout bij opslaan van voortgang");
        return;
      }

      const nextGrammarTopicId = await getNextGrammarTopicId(id);

      await updateUserActivity({
        userId,
        xpEarned: finalXpEarned,
        lastGrammarTopicId: nextGrammarTopicId,
      });

      try {
        await recordWeeklyLeaderboardScore({
          activityType: "grammar",
          activityId: id,
          xpEarned: finalXpEarned,
        });
      } catch (leaderboardError) {
        console.error("Error recording weekly leaderboard score:", leaderboardError);
      }

      setIsFinished(true);
    } catch (e) {
      console.error("Error saving grammar progress:", e);
    } finally {
      setSaving(false);
    }
  };

  const renderQuestion = () => {
    const question = questions[currentIdx];
    if (!question) return null;

    const onContinue = () => {
      handleCorrectAnswer();
      nextQuestion();
    };

    switch (question.question_type) {
      case "mcq":
        return <McqQuestion key={question.id} question={question as any} onContinue={onContinue} streak={streak} onFirstAnswer={handleFirstAnswer} disabled={saving} />;
      case "fill_in_blank":
        return <FillInBlankQuestion key={question.id} question={question as any} onContinue={onContinue} streak={streak} onFirstAnswer={handleFirstAnswer} disabled={saving} />;
      case "construct_sentence":
        return <ConstructSentenceQuestion key={question.id} question={question as any} onContinue={onContinue} streak={streak} onFirstAnswer={handleFirstAnswer} disabled={saving} />;
      case "typing":
        return <TypingQuestion key={question.id} question={question as any} onContinue={onContinue} streak={streak} onFirstAnswer={handleFirstAnswer} disabled={saving} />;
      case "match_pairs":
        return <MatchPairsQuestion key={question.id} question={question as any} onContinue={onContinue} streak={streak} onFirstAnswer={handleFirstAnswer} disabled={saving} />;
      default:
        return (
          <View className="flex-1 mt-4">
            {/* Unsupported Question Type */}
            <Text className="text-text-primary text-xl font-bold mb-4">Niet-ondersteund vraagtype</Text>
            <TouchableOpacity className="bg-primary rounded-xl py-4 items-center mt-auto mb-6" onPress={onContinue}>
              {/* Skip / Next */}
              <Text className="text-white font-bold text-base">Overslaan / Volgende</Text>
            </TouchableOpacity>
          </View>
        );
    }
  };

  if (loading) {
    return (
      <SafeAreaView className="flex-1 bg-bg items-center justify-center">
        <ActivityIndicator size="large" />
      </SafeAreaView>
    );
  }

  if (questions.length === 0) {
    return (
      <SafeAreaView className="flex-1 bg-bg items-center justify-center p-6">
        {/* No questions found for this topic. */}
        <Text className="text-text-primary text-center mb-4">Geen vragen gevonden voor dit onderwerp.</Text>
        <TouchableOpacity className="bg-primary rounded-xl py-3 px-6" onPress={() => router.back()}>
          {/* Go Back */}
          <Text className="text-white font-bold">Ga terug</Text>
        </TouchableOpacity>
      </SafeAreaView>
    );
  }

  if (isFinished) {
    return (
      <SafeAreaView className="flex-1 bg-bg p-6 items-center justify-center">
        <View className="mb-8 items-center">
          <IconSymbol name="checkmark.seal.fill" size={80} color="#10B981" />
          {/* Complete! */}
          <Text className="heading-1 mt-4 text-center">{topicName} Voltooid!</Text>
          {/* You earned {xp} XP */}
          <Text className="text-text-muted mt-2 text-center text-lg">Je hebt {xp} XP verdiend</Text>
          {/* {correctCount} / {questions.length} correct */}
          <Text className="text-text-muted mt-1 text-center text-sm">
            {correctCount} / {questions.length} goed
          </Text>
        </View>

        {saving ? (
          <ActivityIndicator size="large" />
        ) : (
          <TouchableOpacity
            className="bg-primary rounded-xl w-full py-4 items-center"
            onPress={() => {
              setIsFinished(false);
              // Reset all state for a fresh start if user returns to this topic, but keep them on the same topic for now (instead of auto-advancing to next topic) since they might want to review the questions again
              setCurrentIdx(0);
              setXp(0);
              xpRef.current = 0;
              setStreak(0);
              streakRef.current = 0;
              setCorrectCount(0);
              correctCountRef.current = 0;
              router.back();
            }}
          >
            {/* Continue */}
            <Text className="text-white font-bold text-lg">Verdergaan</Text>
          </TouchableOpacity>
        )}
      </SafeAreaView>
    );
  }

  const progressPercent = questions.length > 0 ? (currentIdx / questions.length) * 100 : 0;

  return (
    <SafeAreaView className="flex-1 bg-bg">
      <Stack.Screen options={{ headerShown: false }} />

      {/* Progress bar row */}
      <View className="px-4 py-2 flex-row items-center">
        <TouchableOpacity onPress={() => router.back()} className="mr-4">
          <IconSymbol name="chevron.left" size={24} color={mutedColor} />
        </TouchableOpacity>
        <View className="flex-1 h-3 bg-surface border border-border rounded-full overflow-hidden">
          <View className="h-full bg-primary" style={{ width: `${progressPercent}%` }} />
        </View>
      </View>

      <View className="flex-1 px-4 mt-2">
        {renderQuestion()}
      </View>

      <EncouragementOverlay
        visible={showEncouragement}
        streak={streakRef.current}
        onFinish={() => setShowEncouragement(false)}
      />
    </SafeAreaView>
  );
}
