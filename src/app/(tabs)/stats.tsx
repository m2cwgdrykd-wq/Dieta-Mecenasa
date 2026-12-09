import React, { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { router } from 'expo-router';
import { Feather } from '@expo/vector-icons';
import { useData } from '../../state/data';
import { summary, weeklyStats, monthlyStats } from '../../repo/stats';
import { formatShort, formatNumeric, DAY_SHORT, dayIndex } from '../../domain/dates';
import { GOAL_TOLERANCE } from '../../domain/nutrition';
import { radius, useTheme } from '../../theme/theme';
import { fmt, pct } from '../../utils/format';
import { Card, Header, IconButton, Row, Screen, SectionTitle, Segmented, T, EmptyState } from '../../components/ui';
import { BarChart, Legend, MacroBar, Ring, SplitBar } from '../../components/charts';

type Range = '7' | '30' | '90';

export default function StatsScreen() {
  const { c } = useTheme();
  const [range, setRange] = useState<Range>('7');
  const days = Number(range);
  const { data: s } = useData((db) => summary(db, days), [days]);
  const { data: weeks } = useData((db) => weeklyStats(db, 12), []);
  const { data: months } = useData((db) => monthlyStats(db, 6), []);

  const chart = (s?.days ?? []).map((d) => ({
    label: days === 7 ? DAY_SHORT[dayIndex(d.date)] : `${Number(d.date.slice(8))}.${d.date.slice(5, 7)}`,
    value: d.kcal,
    goal: d.goal.kcal,
    status: d.status,
  }));

  return (
    <View style={{ flex: 1, backgroundColor: c.bg }}>
      <Header subtitle="Historia i wyniki" title="Statystyki" right={<IconButton icon="calendar" onPress={() => router.push('/history')} />} />
      <Screen>
        <Segmented<Range>
          value={range}
          onChange={setRange}
          options={[
            { key: '7', label: '7 dni' },
            { key: '30', label: '30 dni' },
            { key: '90', label: '90 dni' },
          ]}
        />

        {s && s.loggedDays === 0 ? (
          <EmptyState icon="bar-chart-2" title="Brak danych w tym okresie" text="Statystyki pojawią się, gdy zaczniesz zapisywać posiłki w bilansie dnia." />
        ) : (
          s && (
            <>
              {/* Kluczowe wskaźniki */}
              <Row gap={12} style={{ marginTop: 16, alignItems: 'stretch' }}>
                <Card style={{ flex: 1.1, alignItems: 'center' }}>
                  <Ring size={110} stroke={10} progress={s.goalRate} track={c.track}>
                    <Text style={{ color: c.text, fontSize: 24, fontWeight: '800' }}>{pct(s.goalRate)}</Text>
                  </Ring>
                  <T v="caption" style={{ marginTop: 8, textAlign: 'center' }}>
                    realizacja celu{'\n'}({s.metDays} z {s.loggedDays} dni)
                  </T>
                </Card>
                <View style={{ flex: 1, gap: 12 }}>
                  <Card style={{ flex: 1 }}>
                    <T v="label">Średnio / dzień</T>
                    <Text style={{ color: c.text, fontSize: 24, fontWeight: '800', marginTop: 4, fontVariant: ['tabular-nums'] }}>
                      {fmt(s.avg.kcal)} <Text style={{ fontSize: 12, color: c.textMuted }}>kcal</Text>
                    </Text>
                    <T v="caption">cel śr. {fmt(s.avgGoal.kcal)} kcal</T>
                  </Card>
                  <Card style={{ flex: 1 }}>
                    <T v="label">Dni z wpisami</T>
                    <Text style={{ color: c.text, fontSize: 24, fontWeight: '800', marginTop: 4 }}>
                      {s.loggedDays}
                      <Text style={{ fontSize: 13, color: c.textMuted }}> / {days}</Text>
                    </Text>
                    <T v="caption">
                      ↑ {s.overDays} ponad · ↓ {s.underDays} poniżej
                    </T>
                  </Card>
                </View>
              </Row>

              <SectionTitle>Kalorie dzień po dniu</SectionTitle>
              <Card>
                <BarChart data={chart} onPressBar={() => {}} />
                <Legend
                  items={[
                    { label: `w celu (±${GOAL_TOLERANCE * 100}%)`, color: c.success },
                    { label: 'powyżej', color: c.danger },
                    { label: 'poniżej', color: c.carbs },
                    { label: 'cel', color: c.gold, line: true },
                  ]}
                />
              </Card>

              <SectionTitle>Średnie makroskładniki</SectionTitle>
              <Card>
                <Row gap={14}>
                  <MacroBar label="Białko" value={s.avg.protein} goal={s.avgGoal.protein} color={c.protein} />
                  <MacroBar label="Tłuszcze" value={s.avg.fat} goal={s.avgGoal.fat} color={c.fat} />
                  <MacroBar label="Węglowodany" value={s.avg.carbs} goal={s.avgGoal.carbs} color={c.carbs} />
                </Row>
                <View style={{ marginTop: 16 }}>
                  <SplitBar m={s.avg} />
                </View>
                <T v="caption" style={{ marginTop: 8 }}>
                  Energia z: białka {pct((s.avg.protein * 4) / (s.avg.protein * 4 + s.avg.fat * 9 + s.avg.carbs * 4 || 1))} · tłuszczów{' '}
                  {pct((s.avg.fat * 9) / (s.avg.protein * 4 + s.avg.fat * 9 + s.avg.carbs * 4 || 1))} · węglowodanów{' '}
                  {pct((s.avg.carbs * 4) / (s.avg.protein * 4 + s.avg.fat * 9 + s.avg.carbs * 4 || 1))}
                </T>
              </Card>

              <SectionTitle>Najbardziej kaloryczne dni</SectionTitle>
              <Card padded={false}>
                {s.topDays.map((d, i) => (
                  <Pressable
                    key={d.date}
                    onPress={() => router.push({ pathname: '/day/[date]', params: { date: d.date } })}
                    style={{ flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14, borderBottomWidth: i === s.topDays.length - 1 ? 0 : 1, borderBottomColor: c.border }}
                  >
                    <Text style={{ color: c.gold, fontWeight: '800', width: 18 }}>{i + 1}</Text>
                    <View style={{ flex: 1 }}>
                      <T v="h3">{formatNumeric(d.date)}</T>
                      <T v="caption">
                        {DAY_SHORT[dayIndex(d.date)]} · B {fmt(d.protein)} · T {fmt(d.fat)} · W {fmt(d.carbs)}
                      </T>
                    </View>
                    <T v="num" color={d.status === 'over' ? c.danger : c.text}>{fmt(d.kcal)} kcal</T>
                    <Feather name="chevron-right" size={16} color={c.textFaint} />
                  </Pressable>
                ))}
              </Card>

              <SectionTitle>Najczęściej jedzone</SectionTitle>
              <Card padded={false}>
                {s.topMeals.map((m, i) => (
                  <Row key={m.name} style={{ padding: 14, borderBottomWidth: i === s.topMeals.length - 1 ? 0 : 1, borderBottomColor: c.border }}>
                    <View style={{ width: 34, height: 34, borderRadius: 10, backgroundColor: c.goldSoft, alignItems: 'center', justifyContent: 'center' }}>
                      <Text style={{ color: c.gold, fontWeight: '800' }}>{m.count}×</Text>
                    </View>
                    <T v="h3" style={{ flex: 1 }} numberOfLines={1}>{m.name}</T>
                    <T v="caption">{fmt(m.kcal / m.count)} kcal śr.</T>
                  </Row>
                ))}
              </Card>
            </>
          )
        )}

        {weeks && weeks.some((w) => w.logged > 0) && (
          <>
            <SectionTitle>Wyniki tygodniowe (śr. kcal/dzień)</SectionTitle>
            <Card>
              <BarChart data={weeks.map((w) => ({ label: w.label, value: w.avgKcal, goal: w.avgGoal, status: w.logged ? (w.met / w.logged >= 0.5 ? 'met' : w.avgKcal > w.avgGoal ? 'over' : 'under') : 'none' }))} height={150} />
              <T v="caption" style={{ marginTop: 8 }}>Zielony: cel osiągnięty w co najmniej połowie dni tygodnia.</T>
            </Card>
          </>
        )}
        {months && months.some((m) => m.logged > 0) && (
          <>
            <SectionTitle>Wyniki miesięczne</SectionTitle>
            <Card padded={false}>
              {months.map((m, i) => (
                <Row key={m.start} style={{ padding: 14, borderBottomWidth: i === months.length - 1 ? 0 : 1, borderBottomColor: c.border }}>
                  <T v="h3" style={{ width: 44 }}>{m.label}</T>
                  <View style={{ flex: 1 }}>
                    <View style={{ height: 6, borderRadius: 3, backgroundColor: c.track, overflow: 'hidden' }}>
                      <View style={{ height: 6, width: `${m.avgGoal ? Math.min(100, (m.avgKcal / m.avgGoal) * 100) : 0}%`, backgroundColor: c.gold }} />
                    </View>
                    <T v="caption" style={{ marginTop: 4 }}>
                      {m.logged ? `śr. ${fmt(m.avgKcal)} kcal · cel ${m.met}/${m.logged} dni` : 'brak wpisów'}
                    </T>
                  </View>
                </Row>
              ))}
            </Card>
          </>
        )}
        {s && <T v="caption" style={{ marginTop: 16, textAlign: 'center' }}>Średnie liczone z dni, w których coś zapisano. Okres: {formatShort(s.days[0].date)} – {formatShort(s.days[s.days.length - 1].date)}</T>}
        <View style={{ height: 1, borderRadius: radius.sm }} />
      </Screen>
    </View>
  );
}
