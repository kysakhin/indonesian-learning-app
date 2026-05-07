import { Tabs } from 'expo-router';
import React from 'react';

import { HapticTab } from '@/components/haptic-tab';
import { IconSymbol } from '@/components/ui/icon-symbol';
import { NavigationColors } from '@/constants/navigation-colors';
import { useColorScheme } from '@/hooks/use-color-scheme';

export default function TabLayout() {
  const colorScheme = useColorScheme() ?? 'light';
  const colors = NavigationColors[colorScheme];

  return (
    <Tabs
      backBehavior="history"
      screenOptions={{
        headerShown: false,
        tabBarButton: HapticTab,

        tabBarStyle: {
          backgroundColor: colors.background,
          borderTopColor: colors.border,
        },

        tabBarActiveTintColor: colors.active,
        tabBarInactiveTintColor: colors.inactive,
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: 'Home',
          tabBarIcon: ({ color }) => (
            <IconSymbol name="house.fill" size={26} color={color} />
          ),
        }}
      />

      <Tabs.Screen
        name="lessons/index"
        options={{
          title: 'Lessons',
          tabBarIcon: ({ color }) => (
            <IconSymbol name="book.fill" size={26} color={color} />
          ),
        }}
      />

      <Tabs.Screen
        name="practice"
        options={{
          title: 'Quiz',
          tabBarIcon: ({ color }) => (
            <IconSymbol name="questionmark.circle.fill" size={26} color={color} />
          ),
        }}
      />

      <Tabs.Screen
        name="lesson/[id]"
        options={{
          href: null, // hide from tab bar — full-screen lesson session
        }}
      />

      <Tabs.Screen
        name="grammar/index"
        options={{
          title: 'Grammar',
          tabBarIcon: ({ color }) => (
            <IconSymbol name="character.book.closed.fill" size={26} color={color} />
          ),
        }}
      />

      <Tabs.Screen
        name="profile/index"
        options={{
          title: 'Profile',
          tabBarIcon: ({ color }) => (
            <IconSymbol name="person.fill" size={26} color={color} />
          ),
        }}
      />

      <Tabs.Screen
        name="profile/edit"
        options={{
          href: null, // hide from tab bar — modal screen
        }}
      />

      <Tabs.Screen
        name="profile/leaderboard"
        options={{
          href: null, // hide from tab bar — profile detail screen
        }}
      />

      <Tabs.Screen
        name="words/level/[levelId]"
        options={{
          href: null, // hide from tab bar
        }}
      />

      <Tabs.Screen
        name="words/section/[sectionId]"
        options={{
          href: null, // hide from tab bar
        }}
      />

      <Tabs.Screen
        name="words/lesson/[lessonId]"
        options={{
          href: null, // hide from tab bar
        }}
      />

      <Tabs.Screen
        name="grammar/[topicId]"
        options={{
          href: null, // hide from tab bar
        }}
      />

      <Tabs.Screen
        name="grammar/practice/[topicId]"
        options={{
          href: null, // hide from tab bar — full-screen practice session
        }}
      />
    </Tabs>
  );
}
