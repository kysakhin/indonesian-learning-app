import React, { useState, useEffect, useMemo } from "react";
import { View, Text, TouchableOpacity } from "react-native";
import { IconSymbol } from "@/components/ui/icon-symbol";
import type { QuestionWithConstructSentence, ConstructSentenceWordBank } from "@repo/shared";
import { playAudioUrl, preloadAudioUrls } from "@/lib/audio";

interface Props {
  question: QuestionWithConstructSentence;
  onContinue: () => void;
  streak?: number;
  onFirstAnswer?: (isCorrect: boolean) => void;
}

export function ConstructSentenceQuestion({ question, onContinue, streak = 0, onFirstAnswer }: Props) {
  const correctWordsInOrder = useMemo(
    () =>
      question.construct_sentence_word_bank
        .filter((w) => !w.is_distractor)
        .sort((a, b) => a.correct_position - b.correct_position),
    [question]
  );

  const successAudioUrl =
    correctWordsInOrder.find((w) => w.word_audio_url)?.word_audio_url ||
    null;

  const [shuffledWordBank, setShuffledWordBank] = useState<ConstructSentenceWordBank[]>([]);

  const [selectedWords, setSelectedWords] = useState<ConstructSentenceWordBank[]>([]);
  const [isChecking, setIsChecking] = useState(false);
  const [isCorrect, setIsCorrect] = useState<boolean | null>(null);
  const [wrongAttempts, setWrongAttempts] = useState(0);
  const [hasAnswered, setHasAnswered] = useState(false);

  useEffect(() => {
    // Buffer audio for the sentence prompt + each word in the bank.
    const urls: (string | null | undefined)[] = [];
    for (const w of question.construct_sentence_word_bank) urls.push(w.word_audio_url);
    void preloadAudioUrls(urls);

    // Reset state
    setSelectedWords([]);
    setIsChecking(false);
    setIsCorrect(null);
    setWrongAttempts(0);
    setHasAnswered(false);

    // Shuffle bank each time a new question is shown.
    const words = [...(question.construct_sentence_word_bank ?? [])];
    for (let i = words.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [words[i], words[j]] = [words[j], words[i]];
    }
    setShuffledWordBank(words);
  }, [question]);

  // Tap a word from the bank → add to sentence (only if not already selected)
  const handleSelectWord = (word: ConstructSentenceWordBank) => {
    if (isChecking) return;
    const alreadySelected = selectedWords.some((sw) => sw.id === word.id);
    if (alreadySelected) return;
    setSelectedWords((prev) => [...prev, word]);
  };

  // Tap a word in the sentence area → remove it (sends it back to bank)
  const handleDeselectWord = (index: number) => {
    if (isChecking) return;
    setSelectedWords((prev) => {
      const nw = [...prev];
      nw.splice(index, 1);
      return nw;
    });
  };

  const handleCheck = () => {
    if (selectedWords.length === 0) return;

    if (isChecking) {
      if (isCorrect) {
        onContinue();
      } else {
        // Reset for retry
        setIsChecking(false);
        setIsCorrect(null);
        setSelectedWords([]);
      }
      return;
    }

    setIsChecking(true);

    const correctWords = correctWordsInOrder;

    let correct = selectedWords.length === correctWords.length;
    if (correct) {
      for (let i = 0; i < correctWords.length; i++) {
        if (selectedWords[i].id !== correctWords[i].id) {
          correct = false;
          break;
        }
      }
    }

    setIsCorrect(correct);

    if (!hasAnswered) {
      setHasAnswered(true);
      onFirstAnswer?.(correct);
    }

    if (!correct) {
      setWrongAttempts(prev => prev + 1);
    }

    if (correct && successAudioUrl) {
      void playAudioUrl(successAudioUrl);
    }
  };

  return (
    <View className="flex-1 justify-between flex-col">
      <View>
        <Text className="text-text-primary text-xl font-bold mb-6 mt-4">
          {question.question_text || "Arrange the words to form the correct sentence"}
        </Text>

        {successAudioUrl && (
          <TouchableOpacity
            className="self-start mb-6 rounded-full bg-primary-soft p-3"
            onPress={() => void playAudioUrl(successAudioUrl)}
          >
            <IconSymbol name="speaker.wave.2.fill" size={24} color="#0D9488" />
          </TouchableOpacity>
        )}

        {/* Sentence construction area */}
        <View
          className={`min-h-[100px] bg-surface rounded-2xl p-4 mb-6 border-b-4 flex-row flex-wrap items-start content-start gap-2 ${
            isChecking
              ? isCorrect
                ? "border-b-green-500 bg-success/10"
                : "border-b-red-500 bg-error/10"
              : "border-b-border"
          }`}
        >
          {selectedWords.length === 0 ? (
            <Text className="text-text-muted mt-2 ml-2">Tap words below to build your sentence</Text>
          ) : (
            selectedWords.map((word, index) => (
              <TouchableOpacity
                key={`selected-${word.id}-${index}`}
                onPress={() => {
                  void playAudioUrl(word.word_audio_url);
                  handleDeselectWord(index);
                }}
                disabled={isChecking}
                className="bg-primary px-4 py-2 rounded-xl"
                activeOpacity={0.7}
              >
                <Text className="text-white font-bold text-lg">{word.word}</Text>
              </TouchableOpacity>
            ))
          )}
        </View>

        {/* Word bank — all words always visible; selected ones appear faded/ghost */}
        <View className="flex-row flex-wrap justify-center gap-2">
          {shuffledWordBank.map((word) => {
            const isSelected = selectedWords.some((sw) => sw.id === word.id);
            return (
              <TouchableOpacity
                key={word.id}
                onPress={() => {
                  void playAudioUrl(word.word_audio_url);
                  handleSelectWord(word);
                }}
                disabled={isChecking || isSelected}
                activeOpacity={isSelected ? 1 : 0.6}
                className={`px-4 py-2 rounded-xl border ${
                  isSelected
                    ? "border-border bg-surface opacity-30"
                    : "border-border bg-surface"
                }`}
              >
                <Text className={`font-medium text-lg ${isSelected ? "text-transparent" : "text-text-primary"}`}>
                  {word.word}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>
      </View>

      <View className="mt-8 mb-6">
        {isChecking && (
          <View className={`rounded-xl p-4 mb-4 flex-row items-center ${isCorrect ? "bg-success/10" : "bg-error/10"}`}>
            <IconSymbol
              name={isCorrect ? "checkmark.circle.fill" : "xmark.circle.fill"}
              size={24}
              color={isCorrect ? "#10B981" : "#EF4444"}
            />
            <View className="ml-3 flex-1">
              <Text className={`font-bold text-lg ${isCorrect ? "text-success" : "text-error"}`}>
                {isCorrect ? "Correct!" : "Try again"}
              </Text>
              {!isCorrect && wrongAttempts < 3 && (
                <Text className="text-error mt-1">
                  Answer will be revealed in {3 - wrongAttempts} more {3 - wrongAttempts === 1 ? 'try' : 'tries'}.
                </Text>
              )}
            </View>
          </View>
        )}

        {isChecking && !isCorrect && wrongAttempts >= 3 && (
          <View className="mb-4 bg-surface p-4 rounded-xl border border-border">
            <Text className="text-text-muted text-sm mb-1">Correct sentence:</Text>
            <Text className="text-success text-lg font-bold">
              {question.construct_sentence_word_bank
                .filter((w) => !w.is_distractor)
                .sort((a, b) => a.correct_position - b.correct_position)
                .map((w) => w.word)
                .join(" ")}
            </Text>
          </View>
        )}

        <TouchableOpacity
          className={`rounded-xl py-4 items-center ${selectedWords.length > 0 ? "bg-primary" : "bg-surface border border-border"}`}
          disabled={selectedWords.length === 0}
          onPress={handleCheck}
        >
          <Text className={`font-bold text-lg ${selectedWords.length > 0 ? "text-white" : "text-text-muted"}`}>
            {isChecking ? (isCorrect ? "Continue" : "Got it") : "Check Answer"}
          </Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}
