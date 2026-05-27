import { supabase } from './supabase';
import type {
  Level, CreateLevel, UpdateLevel,
  Section, CreateSection, UpdateSection,
  Lesson, CreateLesson, UpdateLesson,
  Question, CreateQuestion, UpdateQuestion,
  McqOption, CreateMcqOption,
  FillInBlankData, CreateFillInBlankData,
  ConstructSentenceWordBank, CreateConstructSentenceWordBank,
  MatchPairData, CreateMatchPairData,
  TypingData, CreateTypingData,
  User,
  AllowedEmail,
  AllowedEmailUpsert,
  GenerateTtsRequest,
  GenerateTtsResponse,
} from '@repo/shared';

// ─── Helper ─────────────────────────────────────────────────────

function unwrap<T>(result: { data: T | null; error: unknown }): T {
  if (result.error) throw result.error;
  return result.data as T;
}

// ─── Levels ─────────────────────────────────────────────────────

export type LevelWithSections = Level & {
  sections: (Section & { lessons: Lesson[] })[];
};

export async function getCurriculum(): Promise<LevelWithSections[]> {
  const { data, error } = await supabase.from('levels').select('*, sections(*, lessons(*))').order('order_number');
  if (error) throw error;
  return (data as any[]).map(l => ({
    ...l,
    sections: (l.sections || []).sort((a: Section, b: Section) => a.order_number - b.order_number)
      .map((s: any) => ({ ...s, lessons: (s.lessons || []).sort((a: Lesson, b: Lesson) => a.order_number - b.order_number) }))
  }));
}

export async function getLevels(): Promise<Level[]> {
  return unwrap(await supabase.from('levels').select('*').order('order_number'));
}

export async function getLevel(id: number): Promise<Level> {
  return unwrap(await supabase.from('levels').select('*').eq('id', id).single());
}

export async function createLevel(data: CreateLevel): Promise<Level> {
  return unwrap(await supabase.from('levels').insert(data).select().single());
}

export async function updateLevel(id: number, data: UpdateLevel): Promise<Level> {
  return unwrap(await supabase.from('levels').update(data).eq('id', id).select().single());
}

export async function deleteLevel(id: number): Promise<void> {
  unwrap(await supabase.from('levels').delete().eq('id', id));
}

// ─── Reorder ────────────────────────────────────────────────────

export async function reorderItems(
  table: 'levels' | 'sections' | 'lessons' | 'questions',
  items: { id: number; order_number: number }[]
) {
  let rpcName: string;

  switch (table) {
    case 'levels':
      rpcName = 'reorder_levels';
      break;
    case 'sections':
      rpcName = 'reorder_sections';
      break;
    case 'lessons':
      rpcName = 'reorder_lessons';
      break;
    case 'questions':
      rpcName = 'reorder_questions';
      break;
    default:
      throw new Error(`Unsupported table: ${table}`);
  }

  const { error } = await supabase.rpc(rpcName, { items });

  if (error) throw error;
}

// ─── Sections ───────────────────────────────────────────────────

export async function getSections(levelId: number): Promise<Section[]> {
  return unwrap(
    await supabase.from('sections').select('*').eq('level_id', levelId).order('order_number')
  );
}

export async function getSection(id: number): Promise<Section> {
  return unwrap(await supabase.from('sections').select('*').eq('id', id).single());
}

export async function createSection(data: CreateSection): Promise<Section> {
  return unwrap(await supabase.from('sections').insert(data).select().single());
}

export async function updateSection(id: number, data: UpdateSection): Promise<Section> {
  return unwrap(await supabase.from('sections').update(data).eq('id', id).select().single());
}

export async function deleteSection(id: number): Promise<void> {
  unwrap(await supabase.from('sections').delete().eq('id', id));
}

// ─── Lessons ────────────────────────────────────────────────────

export async function getLessons(sectionId: number): Promise<Lesson[]> {
  return unwrap(
    await supabase.from('lessons').select('*').eq('section_id', sectionId).order('order_number')
  );
}

export async function getLesson(id: number): Promise<Lesson> {
  return unwrap(await supabase.from('lessons').select('*').eq('id', id).single());
}

