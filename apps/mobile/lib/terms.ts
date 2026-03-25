import { supabase } from "@/lib/supabase";
import type {
  QuestionType,
  TermCard,
  Question,
  McqOption,
  FillInBlankData,
  ConstructSentenceWordBank,
  TypingData,
  MatchPairData,
  Section,
  Lesson,
} from "@repo/shared";

type QuestionRow = Pick<
  Question,
  "id" | "lesson_id" | "question_type" | "question_text" | "question_audio_url" | "order_number"
>;

function unwrap<T>(result: { data: T | null; error: unknown }) {
  if (result.error) throw result.error;
  return result.data as T;
}

function normKey(s: string) {
  return s.trim().toLowerCase();
}

function dedupeTerms(terms: TermCard[]) {
  const seen = new Set<string>();
  const out: TermCard[] = [];
  for (const t of terms) {
    const key = `${normKey(t.term)}:${normKey(t.definition)}`;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(t);
  }
  return out;
}

async function getLessonIdsForLevel(levelId: number) {
  const sections = unwrap(
    await supabase
      .from("sections")
      .select("id, order_number")
      .eq("level_id", levelId)
      .order("order_number")
  ) as Pick<Section, "id" | "order_number">[];

  const sectionIds = sections.map((s) => s.id);
  if (sectionIds.length === 0) return { lessonIds: [] as number[], sectionIds: [] as number[] };

  const lessons = unwrap(
    await supabase
      .from("lessons")
      .select("id, section_id, order_number")
      .in("section_id", sectionIds)
      .order("order_number")
  ) as Pick<Lesson, "id" | "section_id" | "order_number">[];

  // Preserve stable order: by section order, then lesson order
  const sectionOrder = new Map<number, number>();
  sections.forEach((s, idx) => sectionOrder.set(s.id, idx));

  const lessonIds = lessons
    .slice()
    .sort((a, b) => {
      const sa = sectionOrder.get(a.section_id) ?? 0;
      const sb = sectionOrder.get(b.section_id) ?? 0;
      if (sa !== sb) return sa - sb;
      return a.order_number - b.order_number;
    })
    .map((l) => l.id);

  return { lessonIds, sectionIds };
}

async function getLessonIdsForSection(sectionId: number) {
  const lessons = unwrap(
    await supabase
      .from("lessons")
      .select("id, order_number")
      .eq("section_id", sectionId)
      .order("order_number")
  ) as Pick<Lesson, "id" | "order_number">[];

  return lessons.map((l) => l.id);
}

async function getQuestionsForLessons(lessonIds: number[]) {
  if (lessonIds.length === 0) return [] as QuestionRow[];
  return unwrap(
    await supabase
      .from("questions")
      .select("id, lesson_id, question_type, question_text, question_audio_url, order_number")
      .in("lesson_id", lessonIds)
      .order("lesson_id")
      .order("order_number")
  ) as QuestionRow[];
}

function indexQuestions(questions: QuestionRow[]) {
  const byId = new Map<number, QuestionRow>();
  const orderIndex = new Map<number, number>();
  questions.forEach((q, idx) => {
    byId.set(q.id, q);
    orderIndex.set(q.id, idx);
  });
  return { byId, orderIndex };
}

export async function getLevelTerms(levelId: number): Promise<TermCard[]> {
  const { lessonIds } = await getLessonIdsForLevel(levelId);
  const questions = await getQuestionsForLessons(lessonIds);
  return buildTermsFromQuestions(questions);
}

export async function getSectionTerms(sectionId: number): Promise<TermCard[]> {
  const lessonIds = await getLessonIdsForSection(sectionId);
  const questions = await getQuestionsForLessons(lessonIds);
  return buildTermsFromQuestions(questions);
}

