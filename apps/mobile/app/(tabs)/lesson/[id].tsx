import { View, Text, ActivityIndicator, TouchableOpacity, Alert } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useState, useEffect, useRef } from "react";
import { useLocalSearchParams, useRouter, Stack } from "expo-router";
import { supabase } from "@/lib/supabase";
import { IconSymbol } from "@/components/ui/icon-symbol";
import { useColorScheme } from "@/hooks/use-color-scheme";
import { useAuth } from "@/context/AuthContext";
import type { QuestionWithData } from "@repo/shared";
import { cleanupAudioCache, configureAudioUrls } from "@/lib/audio";
import { recordLessonAttempt, recordWeeklyLeaderboardScore, updateUserActivity } from "@/lib/progress";

import { McqQuestion } from "@/components/practice/McqQuestion";
import { FillInBlankQuestion } from "@/components/practice/FillInBlankQuestion";
import { ConstructSentenceQuestion } from "@/components/practice/ConstructSentenceQuestion";
import { TypingQuestion } from "@/components/practice/TypingQuestion";
import { MatchPairsQuestion } from "@/components/practice/MatchPairsQuestion";
import { EncouragementOverlay } from "@/components/practice/EncouragementOverlay";

export default function LessonPracticeSession() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const colorScheme = useColorScheme() ?? "light";
  const { session } = useAuth();
  const userId = session?.user?.id;

  const mutedColor = colorScheme === "dark" ? "#6B7280" : "#9CA3AF";

  const [loading, setLoading] = useState(true);
  const [questions, setQuestions] = useState<QuestionWithData[]>([]);
  const [currentIdx, setCurrentIdx] = useState(0);
  const [xp, setXp] = useState(0);
  const [streak, setStreak] = useState(0);
  const [isFinished, setIsFinished] = useState(false);
  const [saving, setSaving] = useState(false);
  const [showEncouragement, setShowEncouragement] = useState(false);

  // Ref to avoid stale-state reads in finishLesson (React batches setState)
  const xpRef = useRef(0);
  const streakRef = useRef(0);

  useEffect(() => {
    if (!id) return;

    // When navigating to another lesson ID, reset session state so
    // completion/progress from the previous lesson does not leak.
    setQuestions([]);
    setCurrentIdx(0);
    setXp(0);
    xpRef.current = 0;
    setStreak(0);
    streakRef.current = 0;
    setIsFinished(false);
    setSaving(false);
    setShowEncouragement(false);

    const fetchQuestions = async () => {
      setLoading(true);
      // Fetch questions with all possible data relationships
      const { data, error } = await supabase
        .from("questions")
        .select(`
          *,
          mcq_options(*),
          fill_in_blank_data(*),
          construct_sentence_word_bank(*),
          typing_data(*),
          match_pairs_data(*)
        `)
        .eq("lesson_id", Number(id))
        .order("order_number");

      if (error) {
        console.error("Error fetching questions:", error);
        // Could not load lesson questions
        Alert.alert("Fout", "Kan lesvragen niet laden");
      } else if (data) {
        // Data casting can be tricky here, since Supabase returns arrays for one-to-one sometimes
        // But the shared types expect objects for one-to-one (fill_in_blank_data, typing_data). 
        // We'll normalize the data format
        const normalized: QuestionWithData[] = data.map((q: any) => {
          const base = { ...q };
          if (q.question_type === 'fill_in_blank') {
            if (Array.isArray(q.fill_in_blank_data)) {
              if (q.fill_in_blank_data.length > 1) {
                console.warn("Multiple fill_in_blank_data rows for question", q.id);
              }
              base.fill_in_blank_data = q.fill_in_blank_data[0] ?? null;
            }
          }
          if (q.question_type === 'typing') {
            if (Array.isArray(q.typing_data)) {
              if (q.typing_data.length > 1) {
                console.warn("Multiple typing_data rows for question", q.id);
              }
              base.typing_data = q.typing_data[0] ?? null;
            }
          }
          // Also handle other one-to-one if needed, but in schema mostly others are one-to-many
          return base as QuestionWithData;
        });

        setQuestions(normalized);
      }
      setLoading(false);
    };

    fetchQuestions();

    // Configure audio behavior once for this session.
    // (Short clips, Duolingo-like instant replays.)
    // We import from the shared audio helper so it stays consistent.
    void configureAudioUrls();

    return () => {
      void cleanupAudioCache();
    };
  }, [id]);

  const handleCorrectAnswer = () => {
    xpRef.current += 10;
    setXp(xpRef.current);
  };

  const getTriggerPoints = (lessonLength: number) => {
    if (lessonLength <= 7) {
      return [3];
    }
    const percentages = [0.35, 0.6, 0.85];

    const dynamic = percentages.map(p => Math.round(lessonLength * p));
    return [...new Set([...dynamic])].sort((a, b) => a - b);
  }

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

  const nextQuestion = async () => {
    if (currentIdx < questions.length - 1) {
      setCurrentIdx((prev) => prev + 1);
    } else {
      setIsFinished(true);
      await finishLesson();
      setCurrentIdx(0);
    }
  };

  const getNextLessonId = async (currentLessonId: number) => {
    const { data, error } = await supabase
      .from("levels")
      .select("*, sections(*, lessons(*))")
      .order("order_number");

    if (error || !data) {
      return currentLessonId;
    }

    const orderedLessonIds: number[] = [];
    for (const level of data) {
      const sortedSections = (level.sections ?? [])
        .slice()
        .sort((a: any, b: any) => a.order_number - b.order_number);

      for (const section of sortedSections) {
        const sortedLessons = (section.lessons ?? [])
          .slice()
          .sort((a: any, b: any) => a.order_number - b.order_number);

        for (const lesson of sortedLessons) {
          orderedLessonIds.push(lesson.id);
        }
      }
    }

    if (orderedLessonIds.length === 0) return currentLessonId;

    const currentIdx = orderedLessonIds.indexOf(currentLessonId);
    if (currentIdx < 0) return orderedLessonIds[0];

    return orderedLessonIds[Math.min(currentIdx + 1, orderedLessonIds.length - 1)];
  };

  const finishLesson = async () => {
    if (!userId) {
      // Session error. Please log in again
      alert("Sessiefout. Log opnieuw in");
      return;
    }

    setSaving(true);
    try {
      const currentLessonId = Number(id);

      // Upsert progress
      const { data: existingProgress, error: selectError } = await supabase
        .from("user_lesson_progress")
        .select("*")
        .eq("user_id", userId)
        .eq("lesson_id", currentLessonId)
        .single();

      if (selectError && selectError.code !== "PGRST116") {
        throw selectError;
      }

      const { error: upsertError } = await supabase
        .from("user_lesson_progress")
        .upsert({
          user_id: userId,
          lesson_id: currentLessonId,
          status: "completed",
          xp_earned: Math.max(xpRef.current, existingProgress?.xp_earned || 0), // keep highest score
          completed_at: new Date().toISOString(),
        });

      if (upsertError) {
        // Error saving progress
        alert("Fout bij opslaan van voortgang");
        return;
      }

      const nextLessonId = await getNextLessonId(currentLessonId);

      await updateUserActivity({
        userId,
        xpEarned: xpRef.current,
        lastLessonId: nextLessonId,
      });

      try {
        await recordLessonAttempt({
          lessonId: currentLessonId,
          xpEarned: xpRef.current,
        });
      } catch (attemptError) {
        console.error("Error recording lesson attempt:", attemptError);
      }

      try {
        await recordWeeklyLeaderboardScore({
          activityType: "lesson",
          activityId: currentLessonId,
          xpEarned: xpRef.current,
        });
      } catch (leaderboardError) {
        console.error("Error recording weekly leaderboard score:", leaderboardError);
      }

      setIsFinished(true);
    } catch (e) {
      console.error("Error saving progress:", e);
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
            <TouchableOpacity
              className="bg-primary rounded-xl py-4 items-center mt-auto mb-6"
              onPress={onContinue}
            >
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
        {/* No questions found for this lesson. */}
        <Text className="text-text-primary text-center mb-4">Geen vragen gevonden voor deze les.</Text>
        <TouchableOpacity
          className="bg-primary rounded-xl py-3 px-6"
          onPress={() => router.back()}
        >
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
          {/* Lesson Complete! */}
          <Text className="heading-1 mt-4 text-center">Les voltooid!</Text>
          {/* You earned {xp} XP */}
          <Text className="text-text-muted mt-2 text-center text-lg">Je hebt {xp} XP verdiend</Text>
        </View>

        {saving ? (
          <ActivityIndicator size="large" />
        ) : (
          <TouchableOpacity
            className="bg-primary rounded-xl w-full py-4 items-center"
            onPress={() => {
              setIsFinished(false);
              // Reset all state for a fresh start if user returns to this lesson, but keep them on the same lesson for now (instead of auto-advancing to next lesson) since they might want to review the questions again
              setXp(0);
              xpRef.current = 0;
              setStreak(0);
              streakRef.current = 0;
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

  const progressPercent = questions.length > 0 ? ((currentIdx) / questions.length) * 100 : 0;

  return (
    <SafeAreaView className="flex-1 bg-bg">
      <Stack.Screen options={{ headerShown: false }} />
      <View className="px-4 py-2 flex-row items-center">
        <TouchableOpacity onPress={() => router.back()} className="mr-4">
          <IconSymbol name="chevron.left" size={24} color={mutedColor} />
        </TouchableOpacity>

        {/* Progress Bar */}
        <View className="flex-1 h-3 bg-surface border border-border rounded-full overflow-hidden">
          <View
            className="h-full bg-primary"
            style={{ width: `${progressPercent}%` }}
          />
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
