# React Native Guide For This Codebase

This guide explains React Native through the actual mobile app in `apps/mobile`. The goal is not to memorize React Native trivia; it is to be able to explain why the app is written this way and what is different from normal web React.

## The Core Mental Model

React Native is still React:

- Components are functions.
- State is `useState`.
- Side effects are `useEffect`.
- Cross-screen state can use context.
- UI is composed declaratively.

The rendering target is different:

- Web React renders DOM nodes like `div`, `button`, `input`, `img`.
- React Native renders native views through primitives like `View`, `Text`, `TouchableOpacity`, `TextInput`, `Image`, `ScrollView`, and `FlatList`.

Interview answer:

"I treated React Native as React with a native rendering target. Most state and component patterns transferred directly from React, but I had to learn native primitives, mobile navigation, safe areas, app lifecycle events, native storage, and Expo modules for things like audio and haptics."

## Expo And Expo Router

This app uses Expo, so a lot of native setup is managed for us.

Important files:

- `apps/mobile/app.config.ts`
- `apps/mobile/app/_layout.tsx`
- `apps/mobile/app/(tabs)/_layout.tsx`

Expo config:

- Sets the app name: `Teman Bahasa`.
- Sets app identifiers for iOS and Android.
- Enables portrait orientation.
- Loads env files based on `APP_ENV`.
- Registers Expo plugins like `expo-router`, `expo-audio`, `expo-font`, `expo-web-browser`, and splash screen config.

Expo Router:

- Routes are files under `apps/mobile/app`.
- `app/_layout.tsx` is the root app wrapper.
- `app/(auth)/login.tsx` is the login screen.
- `app/(tabs)/_layout.tsx` defines the tab navigator.
- `app/(tabs)/lesson/[id].tsx` is a dynamic route.
- `app/(tabs)/grammar/practice/[topicId].tsx` is another dynamic route.

Why this matters:

- In web React, you might configure routes manually with React Router.
- In this app, route structure is mostly created by the filesystem.
- Dynamic route params come from `useLocalSearchParams`.
- Navigation uses `useRouter`.

Example from the codebase:

```tsx
const { id } = useLocalSearchParams<{ id: string }>();
const router = useRouter();
router.push(`/(tabs)/lesson/${lesson.id}`);
```

Interview answer:

"Expo Router gives this app file-based routing. That keeps navigation easy to reason about: the lesson screen is a dynamic `[id].tsx` file, and the grammar practice screen is a dynamic `[topicId].tsx` file. The root layout handles auth and access gating before routing users into the tab layout."

## Native Primitives Used Here

React Native does not use HTML elements.

Common replacements in this app:

| Web | React Native | Used for |
|---|---|---|
| `div` | `View` | Layout containers |
| `p`, `span`, `h1` | `Text` | All text |
| `button` | `TouchableOpacity` | Pressable buttons/cards |
| `input`, `textarea` | `TextInput` | Login and typing questions |
| `img` | `Image` / `expo-image` | Remote images |
| scrollable `div` | `ScrollView` | Smaller scrollable screens |
| virtualized list | `FlatList` | Long lesson lists |

Important RN rule:

- Text must be inside `<Text>`.
- You cannot freely put text directly inside a `<View>` like you might in HTML.

Good interview answer:

"React Native UI is built from native primitives rather than DOM tags. In this codebase, most layout uses `View`, all copy uses `Text`, buttons use `TouchableOpacity`, typing inputs use `TextInput`, and long curriculum lists use `FlatList` for virtualization."

## Styling With NativeWind

The app uses NativeWind, which lets us write Tailwind-like `className` strings in React Native components.

Important files:

- `apps/mobile/app/global.css`
- `apps/mobile/tailwind.config.js`
- `apps/mobile/metro.config.js`

Example:

```tsx
<View className="flex-1 bg-bg px-4">
  <Text className="text-text-primary text-xl font-bold">
    Lessons
  </Text>
</View>
```

Why this is a React Native quirk:

- React Native normally uses JS style objects.
- There is no CSS cascade like the browser.
- NativeWind compiles class names into React Native styles.
- The Metro config wraps the app with NativeWind support.

The design tokens live in `global.css` as CSS variables:

- `bg`
- `surface`
- `border`
- `text-primary`
- `primary`
- `success`
- `error`

Dark mode:

- `tailwind.config.js` uses `darkMode: 'media'`.
- `global.css` defines light and dark token values.
- Some components also call `useColorScheme()` when they need raw colors for icons or SVG.

Interview answer:

"The app uses NativeWind to keep styling close to Tailwind, which I already knew from web React. Under the hood it still becomes React Native style objects. For raw native props like SVG stroke colors or icon colors, we still use `useColorScheme` and pass actual color strings."

