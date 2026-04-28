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

export default function AuthScreen() {
  const [mode, setMode] = useState<'login' | 'signup'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [loading, setLoading] = useState(false);

  const handleLogin = async () => {
    if (!email || !password) {
      Alert.alert('Missing Fields', 'Please enter both email and password');
      return;
    }
    setLoading(true);
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    setLoading(false);
    if (error) {
      Alert.alert('Login Error', error.message);
    }
  };

  const handleSignup = async () => {
    if (!name.trim()) {
      Alert.alert('Missing Name', 'Please enter your name.');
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
      Alert.alert('Signup Error', error.message);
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
    Alert.alert('Success', 'Account created! Check your email for a confirmation link.');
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
          <Text className="text-base text-text-muted mt-2">
            {mode === 'login' ? 'Sign in to continue' : 'Create your account'}
          </Text>
        </View>

        {/* Form */}
        <View className="w-full max-w-sm self-center">
          {mode === 'signup' && (
            <View className="mb-5">
              <Text className="text-xs font-semibold text-text-muted mb-1.5 ml-1 uppercase tracking-wider">Name</Text>
              <TextInput
                className="rounded-2xl px-5 py-4 text-base text-text-primary bg-black/5 dark:bg-white/5"
                placeholder="Your name"
                placeholderTextColor="#9ca3af"
                value={name}
                onChangeText={setName}
                autoCapitalize="words"
              />
            </View>
          )}

          <View className="mb-5">
            <Text className="text-xs font-semibold text-text-muted mb-1.5 ml-1 uppercase tracking-wider">Email</Text>
            <TextInput
              className="rounded-2xl px-5 py-4 text-base text-text-primary bg-black/5 dark:bg-white/5"
              placeholder="you@example.com"
              placeholderTextColor="#9ca3af"
              value={email}
              onChangeText={setEmail}
              keyboardType="email-address"
              autoCapitalize="none"
              autoCorrect={false}
            />
          </View>

          <View className="mb-8">
            <Text className="text-xs font-semibold text-text-muted mb-1.5 ml-1 uppercase tracking-wider">Password</Text>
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
                {mode === 'login' ? 'Sign In' : 'Create Account'}
              </Text>
            )}
          </TouchableOpacity>
        </View>

        <View className="flex-[1.5]" />

        {/* Toggle */}
        <View className="flex-row justify-center mt-6">
          <Text className="text-text-muted text-sm">
            {mode === 'login' ? "Don't have an account? " : 'Already have an account? '}
          </Text>
          <TouchableOpacity onPress={() => setMode(mode === 'login' ? 'signup' : 'login')}>
            <Text className="text-primary font-semibold text-sm">
              {mode === 'login' ? 'Sign Up' : 'Sign In'}
            </Text>
          </TouchableOpacity>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
