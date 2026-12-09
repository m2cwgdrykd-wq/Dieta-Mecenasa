import React, { Suspense, useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, View } from 'react-native';
import { Stack } from 'expo-router';
import { SQLiteProvider, useSQLiteContext, type SQLiteDatabase } from 'expo-sqlite';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import * as SystemUI from 'expo-system-ui';
import { migrate } from '../db/schema';
import type { Db } from '../db/types';
import { getSetting, setSetting } from '../repo/settings';
import { DataProvider } from '../state/data';
import { fonts, ThemeProvider, useTheme, type ThemeMode } from '../theme/theme';
import { ToastProvider } from '../components/Toast';
import { LogoMark } from '../components/Logo';

export const DB_NAME = 'dieta-mecenasa.db';

async function init(db: SQLiteDatabase) {
  await migrate(db as unknown as Db);
}

function Splash() {
  return (
    <View style={{ flex: 1, backgroundColor: '#0A0D0C', alignItems: 'center', justifyContent: 'center' }}>
      <LogoMark size={96} />
      <ActivityIndicator color="#C9A55C" style={{ marginTop: 24 }} />
    </View>
  );
}

function ThemedApp() {
  const db = useSQLiteContext();
  const [mode, setModeState] = useState<ThemeMode | null>(null);
  useEffect(() => {
    getSetting(db as unknown as Db, 'theme').then((m) => setModeState((m as ThemeMode) || 'system'));
  }, [db]);
  const setMode = useCallback(
    (m: ThemeMode) => {
      setModeState(m);
      setSetting(db as unknown as Db, 'theme', m);
    },
    [db],
  );
  if (!mode) return <Splash />;
  return (
    <ThemeProvider mode={mode} setMode={setMode}>
      <Navigator />
    </ThemeProvider>
  );
}

function Navigator() {
  const { c } = useTheme();
  useEffect(() => {
    SystemUI.setBackgroundColorAsync(c.bg).catch(() => {});
  }, [c.bg]);
  return (
    <ToastProvider>
      <StatusBar style={c.dark ? 'light' : 'dark'} />
      <Stack
        screenOptions={{
          headerStyle: { backgroundColor: c.bg },
          headerTintColor: c.text,
          headerShadowVisible: false,
          headerTitleStyle: { fontFamily: fonts.serif, fontSize: 19, color: c.text },
          headerBackButtonDisplayMode: 'minimal',
          contentStyle: { backgroundColor: c.bg },
          animation: 'slide_from_right',
        }}
      >
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen name="meal/[id]" options={{ title: 'Posiłek' }} />
        <Stack.Screen name="product/[id]" options={{ title: 'Produkt' }} />
        <Stack.Screen name="add" options={{ title: 'Dodaj', presentation: 'modal', animation: 'slide_from_bottom' }} />
        <Stack.Screen name="scan" options={{ title: 'Skanuj kod', headerShown: false, animation: 'fade' }} />
        <Stack.Screen name="day/[date]" options={{ title: 'Dzień' }} />
        <Stack.Screen name="settings" options={{ title: 'Ustawienia' }} />
        <Stack.Screen name="templates" options={{ title: 'Zapisane jadłospisy' }} />
        <Stack.Screen name="history" options={{ title: 'Historia' }} />
        <Stack.Screen name="pantry" options={{ title: 'Mam już w domu' }} />
      </Stack>
    </ToastProvider>
  );
}

export default function RootLayout() {
  return (
    <SafeAreaProvider>
      <Suspense fallback={<Splash />}>
        <SQLiteProvider databaseName={DB_NAME} onInit={init} useSuspense>
          <DataProvider>
            <ThemedApp />
          </DataProvider>
        </SQLiteProvider>
      </Suspense>
    </SafeAreaProvider>
  );
}
