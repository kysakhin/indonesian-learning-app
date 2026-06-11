import { Tabs } from 'expo-router';
import React from 'react';

import { HapticTab } from '@/components/haptic-tab';
import { IconSymbol } from '@/components/ui/icon-symbol';
import { NavigationColors } from '@/constants/navigation-colors';
import { useColorScheme } from '@/hooks/use-color-scheme';
import { Text, TouchableOpacity, View } from 'react-native';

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
          // Home
          title: 'Home',
          tabBarIcon: ({ color }) => (
            <IconSymbol name="house.fill" size={26} color={color} />
          ),
        }}
      />

      <Tabs.Screen
        name="lessons/index"
        options={{
          // Lessons
          title: 'Lessen',
          tabBarIcon: ({ color }) => (
            <IconSymbol name="book.fill" size={26} color={color} />
          ),
        }}
      />

      <Tabs.Screen
        name="practice"
        options={{
          // Quiz
          title: 'Quiz',
          tabBarButton: (props) => {
            const focused = props['aria-selected'];

            return (
              //@ts-ignore
              <TouchableOpacity
                {...props}
                style={{
                  top: -10,
                  justifyContent: 'center',
                  alignItems: 'center',
                }}
              >
                <View
                  style={{
                    width: 60,
                    height: 60,
                    borderRadius: 30,
                    backgroundColor: "#0D9488",
                    justifyContent: 'center',
                    alignItems: 'center',
                    borderWidth: focused ? 2 : 0,
                    borderColor: focused ? '#99F6E4' : 'transparent',
                  }}
                >
                  <IconSymbol
                    name="questionmark.circle.fill"
                    size={28}
                    color="white"
                  />
                  <Text className="text-white text-xs">Quiz</Text>
                </View>
              </TouchableOpacity>
            );
          },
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
          // Grammar
          title: 'Grammatica',
          tabBarIcon: ({ color }) => (
            <IconSymbol name="character.book.closed.fill" size={26} color={color} />
          ),
        }}
      />

      <Tabs.Screen
        name="profile/index"
        options={{
          // Profile
          title: 'Profiel',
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
