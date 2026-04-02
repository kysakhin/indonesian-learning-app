import React, { useState, useEffect } from "react";
import { View, Text, TouchableOpacity, TextInput } from "react-native";
import { IconSymbol } from "@/components/ui/icon-symbol";
import type { QuestionWithTyping } from "@repo/shared";
import { playAudioUrl, preloadAudioUrls } from "@/lib/audio";
import { fuzzyTextMatch } from "@/utils/text";

interface Props {
  question: QuestionWithTyping;
  onContinue: () => void;
}

export function TypingQuestion({ question, onContinue }: Props) {
  const [answer, setAnswer] = useState("");
  const [isChecking, setIsChecking] = useState(false);
  const [isCorrect, setIsCorrect] = useState<boolean | null>(null);

  const data = question.typing_data;
  if (!data) {
    return (
      <View className="flex-1 justify-between flex-col">
        <View>
          <Text className="text-text-primary text-xl font-bold mb-6 mt-4">
            {question.question_text || "Typing question"}
          </Text>
          <Text className="text-text-muted">
            This question is missing its typing data. Please re-save it in the admin panel.
          </Text>
        </View>

        <View className="mt-8 mb-6">
          <TouchableOpacity
            className="bg-primary rounded-xl py-4 items-center"
            onPress={onContinue}
          >
            <Text className="text-white font-bold text-lg">Skip</Text>
          </TouchableOpacity>
        </View>
      </View>
    );
  }

  // The audio the student needs to listen to and type out.
  const listeningAudioUrl = data.correct_indonesian_audio_url || question.question_audio_url;

  useEffect(() => {
    const urls: (string | null | undefined)[] = [listeningAudioUrl];
    void preloadAudioUrls(urls);
  }, [listeningAudioUrl]);

  // Auto-play the audio when the question first appears.
  useEffect(() => {
    if (listeningAudioUrl) {
      // Small delay so the screen renders before audio plays.
      const timer = setTimeout(() => void playAudioUrl(listeningAudioUrl), 400);
      return () => clearTimeout(timer);
    }
  }, [listeningAudioUrl]);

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
    const isAnsCorrect = fuzzyTextMatch(answer, data.correct_indonesian, data.accepted_alternatives || []);
    setIsCorrect(isAnsCorrect);

    if (isAnsCorrect && listeningAudioUrl) {
      void playAudioUrl(listeningAudioUrl);
    }
  };

  return (
    <View className="flex-1 justify-between flex-col">
      <View>
        <Text className="text-text-primary text-xl font-bold mb-6 mt-4">
          {question.question_text || "Type what you hear"}
        </Text>

        {/* Large audio play button */}
        {listeningAudioUrl && (
          <View className="items-center mb-8">
            <TouchableOpacity
              className="rounded-full bg-primary p-6 shadow-sm"
              onPress={() => void playAudioUrl(listeningAudioUrl)}
            >
              <IconSymbol name="speaker.wave.3.fill" size={48} color="white" />
            </TouchableOpacity>
            <Text className="mt-4 text-text-muted">Tap to replay</Text>
          </View>
        )}

        <TextInput
          className={`bg-surface border-2 rounded-xl p-4 text-xl ${
            isChecking
              ? isCorrect
                ? "border-success text-success bg-success/10"
                : "border-error text-error bg-error/10"
              : "border-border text-text-primary"
          }`}
          value={answer}
          onChangeText={(text) => { if (!isChecking) setAnswer(text); }}
          placeholder="Type in Indonesian"
          placeholderTextColor="#9CA3AF"
          autoCapitalize="none"
          editable={!isChecking}
          multiline
        />

        {isChecking && !isCorrect && (
          <View className="mt-4 bg-surface p-4 rounded-xl border border-border">
            <Text className="text-text-muted text-sm mb-1">Correct Answer:</Text>
            <View className="flex-row items-center">
              <Text className="text-success text-xl font-bold flex-1">
                {data.correct_indonesian}
              </Text>
              {listeningAudioUrl && (
                <TouchableOpacity onPress={() => void playAudioUrl(listeningAudioUrl)}>
                  <IconSymbol name="speaker.wave.2.fill" size={24} color="#0D9488" />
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
            <Text className={`ml-3 font-bold text-lg ${isCorrect ? "text-success" : "text-error"}`}>
              {isCorrect ? "Correct!" : "Try again"}
            </Text>
          </View>
        )}

        <TouchableOpacity
          className={`rounded-xl py-4 items-center ${answer.trim() !== "" ? "bg-primary" : "bg-surface border border-border"}`}
          disabled={answer.trim() === ""}
          onPress={handleCheck}
        >
          <Text className={`font-bold text-lg ${answer.trim() !== "" ? "text-white" : "text-text-muted"}`}>
            {isChecking ? (isCorrect ? "Continue" : "Got it") : "Check Answer"}
          </Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}
