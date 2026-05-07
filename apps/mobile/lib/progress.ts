import { supabase } from "@/lib/supabase";

interface UserProgressSnapshot {
  total_xp: number | null;
  current_streak: number | null;
  longest_streak: number | null;
  last_activity_date: string | null;
}

interface UpdateUserActivityParams {
  userId: string;
  xpEarned: number;
  lastLessonId?: number;
  lastGrammarTopicId?: number;
}

interface RecordWeeklyLeaderboardScoreParams {
  activityType: "lesson" | "grammar";
  activityId: number;
  xpEarned: number;
}

interface RecordLessonAttemptParams {
  lessonId: number;
  xpEarned: number;
}

function toDateOnly(date: Date) {
  return date.toISOString().slice(0, 10);
}

function getYesterdayDateOnly(date: Date) {
  const yesterday = new Date(date);
  yesterday.setDate(yesterday.getDate() - 1);
  return toDateOnly(yesterday);
}

export function calculateActiveDisplayStreak(
  currentStreak: number | null | undefined,
  lastActivityDate: string | null | undefined
): number {
  const streak = currentStreak ?? 0;
  if (!lastActivityDate || streak === 0) return 0;
  
  const today = toDateOnly(new Date());
  const yesterday = getYesterdayDateOnly(new Date());

  if (lastActivityDate === today) return streak;
  if (lastActivityDate === yesterday) return streak;

  return 0;
}

function calculateCurrentStreak(snapshot: UserProgressSnapshot, today: string, yesterday: string) {
  const lastActivityDate = snapshot.last_activity_date;
  const currentStreak = snapshot.current_streak ?? 0;

  if (lastActivityDate === today) return currentStreak;
  if (lastActivityDate === yesterday) return currentStreak + 1;
  return 1;
}

export async function updateUserActivity({
  userId,
  xpEarned,
  lastLessonId,
  lastGrammarTopicId,
}: UpdateUserActivityParams) {
  const today = toDateOnly(new Date());
  const yesterday = getYesterdayDateOnly(new Date());

  const { data: userRow, error: userError } = await supabase
    .from("users")
    .select("total_xp, current_streak, longest_streak, last_activity_date")
    .eq("id", userId)
    .single();

  if (userError || !userRow) {
    throw userError ?? new Error("Could not load user row for progress update");
  }

  const nextCurrentStreak = calculateCurrentStreak(userRow, today, yesterday);
  const nextLongestStreak = Math.max(userRow.longest_streak ?? 0, nextCurrentStreak);
  const nextTotalXp = (userRow.total_xp ?? 0) + xpEarned;

  const userUpdate: {
    total_xp: number;
    current_streak: number;
    longest_streak: number;
    last_activity_date: string;
    last_lesson_id?: number;
    last_grammar_topic_id?: number;
  } = {
    total_xp: nextTotalXp,
    current_streak: nextCurrentStreak,
    longest_streak: nextLongestStreak,
    last_activity_date: today,
  };

  if (typeof lastLessonId === "number") {
    userUpdate.last_lesson_id = lastLessonId;
  }
  if (typeof lastGrammarTopicId === "number") {
    userUpdate.last_grammar_topic_id = lastGrammarTopicId;
  }

  const { error: updateUserError } = await supabase
    .from("users")
    .update(userUpdate)
    .eq("id", userId);

  if (updateUserError) {
    throw updateUserError;
  }

  const { data: todayHistory, error: todayHistoryError } = await supabase
    .from("user_streak_history")
    .select("xp_earned_that_day")
    .eq("user_id", userId)
    .eq("activity_date", today)
    .maybeSingle();

  if (todayHistoryError) {
    throw todayHistoryError;
  }

  const nextXpForToday = (todayHistory?.xp_earned_that_day ?? 0) + xpEarned;

  const { error: streakHistoryError } = await supabase
    .from("user_streak_history")
    .upsert(
      {
        user_id: userId,
        activity_date: today,
        xp_earned_that_day: nextXpForToday,
      },
      {
        onConflict: "user_id,activity_date",
      }
    );

  if (streakHistoryError) {
    throw streakHistoryError;
  }
}

export async function recordWeeklyLeaderboardScore({
  activityType,
  activityId,
  xpEarned,
}: RecordWeeklyLeaderboardScoreParams) {
  const { error } = await supabase.rpc("record_weekly_leaderboard_score", {
    p_activity_type: activityType,
    p_activity_id: activityId,
    p_xp_earned: xpEarned,
  });

  if (error) {
    throw error;
  }
}

export async function recordLessonAttempt({
  lessonId,
  xpEarned,
}: RecordLessonAttemptParams) {
  const { error } = await supabase.rpc("record_lesson_attempt", {
    p_lesson_id: lessonId,
    p_xp_earned: xpEarned,
  });

  if (error) {
    throw error;
  }
}
