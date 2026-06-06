import { ExpoConfig, ConfigContext } from "expo/config";
import * as dotenv from "dotenv";
import path from "path";

// Load env file based on APP_ENV (defaults to "development")
const APP_ENV = process.env.APP_ENV ?? "development";
const envFile =
  APP_ENV === "prod" ? ".env.prod" : ".env.development";
dotenv.config({
  path: path.resolve(__dirname, envFile),
  override: true,
});

export default ({ config }: ConfigContext): ExpoConfig => ({
  ...config,
  name: "Teman Bahasa",
  slug: "teman-bahasa",
  version: "1.0.0",
  updates: {
    url: "https://u.expo.dev/8a4a7286-1dde-40df-8825-ed41d793f811",
  },
  runtimeVersion: {
    policy: "appVersion",
  },
  orientation: "portrait",
  icon: "./assets/images/icon.png",
  scheme: "mobile",
  userInterfaceStyle: "automatic",
  ios: {
    bundleIdentifier: "com.kysakhin.temanbahasa",
    supportsTablet: true,
  },
  android: {
    package: "com.kysakhin.temanbahasa",
    adaptiveIcon: {
      backgroundColor: "#E6F4FE",
      foregroundImage: "./assets/images/android-icon-foreground.png",
      backgroundImage: "./assets/images/android-icon-background.png",
      monochromeImage: "./assets/images/android-icon-monochrome.png",
    },
  },
  web: {
    output: "static" as const,
    favicon: "./assets/images/favicon.png",
    bundler: "metro" as const,
  },
  plugins: [
    "expo-router",
    "expo-audio",
    "expo-font",
    "expo-web-browser",
    [
      "expo-splash-screen",
      {
        image: "./assets/images/splash-icon.png",
        imageWidth: 200,
        resizeMode: "contain",
        backgroundColor: "#ffffff",
        dark: {
          backgroundColor: "#000000",
        },
      },
    ],
  ],
  experiments: {
    typedRoutes: true,
    reactCompiler: true,
  },
  extra: {
    APP_ENV,
    supabaseUrl: process.env.EXPO_PUBLIC_SUPABASE_URL,
    supabaseAnonKey: process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY,
    eas: {
      projectId: "8a4a7286-1dde-40df-8825-ed41d793f811",
    },
  },
});
