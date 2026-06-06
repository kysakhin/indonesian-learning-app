import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  ActivityIndicator,
  Image,
  Alert,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Stack, useRouter } from 'expo-router';
import * as ImagePicker from 'expo-image-picker';
import { File } from 'expo-file-system';

import { supabase } from '@/lib/supabase';
import { useAuth } from '@/context/AuthContext';
import { useColorScheme } from '@/hooks/use-color-scheme';

function getAvatarFileDetails(uri: string, mimeType?: string | null) {
  const normalizedMimeType = mimeType || 'image/jpeg';
  const mimeExtension = normalizedMimeType.split('/')[1];
  const uriExtension = uri.split('?')[0]?.split('.').pop()?.toLowerCase();
  const extension = (mimeExtension || uriExtension || 'jpg').replace('jpeg', 'jpg');

  return {
    extension,
    contentType: normalizedMimeType,
  };
}

export default function EditProfileScreen() {
  const { session } = useAuth();
  const router = useRouter();
  const colorScheme = useColorScheme() ?? 'light';
  const userId = session?.user?.id;

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [name, setName] = useState('');
  const [avatarUrl, setAvatarUrl] = useState<string | null>(null);
  const [selectedImageUri, setSelectedImageUri] = useState<string | null>(null);
  const [selectedImageMimeType, setSelectedImageMimeType] = useState<string | null>(null);

  const primaryColor = colorScheme === 'dark' ? '#2DD4BF' : '#0D9488';

  useEffect(() => {
    async function loadProfile() {
      if (!userId) return;
      try {
        const { data, error } = await supabase
          .from('users')
          .select('name, avatar_url')
          .eq('id', userId)
          .single();

        if (error) throw error;
        setName(data.name || '');
        if (data.avatar_url) {
          const { data: publicUrlData } = supabase.storage
            .from('avatars')
            .getPublicUrl(data.avatar_url);
          setAvatarUrl(publicUrlData.publicUrl);
        }
      } catch (error) {
        console.error('Error loading profile for edit:', error);
      } finally {
        setLoading(false);
      }
    }
    void loadProfile();
  }, [userId]);

  const pickImage = async () => {
    try {
      const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (status !== 'granted') {
        // Permission required / Please allow access to your photo library to change your profile picture.
        Alert.alert('Toestemming vereist', 'Geef toegang tot je fotobibliotheek om je profielfoto te wijzigen.');
        return;
      }

      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: 'images',
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.5,
      });

      if (!result.canceled && result.assets[0]) {
        setSelectedImageUri(result.assets[0].uri);
        setSelectedImageMimeType(result.assets[0].mimeType ?? null);
      }
    } catch (error) {
      console.error('Error picking image:', error);
      // Error / Failed to pick image.
      Alert.alert('Fout', 'Kiezen van afbeelding mislukt.');
    }
  };

  const handleSave = async () => {
    if (!userId) return;
    setSaving(true);
    try {
      let finalAvatarPath: string | null = null;

      if (selectedImageUri) {
        const { extension, contentType } = getAvatarFileDetails(selectedImageUri, selectedImageMimeType);
        const fileName = `${userId}/${Date.now()}.${extension}`;
        const file = new File(selectedImageUri);
        const arrayBuffer = await file.arrayBuffer();

        const { error: uploadError } = await supabase.storage
          .from('avatars')
          .upload(fileName, arrayBuffer, {
            contentType,
            upsert: true,
          });

        if (uploadError) throw uploadError;
        finalAvatarPath = fileName;
      }

      const updateData: Record<string, string> = { name: name.trim() };
      if (finalAvatarPath) {
        updateData.avatar_url = finalAvatarPath;
      }

      const { error: updateError } = await supabase
        .from('users')
        .update(updateData)
        .eq('id', userId);

      if (updateError) throw updateError;

      router.back();
    } catch (error: unknown) {
      console.error('Error saving profile:', error);
      const message = error instanceof Error ? error.message : 'Failed to save profile.';
      // Error
      Alert.alert('Fout', message);
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <View className="flex-1 items-center justify-center bg-bg">
        <ActivityIndicator size="large" color={primaryColor} />
      </View>
    );
  }

  return (
    <SafeAreaView className="flex-1 bg-bg" edges={['bottom']}>
      <Stack.Screen
        options={{
          /* Edit Profile */
          title: 'Profiel bewerken',
          headerShown: true,
          headerStyle: { backgroundColor: colorScheme === 'dark' ? '#0C1716' : '#F6FAF9' },
          headerTintColor: colorScheme === 'dark' ? '#E0F2F1' : '#134E4A',
          headerShadowVisible: false,
          headerRight: () => (
            <TouchableOpacity onPress={() => router.back()} className="mr-4">
              {/* Cancel */}
              <Text className="text-red-500 font-bold text-base ml-4">Annuleren</Text>
            </TouchableOpacity>
          ),
        }}
      />
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        className="flex-1"
      >
        <ScrollView className="flex-1" contentContainerClassName="px-6 py-8">
          {/* Avatar Section */}
          <View className="items-center mb-10">
            <TouchableOpacity onPress={pickImage} activeOpacity={0.8}>
              <View className="h-32 w-32 bg-surface items-center justify-center rounded-full mb-4 shadow-sm shadow-black/5 border-[3px] border-border overflow-hidden relative">
                {selectedImageUri || avatarUrl ? (
                  <Image
                    source={{ uri: selectedImageUri || avatarUrl! }}
                    className="w-full h-full"
                    resizeMode="cover"
                  />
                ) : (
                  <Text className="text-5xl font-black text-primary">
                    {name.charAt(0).toUpperCase() || 'L'}
                  </Text>
                )}
                <View className="absolute bottom-0 w-full bg-black/40 py-1.5 items-center">
                  {/* Edit */}
                  <Text className="text-white text-[10px] font-bold uppercase tracking-wider">Bewerk</Text>
                </View>
              </View>
            </TouchableOpacity>
            {/* Tap to change profile picture */}
            <Text className="text-sm text-text-muted mt-2">Tik om profielfoto te wijzigen</Text>
          </View>

          {/* Form Section */}
          <View className="mb-6">
            {/* Name */}
            <Text className="text-sm font-bold text-text-secondary mb-2 uppercase tracking-widest">Naam</Text>
            <TextInput
              className="bg-surface border border-border text-text-primary rounded-2xl px-5 py-4 text-base font-medium shadow-sm shadow-black/5"
              value={name}
              onChangeText={setName}
              /* Your name */
              placeholder="Jouw naam"
              placeholderTextColor={colorScheme === 'dark' ? '#6B7280' : '#9CA3AF'}
              autoCapitalize="words"
              autoCorrect={false}
            />
          </View>

          <TouchableOpacity
            onPress={handleSave}
            disabled={saving || !name.trim()}
            activeOpacity={0.8}
            className={`w-full rounded-2xl py-4 items-center justify-center shadow-sm shadow-black/5 mt-auto ${saving || !name.trim() ? 'bg-primary/50' : 'bg-primary'}`}
          >
            {saving ? (
              <ActivityIndicator color="white" />
            ) : (
              /* Save Changes */
              <Text className="text-white font-bold text-lg">Wijzigingen opslaan</Text>
            )}
          </TouchableOpacity>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
