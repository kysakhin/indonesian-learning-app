import React, { useState, useEffect, useMemo } from "react";
import { View, Text, TouchableOpacity, ScrollView, useWindowDimensions } from "react-native";
import { IconSymbol } from "@/components/ui/icon-symbol";
import { CroppedImage } from "@/components/ui/CroppedImage";
import type { QuestionWithMatchPairs, ImageCropData } from "@repo/shared";
import { playAudioUrl, preloadAudioUrls } from "@/lib/audio";

interface Props {
  question: QuestionWithMatchPairs;
  onContinue: () => void;
  streak?: number;
  onFirstAnswer?: (isCorrect: boolean) => void;
  disabled?: boolean;
}

export function MatchPairsQuestion({ question, onContinue, streak = 0, onFirstAnswer, disabled = false }: Props) {
  // Fixed square size for match pair images
  const imageSize = 90;

  const cols = useMemo(() => {
    if (!question.match_pairs_data) return { left: [], right: [] };
    const pairs = question.match_pairs_data;
    const left = [...pairs].sort(() => Math.random() - 0.5);
    const right = [...pairs].sort(() => Math.random() - 0.5);
    return { left, right };
  }, [question]);

  const [selectedLeft, setSelectedLeft] = useState<number | null>(null);
  const [selectedRight, setSelectedRight] = useState<number | null>(null);
  const [matchedPairs, setMatchedPairs] = useState<number[]>([]);
  const [wrongMatch, setWrongMatch] = useState<{ left: number; right: number } | null>(null);
  const [wrongAttempts, setWrongAttempts] = useState(0);
  const [hasAnswered, setHasAnswered] = useState(false);

  useEffect(() => {
    const urls: (string | null | undefined)[] = [];
    for (const p of question.match_pairs_data) {
      urls.push(p.indonesian_audio_url);
    }
    void preloadAudioUrls(urls);

    // Reset state
    setSelectedLeft(null);
    setSelectedRight(null);
    setMatchedPairs([]);
    setWrongMatch(null);
    setWrongAttempts(0);
    setHasAnswered(false);
  }, [question]);

  useEffect(() => {
    if (selectedLeft !== null && selectedRight !== null) {
      const leftItem = cols.left[selectedLeft];
      const rightItem = cols.right[selectedRight];

      if (leftItem.pair_number === rightItem.pair_number) {
        setMatchedPairs((prev) => [...prev, leftItem.pair_number]);
        if (rightItem.indonesian_audio_url) void playAudioUrl(rightItem.indonesian_audio_url);
        setSelectedLeft(null);
        setSelectedRight(null);

        if (!hasAnswered && matchedPairs.length === cols.left.length - 1) {
          // If this is the last pair and they haven't made any wrong attempts yet
          setHasAnswered(true);
          onFirstAnswer?.(wrongAttempts === 0);
        }
      } else {
        setWrongMatch({ left: selectedLeft, right: selectedRight });
        setSelectedLeft(null);
        setSelectedRight(null);
        
        if (!hasAnswered) {
          setHasAnswered(true);
          onFirstAnswer?.(false);
        }
        
        setWrongAttempts(prev => prev + 1);

        setTimeout(() => setWrongMatch(null), 800);
      }
    }
  }, [selectedLeft, selectedRight, cols]);

  const allMatched = matchedPairs.length === cols.left.length && cols.left.length > 0;
  const isFailed = wrongAttempts >= 3;

  return (
    <View className="flex-1 flex-col">
      <ScrollView className="flex-1" contentContainerClassName="pb-6" showsVerticalScrollIndicator={false}>
        <Text className="text-text-primary text-xl font-bold mb-6 mt-4">
          {/* Match the pairs */}
          {question.question_text || "Zoek de juiste paren"}
        </Text>

        {wrongAttempts >= 3 ? (
          <View className="gap-y-3 mt-4">
            {question.match_pairs_data.map((pair, idx) => (
              <View key={idx} className="flex-row items-center bg-success/10 border border-success rounded-xl p-4">
                <Text className="flex-1 text-center font-bold text-success text-base">{pair.dutch_word}</Text>
                <IconSymbol name="arrow.right" size={20} color="#10B981" />
                <Text className="flex-1 text-center font-bold text-success text-base">{pair.indonesian_word}</Text>
              </View>
            ))}
          </View>
        ) : (
          <View className="flex-row justify-between">
            {/* Left column — Dutch */}
            <View className="flex-1 mr-2 gap-y-3">
              {cols.left.map((item, index) => {
                const isMatched = matchedPairs.includes(item.pair_number);
                const isSelected = selectedLeft === index;
                const isWrong = wrongMatch?.left === index;

                if (isMatched) {
                  return (
                    <View key={index} className="bg-surface opacity-30 border border-border p-4 rounded-xl items-center min-h-[60px] justify-center">
                      <Text className="text-text-muted text-base line-through text-center">{item.dutch_word}</Text>
                    </View>
                  );
                }

                return (
                  <TouchableOpacity
                    key={index}
                    onPress={() => {
                      setSelectedLeft(index);
                    }}
                    className={`border-2 p-4 rounded-xl items-center min-h-[60px] justify-center shadow-sm ${
                      isWrong
                        ? "border-error bg-error/10"
                        : isSelected
                          ? "border-primary bg-primary-soft"
                          : "border-border bg-surface"
                    }`}
                    activeOpacity={0.7}
                  >
                    <Text className={`text-base font-medium text-center ${
                      isWrong ? "text-error" : isSelected ? "text-primary" : "text-text-primary"
                    }`}>{item.dutch_word}</Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            {/* Right column — Indonesian */}
            <View className="flex-1 ml-2 gap-y-3">
              {cols.right.map((item, index) => {
                const isMatched = matchedPairs.includes(item.pair_number);
                const isSelected = selectedRight === index;
                const isWrong = wrongMatch?.right === index;

                if (isMatched) {
                  return (
                    <View key={index} className="bg-surface opacity-30 border border-border p-4 rounded-xl items-center min-h-[60px] justify-center">
                      <Text className="text-text-muted text-base line-through text-center">{item.indonesian_word}</Text>
                    </View>
                  );
                }

                return (
                  <TouchableOpacity
                    key={index}
                    onPress={() => {
                      void playAudioUrl(item.indonesian_audio_url);
                      setSelectedRight(index);
                    }}
                    className={`border-2 p-4 rounded-xl items-center min-h-[60px] justify-center shadow-sm ${
                      isWrong
                        ? "border-error bg-error/10"
                        : isSelected
                          ? "border-primary bg-primary-soft"
                          : "border-border bg-surface"
                    }`}
                    activeOpacity={0.7}
                  >
                    {item.indonesian_image_url && (
                      <View className="mb-3 shadow-sm border border-border/30 rounded-xl overflow-hidden bg-white">
                        <CroppedImage
                          url={item.indonesian_image_url}
                          cropData={(item.image_crop_data as ImageCropData) ?? null}
                          width={imageSize}
                          height={imageSize}
                          borderRadius={0}
                        />
                      </View>
                    )}
                    <Text className={`text-base font-medium text-center ${
                      isWrong ? "text-error" : isSelected ? "text-primary" : "text-text-primary"
                    }`}>{item.indonesian_word}</Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>
        )}
      </ScrollView>

      <View className="pt-2 pb-6 mt-auto">
        {!allMatched && !isFailed && wrongAttempts > 0 && (
          <View className="bg-error/10 rounded-xl p-4 mb-4">
            <Text className="text-error text-center font-medium">
              {/* Answers will be revealed in {x} more tries. */}
              De antwoorden worden onthuld over {3 - wrongAttempts} {3 - wrongAttempts === 1 ? 'poging' : 'pogingen'}.
            </Text>
          </View>
        )}

        {allMatched && !isFailed && (
          <View className="bg-success/10 rounded-xl p-4 mb-4 flex-row items-center">
            <IconSymbol name="checkmark.circle.fill" size={24} color="#10B981" />
            <View className="ml-3 flex-1">
              <Text className="font-bold text-lg text-success">
                {/* All pairs matched! */}
                Alle paren gevonden!
              </Text>
            </View>
          </View>
        )}

        {isFailed && (
          <View className="bg-error/10 rounded-xl p-4 mb-4 flex-row items-center">
            <IconSymbol name="xmark.circle.fill" size={24} color="#EF4444" />
            <View className="ml-3 flex-1">
              <Text className="font-bold text-lg text-error">
                {/* Answers revealed. */}
                Antwoorden onthuld.
              </Text>
            </View>
          </View>
        )}

        <TouchableOpacity
          className={`rounded-xl py-4 items-center ${allMatched || isFailed ? "bg-primary" : "bg-surface border border-border"}`}
          disabled={(!allMatched && !isFailed) || disabled}
          onPress={() => {
            if (isFailed) {
              setMatchedPairs([]);
              setWrongAttempts(0);
            } else {
              onContinue();
            }
          }}
        >
          <Text className={`font-bold text-lg ${allMatched || isFailed ? "text-white" : "text-text-muted"}`}>
            {/* Got it / Continue */}
            {isFailed ? "Begrepen" : "Verdergaan"}
          </Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}
