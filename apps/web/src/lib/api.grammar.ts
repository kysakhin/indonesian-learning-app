/**
 * Grammar-specific API functions.
 * Grammar questions reuse the same 5 satellite tables as lesson questions
 * but use the `grammar_question_id` FK column (the `question_id` column is NULL
 * for grammar rows).
 */

import { supabase } from './supabase';
import type {
  GrammarTopic,
  CreateGrammarTopic,
  UpdateGrammarTopic,
  GrammarQuestion,
  CreateGrammarQuestion,
  UpdateGrammarQuestion,
  McqOption,
  CreateMcqOption,
  FillInBlankData,
  CreateFillInBlankData,
  ConstructSentenceWordBank,
  CreateConstructSentenceWordBank,
  MatchPairData,
  CreateMatchPairData,
  TypingData,
  CreateTypingData,
  UserGrammarProgress,
} from '@repo/shared';

// ─── Helper ─────────────────────────────────────────────────

function unwrap<T>(result: { data: T | null; error: unknown }): T {
  if (result.error) throw result.error;
  return result.data as T;
}

// ─── Grammar Topics ─────────────────────────────────────────

export async function getGrammarTopics(): Promise<GrammarTopic[]> {
  return unwrap(
    await supabase.from('grammar_topics').select('*').order('order_number')
  );
}

export async function getGrammarTopic(id: number): Promise<GrammarTopic> {
  return unwrap(
    await supabase.from('grammar_topics').select('*').eq('id', id).single()
  );
}

export async function createGrammarTopic(data: CreateGrammarTopic): Promise<GrammarTopic> {
  return unwrap(
    await supabase.from('grammar_topics').insert(data).select().single()
  );
}

export async function updateGrammarTopic(id: number, data: UpdateGrammarTopic): Promise<GrammarTopic> {
  return unwrap(
    await supabase.from('grammar_topics').update(data).eq('id', id).select().single()
  );
}

export async function deleteGrammarTopic(id: number): Promise<void> {
  unwrap(await supabase.from('grammar_topics').delete().eq('id', id));
}

export async function reorderGrammarTopics(
  items: { id: number; order_number: number }[]
): Promise<void> {
  // Phase 1: temp negatives to avoid unique conflicts
  await Promise.all(
    items.map(({ id }, i) =>
      supabase.from('grammar_topics').update({ order_number: -(i + 1) }).eq('id', id)
    )
  );
  // Phase 2: real values
  await Promise.all(
    items.map(({ id, order_number }) =>
      supabase.from('grammar_topics').update({ order_number }).eq('id', id)
    )
  );
}

// ─── Grammar Questions ───────────────────────────────────────

export async function getGrammarQuestions(topicId: number): Promise<GrammarQuestion[]> {
  return unwrap(
    await supabase
      .from('grammar_questions')
      .select('*')
      .eq('grammar_topic_id', topicId)
      .order('order_number')
  );
}

export async function getGrammarQuestion(id: number): Promise<GrammarQuestion> {
  return unwrap(
    await supabase.from('grammar_questions').select('*').eq('id', id).single()
  );
}

export async function createGrammarQuestion(data: CreateGrammarQuestion): Promise<GrammarQuestion> {
  return unwrap(
    await supabase.from('grammar_questions').insert(data).select().single()
  );
}

export async function updateGrammarQuestion(
  id: number,
  data: UpdateGrammarQuestion
): Promise<GrammarQuestion> {
  return unwrap(
    await supabase.from('grammar_questions').update(data).eq('id', id).select().single()
  );
}

export async function deleteGrammarQuestion(id: number): Promise<void> {
  const q = await getGrammarQuestion(id);
  // Delete satellite data first
  switch (q.question_type) {
    case 'mcq':
      await supabase.from('mcq_options').delete().eq('grammar_question_id', id);
      break;
    case 'fill_in_blank':
      await supabase.from('fill_in_blank_data').delete().eq('grammar_question_id', id);
      break;
    case 'construct_sentence':
      await supabase.from('construct_sentence_word_bank').delete().eq('grammar_question_id', id);
      break;
    case 'match_pairs':
      await supabase.from('match_pairs_data').delete().eq('grammar_question_id', id);
      break;
    case 'typing':
      await supabase.from('typing_data').delete().eq('grammar_question_id', id);
      break;
  }
  unwrap(await supabase.from('grammar_questions').delete().eq('id', id));
}

