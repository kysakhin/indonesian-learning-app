import { ExpoConfig, ConfigContext } from 'expo/config';
import * as dotenv from 'dotenv';
import path from 'path';

// Load env file based on APP_ENV (defaults to "development")
const APP_ENV = process.env.APP_ENV ?? 'development';
const envFile = APP_ENV === 'production' ? '.env.production' : '.env.development';
dotenv.config({ path: path.resolve(__dirname, envFile) });

export default ({ config }: ConfigContext): ExpoConfig => ({
  ...config,
  name: 'mobile',
  slug: 'mobile',
  version: '1.0.0',
  orientation: 'portrait',
  scheme: 'mobile',
  userInterfaceStyle: 'automatic',
  ios: {
    supportsTablet: true,
  },
  web: {
    output: 'static' as const,
    bundler: 'metro' as const,
  },
  plugins: [
    'expo-router',
    'expo-audio',
    'expo-font',
    'expo-web-browser',
    'expo-splash-screen',
  ],
  experiments: {
    typedRoutes: true,
    reactCompiler: true,
  },
  extra: {
    APP_ENV,
  },
});
