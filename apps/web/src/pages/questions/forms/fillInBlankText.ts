const BLANK_PATTERN = /_{2,}/g;

export function hasFillInBlankBlank(sentence: string): boolean {
  return /_{2,}/.test(sentence);
}

/** Sentence with `___`-style blanks replaced by the answer, for TTS (whole sentence, not just the word). */
export function buildFillInBlankTtsText(sentence: string, correctAnswer: string): string {
  const word = correctAnswer.trim();
  const text = sentence.trim();
  if (!text) return word;
  return text.replace(BLANK_PATTERN, word);
}