async function buildTermsFromQuestions(questions: QuestionRow[]): Promise<TermCard[]> {
  if (questions.length === 0) return [];
  const { byId, orderIndex } = indexQuestions(questions);
  const questionIds = questions.map((q) => q.id);

  const typeBuckets = new Map<QuestionType, number[]>();
  for (const q of questions) {
    const list = typeBuckets.get(q.question_type) ?? [];
    list.push(q.id);
    typeBuckets.set(q.question_type, list);
  }

  const terms: TermCard[] = [];

  // MCQ
  const mcqIds = typeBuckets.get("mcq") ?? [];
  if (mcqIds.length) {
    const options = unwrap(
      await supabase
        .from("mcq_options")
        .select("question_id, option_text, option_audio_url, is_correct")
        .in("question_id", mcqIds)
        .eq("is_correct", true)
    ) as Pick<McqOption, "question_id" | "option_text" | "option_audio_url" | "is_correct">[];

    for (const o of options) {
      const q = byId.get(o.question_id);
      if (!q) continue;
      terms.push({
        term: q.question_text ?? "(MCQ)",
        definition: o.option_text,
        term_audio_url: q.question_audio_url ?? null,
        definition_audio_url: o.option_audio_url ?? null,
        source_question_id: q.id,
        source_type: "mcq",
      });
    }
  }

  // Fill in blank
  const fibIds = typeBuckets.get("fill_in_blank") ?? [];
  if (fibIds.length) {
    const fib = unwrap(
      await supabase
        .from("fill_in_blank_data")
        .select("question_id, correct_answer, correct_answer_audio_url")
        .in("question_id", fibIds)
    ) as Pick<FillInBlankData, "question_id" | "correct_answer" | "correct_answer_audio_url">[];

    for (const row of fib) {
      const q = byId.get(row.question_id);
      if (!q) continue;
      terms.push({
        term: q.question_text ?? "(Fill blank)",
        definition: row.correct_answer,
        term_audio_url: q.question_audio_url ?? null,
        definition_audio_url: row.correct_answer_audio_url ?? null,
        source_question_id: q.id,
        source_type: "fill_in_blank",
      });
    }
  }

  // Construct sentence
  const csIds = typeBuckets.get("construct_sentence") ?? [];
  if (csIds.length) {
    const words = unwrap(
      await supabase
        .from("construct_sentence_word_bank")
        .select("question_id, word, correct_position, is_distractor")
        .in("question_id", csIds)
        .eq("is_distractor", false)
        .order("question_id")
        .order("correct_position")
    ) as Pick<ConstructSentenceWordBank, "question_id" | "word" | "correct_position" | "is_distractor">[];

    const grouped = new Map<number, string[]>();
    for (const w of words) {
      const list = grouped.get(w.question_id) ?? [];
      list.push(w.word);
      grouped.set(w.question_id, list);
    }

    for (const [qid, ws] of grouped.entries()) {
      const sentence = ws.join(" ").trim();
      if (!sentence) continue;
      terms.push({
        term: sentence,
        definition: sentence,
        term_audio_url: null,
        definition_audio_url: null,
        source_question_id: qid,
        source_type: "construct_sentence",
      });
    }
  }

  // Typing
  const typingIds = typeBuckets.get("typing") ?? [];
  if (typingIds.length) {
    const rows = unwrap(
      await supabase
        .from("typing_data")
        .select("question_id, dutch_text, dutch_audio_url, correct_indonesian, correct_indonesian_audio_url")
        .in("question_id", typingIds)
    ) as Pick<
      TypingData,
      "question_id" | "dutch_text" | "dutch_audio_url" | "correct_indonesian" | "correct_indonesian_audio_url"
    >[];

    for (const row of rows) {
      const q = byId.get(row.question_id);
      if (!q) continue;
      terms.push({
        term: row.dutch_text,
        definition: row.correct_indonesian,
        term_audio_url: row.dutch_audio_url ?? null,
        definition_audio_url: row.correct_indonesian_audio_url ?? null,
        source_question_id: q.id,
        source_type: "typing",
      });
    }
  }

  // Match pairs
  const mpIds = typeBuckets.get("match_pairs") ?? [];
  if (mpIds.length) {
    const rows = unwrap(
      await supabase
        .from("match_pairs_data")
        .select("question_id, dutch_word, dutch_audio_url, indonesian_word, indonesian_audio_url, pair_number")
        .in("question_id", mpIds)
        .order("question_id")
        .order("pair_number")
    ) as Pick<
      MatchPairData,
      | "question_id"
      | "dutch_word"
      | "dutch_audio_url"
      | "indonesian_word"
      | "indonesian_audio_url"
      | "pair_number"
    >[];

    for (const row of rows) {
      const q = byId.get(row.question_id);
      if (!q) continue;
      terms.push({
        term: row.dutch_word,
        definition: row.indonesian_word,
        term_audio_url: row.dutch_audio_url ?? null,
        definition_audio_url: row.indonesian_audio_url ?? null,
        source_question_id: q.id,
        source_type: "match_pairs",
      });
    }
  }

  // Stable ordering: by first appearance in the questions list
  const ordered = terms
    .slice()
    .sort((a, b) => (orderIndex.get(a.source_question_id) ?? 0) - (orderIndex.get(b.source_question_id) ?? 0));

  return dedupeTerms(ordered);
}

