# Indonesian Language Learning App - Complete Technical Specification

**Version:** 1.0  
**Last Updated:** March 2026  
**Platform:** React Native (Mobile) + Next.js (Admin Web)  
**Database:** Supabase (PostgreSQL)  
**Target Users:** Older Dutch-speaking adults learning Indonesian

---

## Table of Contents

1. [Project Overview](#project-overview)
2. [Key Design Decisions](#key-design-decisions)
3. [Database Architecture](#database-architecture)
4. [Question Types Specification](#question-types-specification)
5. [User Flows](#user-flows)
6. [API Endpoints](#api-endpoints)
7. [View All Words Feature](#view-all-words-feature)
8. [Audio System (TTS)](#audio-system-tts)
9. [Progress Tracking & Gamification](#progress-tracking--gamification)
10. [Authentication & Authorization](#authentication--authorization)
11. [Admin Panel](#admin-panel)
12. [Mobile App Considerations](#mobile-app-considerations)
13. [Code Conventions & Best Practices](#code-conventions--best-practices)

---

## Project Overview

### Purpose
A Duolingo-style language learning mobile application specifically for teaching Indonesian to Dutch speakers. The app is designed for older, non-technical learners who prefer simple, stress-free interfaces.

### Core Philosophy
- **Simplicity over complexity** - No overwhelming gamification
- **Self-paced learning** - Students can explore freely, no forced linear progression
- **Study before practice** - Inspired by Quizlet, students can review vocabulary before being tested
- **Encouraging, not punishing** - No lives system, no harsh penalties for mistakes
- **Client-controlled content** - Non-technical client can easily create and manage all content

### Technology Stack
- **Mobile App (Students):** React Native with Expo
- **Admin Panel (Client):** Next.js (web-based)
- **Backend/Database:** Supabase (PostgreSQL + Auth + Storage)
- **Audio:** Google Cloud Text-to-Speech API (with optional custom recordings)
- **Deployment:** TBD (likely Vercel for web, app stores for mobile)

---

## Key Design Decisions

### 1. **Hierarchy Structure**
```
Levels (e.g., Beginner 1, Beginner 2, Intermediate 1)
  └── Sections (thematic groupings like "Greetings", "Food")
      └── Lessons (individual practice sessions)
          └── Questions (5 different types)
```

**Why this structure?**
- Matches client's existing physical book structure
- Sections provide thematic organization without adding complexity
- Allows flexible content organization (variable number of sections/lessons per level)

### 2. **No Linear Progression**
- All levels unlocked by default
- Students can jump to any lesson
- **Rationale:** Client explicitly wanted students to explore freely. Older learners may want to skip ahead to relevant topics.

### 3. **Two Learning Modes**

**Mode 1: View All Words (Study Mode)**
- Quizlet-style vocabulary preview
- Students see all terms in a level/section before practicing
- No pressure, no scoring
- Available at both level and section pages

**Mode 2: Practice (Lesson Mode)**
- Interactive questions (5 types)
- Earn XP, track progress
- Can retry unlimited times

**Rationale:** Older learners prefer to "study first, test later" rather than learning through trial-and-error.

### 4. **Simplified Gamification**
- ✅ **Keep:** XP points, streaks, progress tracking
- ❌ **Remove:** Lives/hearts, stars, aggressive notifications, leaderboards
- **Rationale:** Reduce stress for older learners. Focus on encouragement, not competition.

### 5. **Question Type Consolidation**
Originally planned 6 types, consolidated to 5:
- **MCQ** (absorbed "Translation" - both are multiple choice conceptually)
- **Fill in Blank**
- **Construct Sentence** (word bank, arrange in order)
- **Typing** (absorbed "Listening" - both involve typing answers)
- **Match Pairs**

**Rationale:** Fewer question types = simpler admin UI for non-technical client.

### 6. **Flatrate XP System**
- Every question worth 10 XP (regardless of type or difficulty)
- No deduction for wrong answers
- **Rationale:** Keep scoring simple and encouraging. No punishment for mistakes.

### 7. **Completion Threshold**
- Lesson marked "complete" when student gets **≥25% correct**
- Students can retry lessons unlimited times for more XP
- **Rationale:** Low barrier to completion reduces frustration, but still tracks engagement.

### 8. **Text-to-Speech (TTS) Default**
- Google Cloud TTS generates audio for all Indonesian/Dutch text
- Client can optionally record custom audio to override TTS
- **Rationale:** Saves client hours of recording. Good enough quality for v1.

### 9. **Email Whitelist Registration**
- Only pre-approved emails can register
- Client maintains list of students with active subscriptions
- **Rationale:** App is not public - only for paying students. Prevents unauthorized access.

### 10. **Admin Panel Mirrors Student UI**
- Admin sees same level/section/lesson structure
- "+ Add" buttons and edit icons appear inline
- **Rationale:** Makes it intuitive for non-technical client. She can "edit what she sees."

---

## Database Architecture

### Complete Schema

```sql
-- ============================================
-- CONTENT STRUCTURE
-- ============================================

CREATE TABLE public.levels (
  id SERIAL PRIMARY KEY,
  name VARCHAR NOT NULL, -- e.g., "Beginner 1"
  order_number INT NOT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE public.sections (
  id SERIAL PRIMARY KEY,
  level_id INT NOT NULL REFERENCES levels(id) ON DELETE CASCADE,
  name VARCHAR NOT NULL, -- e.g., "Greetings", "Food"
  order_number INT NOT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE public.lessons (
  id SERIAL PRIMARY KEY,
  section_id INT NOT NULL REFERENCES sections(id) ON DELETE CASCADE,
  name VARCHAR NOT NULL,
  order_number INT NOT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE public.questions (
  id SERIAL PRIMARY KEY,
  lesson_id INT NOT NULL REFERENCES lessons(id) ON DELETE CASCADE,
  question_type VARCHAR NOT NULL 
    CHECK (question_type IN ('mcq', 'fill_in_blank', 'construct_sentence', 'typing', 'match_pairs')),
  question_text TEXT, -- Nullable (e.g., typing questions may only have audio)
  question_audio_url TEXT, -- URL to MP3 in Supabase Storage
  order_number INT NOT NULL,
  points_full INT NOT NULL DEFAULT 10, -- Flatrate 10 XP per question
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- ============================================
-- QUESTION TYPE DATA TABLES
-- ============================================

-- MCQ: Multiple choice with 2-4 options
CREATE TABLE public.mcq_options (
  id SERIAL PRIMARY KEY,
  question_id INT NOT NULL REFERENCES questions(id) ON DELETE CASCADE,
  option_text VARCHAR NOT NULL,
  option_audio_url TEXT, -- TTS-generated or custom recording
  is_correct BOOLEAN DEFAULT false,
  order_number INT NOT NULL
);

-- Fill in Blank: Sentence with missing word
CREATE TABLE public.fill_in_blank_data (
  id SERIAL PRIMARY KEY,
  question_id INT NOT NULL UNIQUE REFERENCES questions(id) ON DELETE CASCADE,
  sentence_template TEXT NOT NULL, -- e.g., "Saya ___ nasi goreng"
  correct_answer TEXT NOT NULL, -- e.g., "makan"
  accepted_alternatives JSONB, -- ["makan", "memakan"] for fuzzy matching
  correct_answer_audio_url TEXT
);

-- Construct Sentence: Word bank, arrange in correct order
CREATE TABLE public.construct_sentence_word_bank (
  id SERIAL PRIMARY KEY,
  question_id INT NOT NULL REFERENCES questions(id) ON DELETE CASCADE,
  word TEXT NOT NULL,
  correct_position INT NOT NULL, -- 0-indexed position in correct sentence
  is_distractor BOOLEAN DEFAULT false -- Extra words to make it harder
);

-- Typing: Hear audio or see text, type the answer
CREATE TABLE public.typing_data (
  id SERIAL PRIMARY KEY,
  question_id INT NOT NULL UNIQUE REFERENCES questions(id) ON DELETE CASCADE,
  dutch_text TEXT, -- Nullable if audio-only question
  dutch_audio_url TEXT, -- Nullable if text-only question
  correct_indonesian TEXT NOT NULL,
  correct_indonesian_audio_url TEXT,
  accepted_alternatives JSONB -- For fuzzy matching
);

-- Match Pairs: Click to match 5 Dutch words with 5 Indonesian words
CREATE TABLE public.match_pairs_data (
  id SERIAL PRIMARY KEY,
  question_id INT NOT NULL REFERENCES questions(id) ON DELETE CASCADE,
  dutch_word VARCHAR NOT NULL,
  dutch_audio_url TEXT,
  indonesian_word VARCHAR NOT NULL,
  indonesian_audio_url TEXT,
  pair_number INT NOT NULL -- 1-5 for grouping correct pairs
);

-- ============================================
-- USER MANAGEMENT
-- ============================================

CREATE TABLE public.users (
  id UUID PRIMARY KEY REFERENCES auth.users(id), -- Supabase Auth integration
  name VARCHAR NOT NULL,
  email VARCHAR NOT NULL UNIQUE,
  is_admin BOOLEAN DEFAULT false,
  total_xp INT DEFAULT 0,
  current_streak INT DEFAULT 0,
  longest_streak INT DEFAULT 0,
  last_activity_date DATE,
  last_lesson_id INT REFERENCES lessons(id) ON DELETE SET NULL, -- "Continue where you left off"
  whitelisted_email VARCHAR REFERENCES allowed_emails(email),
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE public.allowed_emails (
  email VARCHAR PRIMARY KEY,
  student_name VARCHAR, -- Optional: track who this is for
  added_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  added_by UUID REFERENCES users(id) ON DELETE SET NULL
);

-- ============================================
-- PROGRESS TRACKING
-- ============================================

CREATE TABLE public.user_lesson_progress (
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  lesson_id INT NOT NULL REFERENCES lessons(id) ON DELETE CASCADE,
  status VARCHAR DEFAULT 'not_started' 
    CHECK (status IN ('not_started', 'in_progress', 'completed')),
  xp_earned INT DEFAULT 0,
  completed_at TIMESTAMP,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (user_id, lesson_id)
);

CREATE TABLE public.user_question_attempts (
  id SERIAL PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  question_id INT NOT NULL REFERENCES questions(id) ON DELETE CASCADE,
  attempt_number INT NOT NULL, -- 1st try, 2nd try, etc.
  is_correct BOOLEAN NOT NULL,
  xp_earned INT NOT NULL,
  user_answer TEXT, -- What they typed/selected (for analytics)
  time_taken_seconds INT,
  attempted_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE public.user_streak_history (
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  activity_date DATE NOT NULL,
  xp_earned_that_day INT DEFAULT 0,
  PRIMARY KEY (user_id, activity_date)
);
```

### Key Relationships

```
levels (1) ----< (N) sections
sections (1) ----< (N) lessons
lessons (1) ----< (N) questions
questions (1) ----< (N) mcq_options (if MCQ)
questions (1) ---- (1) fill_in_blank_data (if Fill in Blank)
questions (1) ----< (N) construct_sentence_word_bank (if Construct Sentence)
questions (1) ---- (1) typing_data (if Typing)
questions (1) ----< (N) match_pairs_data (if Match Pairs)

users (1) ----< (N) user_lesson_progress
users (1) ----< (N) user_question_attempts
users (1) ----< (N) user_streak_history
```

### Important Indexing

```sql
-- Performance indexes for common queries
CREATE INDEX idx_sections_level ON sections(level_id, order_number);
CREATE INDEX idx_lessons_section ON lessons(section_id, order_number);
CREATE INDEX idx_questions_lesson ON questions(lesson_id, order_number);
CREATE INDEX idx_user_progress ON user_lesson_progress(user_id, status);
CREATE INDEX idx_user_attempts ON user_question_attempts(user_id, question_id);
CREATE INDEX idx_streak_history ON user_streak_history(user_id, activity_date DESC);
```

---

## Question Types Specification

### 1. MCQ (Multiple Choice Questions)

**Purpose:** Test vocabulary recognition (both Dutch → Indonesian and Indonesian → Dutch)

**Database Structure:**
- `questions` table: stores question text, optional audio
- `mcq_options` table: 2-4 options per question

**Example 1: Text-based (Dutch → Indonesian)**
```
Question: "Which of the following means 'dog'?"
Options (with audio):
  - Kucing (cat) 🔊
  - Anjing (dog) 🔊 ✓ Correct
  - Burung (bird) 🔊
  - Ikan (fish) 🔊
```

**Example 2: Audio-based (Listen → Dutch)**
```
Question: [Audio plays: "Selamat pagi"]
Options (text only):
  - Good morning ✓ Correct
  - Good night
  - Hello
  - Goodbye
```

**Data Shape:**
```javascript
{
  id: 1,
  lesson_id: 5,
  question_type: "mcq",
  question_text: "Which of the following means 'dog'?",
  question_audio_url: null,
  order_number: 1,
  points_full: 10,
  options: [
    { id: 1, option_text: "Kucing", option_audio_url: "https://...", is_correct: false, order_number: 1 },
    { id: 2, option_text: "Anjing", option_audio_url: "https://...", is_correct: true, order_number: 2 },
    { id: 3, option_text: "Burung", option_audio_url: "https://...", is_correct: false, order_number: 3 },
    { id: 4, option_text: "Ikan", option_audio_url: "https://...", is_correct: false, order_number: 4 }
  ]
}
```

**Validation Logic:**
```javascript
function validateMCQ(selectedOptionId, question) {
  const selectedOption = question.options.find(o => o.id === selectedOptionId);
  return selectedOption?.is_correct === true;
}
```

**Admin Creation Flow:**
1. Enter question text (e.g., "Which means 'dog'?")
2. Add 2-4 options
3. For each option:
   - Enter text
   - Mark one as correct
   - Audio auto-generated via TTS (or upload custom)
4. Preview and save

---

### 2. Fill in Blank

**Purpose:** Test recall of specific words in context

**Database Structure:**
- `questions` table: basic info
- `fill_in_blank_data` table: sentence template + correct answer

**Example:**
```
Sentence: "Saya ___ nasi goreng"
Correct answer: "makan"
Accepted alternatives: ["makan", "memakan"] (fuzzy matching)
```

**UI Display:**
```
┌─────────────────────────────────┐
│ Saya [___________] nasi goreng  │
│                                 │
│ [Virtual Indonesian Keyboard]   │
│                                 │
│ [Submit Answer]                 │
└─────────────────────────────────┘
```

**Data Shape:**
```javascript
{
  id: 2,
  lesson_id: 5,
  question_type: "fill_in_blank",
  question_text: null, // Not used, template is in fill_in_blank_data
  question_audio_url: "https://...saya-makan.mp3", // Sentence audio
  order_number: 2,
  points_full: 10,
  fill_in_blank_data: {
    sentence_template: "Saya ___ nasi goreng",
    correct_answer: "makan",
    accepted_alternatives: ["makan", "memakan"],
    correct_answer_audio_url: "https://...makan.mp3"
  }
}
```

**Validation Logic (Fuzzy Matching):**
```javascript
function validateFillInBlank(userAnswer, question) {
  const normalized = userAnswer.trim().toLowerCase();
  const correct = question.fill_in_blank_data.correct_answer.toLowerCase();
  const alternatives = question.fill_in_blank_data.accepted_alternatives?.map(a => a.toLowerCase()) || [];
  
  // Exact match
  if (normalized === correct || alternatives.includes(normalized)) {
    return true;
  }
  
  // Fuzzy match (Levenshtein distance ≤ 2)
  if (levenshteinDistance(normalized, correct) <= 2) {
    return true;
  }
  
  return false;
}
```

**Admin Creation Flow:**
1. Enter sentence with `___` placeholder: "Saya ___ nasi goreng"
2. Enter correct answer: "makan"
3. Optionally add alternatives: "memakan"
4. Audio auto-generated for full sentence + correct answer
5. Preview and save

---

### 3. Construct Sentence

**Purpose:** Test understanding of word order and sentence structure

**Database Structure:**
- `questions` table: basic info
- `construct_sentence_word_bank` table: words with correct positions + distractors

**Example:**
```
Question: "Arrange the words to say 'I like to eat fried rice'"
Word bank (shuffled): [makan, suka, Saya, nasi goreng, minum (distractor)]
Correct order: Saya suka makan nasi goreng
```

**UI Display:**
```
┌───────────────────────────────────────┐
│ Arrange the words:                    │
│                                       │
│ [suka] [Saya] [nasi goreng] [makan]  │ ← Draggable word chips
│ [minum]                               │
│                                       │
│ ┌─────────────────────────────────┐  │
│ │ [Drop words here to construct]  │  │ ← Drop zone
│ └─────────────────────────────────┘  │
│                                       │
│ [Check Answer]                        │
└───────────────────────────────────────┘
```

**Data Shape:**
```javascript
{
  id: 3,
  lesson_id: 5,
  question_type: "construct_sentence",
  question_text: "Arrange the words to say 'I like to eat fried rice'",
  question_audio_url: null,
  order_number: 3,
  points_full: 10,
  word_bank: [
    { word: "Saya", correct_position: 0, is_distractor: false },
    { word: "suka", correct_position: 1, is_distractor: false },
    { word: "makan", correct_position: 2, is_distractor: false },
    { word: "nasi goreng", correct_position: 3, is_distractor: false },
    { word: "minum", correct_position: -1, is_distractor: true } // Not used
  ]
}
```

**Validation Logic:**
```javascript
function validateConstructSentence(userOrder, question) {
  // userOrder = ["Saya", "suka", "makan", "nasi goreng"]
  
  const correctWords = question.word_bank
    .filter(w => !w.is_distractor)
    .sort((a, b) => a.correct_position - b.correct_position)
    .map(w => w.word);
  
  // Compare arrays
  if (userOrder.length !== correctWords.length) return false;
  
  for (let i = 0; i < correctWords.length; i++) {
    if (userOrder[i].trim().toLowerCase() !== correctWords[i].trim().toLowerCase()) {
      return false;
    }
  }
  
  return true;
}
```

**Admin Creation Flow:**
1. Enter question prompt: "Arrange the words to say 'I like to eat fried rice'"
2. Enter words in correct order:
   - Word 1: "Saya"
   - Word 2: "suka"
   - Word 3: "makan"
   - Word 4: "nasi goreng"
3. Optionally add distractor words: "minum"
4. System assigns `correct_position` automatically
5. Preview (words shuffled) and save

---

### 4. Typing

**Purpose:** Test listening comprehension and spelling

**Database Structure:**
- `questions` table: stores audio URL
- `typing_data` table: correct answer + alternatives

**Example 1: Audio-only (Listen and type)**
```
[Audio plays: "Selamat pagi"]
[Replay button] [Slow speed button]

Type what you heard:
[________________________]
[Virtual Indonesian Keyboard]

Correct answer: "Selamat pagi"
```

**Example 2: Text prompt (See Dutch, type Indonesian)**
```
Translate to Indonesian:
"Good morning"

[________________________]
[Virtual Indonesian Keyboard]

Correct answer: "Selamat pagi"
```

**Data Shape:**
```javascript
{
  id: 4,
  lesson_id: 5,
  question_type: "typing",
  question_text: null, // Or "Translate to Indonesian: 'Good morning'"
  question_audio_url: "https://...selamat-pagi.mp3",
  order_number: 4,
  points_full: 10,
  typing_data: {
    dutch_text: "Good morning", // Nullable if audio-only
    dutch_audio_url: null,
    correct_indonesian: "Selamat pagi",
    correct_indonesian_audio_url: "https://...selamat-pagi.mp3",
    accepted_alternatives: ["selamat pagi", "Selamat Pagi"] // Case variations
  }
}
```

**Validation Logic (Fuzzy):**
```javascript
function validateTyping(userAnswer, question) {
  const normalized = userAnswer.trim().toLowerCase();
  const correct = question.typing_data.correct_indonesian.toLowerCase();
  const alternatives = question.typing_data.accepted_alternatives?.map(a => a.toLowerCase()) || [];
  
  // Exact match
  if (normalized === correct || alternatives.includes(normalized)) {
    return true;
  }
  
  // Fuzzy match (allow 1-2 typos)
  if (levenshteinDistance(normalized, correct) <= 2) {
    return true;
  }
  
  return false;
}
```

**Admin Creation Flow:**
1. Choose variant: "Audio-only" or "Text prompt"
2. If audio-only:
   - Upload/record audio or enter text for TTS
   - Enter correct Indonesian text
3. If text prompt:
   - Enter Dutch text
   - Enter correct Indonesian translation
4. Optionally add accepted alternatives
5. Preview and save

---

### 5. Match Pairs

**Purpose:** Test vocabulary matching and recognition

**Database Structure:**
- `questions` table: basic info
- `match_pairs_data` table: 5 pairs of Dutch-Indonesian words

**Example:**
```
Match the Dutch words with their Indonesian translations:

Dutch          Indonesian
------         ----------
Hallo          Terima kasih
Goedemorgen    Hallo
Dank je        Apa kabar
Hoe gaat het   Selamat pagi
Tot ziens      Sampai jumpa

(Student clicks pairs to match)
```

**UI Display:**
```
┌───────────────────────────────────────┐
│ Match the pairs:                      │
│                                       │
│ Dutch            Indonesian           │
│ ─────────────    ─────────────        │
│ [ Hallo     ]    [ Terima kasih ]    │
│ [Goedemorgen]    [ Hallo         ]   │
│ [ Dank je   ]    [ Apa kabar    ]    │
│ [Hoe gaat het]   [Selamat pagi  ]    │
│ [ Tot ziens ]    [Sampai jumpa  ]    │
│                                       │
│ (Click pairs to match)                │
│                                       │
│ [Check Answers]                       │
└───────────────────────────────────────┘
```

**Data Shape:**
```javascript
{
  id: 5,
  lesson_id: 5,
  question_type: "match_pairs",
  question_text: "Match the Dutch words with their Indonesian translations",
  question_audio_url: null,
  order_number: 5,
  points_full: 10,
  pairs: [
    { pair_number: 1, dutch_word: "Hallo", indonesian_word: "Hallo", dutch_audio_url: "...", indonesian_audio_url: "..." },
    { pair_number: 2, dutch_word: "Goedemorgen", indonesian_word: "Selamat pagi", dutch_audio_url: "...", indonesian_audio_url: "..." },
    { pair_number: 3, dutch_word: "Dank je", indonesian_word: "Terima kasih", dutch_audio_url: "...", indonesian_audio_url: "..." },
    { pair_number: 4, dutch_word: "Hoe gaat het", indonesian_word: "Apa kabar", dutch_audio_url: "...", indonesian_audio_url: "..." },
    { pair_number: 5, dutch_word: "Tot ziens", indonesian_word: "Sampai jumpa", dutch_audio_url: "...", indonesian_audio_url: "..." }
  ]
}
```

**Validation Logic:**
```javascript
function validateMatchPairs(userMatches, question) {
  // userMatches = [{ dutch: "Hallo", indonesian: "Hallo" }, ...]
  
  for (const userMatch of userMatches) {
    const correctPair = question.pairs.find(p => p.dutch_word === userMatch.dutch);
    if (!correctPair || correctPair.indonesian_word !== userMatch.indonesian) {
      return false;
    }
  }
  
  return true;
}
```

**Admin Creation Flow:**
1. Enter question prompt (optional): "Match the Dutch words..."
2. Add 5 pairs:
   - Pair 1: Dutch "Hallo" → Indonesian "Hallo"
   - Pair 2: Dutch "Goedemorgen" → Indonesian "Selamat pagi"
   - (etc.)
3. Audio auto-generated for each word (both sides)
4. Preview (words shuffled on right side) and save

---

## User Flows

### Student Flow 1: Registration

```
1. Student opens mobile app
2. Clicks "Sign Up"
3. Enters email + password + name
4. Backend checks if email exists in `allowed_emails` table
   - If YES: Create account, log in
   - If NO: Show error "Email not authorized. Contact your instructor."
5. Student lands on Home screen (see all levels)
```

**Implementation Note:**
```javascript
// Supabase Auth trigger checks whitelist
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger AS $$
BEGIN
  -- Check whitelist
  IF NOT EXISTS (SELECT 1 FROM public.allowed_emails WHERE email = NEW.email) THEN
    RAISE EXCEPTION 'Email % is not authorized', NEW.email;
  END IF;
  
  -- Create user record
  INSERT INTO public.users (id, email, name, whitelisted_email)
  VALUES (NEW.id, NEW.email, COALESCE(NEW.raw_user_meta_data->>'name', ''), NEW.email);
  
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;
```

---

### Student Flow 2: Browsing Content

```
1. Home Screen: Shows all levels
   - Beginner 1 (unlocked)
   - Beginner 2 (unlocked)
   - Intermediate 1 (unlocked)
   - etc.
   
2. Tap "Beginner 1"
   → Level Detail Screen
   
3. Level Detail Screen shows:
   - [View All Words] button (top)
   - List of Sections:
     ├── Section 1: Greetings
     │   ├── Lesson 1: Basic Hellos (✓ Completed)
     │   ├── Lesson 2: Goodbyes (In Progress)
     │   └── Lesson 3: Polite Forms (Not Started)
     │   [View Section Words]
     │
     ├── Section 2: Food
     │   ├── Lesson 1: Fruits
     │   └── Lesson 2: Meals
     │   [View Section Words]
   
4. Options:
   A. Tap [View All Words] → See all vocab in Beginner 1
   B. Tap [View Section Words] → See vocab just in that section
   C. Tap a Lesson → Start practicing
   D. Tap [Continue] button (if exists) → Jump to last lesson
```

---

### Student Flow 3: View All Words (Study Mode)

**At Level Page:**
```
1. Tap [View All Words] button
2. System generates terms from all lessons in that level
3. Display Quizlet-style grid:

┌─────────────────────────────────────┐
│ Terms in Beginner 1 (87 words)      │
│                                     │
│ ┌──────────┐  ┌──────────┐         │
│ │ Hallo 🔊 │  │ Terima   │         │
│ │   —      │  │ kasih 🔊 │         │
│ │ Hello    │  │   —      │         │
│ └──────────┘  │ Thank you│         │
│               └──────────┘         │
│ (scrollable grid...)               │
│                                     │
│ [Start Practicing]                  │
└─────────────────────────────────────┘

Tapping 🔊 plays audio (TTS or custom recording)
```

**At Section Page:**
```
Same as above, but only shows vocab from that section's lessons
```

**Generation Logic:**
See [View All Words Feature](#view-all-words-feature) section below for implementation.

---

### Student Flow 4: Taking a Lesson

```
1. Tap "Lesson 1: Basic Hellos"
2. Lesson Screen loads questions
   
   Header:
   ┌─────────────────────────────────────┐
   │ ← Lesson 1: Basic Hellos  Question 1/10 │
   │ XP: 50 | Streak: 3 🔥              │
   └─────────────────────────────────────┘
   
   Question Area:
   ┌─────────────────────────────────────┐
   │ [Question displays based on type]   │
   │                                     │
   │ (MCQ / Fill in Blank / etc.)       │
   │                                     │
   │ [Submit Answer]                     │
   └─────────────────────────────────────┘

3. Student answers question
4. System validates answer
5. Show feedback:
   - If CORRECT (first try):
     ✅ "Correct! +10 XP"
     [Next Question]
   
   - If WRONG (first try):
     ❌ "Not quite! Try again."
     [Try Again] [Skip]
     
   - If CORRECT (second+ try):
     ✅ "Correct! +10 XP"
     [Next Question]
     
   - If SKIP:
     Shows correct answer
     [Next Question]

6. Repeat for all questions

7. Lesson Complete Screen:
   ┌─────────────────────────────────────┐
   │ Lesson Complete! 🎉                 │
   │                                     │
   │ Questions Correct: 8/10 (80%)       │
   │ XP Earned: 80                       │
   │ Total XP: 530                       │
   │ Streak: 3 days 🔥                  │
   │                                     │
   │ [Review Mistakes] [Next Lesson]    │
   │ [Retake Lesson]                    │
   └─────────────────────────────────────┘
```

**Completion Logic:**
- Lesson marked "completed" if student gets ≥25% correct
- XP always awarded (even if they fail)
- Can retry unlimited times for more XP

---

### Student Flow 5: Streak Tracking

```
Daily Activity Check:
- When student completes ANY lesson on a given day:
  1. Insert/update `user_streak_history` for today's date
  2. Check if yesterday has activity:
     - If YES: Increment `current_streak`
     - If NO: Reset `current_streak` to 1
  3. Update `longest_streak` if `current_streak` > `longest_streak`
  4. Update `last_activity_date` to today

Display on Home Screen:
┌─────────────────────────────────────┐
│ Welcome back, [Name]! 👋            │
│                                     │
│ 🔥 Current Streak: 7 days           │
│ 🏆 Longest Streak: 15 days          │
│ ⭐ Total XP: 1,250                  │
│                                     │
│ [Continue Learning]                 │
└─────────────────────────────────────┘
```

**Implementation:**
```javascript
async function updateStreak(userId) {
  const today = new Date().toISOString().split('T')[0];
  const yesterday = new Date(Date.now() - 86400000).toISOString().split('T')[0];
  
  // Record today's activity
  await db.query(`
    INSERT INTO user_streak_history (user_id, activity_date, xp_earned_that_day)
    VALUES ($1, $2, 0)
    ON CONFLICT (user_id, activity_date) DO NOTHING
  `, [userId, today]);
  
  // Check if yesterday has activity
  const yesterdayActivity = await db.query(`
    SELECT 1 FROM user_streak_history 
    WHERE user_id = $1 AND activity_date = $2
  `, [userId, yesterday]);
  
  if (yesterdayActivity.rows.length > 0) {
    // Extend streak
    await db.query(`
      UPDATE users 
      SET current_streak = current_streak + 1,
          longest_streak = GREATEST(longest_streak, current_streak + 1),
          last_activity_date = $2
      WHERE id = $1
    `, [userId, today]);
  } else {
    // Reset streak
    await db.query(`
      UPDATE users 
      SET current_streak = 1,
          longest_streak = GREATEST(longest_streak, 1),
          last_activity_date = $2
      WHERE id = $1
    `, [userId, today]);
  }
}
```

---

### Admin Flow 1: Login

```
1. Admin opens web admin panel (e.g., admin.app.com)
2. Logs in with Supabase Auth
3. System checks `users.is_admin = true`
4. If admin: Show admin dashboard
5. If not admin: Redirect to "Unauthorized"
```

---

### Admin Flow 2: Content Creation (Top-Down)

```
1. Admin Dashboard shows same structure as student app:
   
   ┌─────────────────────────────────────┐
   │ 🏠 Admin Dashboard                  │
   │                                     │
   │ Levels:                             │
   │ ├── 📚 Beginner 1       [✏️] [🗑️]  │
   │ │   ├── 📖 Greetings    [✏️] [🗑️]  │
   │ │   │   ├── 📝 Lesson 1 [✏️] [🗑️]  │
   │ │   │   └── ➕ Add Lesson           │
   │ │   └── ➕ Add Section              │
   │ └── ➕ Add Level                    │
   └─────────────────────────────────────┘

2. To add a level:
   - Click [➕ Add Level]
   - Modal opens: "Level Name: ___"
   - Enter "Beginner 3"
   - Save → Level created

3. To add a section:
   - Expand "Beginner 3"
   - Click [➕ Add Section]
   - Enter "Transportation"
   - Save → Section created

4. To add a lesson:
   - Expand "Transportation" section
   - Click [➕ Add Lesson]
   - Enter "Lesson 1: Vehicles"
   - Save → Lesson created

5. To add questions:
   - Click on "Lesson 1: Vehicles"
   - Question list appears (empty)
   - Click [➕ Add Question]
   - Select question type dropdown:
     - MCQ
     - Fill in Blank
     - Construct Sentence
     - Typing
     - Match Pairs
   - Fill out type-specific form (see below)
   - Save → Question added
```

---

### Admin Flow 3: Creating an MCQ Question

```
┌─────────────────────────────────────┐
│ Create MCQ Question                 │
│                                     │
│ Question Text:                      │
│ [Which means 'car'?_______________] │
│                                     │
│ Options:                            │
│ ┌─────────────────────────────────┐ │
│ │ 1. Text: [Mobil______________]  │ │
│ │    Audio: [Auto-generate TTS ▼] │ │
│ │    ☑️ Correct                   │ │
│ │    🔊 Preview                   │ │
│ └─────────────────────────────────┘ │
│ ┌─────────────────────────────────┐ │
│ │ 2. Text: [Sepeda_____________]  │ │
│ │    Audio: [Auto-generate TTS ▼] │ │
│ │    ☐ Correct                    │ │
│ │    🔊 Preview                   │ │
│ └─────────────────────────────────┘ │
│ ┌─────────────────────────────────┐ │
│ │ 3. Text: [Pesawat____________]  │ │
│ │    Audio: [Auto-generate TTS ▼] │ │
│ │    ☐ Correct                    │ │
│ │    🔊 Preview                   │ │
│ └─────────────────────────────────┘ │
│                                     │
│ [+ Add Another Option]              │
│                                     │
│ Points: [10_____]                   │
│                                     │
│ [Save Question] [Cancel]            │
└─────────────────────────────────────┘

Audio Options (per option):
- Auto-generate TTS (default)
- 🎤 Record Custom Audio
- 📁 Upload Audio File
```

**Behind the Scenes:**
1. When admin enters option text (e.g., "Mobil")
2. On blur/save, system calls Google TTS API:
   ```javascript
   const audioUrl = await generateTTS("Mobil", "id-ID");
   // Returns: "https://storage.supabase.co/.../mobil_12345.mp3"
   ```
3. Store URL in `mcq_options.option_audio_url`
4. Admin can preview audio before saving
5. If admin records custom audio, upload to Supabase Storage, replace URL

---

## API Endpoints

### Authentication

#### `POST /auth/signup`
**Request:**
```json
{
  "email": "student@example.com",
  "password": "securepass123",
  "name": "John Doe"
}
```

**Response (Success):**
```json
{
  "user": {
    "id": "uuid",
    "email": "student@example.com",
    "name": "John Doe"
  },
  "session": { "access_token": "...", "refresh_token": "..." }
}
```

**Response (Failure - Not Whitelisted):**
```json
{
  "error": "Email student@example.com is not authorized"
}
```

---

#### `POST /auth/login`
**Request:**
```json
{
  "email": "student@example.com",
  "password": "securepass123"
}
```

**Response:**
```json
{
  "user": { "id": "uuid", "email": "...", "name": "..." },
  "session": { "access_token": "...", "refresh_token": "..." }
}
```

---

### Content Endpoints

#### `GET /api/levels`
Fetch all levels with their sections (for home screen)

**Response:**
```json
{
  "levels": [
    {
      "id": 1,
      "name": "Beginner 1",
      "order_number": 1,
      "sections": [
        {
          "id": 1,
          "name": "Greetings",
          "order_number": 1,
          "lesson_count": 3
        },
        {
          "id": 2,
          "name": "Food",
          "order_number": 2,
          "lesson_count": 2
        }
      ]
    },
    {
      "id": 2,
      "name": "Beginner 2",
      "order_number": 2,
      "sections": [...]
    }
  ]
}
```

---

#### `GET /api/levels/:levelId`
Fetch level details with all sections and lessons (for level detail screen)

**Response:**
```json
{
  "id": 1,
  "name": "Beginner 1",
  "sections": [
    {
      "id": 1,
      "name": "Greetings",
      "order_number": 1,
      "lessons": [
        {
          "id": 1,
          "name": "Lesson 1: Basic Hellos",
          "order_number": 1,
          "user_progress": {
            "status": "completed",
            "xp_earned": 80,
            "completed_at": "2026-03-10T14:30:00Z"
          }
        },
        {
          "id": 2,
          "name": "Lesson 2: Goodbyes",
          "order_number": 2,
          "user_progress": {
            "status": "in_progress",
            "xp_earned": 30,
            "completed_at": null
          }
        }
      ]
    }
  ]
}
```

---

#### `GET /api/lessons/:lessonId`
Fetch lesson with all questions (for practice mode)

**Response:**
```json
{
  "id": 1,
  "name": "Lesson 1: Basic Hellos",
  "section": { "id": 1, "name": "Greetings" },
  "questions": [
    {
      "id": 1,
      "question_type": "mcq",
      "question_text": "Which means 'dog'?",
      "question_audio_url": null,
      "order_number": 1,
      "points_full": 10,
      "options": [
        { "id": 1, "option_text": "Kucing", "option_audio_url": "...", "is_correct": false, "order_number": 1 },
        { "id": 2, "option_text": "Anjing", "option_audio_url": "...", "is_correct": true, "order_number": 2 },
        { "id": 3, "option_text": "Burung", "option_audio_url": "...", "is_correct": false, "order_number": 3 }
      ]
    },
    {
      "id": 2,
      "question_type": "fill_in_blank",
      "question_text": null,
      "question_audio_url": "...",
      "order_number": 2,
      "points_full": 10,
      "fill_in_blank_data": {
        "sentence_template": "Saya ___ nasi goreng",
        "correct_answer": "makan",
        "accepted_alternatives": ["makan", "memakan"],
        "correct_answer_audio_url": "..."
      }
    },
    // ... more questions
  ]
}
```

---

#### `POST /api/lessons/:lessonId/submit`
Submit answers for a lesson

**Request:**
```json
{
  "answers": [
    {
      "question_id": 1,
      "answer": 2, // MCQ: option ID
      "attempt_number": 1,
      "time_taken_seconds": 5
    },
    {
      "question_id": 2,
      "answer": "makan", // Fill in blank: text
      "attempt_number": 1,
      "time_taken_seconds": 8
    },
    // ... all answers
  ]
}
```

**Response:**
```json
{
  "results": [
    {
      "question_id": 1,
      "is_correct": true,
      "xp_earned": 10,
      "correct_answer": "Anjing"
    },
    {
      "question_id": 2,
      "is_correct": true,
      "xp_earned": 10,
      "correct_answer": "makan"
    }
  ],
  "lesson_summary": {
    "total_questions": 10,
    "correct_count": 8,
    "percentage": 80,
    "total_xp_earned": 80,
    "status": "completed", // (because 80% >= 25%)
    "user_total_xp": 530,
    "current_streak": 3
  }
}
```

---

#### `GET /api/levels/:levelId/terms`
Generate vocabulary terms for "View All Words" feature

**Query Params:**
- `scope` (optional): "level" (default) or "section"
- `section_id` (required if scope=section)

**Response:**
```json
{
  "terms": [
    {
      "term": "Hallo",
      "definition": "Hello",
      "term_audio_url": "https://...hallo.mp3",
      "definition_audio_url": null,
      "source_type": "mcq",
      "source_question_id": 1
    },
    {
      "term": "Selamat pagi",
      "definition": "Good morning",
      "term_audio_url": "https://...selamat-pagi.mp3",
      "definition_audio_url": null,
      "source_type": "typing",
      "source_question_id": 5
    },
    // ... all terms
  ],
  "total_count": 87
}
```

---

### Progress Endpoints

#### `GET /api/users/me/progress`
Get current user's overall progress

**Response:**
```json
{
  "user": {
    "id": "uuid",
    "name": "John Doe",
    "email": "john@example.com",
    "total_xp": 1250,
    "current_streak": 7,
    "longest_streak": 15,
    "last_activity_date": "2026-03-16"
  },
  "progress": {
    "lessons_completed": 25,
    "lessons_in_progress": 3,
    "levels_started": 2
  },
  "last_lesson": {
    "id": 5,
    "name": "Lesson 3: Polite Forms",
    "section": { "name": "Greetings" },
    "level": { "name": "Beginner 1" }
  }
}
```

---

#### `GET /api/users/me/streak`
Get detailed streak history

**Response:**
```json
{
  "current_streak": 7,
  "longest_streak": 15,
  "history": [
    { "date": "2026-03-16", "xp_earned": 80 },
    { "date": "2026-03-15", "xp_earned": 50 },
    { "date": "2026-03-14", "xp_earned": 100 },
    // ... last 30 days
  ]
}
```

---

### Admin Endpoints

#### `POST /admin/levels`
Create a new level (admin only)

**Request:**
```json
{
  "name": "Beginner 3",
  "order_number": 3
}
```

**Response:**
```json
{
  "id": 3,
  "name": "Beginner 3",
  "order_number": 3,
  "created_at": "2026-03-16T10:00:00Z"
}
```

---

#### `POST /admin/sections`
Create a new section (admin only)

**Request:**
```json
{
  "level_id": 1,
  "name": "Transportation",
  "order_number": 3
}
```

**Response:**
```json
{
  "id": 10,
  "level_id": 1,
  "name": "Transportation",
  "order_number": 3,
  "created_at": "2026-03-16T10:05:00Z"
}
```

---

#### `POST /admin/lessons`
Create a new lesson (admin only)

**Request:**
```json
{
  "section_id": 10,
  "name": "Lesson 1: Vehicles",
  "order_number": 1
}
```

**Response:**
```json
{
  "id": 50,
  "section_id": 10,
  "name": "Lesson 1: Vehicles",
  "order_number": 1,
  "created_at": "2026-03-16T10:10:00Z"
}
```

---

#### `POST /admin/questions`
Create a new question (admin only)

**Request (MCQ example):**
```json
{
  "lesson_id": 50,
  "question_type": "mcq",
  "question_text": "Which means 'car'?",
  "question_audio_url": null,
  "order_number": 1,
  "points_full": 10,
  "mcq_options": [
    { "option_text": "Mobil", "is_correct": true, "order_number": 1, "generate_tts": true },
    { "option_text": "Sepeda", "is_correct": false, "order_number": 2, "generate_tts": true },
    { "option_text": "Pesawat", "is_correct": false, "order_number": 3, "generate_tts": true }
  ]
}
```

**Response:**
```json
{
  "id": 100,
  "lesson_id": 50,
  "question_type": "mcq",
  "question_text": "Which means 'car'?",
  "order_number": 1,
  "points_full": 10,
  "mcq_options": [
    { "id": 1, "option_text": "Mobil", "option_audio_url": "https://.../mobil.mp3", "is_correct": true, "order_number": 1 },
    { "id": 2, "option_text": "Sepeda", "option_audio_url": "https://.../sepeda.mp3", "is_correct": false, "order_number": 2 },
    { "id": 3, "option_text": "Pesawat", "option_audio_url": "https://.../pesawat.mp3", "is_correct": false, "order_number": 3 }
  ],
  "created_at": "2026-03-16T10:15:00Z"
}
```

---

#### `POST /admin/allowed-emails`
Add email to whitelist (admin only)

**Request:**
```json
{
  "email": "newstudent@example.com",
  "student_name": "Jane Smith"
}
```

**Response:**
```json
{
  "email": "newstudent@example.com",
  "student_name": "Jane Smith",
  "added_at": "2026-03-16T11:00:00Z"
}
```

---

#### `POST /admin/allowed-emails/bulk`
Bulk import emails from CSV/Excel (admin only)

**Request (multipart/form-data):**
```
File: students.csv
Content:
email,name
student1@example.com,John Doe
student2@example.com,Jane Smith
student3@example.com,Bob Johnson
```

**Response:**
```json
{
  "imported": 3,
  "failed": 0,
  "errors": []
}
```

---

## View All Words Feature

### Implementation

**Goal:** Generate a Quizlet-style vocabulary list from all questions in a level or section.

### Generation Logic (Backend)

```javascript
// GET /api/levels/:levelId/terms
async function getTermsForLevel(levelId, scope = 'level', sectionId = null) {
  const terms = [];
  
  // Step 1: Get all lesson IDs in scope
  let lessons;
  if (scope === 'section') {
    lessons = await db.query(`
      SELECT id FROM lessons WHERE section_id = $1
    `, [sectionId]);
  } else {
    lessons = await db.query(`
      SELECT l.id FROM lessons l
      JOIN sections s ON l.section_id = s.id
      WHERE s.level_id = $1
    `, [levelId]);
  }
  
  const lessonIds = lessons.rows.map(l => l.id);
  if (lessonIds.length === 0) return { terms: [], total_count: 0 };
  
  // Step 2: Extract from MCQ questions
  const mcqResults = await db.query(`
    SELECT 
      q.id as question_id,
      q.question_text as term,
      o.option_text as definition,
      o.option_audio_url as definition_audio_url
    FROM questions q
    JOIN mcq_options o ON q.id = o.question_id
    WHERE q.lesson_id = ANY($1)
      AND q.question_type = 'mcq'
      AND o.is_correct = true
  `, [lessonIds]);
  
  mcqResults.rows.forEach(row => {
    terms.push({
      term: row.term,
      definition: row.definition,
      term_audio_url: null, // MCQ questions usually don't have term audio
      definition_audio_url: row.definition_audio_url,
      source_type: 'mcq',
      source_question_id: row.question_id
    });
  });
  
  // Step 3: Extract from Fill in Blank
  const fillBlankResults = await db.query(`
    SELECT 
      q.id as question_id,
      f.sentence_template,
      f.correct_answer as definition,
      f.correct_answer_audio_url as definition_audio_url
    FROM questions q
    JOIN fill_in_blank_data f ON q.id = f.question_id
    WHERE q.lesson_id = ANY($1)
      AND q.question_type = 'fill_in_blank'
  `, [lessonIds]);
  
  fillBlankResults.rows.forEach(row => {
    // Extract context from sentence template
    // e.g., "Saya ___ nasi goreng" → term: "makan" (the blank word)
    const term = row.sentence_template; // Or just the blank word
    terms.push({
      term: term,
      definition: row.definition,
      term_audio_url: null,
      definition_audio_url: row.definition_audio_url,
      source_type: 'fill_in_blank',
      source_question_id: row.question_id
    });
  });
  
  // Step 4: Extract from Construct Sentence
  const constructResults = await db.query(`
    SELECT 
      q.id as question_id,
      string_agg(w.word, ' ' ORDER BY w.correct_position) as sentence
    FROM questions q
    JOIN construct_sentence_word_bank w ON q.id = w.question_id
    WHERE q.lesson_id = ANY($1)
      AND q.question_type = 'construct_sentence'
      AND w.is_distractor = false
    GROUP BY q.id
  `, [lessonIds]);
  
  constructResults.rows.forEach(row => {
    // For construct sentence, term = definition (the sentence itself)
    terms.push({
      term: row.sentence,
      definition: row.sentence,
      term_audio_url: null, // Could add later
      definition_audio_url: null,
      source_type: 'construct_sentence',
      source_question_id: row.question_id
    });
  });
  
  // Step 5: Extract from Typing questions
  const typingResults = await db.query(`
    SELECT 
      q.id as question_id,
      t.dutch_text as term,
      t.correct_indonesian as definition,
      t.dutch_audio_url as term_audio_url,
      t.correct_indonesian_audio_url as definition_audio_url
    FROM questions q
    JOIN typing_data t ON q.id = t.question_id
    WHERE q.lesson_id = ANY($1)
      AND q.question_type = 'typing'
  `, [lessonIds]);
  
  typingResults.rows.forEach(row => {
    terms.push({
      term: row.term || '(audio only)',
      definition: row.definition,
      term_audio_url: row.term_audio_url,
      definition_audio_url: row.definition_audio_url,
      source_type: 'typing',
      source_question_id: row.question_id
    });
  });
  
  // Step 6: Extract from Match Pairs
  const matchResults = await db.query(`
    SELECT 
      q.id as question_id,
      m.dutch_word as term,
      m.indonesian_word as definition,
      m.dutch_audio_url as term_audio_url,
      m.indonesian_audio_url as definition_audio_url
    FROM questions q
    JOIN match_pairs_data m ON q.id = m.question_id
    WHERE q.lesson_id = ANY($1)
      AND q.question_type = 'match_pairs'
  `, [lessonIds]);
  
  matchResults.rows.forEach(row => {
    terms.push({
      term: row.term,
      definition: row.definition,
      term_audio_url: row.term_audio_url,
      definition_audio_url: row.definition_audio_url,
      source_type: 'match_pairs',
      source_question_id: row.question_id
    });
  });
  
  // Step 7: Remove duplicates
  const uniqueTerms = removeDuplicates(terms);
  
  return {
    terms: uniqueTerms,
    total_count: uniqueTerms.length
  };
}

function removeDuplicates(terms) {
  const seen = new Map();
  return terms.filter(term => {
    const key = `${term.term.toLowerCase().trim()}:${term.definition.toLowerCase().trim()}`;
    if (seen.has(key)) return false;
    seen.set(key, true);
    return true;
  });
}
```

---

### Frontend Display (React Native)

```jsx
// ViewAllWordsScreen.jsx
import React, { useEffect, useState } from 'react';
import { View, Text, FlatList, TouchableOpacity, StyleSheet } from 'react-native';
import { Audio } from 'expo-av';

export default function ViewAllWordsScreen({ route }) {
  const { levelId, sectionId, scope } = route.params;
  const [terms, setTerms] = useState([]);
  const [loading, setLoading] = useState(true);
  
  useEffect(() => {
    fetchTerms();
  }, []);
  
  async function fetchTerms() {
    const url = scope === 'section' 
      ? `/api/levels/${levelId}/terms?scope=section&section_id=${sectionId}`
      : `/api/levels/${levelId}/terms`;
    
    const response = await fetch(url);
    const data = await response.json();
    setTerms(data.terms);
    setLoading(false);
  }
  
  async function playAudio(audioUrl, fallbackText, language) {
    if (audioUrl) {
      // Play recorded/TTS audio
      const { sound } = await Audio.Sound.createAsync({ uri: audioUrl });
      await sound.playAsync();
    } else {
      // Fallback to device TTS (if available)
      // Note: This is platform-specific implementation
      console.log('Play TTS:', fallbackText, language);
    }
  }
  
  if (loading) {
    return <View style={styles.container}><Text>Loading terms...</Text></View>;
  }
  
  return (
    <View style={styles.container}>
      <Text style={styles.header}>Terms in this set ({terms.length})</Text>
      
      <FlatList
        data={terms}
        keyExtractor={(item, index) => `${item.source_question_id}-${index}`}
        numColumns={2}
        renderItem={({ item }) => (
          <View style={styles.termCard}>
            <View style={styles.termFront}>
              <Text style={styles.termText}>{item.term}</Text>
              {item.term_audio_url && (
                <TouchableOpacity onPress={() => playAudio(item.term_audio_url, item.term, 'nl-NL')}>
                  <Text style={styles.audioIcon}>🔊</Text>
                </TouchableOpacity>
              )}
            </View>
            
            <View style={styles.divider} />
            
            <View style={styles.termBack}>
              <Text style={styles.definitionText}>{item.definition}</Text>
              {item.definition_audio_url && (
                <TouchableOpacity onPress={() => playAudio(item.definition_audio_url, item.definition, 'id-ID')}>
                  <Text style={styles.audioIcon}>🔊</Text>
                </TouchableOpacity>
              )}
            </View>
          </View>
        )}
      />
      
      <TouchableOpacity style={styles.startButton} onPress={() => navigation.navigate('Practice')}>
        <Text style={styles.startButtonText}>Start Practicing</Text>
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    padding: 16,
    backgroundColor: '#fff',
  },
  header: {
    fontSize: 20,
    fontWeight: 'bold',
    marginBottom: 16,
  },
  termCard: {
    flex: 1,
    margin: 8,
    padding: 16,
    backgroundColor: '#f5f5f5',
    borderRadius: 8,
    minHeight: 120,
  },
  termFront: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  termText: {
    fontSize: 18,
    fontWeight: '600',
    flex: 1,
  },
  divider: {
    height: 1,
    backgroundColor: '#ccc',
    marginVertical: 8,
  },
  termBack: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  definitionText: {
    fontSize: 16,
    color: '#555',
    flex: 1,
  },
  audioIcon: {
    fontSize: 24,
    marginLeft: 8,
  },
  startButton: {
    backgroundColor: '#007AFF',
    padding: 16,
    borderRadius: 8,
    alignItems: 'center',
    marginTop: 16,
  },
  startButtonText: {
    color: '#fff',
    fontSize: 18,
    fontWeight: 'bold',
  },
});
```

---

### Caching Strategy (Optional)

For performance, cache generated terms:

```javascript
// Server-side caching with Redis or in-memory
const cache = new Map();
const CACHE_TTL = 5 * 60 * 1000; // 5 minutes

async function getTermsForLevel(levelId, scope, sectionId) {
  const cacheKey = `terms:${levelId}:${scope}:${sectionId || 'all'}`;
  
  // Check cache
  const cached = cache.get(cacheKey);
  if (cached && Date.now() - cached.timestamp < CACHE_TTL) {
    return cached.data;
  }
  
  // Generate fresh
  const terms = await generateTermsFromQuestions(levelId, scope, sectionId);
  
  // Cache it
  cache.set(cacheKey, {
    data: terms,
    timestamp: Date.now()
  });
  
  return terms;
}

// Invalidate cache when questions are modified
async function onQuestionUpdated(questionId) {
  // Get affected level/section
  const question = await db.query('SELECT lesson_id FROM questions WHERE id = $1', [questionId]);
  const lesson = await db.query('SELECT section_id FROM lessons WHERE id = $1', [question.lesson_id]);
  const section = await db.query('SELECT level_id FROM sections WHERE id = $1', [lesson.section_id]);
  
  // Clear all caches for this level
  for (const [key] of cache) {
    if (key.startsWith(`terms:${section.level_id}:`)) {
      cache.delete(key);
    }
  }
}
```

---

## Audio System (TTS)

### Google Cloud Text-to-Speech Integration

#### Setup

1. **Create Google Cloud Project**
   - Go to [Google Cloud Console](https://console.cloud.google.com)
   - Create new project: "indonesian-learning-app"
   - Enable "Cloud Text-to-Speech API"

2. **Create Service Account**
   - IAM & Admin → Service Accounts → Create
   - Name: "tts-service"
   - Grant role: "Cloud Text-to-Speech User"
   - Create JSON key, download it

3. **Store Credentials**
   - Add to environment variables (never commit to git):
     ```
     GOOGLE_APPLICATION_CREDENTIALS=/path/to/service-account-key.json
     ```

#### Implementation (Backend)

```javascript
// utils/tts.js
const textToSpeech = require('@google-cloud/text-to-speech');
const { createClient } = require('@supabase/supabase-js');

const ttsClient = new textToSpeech.TextToSpeechClient();
const supabase = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SERVICE_KEY);

/**
 * Generate audio from text using Google TTS
 * @param {string} text - Text to convert to speech
 * @param {string} languageCode - 'id-ID' (Indonesian) or 'nl-NL' (Dutch)
 * @param {string} prefix - Filename prefix (e.g., 'mcq_option', 'typing_question')
 * @returns {Promise<string>} - Public URL of uploaded audio file
 */
async function generateTTS(text, languageCode = 'id-ID', prefix = 'tts') {
  // Step 1: Call Google TTS API
  const request = {
    input: { text },
    voice: {
      languageCode,
      ssmlGender: 'NEUTRAL', // Or 'FEMALE' / 'MALE'
    },
    audioConfig: {
      audioEncoding: 'MP3',
      speakingRate: 0.9, // Slightly slower for learners
      pitch: 0,
    },
  };

  const [response] = await ttsClient.synthesizeSpeech(request);
  const audioContent = response.audioContent;

  // Step 2: Generate filename
  const timestamp = Date.now();
  const sanitizedText = text
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '-')
    .substring(0, 30);
  const filename = `${prefix}_${sanitizedText}_${timestamp}.mp3`;
  const filePath = `question-audio/${filename}`;

  // Step 3: Upload to Supabase Storage
  const { data, error } = await supabase.storage
    .from('question-audio')
    .upload(filePath, audioContent, {
      contentType: 'audio/mpeg',
      cacheControl: '3600',
      upsert: false,
    });

  if (error) {
    throw new Error(`Failed to upload audio: ${error.message}`);
  }

  // Step 4: Get public URL
  const { data: urlData } = supabase.storage
    .from('question-audio')
    .getPublicUrl(filePath);

  return urlData.publicUrl;
}

/**
 * Generate slow-speed audio for listening questions
 */
async function generateSlowTTS(text, languageCode = 'id-ID') {
  const request = {
    input: { text },
    voice: { languageCode, ssmlGender: 'NEUTRAL' },
    audioConfig: {
      audioEncoding: 'MP3',
      speakingRate: 0.6, // Much slower
      pitch: 0,
    },
  };

  const [response] = await ttsClient.synthesizeSpeech(request);
  const audioContent = response.audioContent;

  const timestamp = Date.now();
  const sanitizedText = text.toLowerCase().replace(/[^a-z0-9]/g, '-').substring(0, 30);
  const filename = `slow_${sanitizedText}_${timestamp}.mp3`;
  const filePath = `question-audio/${filename}`;

  const { data, error } = await supabase.storage
    .from('question-audio')
    .upload(filePath, audioContent, {
      contentType: 'audio/mpeg',
      cacheControl: '3600',
    });

  if (error) throw new Error(`Failed to upload slow audio: ${error.message}`);

  const { data: urlData } = supabase.storage
    .from('question-audio')
    .getPublicUrl(filePath);

  return urlData.publicUrl;
}

module.exports = { generateTTS, generateSlowTTS };
```

#### Usage in Admin Question Creation

```javascript
// POST /admin/questions (MCQ example)
app.post('/admin/questions', async (req, res) => {
  const { lesson_id, question_type, question_text, mcq_options, ...rest } = req.body;
  
  // Step 1: Create question
  const question = await db.query(`
    INSERT INTO questions (lesson_id, question_type, question_text, order_number, points_full)
    VALUES ($1, $2, $3, $4, $5)
    RETURNING *
  `, [lesson_id, question_type, question_text, rest.order_number, 10]);
  
  const questionId = question.rows[0].id;
  
  // Step 2: Create options with TTS
  const createdOptions = [];
  for (const option of mcq_options) {
    let audioUrl = null;
    
    // Generate TTS if requested (and no custom audio provided)
    if (option.generate_tts && !option.custom_audio_url) {
      audioUrl = await generateTTS(option.option_text, 'id-ID', `mcq_option`);
    } else if (option.custom_audio_url) {
      audioUrl = option.custom_audio_url;
    }
    
    const optionRecord = await db.query(`
      INSERT INTO mcq_options (question_id, option_text, option_audio_url, is_correct, order_number)
      VALUES ($1, $2, $3, $4, $5)
      RETURNING *
    `, [questionId, option.option_text, audioUrl, option.is_correct, option.order_number]);
    
    createdOptions.push(optionRecord.rows[0]);
  }
  
  res.json({
    id: questionId,
    ...question.rows[0],
    mcq_options: createdOptions
  });
});
```

#### Cost Estimation

**Google Cloud TTS Pricing (as of 2026):**
- Standard voices: $4 per 1 million characters
- WaveNet voices: $16 per 1 million characters

**Example calculation for 100 questions:**
- Average word length: 10 characters
- 4 options per MCQ: 40 characters
- 100 questions × 40 chars = 4,000 characters
- Cost: $0.016 (negligible)

**For entire app (1000 questions):**
- ~40,000 characters
- Cost: ~$0.16

**Recommendation:** Use Standard voices for v1, upgrade to WaveNet if client wants higher quality later.

---

### Custom Audio Recording (Admin Panel)

Allow admin to override TTS with custom recordings:

```jsx
// AdminQuestionForm.jsx (MCQ option)
function MCQOptionInput({ option, onChange }) {
  const [recording, setRecording] = useState(null);
  const [audioUrl, setAudioUrl] = useState(option.option_audio_url);
  
  async function startRecording() {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    const mediaRecorder = new MediaRecorder(stream);
    const chunks = [];
    
    mediaRecorder.ondataavailable = (e) => chunks.push(e.data);
    mediaRecorder.onstop = async () => {
      const blob = new Blob(chunks, { type: 'audio/mp3' });
      const url = await uploadAudio(blob, `custom_${option.option_text}`);
      setAudioUrl(url);
      onChange({ ...option, option_audio_url: url, generate_tts: false });
    };
    
    mediaRecorder.start();
    setRecording(mediaRecorder);
  }
  
  function stopRecording() {
    recording.stop();
    setRecording(null);
  }
  
  async function uploadAudio(blob, filename) {
    const formData = new FormData();
    formData.append('audio', blob, `${filename}.mp3`);
    
    const response = await fetch('/api/upload-audio', {
      method: 'POST',
      body: formData,
    });
    
    const { url } = await response.json();
    return url;
  }
  
  return (
    <div className="option-input">
      <input 
        value={option.option_text} 
        onChange={(e) => onChange({ ...option, option_text: e.target.value })}
        placeholder="Option text"
      />
      
      <div className="audio-controls">
        {!recording && !audioUrl && (
          <>
            <button onClick={startRecording}>🎤 Record</button>
            <button onClick={() => onChange({ ...option, generate_tts: true })}>
              🔊 Use TTS
            </button>
          </>
        )}
        
        {recording && (
          <button onClick={stopRecording}>⏹️ Stop Recording</button>
        )}
        
        {audioUrl && (
          <>
            <audio src={audioUrl} controls />
            <button onClick={() => setAudioUrl(null)}>🗑️ Delete</button>
          </>
        )}
      </div>
    </div>
  );
}
```

---

## Progress Tracking & Gamification

### XP System

**Rules:**
- Every question worth 10 XP (flatrate)
- XP awarded regardless of correct/incorrect
- Can retry lessons unlimited times for more XP
- No XP penalty for wrong answers

**Implementation:**

```javascript
// After student submits lesson
async function awardXP(userId, lessonId, correctCount, totalQuestions) {
  const xpEarned = totalQuestions * 10; // Flatrate
  
  // Update user total XP
  await db.query(`
    UPDATE users 
    SET total_xp = total_xp + $1
    WHERE id = $2
  `, [xpEarned, userId]);
  
  // Update lesson progress
  const percentage = (correctCount / totalQuestions) * 100;
  const status = percentage >= 25 ? 'completed' : 'in_progress';
  
  await db.query(`
    INSERT INTO user_lesson_progress (user_id, lesson_id, xp_earned, status, completed_at)
    VALUES ($1, $2, $3, $4, $5)
    ON CONFLICT (user_id, lesson_id) 
    DO UPDATE SET 
      xp_earned = user_lesson_progress.xp_earned + $3,
      status = $4,
      completed_at = CASE 
        WHEN $4 = 'completed' AND user_lesson_progress.completed_at IS NULL 
        THEN NOW() 
        ELSE user_lesson_progress.completed_at 
      END,
      updated_at = NOW()
  `, [userId, lessonId, xpEarned, status, status === 'completed' ? new Date() : null]);
  
  return xpEarned;
}
```

---

### Streak System

**Rules:**
- Streak increments if student completes 1+ lesson per day
- Streak resets to 1 if they miss a day
- No "streak freeze" mechanic (too complex for v1)

**Implementation:**

```javascript
// Called after lesson completion
async function updateStreak(userId) {
  const now = new Date();
  const today = now.toISOString().split('T')[0];
  const yesterday = new Date(now - 86400000).toISOString().split('T')[0];
  
  // Record today's activity
  await db.query(`
    INSERT INTO user_streak_history (user_id, activity_date, xp_earned_that_day)
    VALUES ($1, $2, 0)
    ON CONFLICT (user_id, activity_date) 
    DO UPDATE SET xp_earned_that_day = user_streak_history.xp_earned_that_day + 10
  `, [userId, today]);
  
  // Check yesterday's activity
  const yesterdayResult = await db.query(`
    SELECT 1 FROM user_streak_history 
    WHERE user_id = $1 AND activity_date = $2
  `, [userId, yesterday]);
  
  if (yesterdayResult.rows.length > 0) {
    // Extend streak
    await db.query(`
      UPDATE users 
      SET 
        current_streak = current_streak + 1,
        longest_streak = GREATEST(longest_streak, current_streak + 1),
        last_activity_date = $2
      WHERE id = $1
    `, [userId, today]);
  } else {
    // Reset streak
    await db.query(`
      UPDATE users 
      SET 
        current_streak = 1,
        longest_streak = GREATEST(longest_streak, 1),
        last_activity_date = $2
      WHERE id = $1
    `, [userId, today]);
  }
  
  // Return updated streak
  const user = await db.query(`SELECT current_streak, longest_streak FROM users WHERE id = $1`, [userId]);
  return user.rows[0];
}
```

**Display Logic (Mobile):**

```jsx
// HomeScreen.jsx
function StreakDisplay({ currentStreak, longestStreak }) {
  return (
    <View style={styles.streakContainer}>
      <View style={styles.streakItem}>
        <Text style={styles.streakEmoji}>🔥</Text>
        <Text style={styles.streakNumber}>{currentStreak}</Text>
        <Text style={styles.streakLabel}>Day Streak</Text>
      </View>
      
      <View style={styles.streakItem}>
        <Text style={styles.streakEmoji}>🏆</Text>
        <Text style={styles.streakNumber}>{longestStreak}</Text>
        <Text style={styles.streakLabel}>Best Streak</Text>
      </View>
    </View>
  );
}
```

---

### Completion Threshold (25%)

**Why 25%?**
- Low barrier to reduce frustration for older learners
- Still requires some engagement (can't complete by guessing randomly)
- Encourages retry for better scores

**Implementation:**

```javascript
function calculateLessonStatus(correctCount, totalQuestions) {
  const percentage = (correctCount / totalQuestions) * 100;
  
  if (percentage >= 25) {
    return 'completed';
  } else if (correctCount > 0) {
    return 'in_progress';
  } else {
    return 'not_started';
  }
}
```

---

### "Continue Where You Left Off"

**Implementation:**

```javascript
// Update last_lesson_id whenever student starts a lesson
async function startLesson(userId, lessonId) {
  await db.query(`
    UPDATE users 
    SET last_lesson_id = $1
    WHERE id = $2
  `, [lessonId, userId]);
  
  // Also update lesson progress
  await db.query(`
    INSERT INTO user_lesson_progress (user_id, lesson_id, status)
    VALUES ($1, $2, 'in_progress')
    ON CONFLICT (user_id, lesson_id) DO NOTHING
  `, [userId, lessonId]);
}

// Fetch last lesson for "Continue" button
async function getLastLesson(userId) {
  const result = await db.query(`
    SELECT 
      l.id, l.name, 
      s.name as section_name,
      lv.name as level_name
    FROM lessons l
    JOIN sections s ON l.section_id = s.id
    JOIN levels lv ON s.level_id = lv.id
    WHERE l.id = (SELECT last_lesson_id FROM users WHERE id = $1)
  `, [userId]);
  
  return result.rows[0] || null;
}
```

**Display (Mobile):**

```jsx
// HomeScreen.jsx
function ContinueButton({ lastLesson, onPress }) {
  if (!lastLesson) return null;
  
  return (
    <TouchableOpacity style={styles.continueButton} onPress={onPress}>
      <Text style={styles.continueTitle}>Continue where you left off</Text>
      <Text style={styles.continueDetails}>
        {lastLesson.level_name} • {lastLesson.section_name} • {lastLesson.name}
      </Text>
    </TouchableOpacity>
  );
}
```

---

## Authentication & Authorization

### Email Whitelist System

**Flow:**

1. **Admin adds emails to whitelist**
   - Via admin panel: individual email entry
   - Via bulk import: CSV/Excel upload

2. **Student attempts to register**
   - Enter email, password, name
   - Backend checks if email exists in `allowed_emails` table
   - If YES: Create account
   - If NO: Block with error message

3. **Trigger handles account creation**
   - Supabase Auth trigger fires on new user
   - Checks whitelist
   - Creates user record in `public.users` table
   - Links to `allowed_emails` via `whitelisted_email` column

**Trigger Code:**

```sql
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
  -- Check if email is whitelisted
  IF NOT EXISTS (SELECT 1 FROM public.allowed_emails WHERE email = NEW.email) THEN
    RAISE EXCEPTION 'Email % is not authorized to register. Please contact your instructor.', NEW.email;
  END IF;
  
  -- Create user record
  INSERT INTO public.users (id, email, name, whitelisted_email)
  VALUES (
    NEW.id,
    NEW.email,
    COALESCE(NEW.raw_user_meta_data->>'name', 'Student'),
    NEW.email
  );
  
  RETURN NEW;
END;
$$;

-- Attach trigger to auth.users
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_new_user();
```

---

### Admin Authorization

**Middleware (Express example):**

```javascript
// middleware/auth.js
const { createClient } = require('@supabase/supabase-js');

const supabase = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SERVICE_KEY);

async function requireAuth(req, res, next) {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Unauthorized' });
  }
  
  const token = authHeader.split(' ')[1];
  
  // Verify token with Supabase
  const { data: { user }, error } = await supabase.auth.getUser(token);
  
  if (error || !user) {
    return res.status(401).json({ error: 'Invalid token' });
  }
  
  // Attach user to request
  req.user = user;
  next();
}

async function requireAdmin(req, res, next) {
  await requireAuth(req, res, async () => {
    // Check if user is admin
    const { data } = await supabase
      .from('users')
      .select('is_admin')
      .eq('id', req.user.id)
      .single();
    
    if (!data || !data.is_admin) {
      return res.status(403).json({ error: 'Admin access required' });
    }
    
    next();
  });
}

module.exports = { requireAuth, requireAdmin };
```

**Usage:**

```javascript
// routes/admin.js
const express = require('express');
const { requireAdmin } = require('../middleware/auth');

const router = express.Router();

// All admin routes require authentication
router.use(requireAdmin);

router.post('/levels', async (req, res) => {
  // Create level (only admins can access this)
});

router.post('/questions', async (req, res) => {
  // Create question (only admins)
});

module.exports = router;
```

---

### Row-Level Security (RLS) in Supabase

**Enable RLS on tables:**

```sql
-- Enable RLS
ALTER TABLE public.users ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_lesson_progress ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_question_attempts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_streak_history ENABLE ROW LEVEL SECURITY;

-- Policy: Users can read their own data
CREATE POLICY "Users can view own data" ON public.users
  FOR SELECT USING (auth.uid() = id);

-- Policy: Users can update their own data
CREATE POLICY "Users can update own data" ON public.users
  FOR UPDATE USING (auth.uid() = id);

-- Policy: Users can view their own progress
CREATE POLICY "Users can view own progress" ON public.user_lesson_progress
  FOR SELECT USING (auth.uid() = user_id);

-- Policy: Users can insert their own progress
CREATE POLICY "Users can insert own progress" ON public.user_lesson_progress
  FOR INSERT WITH CHECK (auth.uid() = user_id);

-- Policy: Users can update their own progress
CREATE POLICY "Users can update own progress" ON public.user_lesson_progress
  FOR UPDATE USING (auth.uid() = user_id);

-- Similar policies for other user tables...

-- Policy: Admins can do anything
CREATE POLICY "Admins have full access" ON public.users
  FOR ALL USING (
    EXISTS (
      SELECT 1 FROM public.users 
      WHERE id = auth.uid() AND is_admin = true
    )
  );

-- Apply admin policy to all tables
-- (repeat for levels, sections, lessons, questions, etc.)
```

---

## Admin Panel

### Design Philosophy

**"Edit What You See"** - Admin panel mirrors student UI with edit controls.

### Structure

```
Admin Panel (Next.js web app)

┌─────────────────────────────────────┐
│ Header: Indonesian Learning Admin   │
│ [Logout]                            │
├─────────────────────────────────────┤
│                                     │
│ Sidebar:                            │
│ - 🏠 Dashboard                      │
│ - 📚 Content (Levels/Sections/...)  │
│ - 👥 Students                       │
│ - 📊 Analytics                      │
│ - ⚙️ Settings                       │
│                                     │
├─────────────────────────────────────┤
│                                     │
│ Main Content Area                   │
│ (see screens below)                 │
│                                     │
└─────────────────────────────────────┘
```

---

### Screen 1: Dashboard

**Purpose:** Quick overview of app stats

```
┌─────────────────────────────────────┐
│ 📊 Dashboard                        │
│                                     │
│ Total Students: 45                  │
│ Active This Week: 32                │
│ Total Lessons: 150                  │
│ Total Questions: 1,247              │
│                                     │
│ Recent Activity:                    │
│ - John Doe completed Lesson 5       │
│ - Jane Smith earned 80 XP           │
│ - ...                               │
│                                     │
│ Quick Actions:                      │
│ [+ Add Student] [+ Add Lesson]      │
└─────────────────────────────────────┘
```

---

### Screen 2: Content Management (Main Screen)

**Purpose:** Manage levels, sections, lessons, questions

```
┌─────────────────────────────────────┐
│ 📚 Content                          │
│                                     │
│ Levels:                             │
│ ┌─────────────────────────────────┐ │
│ │ 📚 Beginner 1        [✏️] [🗑️] │ │
│ │   Order: 1                       │ │
│ │   [+ Add Section]                │ │
│ │                                  │ │
│ │   ├── 📖 Greetings   [✏️] [🗑️] │ │
│ │   │   Order: 1                   │ │
│ │   │   [+ Add Lesson]             │ │
│ │   │                              │ │
│ │   │   ├── 📝 Lesson 1: Hello    │ │
│ │   │   │   [✏️] [🗑️] [📋 10 Q]  │ │
│ │   │   │                          │ │
│ │   │   └── 📝 Lesson 2: Goodbye  │ │
│ │   │       [✏️] [🗑️] [📋 8 Q]   │ │
│ │   │                              │ │
│ │   └── 📖 Food        [✏️] [🗑️] │ │
│ │       Order: 2                   │ │
│ └─────────────────────────────────┘ │
│                                     │
│ ┌─────────────────────────────────┐ │
│ │ 📚 Beginner 2        [✏️] [🗑️] │ │
│ │   Order: 2                       │ │
│ │   [+ Add Section]                │ │
│ └─────────────────────────────────┘ │
│                                     │
│ [+ Add Level]                       │
└─────────────────────────────────────┘
```

**Interactions:**
- **[✏️]**: Edit inline (change name, reorder)
- **[🗑️]**: Delete (with confirmation)
- **[📋 X Q]**: View/edit questions in lesson
- **Drag handle** (optional): Reorder via drag-and-drop

---

### Screen 3: Lesson Editor (Question Management)

**Purpose:** Manage questions within a lesson

```
┌─────────────────────────────────────┐
│ ← Back to Content                   │
│                                     │
│ Lesson: Beginner 1 > Greetings >   │
│         Lesson 1: Basic Hellos      │
│                                     │
│ Questions (10):                     │
│ ┌─────────────────────────────────┐ │
│ │ 1. MCQ: "Which means 'dog'?"    │ │
│ │    [✏️ Edit] [🗑️ Delete] [↑↓]  │ │
│ └─────────────────────────────────┘ │
│ ┌─────────────────────────────────┐ │
│ │ 2. Fill Blank: "Saya ___ nasi"  │ │
│ │    [✏️ Edit] [🗑️ Delete] [↑↓]  │ │
│ └─────────────────────────────────┘ │
│ ┌─────────────────────────────────┐ │
│ │ 3. Typing: "Selamat pagi"       │ │
│ │    [✏️ Edit] [🗑️ Delete] [↑↓]  │ │
│ └─────────────────────────────────┘ │
│ ...                                 │
│                                     │
│ [+ Add Question]                    │
│   ↓ Dropdown:                       │
│   - MCQ                             │
│   - Fill in Blank                   │
│   - Construct Sentence              │
│   - Typing                          │
│   - Match Pairs                     │
└─────────────────────────────────────┘
```

**Click [+ Add Question] → Opens question type form (see below)**

---

### Screen 4: Question Form (MCQ Example)

```
┌─────────────────────────────────────┐
│ Create MCQ Question                 │
│                                     │
│ Question Text:                      │
│ ┌─────────────────────────────────┐ │
│ │ Which means 'dog'?              │ │
│ └─────────────────────────────────┘ │
│                                     │
│ Options:                            │
│ ┌─────────────────────────────────┐ │
│ │ Option 1                        │ │
│ │ Text: [Kucing________________]  │ │
│ │ Audio: [🔊 TTS Preview]         │ │
│ │        [🎤 Record] [📁 Upload]  │ │
│ │ ☐ Correct Answer                │ │
│ └─────────────────────────────────┘ │
│ ┌─────────────────────────────────┐ │
│ │ Option 2                        │ │
│ │ Text: [Anjing________________]  │ │
│ │ Audio: [🔊 TTS Preview]         │ │
│ │        [🎤 Record] [📁 Upload]  │ │
│ │ ☑️ Correct Answer               │ │
│ └─────────────────────────────────┘ │
│ ┌─────────────────────────────────┐ │
│ │ Option 3                        │ │
│ │ Text: [Burung________________]  │ │
│ │ Audio: [🔊 TTS Preview]         │ │
│ │        [🎤 Record] [📁 Upload]  │ │
│ │ ☐ Correct Answer                │ │
│ └─────────────────────────────────┘ │
│                                     │
│ [+ Add Another Option]              │
│                                     │
│ Points: [10__] (flatrate)           │
│                                     │
│ [Save Question] [Cancel]            │
└─────────────────────────────────────┘
```

**Audio Options:**
- **Default:** TTS auto-generated when option text is entered
- **🔊 TTS Preview:** Play generated audio before saving
- **🎤 Record:** Record custom audio via browser
- **📁 Upload:** Upload pre-recorded MP3 file

---

### Screen 5: Student Management

```
┌─────────────────────────────────────┐
│ 👥 Students                         │
│                                     │
│ [+ Add Student] [📤 Bulk Import]    │
│                                     │
│ Search: [___________________] 🔍    │
│                                     │
│ Registered Students (45):           │
│ ┌─────────────────────────────────┐ │
│ │ John Doe                        │ │
│ │ john@example.com                │ │
│ │ XP: 1,250 | Streak: 7 days      │ │
│ │ [View Progress] [🗑️ Remove]     │ │
│ └─────────────────────────────────┘ │
│ ┌─────────────────────────────────┐ │
│ │ Jane Smith                      │ │
│ │ jane@example.com                │ │
│ │ XP: 850 | Streak: 3 days        │ │
│ │ [View Progress] [🗑️ Remove]     │ │
│ └─────────────────────────────────┘ │
│ ...                                 │
│                                     │
│ Whitelisted Emails (Not Registered):│
│ ┌─────────────────────────────────┐ │
│ │ newstudent@example.com          │ │
│ │ Added: 2026-03-10               │ │
│ │ [🗑️ Remove from Whitelist]      │ │
│ └─────────────────────────────────┘ │
└─────────────────────────────────────┘
```

**Add Student Modal:**
```
┌─────────────────────────────────────┐
│ Add Student Email                   │
│                                     │
│ Email:                              │
│ [newstudent@example.com__________]  │
│                                     │
│ Name (optional):                    │
│ [Bob Johnson____________________]   │
│                                     │
│ [Add to Whitelist] [Cancel]         │
└─────────────────────────────────────┘
```

**Bulk Import:**
```
┌─────────────────────────────────────┐
│ Bulk Import Students                │
│                                     │
│ Upload CSV or Excel file:           │
│ Format: email, name                 │
│                                     │
│ [📎 Choose File] students.csv       │
│                                     │
│ [Import] [Cancel]                   │
└─────────────────────────────────────┘
```

---

### Screen 6: Analytics (Future Enhancement)

**Basic analytics for v1:**

```
┌─────────────────────────────────────┐
│ 📊 Analytics                        │
│                                     │
│ Most Completed Lessons:             │
│ 1. Lesson 1: Basic Hellos (42)      │
│ 2. Lesson 2: Goodbyes (38)          │
│ 3. Lesson 5: Polite Forms (35)      │
│                                     │
│ Questions Students Struggle With:   │
│ 1. Q15: "Translate 'Good evening'"  │
│    (Only 45% correct on first try)  │
│ 2. Q22: "Construct: Saya suka..."   │
│    (Only 50% correct)                │
│                                     │
│ Student Engagement:                 │
│ - Avg XP per student: 650           │
│ - Avg streak: 4 days                │
│ - Most active day: Monday           │
└─────────────────────────────────────┘
```

---

## Mobile App Considerations

### React Native + Expo

**Recommended Stack:**
- **React Native** with **Expo** (easier than bare React Native)
- **Expo Audio** for playing TTS audio
- **React Navigation** for screen navigation
- **Supabase JS Client** for API calls

**Key Libraries:**

```json
{
  "dependencies": {
    "expo": "~50.0.0",
    "expo-av": "~13.0.0", // Audio playback
    "expo-font": "~11.0.0", // Custom fonts
    "react-native": "0.73.0",
    "react-navigation": "^6.0.0",
    "@supabase/supabase-js": "^2.38.0",
    "react-native-gesture-handler": "~2.14.0", // For drag-and-drop
    "react-native-reanimated": "~3.6.0" // Animations
  }
}
```

---

### Indonesian Virtual Keyboard

**Implementation Strategy:**

1. **Use custom on-screen keyboard** (don't rely on device keyboard)
2. **Include special Indonesian characters:**
   - Standard Latin: a-z
   - Diacritics: á, é, í, ó, ú, à, è, ì, ò, ù
   - (Note: Indonesian doesn't heavily use diacritics, mostly standard Latin alphabet)

**Component:**

```jsx
// IndonesianKeyboard.jsx
import React from 'react';
import { View, TouchableOpacity, Text, StyleSheet } from 'react-native';

const KEYBOARD_LAYOUT = [
  ['q', 'w', 'e', 'r', 't', 'y', 'u', 'i', 'o', 'p'],
  ['a', 's', 'd', 'f', 'g', 'h', 'j', 'k', 'l'],
  ['z', 'x', 'c', 'v', 'b', 'n', 'm', 'backspace'],
  ['space']
];

export default function IndonesianKeyboard({ onKeyPress, onBackspace, onSpace }) {
  function handleKeyPress(key) {
    if (key === 'backspace') {
      onBackspace();
    } else if (key === 'space') {
      onSpace();
    } else {
      onKeyPress(key);
    }
  }
  
  return (
    <View style={styles.keyboard}>
      {KEYBOARD_LAYOUT.map((row, rowIndex) => (
        <View key={rowIndex} style={styles.row}>
          {row.map((key) => (
            <TouchableOpacity
              key={key}
              style={[
                styles.key,
                key === 'space' && styles.spaceKey,
                key === 'backspace' && styles.backspaceKey
              ]}
              onPress={() => handleKeyPress(key)}
            >
              <Text style={styles.keyText}>
                {key === 'backspace' ? '⌫' : key === 'space' ? 'Space' : key.toUpperCase()}
              </Text>
            </TouchableOpacity>
          ))}
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  keyboard: {
    backgroundColor: '#d3d6da',
    padding: 8,
    borderTopWidth: 1,
    borderTopColor: '#aaa',
  },
  row: {
    flexDirection: 'row',
    justifyContent: 'center',
    marginVertical: 4,
  },
  key: {
    backgroundColor: '#fff',
    padding: 12,
    margin: 2,
    borderRadius: 4,
    minWidth: 32,
    alignItems: 'center',
    justifyContent: 'center',
  },
  spaceKey: {
    flex: 1,
    marginHorizontal: 40,
  },
  backspaceKey: {
    minWidth: 60,
  },
  keyText: {
    fontSize: 18,
    fontWeight: '600',
  },
});
```

**Usage in Typing Question:**

```jsx
// TypingQuestion.jsx
function TypingQuestion({ question, onSubmit }) {
  const [answer, setAnswer] = useState('');
  
  function handleKeyPress(key) {
    setAnswer(prev => prev + key);
  }
  
  function handleBackspace() {
    setAnswer(prev => prev.slice(0, -1));
  }
  
  function handleSpace() {
    setAnswer(prev => prev + ' ');
  }
  
  return (
    <View style={styles.container}>
      {/* Question audio player */}
      <Audio url={question.question_audio_url} />
      
      {/* Answer input (display only) */}
      <View style={styles.answerDisplay}>
        <Text style={styles.answerText}>{answer || 'Type your answer...'}</Text>
      </View>
      
      {/* Indonesian keyboard */}
      <IndonesianKeyboard
        onKeyPress={handleKeyPress}
        onBackspace={handleBackspace}
        onSpace={handleSpace}
      />
      
      {/* Submit button */}
      <TouchableOpacity 
        style={styles.submitButton} 
        onPress={() => onSubmit(answer)}
        disabled={answer.trim().length === 0}
      >
        <Text style={styles.submitText}>Check Answer</Text>
      </TouchableOpacity>
    </View>
  );
}
```

---

### Audio Playback (Expo Audio)

```javascript
// utils/audio.js
import { Audio } from 'expo-av';

let currentSound = null;

export async function playAudio(url) {
  try {
    // Unload previous sound if exists
    if (currentSound) {
      await currentSound.unloadAsync();
    }
    
    // Load and play new sound
    const { sound } = await Audio.Sound.createAsync({ uri: url });
    currentSound = sound;
    await sound.playAsync();
    
    // Auto-cleanup when finished
    sound.setOnPlaybackStatusUpdate((status) => {
      if (status.didJustFinish) {
        sound.unloadAsync();
        currentSound = null;
      }
    });
  } catch (error) {
    console.error('Error playing audio:', error);
  }
}

export async function stopAudio() {
  if (currentSound) {
    await currentSound.stopAsync();
    await currentSound.unloadAsync();
    currentSound = null;
  }
}
```

**Usage:**

```jsx
import { playAudio } from '../utils/audio';

function AudioButton({ url, text, language }) {
  return (
    <TouchableOpacity onPress={() => playAudio(url)}>
      <Text style={styles.audioIcon}>🔊</Text>
    </TouchableOpacity>
  );
}
```

---

### Offline Support (Future Enhancement)

**For v1:** Require internet connection.

**For v2+:** Consider offline support:
- Cache completed lessons locally
- Allow review of vocabulary offline
- Sync progress when online

**Implementation approach:**
- Use `AsyncStorage` or `SQLite` for local storage
- Download audio files for offline playback
- Queue progress updates for sync when online

---

### Performance Considerations

**Large Lists:**
- Use `FlatList` with `windowSize` optimization for long vocabulary lists
- Implement pagination for "View All Words" if >200 terms

**Image/Audio Loading:**
- Use `Image` component's caching
- Preload next question's audio while current question is displayed

**Navigation:**
- Use `react-navigation` with lazy loading for screens
- Keep stack depth shallow (don't nest too many navigators)

---

## Code Conventions & Best Practices

### Naming Conventions

**Database:**
- Tables: `snake_case` (e.g., `user_lesson_progress`)
- Columns: `snake_case` (e.g., `question_audio_url`)
- Enums: `lowercase` (e.g., `'mcq'`, `'completed'`)

**Backend (Node.js/Express):**
- Files: `camelCase.js` (e.g., `userController.js`)
- Functions: `camelCase` (e.g., `async function getTermsForLevel()`)
- Constants: `UPPER_SNAKE_CASE` (e.g., `const CACHE_TTL = 300`)

**Frontend (React/React Native):**
- Components: `PascalCase.jsx` (e.g., `LessonCard.jsx`)
- Hooks: `camelCase` with `use` prefix (e.g., `useAudio.js`)
- Styles: `camelCase` (e.g., `styles.questionContainer`)

---

### File Structure

**Backend (Next.js API routes):**
```
/pages
  /api
    /levels
      index.js          # GET /api/levels
      [id].js           # GET /api/levels/:id
      [id]/terms.js     # GET /api/levels/:id/terms
    /lessons
      [id].js           # GET /api/lessons/:id
      [id]/submit.js    # POST /api/lessons/:id/submit
    /admin
      /levels.js        # POST /api/admin/levels
      /questions.js     # POST /api/admin/questions
    /users
      /me
        /progress.js    # GET /api/users/me/progress
        /streak.js      # GET /api/users/me/streak
/lib
  /db.js              # Supabase client
  /tts.js             # Google TTS integration
  /validation.js      # Question validation logic
/middleware
  /auth.js            # Auth middleware
```

**Mobile App (React Native):**
```
/src
  /screens
    HomeScreen.jsx
    LevelDetailScreen.jsx
    LessonScreen.jsx
    ViewAllWordsScreen.jsx
  /components
    /questions
      MCQQuestion.jsx
      FillInBlankQuestion.jsx
      ConstructSentenceQuestion.jsx
      TypingQuestion.jsx
      MatchPairsQuestion.jsx
    IndonesianKeyboard.jsx
    AudioButton.jsx
    StreakDisplay.jsx
  /utils
    audio.js
    api.js            # API client
  /navigation
    AppNavigator.jsx
  /styles
    theme.js
```

**Admin Panel (Next.js):**
```
/pages
  /admin
    index.jsx         # Dashboard
    /content.jsx      # Content management
    /students.jsx     # Student management
  /api
    (same as backend above)
/components
  /admin
    LevelTree.jsx     # Expandable level/section/lesson tree
    QuestionForm.jsx  # Dynamic form based on question type
    StudentList.jsx
/lib
  /adminAuth.js       # Admin-specific auth helpers
```

---

### Error Handling

**Backend:**

```javascript
// Centralized error handler
app.use((err, req, res, next) => {
  console.error('Error:', err);
  
  if (err.message?.includes('not authorized')) {
    return res.status(401).json({ error: err.message });
  }
  
  if (err.message?.includes('not found')) {
    return res.status(404).json({ error: err.message });
  }
  
  res.status(500).json({ 
    error: 'Internal server error',
    message: process.env.NODE_ENV === 'development' ? err.message : undefined
  });
});
```

**Frontend (React Native):**

```jsx
// Global error boundary
class ErrorBoundary extends React.Component {
  state = { hasError: false };
  
  static getDerivedStateFromError(error) {
    return { hasError: true };
  }
  
  componentDidCatch(error, errorInfo) {
    console.error('Error caught by boundary:', error, errorInfo);
    // TODO: Send to error tracking service (Sentry, etc.)
  }
  
  render() {
    if (this.state.hasError) {
      return (
        <View style={styles.errorContainer}>
          <Text style={styles.errorText}>Something went wrong</Text>
          <Button title="Try Again" onPress={() => this.setState({ hasError: false })} />
        </View>
      );
    }
    
    return this.props.children;
  }
}
```

---

### API Response Formats

**Success:**
```json
{
  "data": { ... },
  "message": "Success" // Optional
}
```

**Error:**
```json
{
  "error": "Error message here",
  "details": { ... } // Optional, for validation errors
}
```

**List with pagination (future):**
```json
{
  "data": [ ... ],
  "pagination": {
    "page": 1,
    "per_page": 20,
    "total": 100,
    "total_pages": 5
  }
}
```

---

### Testing Strategy (Future)

**For v1:** Manual testing is acceptable given tight timeline.

**For v2+:**

**Backend:**
- Unit tests: Jest for business logic (validation, XP calculation, streak logic)
- Integration tests: Test API endpoints with test database
- E2E tests: Test full user flows (signup → take lesson → earn XP)

**Frontend:**
- Component tests: React Testing Library for isolated components
- Integration tests: Test navigation flows
- E2E tests: Detox for full mobile app testing

**Test Coverage Goals:**
- Critical paths (auth, lesson submission, XP calculation): 90%+
- Other code: 70%+

---

### Security Checklist

- ✅ Email whitelist enforced via trigger
- ✅ Row-Level Security (RLS) enabled on user tables
- ✅ Admin routes protected by middleware
- ✅ API authentication via Supabase tokens
- ✅ Input validation on all admin forms
- ✅ SQL injection prevention (use parameterized queries)
- ✅ CORS configured for admin panel domain only
- ❌ Rate limiting (add in v2 if needed)
- ❌ CAPTCHA on registration (add if spam becomes issue)

---

### Performance Optimization

**Database:**
- ✅ Indexes on foreign keys
- ✅ Indexes on commonly queried columns (user_id, lesson_id, activity_date)
- ✅ Use `EXPLAIN ANALYZE` to identify slow queries
- ✅ Avoid N+1 queries (use JOINs or batch fetching)

**API:**
- ✅ Cache "View All Words" generation (5-minute TTL)
- ✅ Compress responses (gzip)
- ✅ Use connection pooling for database
- ❌ CDN for static assets (add if needed)

**Mobile App:**
- ✅ Lazy load screens (React Navigation)
- ✅ Optimize FlatList rendering (windowSize, getItemLayout)
- ✅ Use Image caching
- ✅ Minimize re-renders (React.memo, useMemo)

---

## Deployment

### Backend (Next.js API)

**Recommended:** Vercel (easiest for Next.js)

**Steps:**
1. Push code to GitHub
2. Connect Vercel to repo
3. Set environment variables:
   - `SUPABASE_URL`
   - `SUPABASE_SERVICE_KEY`
   - `GOOGLE_APPLICATION_CREDENTIALS` (base64-encoded JSON)
4. Deploy

**Alternative:** Railway, Render, or AWS (more complex)

---

### Mobile App (React Native)

**iOS:**
1. Build with Expo: `expo build:ios`
2. Upload to App Store Connect
3. Submit for review

**Android:**
1. Build with Expo: `expo build:android`
2. Upload to Google Play Console
3. Submit for review

**Alternative:** Use Expo's EAS Build for managed workflow

---

### Admin Panel (Next.js)

**Same as backend** (can be same deployment if using Next.js for both)

**Or separate:**
- Admin panel: `admin.yourdomain.com`
- API: `api.yourdomain.com`

---

## Future Enhancements (Post-v1)

### High Priority
1. **Offline mode** for mobile app
2. **Bulk question import** from CSV/Excel for admin
3. **Analytics dashboard** with detailed student insights
4. **Spaced repetition** (FSRS) for vocabulary review
5. **Progress reports** exportable as PDF

### Medium Priority
6. **Push notifications** for streak reminders
7. **Achievements/badges** system
8. **Leaderboards** (optional, if students want competition)
9. **Voice recording** for speaking practice questions
10. **Custom themes** (dark mode, larger fonts for accessibility)

### Low Priority
11. **Social features** (share progress with friends)
12. **Multi-language support** (add more target languages beyond Indonesian)
13. **Desktop web app** for students (not just mobile)
14. **AI-powered question generation** from Indonesian text

---

## Glossary

- **Level**: Top-tier grouping (e.g., "Beginner 1", "Intermediate 2")
- **Section**: Thematic grouping within a level (e.g., "Greetings", "Food")
- **Lesson**: Practice session with multiple questions
- **Question**: Individual exercise (MCQ, Fill in Blank, etc.)
- **XP**: Experience points earned for completing questions
- **Streak**: Consecutive days of completing at least 1 lesson
- **Completion Threshold**: 25% correct answers required to mark lesson as "completed"
- **TTS**: Text-to-Speech (Google Cloud service for audio generation)
- **Whitelist**: List of approved emails that can register
- **RLS**: Row-Level Security (Supabase security feature)

---

## Contact & Support

**Client:** 
**Developer:** Akhin S
**Project Repository:** [Github](https://github.com/kysakhin/indonesian-learning-app)
**Design Files:** [Figma/Design Link]  

---

**End of Document**

---

This document serves as the **single source of truth** for the Indonesian Language Learning App project. Update it as features are added, changed, or removed. Keep it in sync with the actual codebase.