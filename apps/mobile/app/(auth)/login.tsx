import { useState } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  ActivityIndicator,
  Alert,
} from 'react-native';
import { supabase } from '@/lib/supabase';
import { getFriendlyAuthErrorMessage } from '@/lib/authError';

export default function AuthScreen() {
  const [mode, setMode] = useState<'login' | 'signup'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [loading, setLoading] = useState(false);

  const handleLogin = async () => {
    if (!email || !password) {
      // Missing Fields
      // Please enter both email and password
      Alert.alert('Ontbrekende velden', 'Vul zowel e-mailadres als wachtwoord in');
      return;
    }
    setLoading(true);
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    setLoading(false);
    if (error) {
      // Login Error
      Alert.alert('Fout bij inloggen', getFriendlyAuthErrorMessage(error));
    }
  };

  const handleSignup = async () => {
    if (!name.trim()) {
      // Missing Name
      // Please enter your name.
      Alert.alert('Ontbrekende naam', 'Vul je naam in.');
      return;
    }
    setLoading(true);
    const { error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        data: {
          name: name.trim()
        }
      }
    });
    if (error) {
      setLoading(false);
      // Signup Error
      Alert.alert('Fout bij registreren', getFriendlyAuthErrorMessage(error));
      return;
    }

    // Insert into public.users table
    // Inserting is handled by a database trigger.
    // if (data.user) {
    //   console.log('SUBMIT PAYLOAD:', {name, length: name.trim().length, email});
    //   const { error: profileError } = await supabase.from('users').insert({
    //     id: data.user.id,
    //     name: name.trim(),
    //     email,
    //     is_admin: false,
    //   });
    //   if (profileError) {
    //     console.warn('Failed to create user profile:', profileError.message);
    //   }
    // }

    setLoading(false);
  };

  const handleSubmit = () => {
    if (mode === 'login') handleLogin();
    else handleSignup();
  };

  return (
    <KeyboardAvoidingView
      className="flex-1 bg-bg"
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      keyboardVerticalOffset={Platform.OS === 'ios' ? 60 : 0}
    >
      <ScrollView
        contentContainerClassName="flex-grow px-6 pb-10"
        keyboardShouldPersistTaps="handled"
        automaticallyAdjustKeyboardInsets
      >
        <View className="flex-1" />

        {/* Header */}
        <View className="items-center mb-12">
          <Text className="text-3xl font-extrabold text-text-primary tracking-tight">Teman Bahasa</Text>
          {/* Sign in to continue / Create your account */}
          <Text className="text-base text-text-muted mt-2">
            {mode === 'login' ? 'Meld je aan om door te gaan' : 'Maak je account aan'}
          </Text>
        </View>

        {/* Form */}
        <View className="w-full max-w-sm self-center">
          {mode === 'signup' && (
            <View className="mb-5">
              {/* Name */}
              <Text className="text-xs font-semibold text-text-muted mb-1.5 ml-1 uppercase tracking-wider">Naam</Text>
              <TextInput
                className="rounded-2xl px-5 py-4 text-base text-text-primary bg-black/5 dark:bg-white/5"
                /* Your name */
                placeholder="Jouw naam"
                placeholderTextColor="#9ca3af"
                value={name}
                onChangeText={setName}
                autoCapitalize="words"
              />
            </View>
          )}

          <View className="mb-5">
            {/* Email */}
            <Text className="text-xs font-semibold text-text-muted mb-1.5 ml-1 uppercase tracking-wider">E-mail</Text>
            <TextInput
              className="rounded-2xl px-5 py-4 text-base text-text-primary bg-black/5 dark:bg-white/5"
              /* you@example.com */
              placeholder="jij@voorbeeld.nl"
              placeholderTextColor="#9ca3af"
              value={email}
              onChangeText={setEmail}
              keyboardType="email-address"
              autoCapitalize="none"
              autoCorrect={false}
            />
          </View>

          <View className="mb-8">
            {/* Password */}
            <Text className="text-xs font-semibold text-text-muted mb-1.5 ml-1 uppercase tracking-wider">Wachtwoord</Text>
            <TextInput
              className="rounded-2xl px-5 py-4 text-base text-text-primary bg-black/5 dark:bg-white/5"
              placeholder="••••••••"
              placeholderTextColor="#9ca3af"
              value={password}
              onChangeText={setPassword}
              secureTextEntry
            />
          </View>

          <TouchableOpacity
            className={`rounded-full py-4 items-center shadow-sm shadow-primary/20 ${loading ? 'bg-primary/70' : 'bg-primary'}`}
            onPress={handleSubmit}
            disabled={loading}
            activeOpacity={0.8}
          >
            {loading ? (
              <ActivityIndicator color="#fff" />
            ) : (
              <Text className="text-primary-foreground font-bold text-lg">
                {/* Sign In / Create Account */}
                {mode === 'login' ? 'Inloggen' : 'Account aanmaken'}
              </Text>
            )}
          </TouchableOpacity>
        </View>

        <View className="flex-[1.5]" />

        {/* Toggle */}
        <View className="flex-row justify-center mt-6">
          <Text className="text-text-muted text-sm">
            {/* Don't have an account? / Already have an account? */}
            {mode === 'login' ? "Heb je nog geen account? " : 'Heb je al een account? '}
          </Text>
          <TouchableOpacity onPress={() => setMode(mode === 'login' ? 'signup' : 'login')}>
            <Text className="text-primary font-semibold text-sm">
              {/* Sign Up / Sign In */}
              {mode === 'login' ? 'Registreren' : 'Inloggen'}
            </Text>
          </TouchableOpacity>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
