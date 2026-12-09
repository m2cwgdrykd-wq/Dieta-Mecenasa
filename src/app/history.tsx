import React, { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { router } from 'expo-router';
import { useData } from '../state/data';
import { dailyStats } from '../repo/stats';
import { addDays, addMonths, dayIndex, DAY_SHORT, daysInMonth, monthLabel, startOfMonth, today } from '../domain/dates';
import { useTheme } from '../theme/theme';
import { fmt, pct } from '../utils/format';
import { Card, IconButton, Row, Screen, T } from '../components/ui';
import { BarChart, Legend } from '../components/charts';

/** Kalendarz historii: kolor dnia = realizacja celu; dotknięcie otwiera dzień do edycji. */
export default function HistoryScreen() {
  const { c } = useTheme();
  const [month, setMonth] = useState(startOfMonth(today()));
  const end = addDays(month, daysInMonth(month) - 1);
  const { data } = useData((db) => dailyStats(db, month, end), [month]);
  const color = (s?: string) => (s === 'met' ? c.success : s === 'over' ? c.danger : s === 'under' ? c.carbs : 'transparent');
  const first = dayIndex(month);
  const cells: (string | null)[] = [...Array(first).fill(null), ...Array.from({ length: daysInMonth(month) }, (_, i) => addDays(month, i))];
  while (cells.length % 7) cells.push(null);
  const byDate = new Map((data ?? []).map((d) => [d.date, d]));
  const logged = (data ?? []).filter((d) => d.entries > 0);
  const avg = logged.length ? logged.reduce((a, d) => a + d.kcal, 0) / logged.length : 0;
  const met = logged.filter((d) => d.status === 'met').length;

  return (
    <Screen>
      <Row style={{ justifyContent: 'space-between', marginBottom: 12 }}>
        <IconButton icon="chevron-left" onPress={() => setMonth(addMonths(month, -1))} />
        <T v="h2" style={{ textTransform: 'capitalize' }}>{monthLabel(month)}</T>
        <IconButton icon="chevron-right" onPress={() => setMonth(addMonths(month, 1))} />
      </Row>
      <Card>
        <View style={{ flexDirection: 'row' }}>
          {DAY_SHORT.map((d) => (
            <Text key={d} style={{ flex: 1, textAlign: 'center', color: c.textMuted, fontSize: 11, fontWeight: '700', marginBottom: 6 }}>{d}</Text>
          ))}
        </View>
        {Array.from({ length: cells.length / 7 }, (_, w) => (
          <View key={w} style={{ flexDirection: 'row' }}>
            {cells.slice(w * 7, w * 7 + 7).map((d, i) => {
              if (!d) return <View key={i} style={{ flex: 1, height: 54 }} />;
              const s = byDate.get(d);
              return (
                <Pressable key={d} onPress={() => router.push({ pathname: '/day/[date]', params: { date: d } })} style={{ flex: 1, height: 54, alignItems: 'center', justifyContent: 'center' }}>
                  <View style={{ width: 38, height: 38, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: s?.entries ? color(s.status) + '33' : 'transparent', borderWidth: d === today() ? 1 : 0, borderColor: c.gold }}>
                    <Text style={{ color: c.text, fontWeight: '700', fontSize: 13 }}>{Number(d.slice(8))}</Text>
                    {s?.entries ? <Text style={{ color: color(s.status), fontSize: 9, fontWeight: '700' }}>{fmt(s.kcal)}</Text> : null}
                  </View>
                </Pressable>
              );
            })}
          </View>
        ))}
        <Legend items={[{ label: 'cel osiągnięty', color: c.success }, { label: 'powyżej celu', color: c.danger }, { label: 'poniżej celu', color: c.carbs }]} />
      </Card>
      <Row gap={12} style={{ marginTop: 14 }}>
        <Card style={{ flex: 1 }}>
          <T v="label">Średnio</T>
          <T v="h2" style={{ marginTop: 4 }}>{fmt(avg)} kcal</T>
        </Card>
        <Card style={{ flex: 1 }}>
          <T v="label">Cel osiągnięty</T>
          <T v="h2" style={{ marginTop: 4 }}>{met}/{logged.length} <T v="small">({pct(logged.length ? met / logged.length : 0)})</T></T>
        </Card>
      </Row>
      {logged.length > 0 && (
        <Card style={{ marginTop: 14 }}>
          <T v="label" style={{ marginBottom: 10 }}>Kalorie w miesiącu</T>
          <BarChart data={(data ?? []).map((d) => ({ label: String(Number(d.date.slice(8))), value: d.kcal, goal: d.goal.kcal, status: d.status }))} />
        </Card>
      )}
      <T v="caption" style={{ marginTop: 14, textAlign: 'center' }}>Dotknij dnia, aby zobaczyć i edytować wpisy.</T>
    </Screen>
  );
}
