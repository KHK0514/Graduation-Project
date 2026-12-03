import { NotoSansKR_400Regular, NotoSansKR_700Bold, useFonts } from '@expo-google-fonts/noto-sans-kr';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { ArkSyncProvider } from '@/features/sync/ArkSyncProvider';
import { GameProvider } from '@/store/game';
import { palette } from '@/theme/tokens';

SplashScreen.preventAutoHideAsync().catch(() => {});

export default function RootLayout() {
  const [loaded, error] = useFonts({ NotoSansKR_400Regular, NotoSansKR_700Bold });

  useEffect(() => {
    if (loaded || error) SplashScreen.hideAsync().catch(() => {});
  }, [loaded, error]);

  if (!loaded && !error) return null;

  return (
    <SafeAreaProvider>
      <GameProvider>
        <ArkSyncProvider>
        <StatusBar style="light" />
        <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: palette.void } }}>
          <Stack.Screen name="index" />
          <Stack.Screen name="login" options={{ animation: 'fade' }} />
          <Stack.Screen name="onboarding/permissions" />
          <Stack.Screen name="onboarding/region" />
          <Stack.Screen name="(game)" options={{ animation: 'fade' }} />
          <Stack.Screen name="summary" options={{ presentation: 'transparentModal', animation: 'fade' }} />
          <Stack.Screen name="settings" />
          <Stack.Screen name="dev/health" />
        </Stack>
        </ArkSyncProvider>
      </GameProvider>
    </SafeAreaProvider>
  );
}
