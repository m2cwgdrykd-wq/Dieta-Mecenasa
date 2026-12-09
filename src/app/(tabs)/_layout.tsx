import React from 'react';
import { Pressable, Text, View } from 'react-native';
import { Tabs, type BottomTabBarProps } from 'expo-router/js-tabs';
import { Feather } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';
import { useTheme } from '../../theme/theme';
import type { IconName } from '../../components/ui';

const TABS: Record<string, { label: string; icon: IconName }> = {
  index: { label: 'Dzisiaj', icon: 'sun' },
  meals: { label: 'Posiłki', icon: 'book-open' },
  plan: { label: 'Plan', icon: 'calendar' },
  shopping: { label: 'Zakupy', icon: 'shopping-bag' },
  stats: { label: 'Statystyki', icon: 'bar-chart-2' },
};

/** Własny pasek zakładek – duże pola dotyku, wygodny kciukiem. */
function TabBar({ state, emitter, navigateToTab }: BottomTabBarProps) {
  const { c } = useTheme();
  const insets = useSafeAreaInsets();
  return (
    <View
      style={{
        position: 'absolute',
        left: 12,
        right: 12,
        bottom: Math.max(insets.bottom, 10),
        flexDirection: 'row',
        backgroundColor: c.tabBar,
        borderRadius: 26,
        paddingVertical: 8,
        paddingHorizontal: 6,
        borderWidth: 1,
        borderColor: c.border,
        shadowColor: '#000',
        shadowOpacity: c.dark ? 0.5 : 0.12,
        shadowRadius: 18,
        shadowOffset: { width: 0, height: 8 },
        elevation: 12,
      }}
    >
      {state.routes.map((route, i) => {
        const tab = TABS[route.name];
        if (!tab) return null;
        const focused = state.index === i;
        return (
          <Pressable
            key={route.key}
            accessibilityRole="tab"
            accessibilityState={{ selected: focused }}
            accessibilityLabel={tab.label}
            onPress={() => {
              const e = emitter.emit({ type: 'tabPress', target: route.key, canPreventDefault: true });
              if (!focused && !e.defaultPrevented) {
                Haptics.selectionAsync().catch(() => {});
                navigateToTab(route.key);
              }
            }}
            style={{ flex: 1, alignItems: 'center', justifyContent: 'center', paddingVertical: 4 }}
          >
            <View
              style={{
                width: 48,
                height: 30,
                borderRadius: 15,
                alignItems: 'center',
                justifyContent: 'center',
                backgroundColor: focused ? c.primarySoft : 'transparent',
              }}
            >
              <Feather name={tab.icon} size={20} color={focused ? c.gold : c.textMuted} />
            </View>
            <Text style={{ fontSize: 10.5, marginTop: 3, fontWeight: focused ? '700' : '500', color: focused ? c.text : c.textMuted }}>{tab.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

export default function TabsLayout() {
  const { c } = useTheme();
  return (
    <Tabs tabBar={(p) => <TabBar {...p} />} screenOptions={{ headerShown: false, sceneStyle: { backgroundColor: c.bg } }}>
      <Tabs.Screen name="index" />
      <Tabs.Screen name="meals" />
      <Tabs.Screen name="plan" />
      <Tabs.Screen name="shopping" />
      <Tabs.Screen name="stats" />
    </Tabs>
  );
}