export async function createLesson(data: CreateLesson): Promise<Lesson> {
  return unwrap(await supabase.from('lessons').insert(data).select().single());
}

export async function updateLesson(id: number, data: UpdateLesson): Promise<Lesson> {
  return unwrap(await supabase.from('lessons').update(data).eq('id', id).select().single());
}

export async function deleteLesson(id: number): Promise<void> {
  unwrap(await supabase.from('lessons').delete().eq('id', id));
}

// ─── Questions ──────────────────────────────────────────────────

export async function getQuestions(lessonId: number): Promise<Question[]> {
  return unwrap(
    await supabase.from('questions').select('*').eq('lesson_id', lessonId).order('order_number')
  );
}

export async function getQuestion(id: number): Promise<Question> {
  return unwrap(await supabase.from('questions').select('*').eq('id', id).single());
}

export async function createQuestion(data: CreateQuestion): Promise<Question> {
  return unwrap(await supabase.from('questions').insert(data).select().single());
}

export async function updateQuestion(id: number, data: UpdateQuestion): Promise<Question> {
  return unwrap(await supabase.from('questions').update(data).eq('id', id).select().single());
}

export async function deleteQuestion(id: number): Promise<void> {
  // Delete auxiliary data first (cascading doesn't happen automatically)
  const q = await getQuestion(id);
  switch (q.question_type) {
    case 'mcq':
      await supabase.from('mcq_options').delete().eq('question_id', id);
      break;
    case 'fill_in_blank':
      await supabase.from('fill_in_blank_data').delete().eq('question_id', id);
      break;
    case 'construct_sentence':
      await supabase.from('construct_sentence_word_bank').delete().eq('question_id', id);
      break;
    case 'match_pairs':
      await supabase.from('match_pairs_data').delete().eq('question_id', id);
      break;
    case 'typing':
      await supabase.from('typing_data').delete().eq('question_id', id);
      break;
  }
  unwrap(await supabase.from('questions').delete().eq('id', id));
}

// ─── MCQ Options ────────────────────────────────────────────────

export async function getMcqOptions(questionId: number): Promise<McqOption[]> {
  return unwrap(
    await supabase.from('mcq_options').select('*').eq('question_id', questionId).order('order_number')
  );
}

export async function createMcqOptions(options: CreateMcqOption[]): Promise<McqOption[]> {
  return unwrap(await supabase.from('mcq_options').insert(options).select());
}

export async function deleteMcqOptions(questionId: number): Promise<void> {
  unwrap(await supabase.from('mcq_options').delete().eq('question_id', questionId));
}

// ─── Fill In Blank ──────────────────────────────────────────────

export async function getFillInBlankData(questionId: number): Promise<FillInBlankData> {
  return unwrap(
    await supabase.from('fill_in_blank_data').select('*').eq('question_id', questionId).single()
  );
}

export async function createFillInBlankData(data: CreateFillInBlankData): Promise<FillInBlankData> {
  return unwrap(await supabase.from('fill_in_blank_data').insert(data).select().single());
}

export async function deleteFillInBlankData(questionId: number): Promise<void> {
  unwrap(await supabase.from('fill_in_blank_data').delete().eq('question_id', questionId));
}

// ─── Construct Sentence ─────────────────────────────────────────

export async function getConstructSentenceWordBank(questionId: number): Promise<ConstructSentenceWordBank[]> {
  return unwrap(
    await supabase
      .from('construct_sentence_word_bank')
      .select('*')
      .eq('question_id', questionId)
      .order('correct_position')
  );
}

export async function createConstructSentenceWordBank(words: CreateConstructSentenceWordBank[]): Promise<ConstructSentenceWordBank[]> {
  return unwrap(await supabase.from('construct_sentence_word_bank').insert(words).select());
}