## Flexbox Layout

React Native layout is based on Yoga, a cross-platform Flexbox engine.

Important differences from web:

- Most layout is flex by default.
- There is no CSS grid in normal RN layout.
- `ScrollView` and `FlatList` need explicit content/container thinking.
- Height and safe areas matter more because phones vary a lot.

Examples in the app:

- `flex-1` fills available screen space.
- `justify-between` pins question content above and action buttons below.
- `flex-row flex-wrap` creates option grids and word banks.
- `mt-auto` pushes bottom actions down in the MCQ component.

Interview answer:

"The question screens are mobile-first flex layouts. For example, the practice components use `flex-1` containers and put the answer button at the bottom, while the content area scrolls when needed. That is important on small screens where text, keyboard, and feedback states can otherwise collide."

## Safe Areas

Many screens use:

```tsx
import { SafeAreaView } from "react-native-safe-area-context";
```

Why:

- Phones have notches, status bars, home indicators, and rounded screen corners.
- A normal `View` can render behind those areas.
- `SafeAreaView` pads content so it is not hidden by device UI.

Where used:

- Home screen
- Lessons screen
- Lesson session
- Grammar screens

Interview answer:

"Safe areas are a mobile-specific concern. The app wraps screens in `SafeAreaView` so headers, progress bars, and bottom buttons do not sit under the notch, status bar, or home indicator."

## Keyboard Handling

The login screen uses:

- `KeyboardAvoidingView`
- `Platform`
- `ScrollView`

Why:

- On mobile, the software keyboard can cover inputs.
- iOS and Android handle keyboard resizing differently.
- `KeyboardAvoidingView` adjusts layout when the keyboard appears.
- `ScrollView` lets the form remain reachable on smaller screens.

Example:

```tsx
<KeyboardAvoidingView
  behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
>
```

Interview answer:

"Text input on mobile needs explicit keyboard handling. The login screen uses `KeyboardAvoidingView` with platform-specific behavior so the keyboard does not cover the email/password fields, and wraps the form in a `ScrollView` so small devices can still reach every field."

## ScrollView vs FlatList

This codebase uses both.

`ScrollView`:

- Renders all children immediately.
- Good for screens with a small known amount of content.
- Used in home, grammar detail, login, and question content.

`FlatList`:

- Virtualizes rows.
- Better for larger lists.
- Used in `apps/mobile/app/(tabs)/lessons/index.tsx`.

Why lessons uses `FlatList`:

- Curriculum can grow.
- Rendering all levels, sections, and lessons at once is wasteful.
- `FlatList` supports `scrollToIndex`, which the app uses to jump to the suggested lesson.

Codebase quirk:

```tsx
onScrollToIndexFailed={(info) => {
  setTimeout(() => {
    flatListRef.current?.scrollToIndex({ index: info.index, animated: true, viewPosition: 0.3 });
  }, 500);
}}
```

Why:

- `FlatList` sometimes cannot scroll to an item it has not measured yet.
- The retry waits for more layout measurement.

Interview answer:

"I use `ScrollView` for small screens and `FlatList` for the lesson list because it can grow. `FlatList` virtualizes rows and gives APIs like `scrollToIndex`, but because virtualization means off-screen rows may not be measured yet, the code handles `onScrollToIndexFailed` and retries after layout catches up."

## TouchableOpacity And Press Handling

Buttons and selectable cards use `TouchableOpacity`.

Examples:

- Lesson cards
- MCQ options
- Word bank chips
- Audio replay buttons
- Bottom CTA buttons

Why not regular buttons:

- RN's built-in `Button` is limited and platform-styled.
- `TouchableOpacity` allows custom UI while still responding to press.
- `activeOpacity` controls visual feedback.

Example:

```tsx
<TouchableOpacity
  activeOpacity={0.7}
  onPress={() => router.push('/lessons')}
>
```

Interview answer:

"For custom mobile UI, the app uses `TouchableOpacity` instead of the default RN `Button`. It lets us style lesson cards and answer options as pressable surfaces while still giving touch feedback."

## App Lifecycle With AppState

The root layout listens to app lifecycle changes:

```tsx
AppState.addEventListener('change', (state) => {
  if (state === 'active' && session) void verifyAccess();
});
```

Why:

- Mobile apps are not always closed; they move between background and foreground.
- Access might expire or be revoked while the app is backgrounded.
- When the app becomes active again, the app re-checks `get_my_app_access`.

Interview answer:

"A mobile app can sit in memory for a long time. This app listens for `AppState` changes and re-checks access when it becomes active, so a revoked or expired student account is handled without waiting for the next full login."