export async function reorderGrammarQuestions(
  items: { id: number; order_number: number }[]
): Promise<void> {
  await Promise.all(
    items.map(({ id }, i) =>
      supabase.from('grammar_questions').update({ order_number: -(i + 1) }).eq('id', id)
    )
  );
  await Promise.all(
    items.map(({ id, order_number }) =>
      supabase.from('grammar_questions').update({ order_number }).eq('id', id)
    )
  );
}

// ─── Grammar Satellite Data ──────────────────────────────────
// All satellite rows use grammar_question_id FK (question_id = NULL).

// MCQ
export async function getGrammarMcqOptions(grammarQuestionId: number): Promise<McqOption[]> {
  return unwrap(
    await supabase
      .from('mcq_options')
      .select('*')
      .eq('grammar_question_id', grammarQuestionId)
      .order('order_number')
  );
}

export async function createGrammarMcqOptions(
  grammarQuestionId: number,
  options: Omit<CreateMcqOption, 'question_id'>[]
): Promise<McqOption[]> {
  return unwrap(
    await supabase
      .from('mcq_options')
      .insert(options.map((o) => ({ ...o, question_id: null, grammar_question_id: grammarQuestionId })))
      .select()
  );
}

export async function deleteGrammarMcqOptions(grammarQuestionId: number): Promise<void> {
  unwrap(await supabase.from('mcq_options').delete().eq('grammar_question_id', grammarQuestionId));
}

// Fill in Blank
export async function getGrammarFillInBlankData(grammarQuestionId: number): Promise<FillInBlankData> {
  return unwrap(
    await supabase
      .from('fill_in_blank_data')
      .select('*')
      .eq('grammar_question_id', grammarQuestionId)
      .single()
  );
}

export async function createGrammarFillInBlankData(
  grammarQuestionId: number,
  data: Omit<CreateFillInBlankData, 'question_id'>
): Promise<FillInBlankData> {
  return unwrap(
    await supabase
      .from('fill_in_blank_data')
      .insert({ ...data, question_id: null, grammar_question_id: grammarQuestionId })
      .select()
      .single()
  );
}

export async function deleteGrammarFillInBlankData(grammarQuestionId: number): Promise<void> {
  unwrap(
    await supabase.from('fill_in_blank_data').delete().eq('grammar_question_id', grammarQuestionId)
  );
}

export async function updateGrammarFillInBlankAudioUrl(
  grammarQuestionId: number,
  audioUrl: string
): Promise<void> {
  unwrap(
    await supabase
      .from('fill_in_blank_data')
      .update({ correct_answer_audio_url: audioUrl })
      .eq('grammar_question_id', grammarQuestionId)
  );
}

// Construct Sentence
export async function getGrammarConstructSentenceWordBank(
  grammarQuestionId: number
): Promise<ConstructSentenceWordBank[]> {
  return unwrap(
    await supabase
      .from('construct_sentence_word_bank')
      .select('*')
      .eq('grammar_question_id', grammarQuestionId)
      .order('correct_position')
  );
}

export async function createGrammarConstructSentenceWordBank(
  grammarQuestionId: number,
  words: Omit<CreateConstructSentenceWordBank, 'question_id'>[]
): Promise<ConstructSentenceWordBank[]> {
  return unwrap(
    await supabase
      .from('construct_sentence_word_bank')
      .insert(words.map((w) => ({ ...w, question_id: null, grammar_question_id: grammarQuestionId })))
      .select()
  );
}

