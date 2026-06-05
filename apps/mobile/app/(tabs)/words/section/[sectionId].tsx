import { useEffect, useMemo, useState } from "react";
import { ActivityIndicator, FlatList, Text, TouchableOpacity, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Stack, useLocalSearchParams, useRouter } from "expo-router";

import type { TermCard } from "@repo/shared";
import { getSectionTerms } from "@/lib/terms";
import { playAudioUrl, preloadAudioUrls } from "@/lib/audio";
import { IconSymbol } from "@/components/ui/icon-symbol";
import { useColorScheme } from "@/hooks/use-color-scheme";

export default function SectionWordsScreen() {
  const { sectionId } = useLocalSearchParams<{ sectionId: string }>();
  const id = Number(sectionId);
  const router = useRouter();
  const colorScheme = useColorScheme() ?? "light";
  const mutedColor = colorScheme === "dark" ? "#6B7280" : "#9CA3AF";

  const [loading, setLoading] = useState(true);
  const [terms, setTerms] = useState<TermCard[]>([]);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!Number.isFinite(id)) return;
    let cancelled = false;

    const load = async () => {
      setLoading(true);
      setError(null);
      try {
        const t = await getSectionTerms(id);
        if (cancelled) return;
        setTerms(t);
        void preloadAudioUrls(t.flatMap((x) => [x.term_audio_url, x.definition_audio_url]));
      } catch (e) {
        console.error("Error loading section terms:", e);
        // Could not load words.
        if (!cancelled) setError("Kan woorden niet laden.");
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    void load();
    return () => {
      cancelled = true;
    };
  }, [id]);

  const headerText = useMemo(() => {
    // Section words
    if (loading) return "Woorden per sectie";
    return `Woorden per sectie (${terms.length})`;
  }, [loading, terms.length]);

  const renderItem = ({ item }: { item: TermCard }) => {
    return (
      <View className="bg-surface border border-border rounded-2xl p-4">
        <View className="flex-row items-start justify-between gap-3">
          <Text className="text-text-primary font-semibold flex-1">{item.term}</Text>
          {!!item.term_audio_url && (
            <TouchableOpacity onPress={() => void playAudioUrl(item.term_audio_url)} activeOpacity={0.7}>
              <IconSymbol name="speaker.wave.2.fill" size={18} color={mutedColor} />
            </TouchableOpacity>
          )}
        </View>

        <View className="h-px bg-border my-3" />

        <View className="flex-row items-start justify-between gap-3">
          <Text className="text-text-secondary flex-1">{item.definition}</Text>
          {!!item.definition_audio_url && (
            <TouchableOpacity onPress={() => void playAudioUrl(item.definition_audio_url)} activeOpacity={0.7}>
              <IconSymbol name="speaker.wave.2.fill" size={18} color={mutedColor} />
            </TouchableOpacity>
          )}
        </View>
      </View>
    );
  };

  return (
    <SafeAreaView className="flex-1 bg-bg">
      <Stack.Screen options={{ title: headerText }} />

      <View className="px-4 pt-2 pb-3 flex-row items-center justify-between">
        <TouchableOpacity onPress={() => router.back()} className="flex-row items-center" activeOpacity={0.7}>
          <IconSymbol name="chevron.left" size={18} color={mutedColor} />
          {/* Back */}
          <Text className="text-text-muted text-sm ml-1">Terug</Text>
        </TouchableOpacity>
      </View>

      {loading ? (
        <View className="flex-1 items-center justify-center">
          <ActivityIndicator size="large" />
        </View>
      ) : error ? (
        <View className="flex-1 items-center justify-center px-6">
          <Text className="text-text-primary font-semibold mb-2">{error}</Text>
          <TouchableOpacity className="bg-primary rounded-xl px-5 py-3" onPress={() => router.back()}>
            {/* Go Back */}
            <Text className="text-white font-bold">Ga terug</Text>
          </TouchableOpacity>
        </View>
      ) : terms.length === 0 ? (
        <View className="flex-1 items-center justify-center px-6">
          {/* No words available yet. */}
          <Text className="text-text-muted text-base text-center">Nog geen woorden beschikbaar.</Text>
        </View>
      ) : (
        <FlatList
          data={terms}
          keyExtractor={(item, idx) => `${item.source_type}-${item.source_question_id}-${idx}`}
          numColumns={1}
          contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 24 }}
          ItemSeparatorComponent={() => <View style={{ height: 12 }} />}
          renderItem={renderItem}
        />
      )}
    </SafeAreaView>
  );
}

