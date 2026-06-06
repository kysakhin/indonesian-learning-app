import React, { useState, useEffect } from "react";
import { View, Text, TouchableOpacity, TextInput, useWindowDimensions } from "react-native";
import { IconSymbol } from "@/components/ui/icon-symbol";
import { CroppedImage } from "@/components/ui/CroppedImage";
import type { QuestionWithFillInBlank, ImageCropData } from "@repo/shared";
import { playAudioUrl, preloadAudioUrls } from "@/lib/audio";
import { fuzzyTextMatch } from "@/utils/text";

interface Props {
  question: QuestionWithFillInBlank;
  onContinue: () => void;
  streak?: number;
  onFirstAnswer?: (isCorrect: boolean) => void;
  disabled?: boolean;
}

export function FillInBlankQuestion({ question, onContinue, streak = 0, onFirstAnswer, disabled = false }: Props) {
  const [answer, setAnswer] = useState("");
  const [isChecking, setIsChecking] = useState(false);
  const [isCorrect, setIsCorrect] = useState<boolean | null>(null);
  const [wrongAttempts, setWrongAttempts] = useState(0);
  const [hasAnswered, setHasAnswered] = useState(false);
  const { width: screenWidth } = useWindowDimensions();

  const questionImageUrl = question.question_image_url;
  const questionCropData = (question.image_crop_data as ImageCropData) ?? null;
  const imageWidth = screenWidth - 32; // screen padding
  const imageHeight = 160;

  const data = question.fill_in_blank_data;
  // if (!data) {
  //   return (
  //     <View className="flex-1 justify-between flex-col">
  //       <View>
  //         <Text className="text-text-primary text-xl font-bold mb-6 mt-4">
  //           Fill in the blank
  //         </Text>
  //         <Text className="text-text-muted">
  //           This question is missing its fill-in-blank data. Please re-save it in the admin panel.
  //         </Text>
  //       </View>

  //       <View className="mt-8 mb-6">
  //         <TouchableOpacity
  //           className="bg-primary rounded-xl py-4 items-center"
  //           onPress={onContinue}
  //         >
  //           <Text className="text-white font-bold text-lg">Skip</Text>
  //         </TouchableOpacity>
  //       </View>
  //     </View>
  //   );
  // }
  const sentenceTemplate = question.question_text?.trim() || "___";
  const successAudioUrl = data.correct_answer_audio_url;

  // Split on any run of 2+ underscores so both "___" and "____" work
  const parts = sentenceTemplate.split(/_{2,}/);

  useEffect(() => {
    const urls: (string | null | undefined)[] = [];
    urls.push(data.correct_answer_audio_url);
    void preloadAudioUrls(urls);
    
    // Reset state on new question
    setAnswer("");
    setIsChecking(false);
    setIsCorrect(null);
    setWrongAttempts(0);
    setHasAnswered(false);
  }, [question.question_text, data.correct_answer_audio_url]);

  const handleCheck = () => {
    if (!answer.trim()) return;

    if (isChecking) {
      if (isCorrect) {
        onContinue();
      } else {
        setIsChecking(false);
        setIsCorrect(null);
        setAnswer("");
      }
      return;
    }

    setIsChecking(true);
    const isAnsCorrect = fuzzyTextMatch(answer, data.correct_answer, data.accepted_alternatives || []);
    setIsCorrect(isAnsCorrect);

    if (!hasAnswered) {
      setHasAnswered(true);
      onFirstAnswer?.(isAnsCorrect);
    }

    if (!isAnsCorrect) {
      setWrongAttempts(prev => prev + 1);
    }

    if (isAnsCorrect && successAudioUrl) {
      void playAudioUrl(successAudioUrl);
    }
  };

  return (
    <View className="flex-1 justify-between flex-col">
      <View>
        <Text className="text-text-primary text-xl font-bold mb-6 mt-4">
          {/* Fill in the blank */}
          Vul het ontbrekende woord in
        </Text>

        {questionImageUrl && (
          <View className="mb-4">
            <CroppedImage
              url={questionImageUrl}
              cropData={questionCropData}
              width={imageWidth}
              height={imageHeight}
              borderRadius={12}
            />
          </View>
        )}

        <View className="bg-surface border border-border rounded-2xl p-6">
          <View className="flex-row flex-wrap items-center gap-x-1 gap-y-3">
            {parts.map((part, index) => (
              <React.Fragment key={index}>
                {part.length > 0 && (
                  <Text className="text-text-primary text-xl leading-8">{part}</Text>
                )}
                {/* Render input after every part except the last */}
                {index < parts.length - 1 && (
                  <TextInput
                    value={answer}
                    onChangeText={(text) => {
                      if (!isChecking) setAnswer(text);
                    }}
                    placeholder="..."
                    placeholderTextColor="#9CA3AF"
                    autoCapitalize="none"
                    editable={!isChecking}
                    style={{ minWidth: 100 }}
                    className={`text-xl leading-8 border-b-2 text-center px-2 py-1 ${
                      isChecking
                        ? isCorrect
                          ? "border-success text-success font-bold"
                          : "border-error text-error font-bold line-through"
                        : "border-primary text-primary font-bold"
                    }`}
                  />
                )}
              </React.Fragment>
            ))}
          </View>
        </View>

        {isChecking && !isCorrect && wrongAttempts >= 3 && (
          <View className="mt-4 bg-surface p-4 rounded-xl border border-border">
            {/* Correct Answer: */}
            <Text className="text-text-muted text-sm mb-1">Juiste antwoord:</Text>
            <View className="flex-row items-center">
              <Text className="text-success text-lg font-bold flex-1">
                {sentenceTemplate.replace(/_{2,}/, data.correct_answer)}
              </Text>
              {data.correct_answer_audio_url && (
                <TouchableOpacity onPress={() => void playAudioUrl(data.correct_answer_audio_url)}>
                  <IconSymbol name="speaker.wave.2.fill" size={20} color="#0D9488" />
                </TouchableOpacity>
              )}
            </View>
          </View>
        )}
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
                {/* Correct! / Try again */}
                {isCorrect ? "Goed!" : "Probeer het opnieuw"}
              </Text>
              {!isCorrect && wrongAttempts < 3 && (
                <Text className="text-error mt-1">
                  {/* Answer will be revealed in {x} more tries. */}
                  Het antwoord wordt onthuld over {3 - wrongAttempts} {3 - wrongAttempts === 1 ? 'poging' : 'pogingen'}.
                </Text>
              )}
            </View>
          </View>
        )}

        <TouchableOpacity
          className={`rounded-xl py-4 items-center ${answer.trim() !== "" ? "bg-primary" : "bg-surface border border-border"}`}
          disabled={answer.trim() === "" || disabled}
          onPress={handleCheck}
        >
          <Text className={`font-bold text-lg ${answer.trim() !== "" ? "text-white" : "text-text-muted"}`}>
            {/* Continue / Got it / Check Answer */}
            {isChecking ? (isCorrect ? "Verdergaan" : "Begrepen") : "Controleer antwoord"}
          </Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}
