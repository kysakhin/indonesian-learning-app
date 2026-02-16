The 5 question types are:
1. MCQ (Dutch ↔ Indonesian)
  Tables: `questions` + `mcq_options`
  UI: Shows question text + 4 options (text/images/audio)

2. Translate Sentence (Indonesian text → Dutch word bank)
  Tables: `questions` + `translate_sentence_data` + `translate_sentence_word_bank`
  UI: Shows Indonesian sentence + word bank of Dutch words to arrange

3. Listening (Audio only → Indonesian word bank)
  Tables: `questions` + `listening_word_bank`
  UI: Only audio button (normal + slow) + word bank of Indonesian words to arrange

4. Match Pairs (5 Dutch + 5 Indonesian)
  Tables: `questions` + `match_pairs_data`
  UI: 5 Dutch words on left, 5 Indonesian on right, click to match

5. Pure Typing (Dutch text → type Indonesian, no word bank)
  Tables: `questions` + `pure_typing_data`
  UI: Shows Dutch text + virtual Indonesian keyboard + text input field