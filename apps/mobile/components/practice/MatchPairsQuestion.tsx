import React, { useState, useEffect, useMemo } from "react";
import { View, Text, TouchableOpacity, ScrollView, useWindowDimensions } from "react-native";
import { IconSymbol } from "@/components/ui/icon-symbol";
import { CroppedImage } from "@/components/ui/CroppedImage";
import type { QuestionWithMatchPairs, ImageCropData } from "@repo/shared";
import { playAudioUrl, preloadAudioUrls } from "@/lib/audio";

interface Props {
  question: QuestionWithMatchPairs;
  onContinue: () => void;
}

export function MatchPairsQuestion({ question, onContinue }: Props) {
  const { width: screenWidth } = useWindowDimensions();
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

  useEffect(() => {
    const urls: (string | null | undefined)[] = [];
    for (const p of question.match_pairs_data) {
      urls.push(p.indonesian_audio_url);
    }
    void preloadAudioUrls(urls);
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
      } else {
        setWrongMatch({ left: selectedLeft, right: selectedRight });
        setSelectedLeft(null);
        setSelectedRight(null);
        setTimeout(() => setWrongMatch(null), 800);
      }
    }
  }, [selectedLeft, selectedRight, cols]);

  const allMatched = matchedPairs.length === cols.left.length && cols.left.length > 0;

  return (
    <View className="flex-1 flex-col">
      <ScrollView className="flex-1" contentContainerClassName="pb-6" showsVerticalScrollIndicator={false}>
        <Text className="text-text-primary text-xl font-bold mb-6 mt-4">
          {question.question_text || "Match the pairs"}
        </Text>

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
      </ScrollView>

      <View className="pt-2 pb-6 mt-auto">
        {allMatched && (
          <View className="bg-success/10 rounded-xl p-4 mb-4 flex-row items-center">
            <IconSymbol name="checkmark.circle.fill" size={24} color="#10B981" />
            <Text className="ml-3 font-bold text-lg text-success">
              All pairs matched!
            </Text>
          </View>
        )}

        <TouchableOpacity
          className={`rounded-xl py-4 items-center ${allMatched ? "bg-primary" : "bg-surface border border-border"}`}
          disabled={!allMatched}
          onPress={() => onContinue()}
        >
          <Text className={`font-bold text-lg ${allMatched ? "text-white" : "text-text-muted"}`}>
            Continue
          </Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}
