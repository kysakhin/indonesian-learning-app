import React, { useState, useEffect } from "react";
import { View, Text, TouchableOpacity } from "react-native";
import { IconSymbol } from "@/components/ui/icon-symbol";
import type { QuestionWithMcq } from "@repo/shared";
import { playAudioUrl, preloadAudioUrls } from "@/lib/audio";

interface Props {
  question: QuestionWithMcq;
  onContinue: () => void;
}

export function McqQuestion({ question, onContinue }: Props) {
  const [selectedOptionId, setSelectedOptionId] = useState<number | null>(null);
  const [isChecking, setIsChecking] = useState(false);
  const [isCorrect, setIsCorrect] = useState<boolean | null>(null);

  useEffect(() => {
    // Reset local UI state whenever we move to a new question.
    setSelectedOptionId(null);
    setIsChecking(false);
    setIsCorrect(null);
  }, [question.id]);

  useEffect(() => {
    // Buffer the small set of audio clips used by this question.
    const urls: (string | null | undefined)[] = [];
    urls.push(question.question_audio_url);
    for (const option of question.mcq_options) urls.push(option.option_audio_url);

    // Don't block UI; just start buffering early.
    void preloadAudioUrls(urls);
  }, [question]);

  const handleCheck = () => {
    if (selectedOptionId === null) return;
    const option = question.mcq_options.find(o => o.id === selectedOptionId);
    if (!option) return;

    if (isChecking) {
      if (isCorrect) {
        onContinue();
      } else {
        setIsChecking(false);
        setIsCorrect(null);
        setSelectedOptionId(null);
      }
      return;
    }

    setIsChecking(true);
    setIsCorrect(option.is_correct);
  };

  return (
    <View className="flex-1 justify-between flex-col">
      <View>
        <Text className="text-text-primary text-xl font-bold mb-6 mt-4">
          {question.question_text || "Select the correct answer"}
        </Text>

        {question.question_audio_url && (
          <TouchableOpacity
            className="self-start mb-6 rounded-full bg-primary-soft p-3"
            onPress={() => void playAudioUrl(question.question_audio_url)}
          >
            <IconSymbol name="speaker.wave.2.fill" size={24} color="#0D9488" />
          </TouchableOpacity>
        )}

        <View className="gap-y-3">
          {question.mcq_options.map((option) => {
            const isSelected = selectedOptionId === option.id;

            let borderClass = "border-border";
            let bgClass = "bg-surface";
            let textClass = "text-text-primary";

            if (isChecking) {
              if (isSelected && isCorrect) {
                borderClass = "border-success";
                bgClass = "bg-success/10";
                textClass = "text-success";
              } else if (isSelected && !isCorrect) {
                borderClass = "border-error";
                bgClass = "bg-error/10";
                textClass = "text-error";
              }
            } else if (isSelected) {
              borderClass = "border-primary";
              bgClass = "bg-primary-soft";
              textClass = "text-primary dark:text-teal-300";
            }

            return (
              <TouchableOpacity
                key={option.id}
                className={`flex-row items-center justify-between border-2 rounded-xl p-4 ${borderClass} ${bgClass}`}
                onPress={() => {
                  if (!isChecking) setSelectedOptionId(option.id);
                  if (option.option_audio_url && !isChecking) void playAudioUrl(option.option_audio_url);
                }}
                activeOpacity={0.7}
              >
                <Text className={`text-lg font-medium flex-1 ${textClass}`}>
                  {option.option_text}
                </Text>
                {option.option_audio_url && (
                  <IconSymbol name="speaker.wave.2" size={20} color={isSelected && !isChecking ? "#0D9488" : "#9CA3AF"} />
                )}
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
            <Text className={`ml-3 font-bold text-lg ${isCorrect ? "text-success" : "text-error"}`}>
              {isCorrect ? "Correct!" : "Not quite, try again."}
            </Text>
          </View>
        )}

        <TouchableOpacity
          className={`rounded-xl py-4 items-center ${selectedOptionId !== null ? "bg-primary" : "bg-surface border border-border"}`}
          disabled={selectedOptionId === null}
          onPress={handleCheck}
        >
          <Text className={`font-bold text-lg ${selectedOptionId !== null ? "text-white" : "text-text-muted"}`}>
            {isChecking ? (isCorrect ? "Continue" : "Got it") : "Check Answer"}
          </Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}