export async function deleteGrammarConstructSentenceWordBank(
  grammarQuestionId: number
): Promise<void> {
  unwrap(
    await supabase
      .from('construct_sentence_word_bank')
      .delete()
      .eq('grammar_question_id', grammarQuestionId)
  );
}

export async function updateGrammarConstructSentenceWordAudioUrl(
  wordBankId: number,
  audioUrl: string
): Promise<void> {
  unwrap(
    await supabase
      .from('construct_sentence_word_bank')
      .update({ word_audio_url: audioUrl })
      .eq('id', wordBankId)
  );
}

// Match Pairs
export async function getGrammarMatchPairs(grammarQuestionId: number): Promise<MatchPairData[]> {
  return unwrap(
    await supabase
      .from('match_pairs_data')
      .select('*')
      .eq('grammar_question_id', grammarQuestionId)
      .order('pair_number')
  );
}

export async function createGrammarMatchPairs(
  grammarQuestionId: number,
  pairs: Omit<CreateMatchPairData, 'question_id'>[]
): Promise<MatchPairData[]> {
  return unwrap(
    await supabase
      .from('match_pairs_data')
      .insert(pairs.map((p) => ({ ...p, question_id: null, grammar_question_id: grammarQuestionId })))
      .select()
  );
}

export async function deleteGrammarMatchPairs(grammarQuestionId: number): Promise<void> {
  unwrap(
    await supabase.from('match_pairs_data').delete().eq('grammar_question_id', grammarQuestionId)
  );
}

export async function updateGrammarMatchPairAudioUrls(
  pairId: number,
  urls: { indonesian_audio_url?: string }
): Promise<void> {
  unwrap(await supabase.from('match_pairs_data').update(urls).eq('id', pairId));
}

// Typing
export async function getGrammarTypingData(grammarQuestionId: number): Promise<TypingData> {
  return unwrap(
    await supabase
      .from('typing_data')
      .select('*')
      .eq('grammar_question_id', grammarQuestionId)
      .single()
  );
}

export async function createGrammarTypingData(
  grammarQuestionId: number,
  data: Omit<CreateTypingData, 'question_id'>
): Promise<TypingData> {
  return unwrap(
    await supabase
      .from('typing_data')
      .insert({ ...data, question_id: null, grammar_question_id: grammarQuestionId })
      .select()
      .single()
  );
}

export async function deleteGrammarTypingData(grammarQuestionId: number): Promise<void> {
  unwrap(
    await supabase.from('typing_data').delete().eq('grammar_question_id', grammarQuestionId)
  );
}

export async function updateGrammarTypingDataAudioUrl(
  grammarQuestionId: number,
  audioUrl: string
): Promise<void> {
  unwrap(
    await supabase
      .from('typing_data')
      .update({ correct_indonesian_audio_url: audioUrl })
      .eq('grammar_question_id', grammarQuestionId)
  );
}

// ─── User Grammar Progress ──────────────────────────────────

export async function getUserGrammarProgress(
  userId: string
): Promise<UserGrammarProgress[]> {
  return unwrap(
    await supabase
      .from('user_grammar_progress')
      .select('*')
      .eq('user_id', userId)
  );
}

export async function upsertUserGrammarProgress(
  userId: string,
  grammarTopicId: number,
  xpEarned: number
): Promise<void> {
  // Read existing to keep highest XP
  const { data: existing } = await supabase
    .from('user_grammar_progress')
    .select('xp_earned')
    .eq('user_id', userId)
    .eq('grammar_topic_id', grammarTopicId)
    .single();

  const finalXp = Math.max(xpEarned, existing?.xp_earned ?? 0);

  await supabase.from('user_grammar_progress').upsert({
    user_id: userId,
    grammar_topic_id: grammarTopicId,
    status: 'completed',
    xp_earned: finalXp,
    completed_at: new Date().toISOString(),
  });
}

export async function updateLastGrammarTopic(
  userId: string,
  grammarTopicId: number
): Promise<void> {
  unwrap(
    await supabase
      .from('users')
      .update({ last_grammar_topic_id: grammarTopicId })
      .eq('id', userId)
  );
}