export async function updateConstructSentenceWordAudioUrl(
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

export async function deleteConstructSentenceWordBank(questionId: number): Promise<void> {
  unwrap(await supabase.from('construct_sentence_word_bank').delete().eq('question_id', questionId));
}

// ─── Match Pairs ────────────────────────────────────────────────

export async function getMatchPairs(questionId: number): Promise<MatchPairData[]> {
  return unwrap(
    await supabase
      .from('match_pairs_data')
      .select('*')
      .eq('question_id', questionId)
      .order('pair_number')
  );
}

export async function createMatchPairs(pairs: CreateMatchPairData[]): Promise<MatchPairData[]> {
  return unwrap(await supabase.from('match_pairs_data').insert(pairs).select());
}

export async function deleteMatchPairs(questionId: number): Promise<void> {
  unwrap(await supabase.from('match_pairs_data').delete().eq('question_id', questionId));
}

// ─── Typing ─────────────────────────────────────────────────────

export async function getTypingData(questionId: number): Promise<TypingData> {
  return unwrap(
    await supabase.from('typing_data').select('*').eq('question_id', questionId).single()
  );
}

export async function createTypingData(data: CreateTypingData): Promise<TypingData> {
  return unwrap(await supabase.from('typing_data').insert(data).select().single());
}

export async function deleteTypingData(questionId: number): Promise<void> {
  unwrap(await supabase.from('typing_data').delete().eq('question_id', questionId));
}

// ─── Audio URL Updates (after TTS generation) ──────────────────

export async function updateFillInBlankAudioUrl(questionId: number, audioUrl: string): Promise<void> {
  unwrap(
    await supabase
      .from('fill_in_blank_data')
      .update({ correct_answer_audio_url: audioUrl })
      .eq('question_id', questionId)
  );
}

export async function updateMatchPairAudioUrls(
  pairId: number,
  urls: { indonesian_audio_url?: string }
): Promise<void> {
  unwrap(await supabase.from('match_pairs_data').update(urls).eq('id', pairId));
}

export async function updateTypingDataAudioUrl(questionId: number, audioUrl: string): Promise<void> {
  unwrap(
    await supabase
      .from('typing_data')
      .update({ correct_indonesian_audio_url: audioUrl })
      .eq('question_id', questionId)
  );
}

// ─── Users ──────────────────────────────────────────────────────

export async function getCurrentUser(): Promise<User | null> {
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return null;
  const { data } = await supabase.from('users').select('*').eq('id', user.id).single();
  return data;
}

// ─── App access (allowed_emails) ───────────────────────────────

export async function listAllowedEmails(): Promise<AllowedEmail[]> {
  const { data, error } = await supabase
    .from('allowed_emails')
    .select('*')
    .order('email', { ascending: true });
  if (error) throw error;
  return (data ?? []) as AllowedEmail[];
}

export async function upsertAllowedEmail(row: AllowedEmailUpsert): Promise<AllowedEmail> {
  const {
    data: { user },
  } = await supabase.auth.getUser();
  const payload: Record<string, unknown> = {
    email: row.email.trim().toLowerCase(),
    student_name: row.student_name ?? null,
    access_starts_at: row.access_starts_at ?? new Date().toISOString(),
    access_ends_at: row.access_ends_at ?? null,
    is_trial: row.is_trial ?? false,
    revoked_at: row.revoked_at ?? null,
  };
  if (user?.id) {
    payload.added_by = user.id;
  }
  return unwrap(
    await supabase.from('allowed_emails').upsert(payload, { onConflict: 'email' }).select().single()
  ) as AllowedEmail;
}

export async function deleteAllowedEmail(email: string): Promise<void> {
  const { error } = await supabase.from('allowed_emails').delete().eq('email', email.trim().toLowerCase());
  if (error) throw error;
}

// ─── TTS ───────────────────────────────────────────────────────

export async function generateTtsAudio(payload: GenerateTtsRequest): Promise<GenerateTtsResponse> {
  const baseUrl = (import.meta.env.VITE_TTS_API_URL as string | undefined)?.trim();
  if (!baseUrl) {
    throw new Error('Missing VITE_TTS_API_URL in web environment');
  }

  const {
    data: { session },
  } = await supabase.auth.getSession();

  if (!session?.access_token) {
    throw new Error('You must be signed in to generate speech');
  }

  let response: Response;
  try {
    response = await fetch(`${baseUrl.replace(/\/$/, '')}/tts/generate`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${session.access_token}`,
      },
      body: JSON.stringify(payload),
    });
  } catch (e) {
    if (e instanceof TypeError) {
      throw new Error(
        'Could not reach the speech server. If you are working locally, start the speech service and check the speech server address in your web app settings.'
      );
    }
    throw e;
  }

  let data: GenerateTtsResponse | { error: string };
  try {
    data = (await response.json()) as GenerateTtsResponse | { error: string };
  } catch {
    throw new Error(
      response.status === 502 || response.status === 503
        ? 'The speech server returned an invalid response. It may be overloaded or misconfigured.'
        : 'The speech server returned an invalid response.'
    );
  }

  if (!response.ok) {
    const msg =
      typeof data === 'object' && data && 'error' in data && typeof data.error === 'string'
        ? data.error
        : `Speech generation failed (${response.status})`;
    throw new Error(msg);
  }

  if (!('audioUrl' in data) || typeof data.audioUrl !== 'string' || !data.audioUrl) {
    throw new Error('The speech server did not return an audio link.');
  }

  return data;
}

const QUESTION_AUDIO_BUCKET = 'question-audio';

/** Upload a recorded clip to the same public bucket used by the speech service (WAV recommended). */
export async function uploadQuestionAudio(
  file: Blob,
  storageFolder: string,
  filenameExt: string,
  contentType: string
): Promise<string> {
  const safeFolder = storageFolder.replace(/^\/+|\/+$/g, '').replace(/\.\./g, '');
  const ext = filenameExt.replace(/^\./, '');
  const timestamp = Date.now();
  const rand = Math.random().toString(36).substring(2, 8);
  const storagePath = `${safeFolder}/${timestamp}-${rand}.${ext}`;

  const { error } = await supabase.storage.from(QUESTION_AUDIO_BUCKET).upload(storagePath, file, {
    cacheControl: '3600',
    contentType,
    upsert: false,
  });

  if (error) throw error;

  const { data: urlData } = supabase.storage.from(QUESTION_AUDIO_BUCKET).getPublicUrl(storagePath);
  return urlData.publicUrl;
}

// ─── Image Upload ──────────────────────────────────────────────

export async function uploadImage(file: File, typePath: string): Promise<string> {
  const ext = file.name.split('.').pop() || 'png';
  const timestamp = Date.now();
  const rand = Math.random().toString(36).substring(2, 8);
  const storagePath = `${typePath}/${timestamp}-${rand}.${ext}`;

  const { error } = await supabase.storage
    .from('images')
    .upload(storagePath, file, {
      cacheControl: '3600',
      upsert: false,
    });

  if (error) throw error;

  const { data: urlData } = supabase.storage
    .from('images')
    .getPublicUrl(storagePath);

  return urlData.publicUrl;
}

// ─── Admin Stats ────────────────────────────────────────────────

export type AdminStats = {
  learning_this_week: {
    total_active: number;
    daily_active: { date: string; active_users: number }[];
  };
  likely_stuck: {
    user_id: string;
    name: string;
    email: string;
    total_attempts: number;
    success_rate: number;
  }[];
  attention_soon: {
    email: string;
    student_name: string | null;
    access_ends_at: string;
    is_trial: boolean;
  }[];
  doing_well: {
    user_id: string;
    name: string;
    email: string;
    current_streak: number;
    total_xp: number;
  }[];
  student_performance: {
    user_id: string;
    name: string;
    email: string;
    total_xp: number;
    current_streak: number;
    last_activity_date: string | null;
    lessons_completed: number;
    lessons_in_progress: number;
    grammar_completed: number;
    grammar_in_progress: number;
    lesson_attempts: number;
    last_lesson_attempt_at: string | null;
  }[];
  lesson_attempts: {
    lesson_id: number;
    lesson_name: string;
    section_name: string;
    level_name: string;
    total_attempts: number;
    unique_students: number;
    repeat_attempts: number;
    last_attempted_at: string | null;
  }[];
};

export type AdminStudentPerformance = AdminStats['student_performance'][number];

export type AdminStudentSectionRepeats = {
  section_id: number;
  section_name: string;
  level_name: string;
  lessons_attempted: number;
  total_attempts: number;
  repeat_attempts: number;
  last_attempted_at: string | null;
};

export async function getAdminStats(): Promise<AdminStats> {
  const { data, error } = await supabase.rpc('get_admin_stats');
  if (error) throw error;
  return data as AdminStats;
}

function firstRelated<T>(value: T | T[] | null | undefined): T | null {
  if (Array.isArray(value)) return value[0] ?? null;
  return value ?? null;
}

type LessonAttemptSectionRow = {
  attempted_at: string | null;
  lesson_id: number;
  lessons:
    | {
        id: number;
        name: string;
        sections:
          | {
              id: number;
              name: string;
              levels:
                | {
                    id: number;
                    name: string;
                  }
                | {
                    id: number;
                    name: string;
                  }[]
                | null;
            }
          | {
              id: number;
              name: string;
              levels:
                | {
                    id: number;
                    name: string;
                  }
                | {
                    id: number;
                    name: string;
                  }[]
                | null;
            }[]
          | null;
      }
    | {
        id: number;
        name: string;
        sections:
          | {
              id: number;
              name: string;
              levels:
                | {
                    id: number;
                    name: string;
                  }
                | {
                    id: number;
                    name: string;
                  }[]
                | null;
            }
          | {
              id: number;
              name: string;
              levels:
                | {
                    id: number;
                    name: string;
                  }
                | {
                    id: number;
                    name: string;
                  }[]
                | null;
            }[]
          | null;
      }[]
    | null;
};

export async function getStudentSectionRepeats(
  studentId: string
): Promise<AdminStudentSectionRepeats[]> {
  const { data, error } = await supabase
    .from('user_lesson_attempts')
    .select(`
      attempted_at,
      lesson_id,
      lessons!inner (
        id,
        name,
        sections!inner (
          id,
          name,
          levels!inner (
            id,
            name
          )
        )
      )
    `)
    .eq('user_id', studentId)
    .order('attempted_at', { ascending: false });

  if (error) throw error;

  const grouped = new Map<
    number,
    {
      section_id: number;
      section_name: string;
      level_name: string;
      lesson_counts: Map<number, number>;
      total_attempts: number;
      last_attempted_at: string | null;
    }
  >();

  for (const row of (data ?? []) as LessonAttemptSectionRow[]) {
    const lesson = firstRelated(row.lessons);
    const section = firstRelated(lesson?.sections);
    const level = firstRelated(section?.levels);

    if (!lesson || !section || !level) continue;

    const current =
      grouped.get(section.id) ??
      {
        section_id: section.id,
        section_name: section.name,
        level_name: level.name,
        lesson_counts: new Map<number, number>(),
        total_attempts: 0,
        last_attempted_at: null,
      };

    current.total_attempts += 1;
    current.lesson_counts.set(lesson.id, (current.lesson_counts.get(lesson.id) ?? 0) + 1);

    if (
      row.attempted_at &&
      (!current.last_attempted_at ||
        new Date(row.attempted_at).getTime() > new Date(current.last_attempted_at).getTime())
    ) {
      current.last_attempted_at = row.attempted_at;
    }

    grouped.set(section.id, current);
  }

  return Array.from(grouped.values())
    .map((section) => ({
      section_id: section.section_id,
      section_name: section.section_name,
      level_name: section.level_name,
      lessons_attempted: section.lesson_counts.size,
      total_attempts: section.total_attempts,
      repeat_attempts: Array.from(section.lesson_counts.values()).reduce(
        (sum, count) => sum + Math.max(count - 1, 0),
        0
      ),
      last_attempted_at: section.last_attempted_at,
    }))
    .sort((a, b) => {
      if (b.repeat_attempts !== a.repeat_attempts) return b.repeat_attempts - a.repeat_attempts;
      if (b.total_attempts !== a.total_attempts) return b.total_attempts - a.total_attempts;
      return a.section_name.localeCompare(b.section_name);
    });
}