## Auth Persistence With AsyncStorage

Important file:

- `apps/mobile/lib/supabase.ts`

The Supabase client is configured with:

```ts
auth: {
  storage: AsyncStorage,
  autoRefreshToken: true,
  persistSession: true,
  detectSessionInUrl: false,
}
```

Why:

- Browser Supabase can use `localStorage`.
- React Native does not have browser `localStorage`.
- `AsyncStorage` is the common persistent key-value store for RN.
- `detectSessionInUrl` is disabled because mobile auth state is not coming from browser URL fragments.

Interview answer:

"Supabase auth persistence is different in React Native because there is no browser localStorage. The app provides AsyncStorage to Supabase so sessions persist across app restarts and token refresh works normally on mobile."

## Native Modules Through Expo

This app uses Expo modules to access native capabilities.

Examples:

- `expo-audio` for playing question audio.
- `expo-haptics` for tab press feedback.
- `expo-image` for better image loading/caching behavior.
- `expo-status-bar` for status bar styling.
- `expo-splash-screen` via config.

Why:

- JavaScript alone cannot play native audio, trigger haptics, or integrate with platform status/splash behavior.
- Expo provides stable JS APIs over native code.

Interview answer:

"The app uses Expo modules where it needs native capabilities. Audio clips use `expo-audio`, tab feedback uses `expo-haptics`, and images use `expo-image`. That lets the React code call native platform features without writing Swift or Kotlin."

## Audio Handling

Important file:

- `apps/mobile/lib/audio.ts`

What it does:

- Configures audio mode once.
- Allows playback in silent mode.
- Avoids background playback because clips are short learning prompts.
- Caches up to 12 audio players.
- Preloads audio URLs when questions mount.
- Stops previous audio when new audio starts.
- Cleans up native audio players when leaving a lesson.

Why this is RN-specific:

- Audio players are native resources, not just JS objects.
- If you create players repeatedly and never remove them, you can leak memory/native handles.
- First playback can feel delayed unless you preload/buffer.

Important code idea:

```ts
player.remove();
```

That frees native resources.

Interview answer:

"The question UI preloads audio clips so tapping an option or replay button feels instant. The audio helper keeps a small LRU cache of native audio players and removes them on cleanup, because in React Native these players hold native resources, not just JavaScript memory."

## Images And Cropping

Important file:

- `apps/mobile/components/ui/CroppedImage.tsx`

Why this exists:

- CMS users can crop images.
- The app stores normalized crop data from 0 to 1.
- React Native does not have CSS `object-position` and browser-like image crop behavior in the same way.

How it works:

- Gets original image size with `RNImage.getSize`.
- Calculates how large the source image should render.
- Positions it absolutely inside a clipped container.
- Uses `overflow: "hidden"` to show only the crop.
- Uses `expo-image` for actual rendering.

Interview answer:

"The crop component recreates browser-like image cropping in React Native. It uses a clipping `View` plus an absolutely positioned `expo-image`. Because the crop values are normalized, it first gets the original image size and then calculates the correct scale and offset."

## SVG And Icons

The home screen uses `react-native-svg` for the circular XP progress ring.

Why:

- React Native does not render browser SVG elements directly.
- You use `react-native-svg` primitives like `Svg` and `Circle`.

The app also has `IconSymbol`:

- Maps SF-symbol-like names to `lucide-react-native` icons.
- Keeps tab/icon names consistent.
- Warns if an icon mapping is missing.

Interview answer:

"React Native cannot use browser SVG directly. For the progress ring, the app uses `react-native-svg`, and for icons it maps semantic names to `lucide-react-native` components through a small `IconSymbol` wrapper."

## Platform-Specific Behavior

Example:

- `HapticTab` only triggers haptics on iOS.

```tsx
if (process.env.EXPO_OS === 'ios') {
  Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
}
```

Why:

- Platform capabilities and UX expectations differ.
- Some APIs may behave differently or feel unnatural on Android.

Interview answer:

"React Native is cross-platform, but it is not platform-blind. The tab haptic feedback is iOS-specific because haptic conventions and API behavior differ across platforms."

## State Reset On Route Param Changes

Lesson and grammar practice screens reset state when the route id changes.

Example from lesson flow:

- Clear questions.
- Reset current question index.
- Reset XP refs.
- Reset streak refs.
- Reset finished/saving flags.

Why:

- In mobile navigation, a screen component may be reused instead of fully remounted.
- If the route param changes from lesson 1 to lesson 2, stale state could leak unless reset explicitly.

Interview answer:

"The lesson screen resets its local state inside an effect keyed by the route id. That prevents XP, question index, or finished state from leaking if navigation reuses the same component instance for a different lesson."

## Why Refs Are Used For XP And Streak

In lesson practice:

```tsx
const xpRef = useRef(0);
const streakRef = useRef(0);
```

Why:

- React state updates are asynchronous and batched.
- At lesson finish time, we need the latest XP/streak immediately.
- Refs update synchronously without triggering renders.

Tradeoff:

- State is used for rendering.
- Refs are used for latest values inside event handlers.

Interview answer:

"The practice screens use state for UI and refs for immediate latest values. That avoids stale reads when finishing a lesson right after answering a question, because React may batch state updates."

## Effects And Cleanup

Many components use effects to preload audio or reset local UI state.

Examples:

- MCQ preloads option audio when the question changes.
- Typing auto-plays audio after a small delay.
- Lesson screen configures audio on mount and cleans up on unmount.

Why cleanup matters:

- Timers can fire after the user leaves the screen.
- Audio can continue playing after navigation.
- Native resources need to be removed.

Interview answer:

"Effects in React Native often touch native resources or timers, so cleanup matters. The typing question clears its autoplay timer, and lesson screens clean up cached audio players when the user leaves."

## Monorepo Metro Configuration

Important file:

- `apps/mobile/metro.config.js`

Why it exists:

- Metro is the React Native bundler.
- This is a monorepo.
- The mobile app imports from `packages/shared`.
- Metro needs to watch the monorepo root and resolve node modules from both app and root.

Interview answer:

"Because this is a monorepo, Metro needs extra configuration. The app watches the monorepo root and resolves modules from both the mobile app and root node_modules so `@repo/shared` works inside React Native."

## Common Interview Questions And Answers

### Why use Expo instead of bare React Native?

"Expo reduced native setup overhead and gave us stable modules for routing, audio, haptics, splash screen, status bar, and development builds. For this client project, the priority was shipping a reliable learning app quickly without writing custom native code."

### What is different between React and React Native?

"The component model is the same, but the primitives and runtime are different. There is no DOM, no browser localStorage, no normal CSS cascade, and native capabilities go through modules. Layout is Flexbox-based, navigation is mobile-stack/tab oriented, and you need to account for safe areas, keyboard, app lifecycle, and platform differences."

### Why use `FlatList`?

"For potentially long lists, `FlatList` virtualizes rows instead of rendering everything at once. The lessons screen uses it because the curriculum can grow, and it also needs `scrollToIndex` to jump to the current lesson."

### Why use `SafeAreaView`?

"To keep content away from notches, status bars, and home indicators. It is a mobile layout concern you do not usually have on the web."

### Why does Supabase need `AsyncStorage`?

"React Native has no browser localStorage. Supabase needs a persistent storage adapter to save sessions and refresh tokens, so this app uses `@react-native-async-storage/async-storage`."

### Why clean up audio players?

"Audio players are native resources. If we leave them around after navigation, we risk stale playback and memory/resource leaks. The helper pauses/removes players when leaving a lesson."

### Why does the app re-check access on app resume?

"Mobile apps can sit in the background for hours. Access can be revoked or expire during that time, so the app listens for `AppState` becoming active and calls the access RPC again."

### Why does the app use `useColorScheme`?

"Some styling is handled by NativeWind classes, but icons, SVG strokes, and activity indicators require actual color values. `useColorScheme` lets us pick light or dark mode colors for those props."

## Things To Be Honest About

- The app currently refetches data on screen focus for simplicity. A mature version could use TanStack Query.
- Some route pushes use `as any` or `@ts-ignore` because Expo typed routes can lag generated route types during development.
- Streak dates are calculated on the client. Server-side date handling would be safer for production edge cases.
- Supabase join results are manually normalized because generated DB types are not wired deeply into every query.
- Audio caching is pragmatic and small-scale; a larger app might use a more formal asset/cache layer.

## 30-Minute Study Path

1. Read `apps/mobile/app/_layout.tsx` and explain auth/access routing.
2. Read `apps/mobile/app/(tabs)/_layout.tsx` and explain tabs.
3. Read `apps/mobile/app/(tabs)/lesson/[id].tsx` and explain route params, effects, state reset, refs, and cleanup.
4. Read one question component, preferably `TypingQuestion.tsx`, and explain `TextInput`, audio playback, and feedback state.
5. Read `apps/mobile/lib/supabase.ts` and explain AsyncStorage.
6. Read `apps/mobile/lib/audio.ts` and explain native resource cleanup.
7. Read `apps/mobile/app/(tabs)/lessons/index.tsx` and explain `FlatList`.

