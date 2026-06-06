import React, { useState, useEffect } from "react";
import { View, Text, TouchableOpacity, ScrollView } from "react-native";
import { IconSymbol } from "@/components/ui/icon-symbol";
import { CroppedImage } from "@/components/ui/CroppedImage";
import type { QuestionWithMcq, ImageCropData } from "@repo/shared";
import { playAudioUrl, preloadAudioUrls } from "@/lib/audio";

interface Props {
  question: QuestionWithMcq;
  onContinue: () => void;
  streak?: number;
  onFirstAnswer?: (isCorrect: boolean) => void;
  disabled?: boolean;
}

export function McqQuestion({ question, onContinue, streak = 0, onFirstAnswer, disabled = false }: Props) {
  const [selectedOptionId, setSelectedOptionId] = useState<number | null>(null);
  const [isChecking, setIsChecking] = useState(false);
  const [isCorrect, setIsCorrect] = useState<boolean | null>(null);
  const [wrongAttempts, setWrongAttempts] = useState(0);
  const [hasAnswered, setHasAnswered] = useState(false);

  // Image size inside each square option card.
  const imageSize = 150;

  useEffect(() => {
    // Reset local UI state whenever we move to a new question.
    setSelectedOptionId(null);
    setIsChecking(false);
    setIsCorrect(null);
    setWrongAttempts(0);
    setHasAnswered(false);
  }, [question.id]);

  useEffect(() => {
    // Buffer the small set of audio clips used by this question.
    const urls: (string | null | undefined)[] = [];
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

    if (!hasAnswered) {
      setHasAnswered(true);
      onFirstAnswer?.(option.is_correct);
    }

    if (!option.is_correct) {
      setWrongAttempts(prev => prev + 1);
    }
  };

  return (
    <View className="flex-1 flex-col">
      <ScrollView className="flex-1" contentContainerClassName="pb-6" showsVerticalScrollIndicator={false}>
        <Text className="text-text-primary text-xl font-bold mb-6 mt-4">
          {/* Select the correct answer */}
          {question.question_text || "Kies het juiste antwoord"}
        </Text>

        <View className="flex-row flex-wrap content-start items-start -mx-1.5">
          {question.mcq_options.map((option) => {
            const isSelected = selectedOptionId === option.id;
            const hasImage = !!option.option_image_url;

            let borderClass = "border-border";
            let bgClass = "bg-surface";
            let textClass = "text-text-primary";

            if (isChecking) {
              if ((isSelected && isCorrect) || (wrongAttempts >= 3 && option.is_correct)) {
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
              <View key={option.id} className="w-1/2 px-1.5 mb-3">
                <TouchableOpacity
                  className={`border-2 rounded-[28px] overflow-hidden min-h-[200px] ${borderClass} ${bgClass}`}
                  onPress={() => {
                    if (!isChecking) setSelectedOptionId(option.id);
                    if (option.option_audio_url && !isChecking) void playAudioUrl(option.option_audio_url);
                  }}
                  activeOpacity={0.7}
                >
                  <View className="p-3 items-center min-h-[200px]">
                    {hasImage && (
                      <View className="w-[150px] h-[150px] shadow-sm border border-border/30 rounded-2xl overflow-hidden bg-surface">
                        <CroppedImage
                          url={option.option_image_url!}
                          cropData={(option.image_crop_data as ImageCropData) ?? null}
                          width={imageSize}
                          height={imageSize}
                          borderRadius={16}
                        />
                      </View>
                    )}

                    <View className={`w-full ${hasImage ? 'mt-1.5 flex-1 justify-end' : 'flex-1 justify-center'}`}>
                      <Text className={`text-base font-semibold text-center leading-5 ${textClass}`}>
                        {option.option_text}
                      </Text>
                    </View>
                  </View>
                </TouchableOpacity>
              </View>
            );
          })}
        </View>
      </ScrollView>

      <View className="pt-2 pb-6 mt-auto">
        {isChecking && (
          <View className={`rounded-xl p-4 mb-4 flex-row items-center ${isCorrect ? "bg-success/10" : "bg-error/10"}`}>
            <IconSymbol
              name={isCorrect ? "checkmark.circle.fill" : "xmark.circle.fill"}
              size={24}
              color={isCorrect ? "#10B981" : "#EF4444"}
            />
            <View className="ml-3 flex-1">
              <Text className={`font-bold text-lg ${isCorrect ? "text-success" : "text-error"}`}>
                {/* Correct! / Not quite, try again. */}
                {isCorrect ? "Goed!" : "Niet helemaal, probeer het opnieuw."}
              </Text>
              {!isCorrect && wrongAttempts < 3 && (
                <Text className="text-error mt-1">
                  {/* Answer will be revealed in {x} more tries. */}
                  Het antwoord wordt onthuld over {3 - wrongAttempts} {3 - wrongAttempts === 1 ? 'poging' : 'pogingen'}.
                </Text>
              )}
              {!isCorrect && wrongAttempts >= 3 && (
                <Text className="text-error mt-1 font-medium">
                  {/* The correct answer is highlighted above. */}
                  Het juiste antwoord is hierboven gemarkeerd.
                </Text>
              )}
            </View>
          </View>
        )}

        <TouchableOpacity
          className={`rounded-xl py-4 items-center ${selectedOptionId !== null ? "bg-primary" : "bg-surface border border-border"}`}
          disabled={(selectedOptionId === null && !isChecking) || disabled}
          onPress={handleCheck}
        >
          <Text className={`font-bold text-lg ${selectedOptionId !== null ? "text-white" : "text-text-muted"}`}>
            {/* Continue / Got it / Check Answer */}
            {isChecking ? (isCorrect ? "Verdergaan" : "Begrepen") : "Controleer antwoord"}
          </Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}
