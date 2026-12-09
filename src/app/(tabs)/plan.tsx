import React, { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { Alert } from '../../utils/alert';
import { router } from 'expo-router';
import { Feather } from '@expo/vector-icons';
import { useData, useMutate } from '../../state/data';
import {
  listPlan, planTotals, copyPlanDay, copyPlanWeek, clearPlanDays, deletePlanEntry, updatePlanEntry, markPlanEaten, unmarkPlanEaten, markPlanDayEaten, copyPlanEntry,
  type PlanEntry, type CopyMode,
} from '../../repo/plan';
import { saveTemplateFromPlan } from '../../repo/templates';
import { listGoals, goalForDate } from '../../repo/goals';
import { setShoppingRange } from '../../repo/shopping';
import { addDays, dayIndex, DAY_SHORT, formatLong, formatShort, startOfWeek, today, weekDays } from '../../domain/dates';
import { SLOTS } from '../../domain/constants';
import { radius, useTheme } from '../../theme/theme';
import { fmt } from '../../utils/format';
import { ActionSheet, Button, Card, Chip, ChipRow, Field, Header, IconButton, NumField, Row, Screen, Sheet, T } from '../../components/ui';
import { MacroLine } from '../../components/charts';
import { DatePicker } from '../../components/DatePicker';
import { useToast } from '../../components/Toast';

export default function PlanScreen() {
  const { c } = useTheme();
  const mutate = useMutate();
  const toast = useToast();
  const [day, setDay] = useState(today());
  const week = startOfWeek(day);
  const days = weekDays(week);
  const { data } = useData(async (db) => ({ entries: await listPlan(db, week, addDays(week, 6)), goals: await listGoals(db) }), [week]);
  const entries = data?.entries ?? [];
  const dayEntries = entries.filter((e) => e.date === day);
  const totals = planTotals(dayEntries);
  const goal = data ? goalForDate(data.goals, day) : null;
  const weekTotal = planTotals(entries);
  const plannedDays = new Set(entries.map((e) => e.date)).size;

  const [weekMenu, setWeekMenu] = useState(false);
  const [dayMenu, setDayMenu] = useState(false);
  const [repeatPicker, setRepeatPicker] = useState(false);
  const [weekPicker, setWeekPicker] = useState(false);
  const [dayPicker, setDayPicker] = useState(false);
  const [saveTpl, setSaveTpl] = useState<'day' | 'week' | null>(null);
  const [edit, setEdit] = useState<PlanEntry | null>(null);

  const askMode = (title: string, run: (mode: CopyMode) => void) =>
    Alert.alert(title, 'Co zrobić z posiłkami już zaplanowanymi w docelowych dniach?', [
      { text: 'Anuluj', style: 'cancel' },
      { text: 'Zastąp', style: 'destructive', onPress: () => run('replace') },
      { text: 'Dołącz', onPress: () => run('append') },
    ]);

  return (
    <View style={{ flex: 1, backgroundColor: c.bg }}>
      <Header
        subtitle="Jadłospis"
        title="Plan"
        right={
          <>
            <IconButton icon="bookmark" onPress={() => router.push('/templates')} />
            <IconButton icon="more-horizontal" onPress={() => setWeekMenu(true)} />
          </>
        }
      />
      <Screen>
        {/* Nawigacja tygodnia */}
        <Row style={{ justifyContent: 'space-between', marginBottom: 12 }}>
          <IconButton icon="chevron-left" size={36} onPress={() => setDay(addDays(day, -7))} />
          <Pressable onPress={() => setDayPicker(true)} style={{ alignItems: 'center' }}>
            <T v="h3">{formatShort(week)} – {formatShort(addDays(week, 6))}</T>
            <T v="caption">
              {plannedDays}/7 dni · śr. {fmt(plannedDays ? weekTotal.kcal / plannedDays : 0)} kcal/dzień
            </T>
          </Pressable>
          <IconButton icon="chevron-right" size={36} onPress={() => setDay(addDays(day, 7))} />
        </Row>

        <Row gap={6}>
          {days.map((d) => {
            const sel = d === day;
            const kcal = planTotals(entries.filter((e) => e.date === d)).kcal;
            const g = data ? goalForDate(data.goals, d).kcal : 0;
            const p = g ? Math.min(1, kcal / g) : 0;
            return (
              <Pressable
                key={d}
                onPress={() => setDay(d)}
                style={{
                  flex: 1,
                  alignItems: 'center',
                  paddingVertical: 10,
                  borderRadius: radius.md,
                  backgroundColor: sel ? c.primary : c.surface,
                  borderWidth: d === today() && !sel ? 1 : c.dark ? 1 : 0,
                  borderColor: d === today() && !sel ? c.gold : c.border,
                }}
              >
                <Text style={{ fontSize: 11, fontWeight: '700', color: sel ? 'rgba(255,255,255,0.8)' : c.textMuted }}>{DAY_SHORT[dayIndex(d)]}</Text>
                <Text style={{ fontSize: 17, fontWeight: '800', color: sel ? '#fff' : c.text, marginTop: 2 }}>{Number(d.slice(8))}</Text>
                <View style={{ width: 22, height: 4, borderRadius: 2, backgroundColor: sel ? 'rgba(255,255,255,0.25)' : c.track, marginTop: 6, overflow: 'hidden' }}>
                  <View style={{ width: `${p * 100}%`, height: 4, backgroundColor: sel ? '#E2C88E' : c.gold }} />
                </View>
              </Pressable>
            );
          })}
        </Row>

        {/* Bilans dnia planu */}
        <Card style={{ marginTop: 16 }}>
          <Row style={{ justifyContent: 'space-between' }}>
            <View style={{ flex: 1 }}>
              <T v="label">{formatLong(day)}</T>
              <Text style={{ color: c.text, fontSize: 26, fontWeight: '800', marginTop: 4, fontVariant: ['tabular-nums'] }}>
                {fmt(totals.kcal)} <Text style={{ fontSize: 14, color: c.textMuted, fontWeight: '600' }}>/ {fmt(goal?.kcal ?? 0)} kcal</Text>
              </Text>
            </View>
            <IconButton icon="more-vertical" onPress={() => setDayMenu(true)} />
          </Row>
          <View style={{ height: 6, borderRadius: 3, backgroundColor: c.track, marginTop: 10, overflow: 'hidden' }}>
            <View style={{ height: 6, width: `${Math.min(100, goal?.kcal ? (totals.kcal / goal.kcal) * 100 : 0)}%`, backgroundColor: goal && totals.kcal > goal.kcal * 1.1 ? c.danger : c.gold }} />
          </View>
          <Row style={{ justifyContent: 'space-between', marginTop: 10 }}>
            <MacroLine m={totals} size="md" />
            {goal && <T v="caption">cel B {fmt(goal.protein)} · T {fmt(goal.fat)} · W {fmt(goal.carbs)}</T>}
          </Row>
          <Row gap={8} style={{ marginTop: 14 }}>
            <Button title="Powtórz dzień" icon="repeat" size="sm" variant="secondary" style={{ flex: 1 }} disabled={!dayEntries.length} onPress={() => setRepeatPicker(true)} />
            <Button title="Zjedzone" icon="check" size="sm" variant="secondary" style={{ flex: 1 }} disabled={!dayEntries.some((e) => !e.eaten)} onPress={() => mutate((db) => markPlanDayEaten(db, day)).then((n) => n && toast(`Dodano ${n} poz. do bilansu`))} />
          </Row>
        </Card>

        {/* Posiłki wg pór */}
        {SLOTS.map((s) => {
          const list = dayEntries.filter((e) => e.slot === s.key);
          return (
            <View key={s.key} style={{ marginTop: 14 }}>
              <Row style={{ justifyContent: 'space-between', marginBottom: 6 }}>
                <T v="label">{s.label}</T>
                {list.length > 0 && <T v="caption" color={c.gold}>{fmt(planTotals(list).kcal)} kcal</T>}
              </Row>
              <Card padded={false}>
                {list.map((e) => (
                  <Pressable key={e.id} onPress={() => setEdit(e)} style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 12, padding: 13, borderBottomWidth: 1, borderBottomColor: c.border, opacity: pressed ? 0.6 : 1 })}>
                    <Feather name={e.eaten ? 'check-circle' : e.kind === 'meal' ? 'book-open' : 'package'} size={17} color={e.eaten ? c.success : c.gold} />
                    <View style={{ flex: 1 }}>
                      <T v="h3" numberOfLines={1}>{e.name}</T>
                      <T v="caption">{e.kind === 'meal' ? `${fmt(e.qty, 2)} porc.` : `${fmt(e.qty)} g`}{e.eaten ? ' · zjedzone' : ''}</T>
                    </View>
                    <T v="num">{fmt(e.values.kcal)}</T>
                  </Pressable>
                ))}
                <Pressable
                  onPress={() => router.push({ pathname: '/add', params: { date: day, slot: s.key, target: 'plan' } })}
                  style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 8, padding: 13, opacity: pressed ? 0.6 : 1 })}
                >
                  <Feather name="plus" size={16} color={c.textMuted} />
                  <T v="small">Dodaj do: {s.label.toLowerCase()}</T>
                </Pressable>
              </Card>
            </View>
          );
        })}
      </Screen>

      <ActionSheet
        visible={weekMenu}
        onClose={() => setWeekMenu(false)}
        title={`Tydzień ${formatShort(week)} – ${formatShort(addDays(week, 6))}`}
        actions={[
          { label: 'Kopiuj cały tydzień…', icon: 'copy', hint: 'Na wybrany tydzień w przyszłości', onPress: () => setWeekPicker(true) },
          { label: 'Zapisz tydzień jako jadłospis', icon: 'bookmark', hint: 'Do ponownego użycia w przyszłości', onPress: () => setSaveTpl('week') },
          { label: 'Zapisane jadłospisy', icon: 'archive', onPress: () => router.push('/templates') },
          {
            label: 'Lista zakupów na ten tydzień',
            icon: 'shopping-bag',
            onPress: async () => {
              await mutate((db) => setShoppingRange(db, week, addDays(week, 6)));
              router.navigate('/shopping');
            },
          },
          {
            label: 'Wyczyść tydzień',
            icon: 'trash-2',
            danger: true,
            onPress: () =>
              Alert.alert('Wyczyścić cały tydzień?', 'Usunie wszystkie zaplanowane posiłki z tego tygodnia (dziennik pozostanie).', [
                { text: 'Anuluj', style: 'cancel' },
                { text: 'Wyczyść', style: 'destructive', onPress: () => mutate((db) => clearPlanDays(db, week, addDays(week, 6))) },
              ]),
          },
        ]}
      />
      <ActionSheet
        visible={dayMenu}
        onClose={() => setDayMenu(false)}
        title={formatLong(day)}
        actions={[
          { label: 'Powtórz dzień…', icon: 'repeat', hint: 'Skopiuj wszystkie posiłki na wybrane dni', onPress: () => setRepeatPicker(true) },
          { label: 'Zapisz dzień jako jadłospis', icon: 'bookmark', onPress: () => setSaveTpl('day') },
          { label: 'Oznacz wszystko jako zjedzone', icon: 'check-circle', onPress: () => mutate((db) => markPlanDayEaten(db, day)) },
          { label: 'Zobacz bilans tego dnia', icon: 'pie-chart', onPress: () => router.push({ pathname: '/day/[date]', params: { date: day } }) },
          {
            label: 'Wyczyść dzień',
            icon: 'trash-2',
            danger: true,
            onPress: () => mutate((db) => clearPlanDays(db, day, day)),
          },
        ]}
      />
      <DatePicker
        visible={repeatPicker}
        onClose={() => setRepeatPicker(false)}
        multi
        title="Powtórz dzień na…"
        confirmLabel="Powtórz"
        onSelectMany={(targets) =>
          askMode('Powtórz dzień', async (mode) => {
            const n = await mutate((db) => copyPlanDay(db, day, targets, mode));
            if (n != null) toast(`Skopiowano ${dayEntries.length} poz. na ${targets.length} dni`);
          })
        }
      />
      <DatePicker
        visible={weekPicker}
        onClose={() => setWeekPicker(false)}
        title="Wybierz dowolny dzień tygodnia docelowego"
        value={addDays(week, 7)}
        onSelect={(d) =>
          askMode('Kopiuj tydzień', async (mode) => {
            const target = startOfWeek(d);
            const n = await mutate((db) => copyPlanWeek(db, week, target, mode));
            if (n != null) {
              toast(`Skopiowano ${n} poz. na tydzień od ${formatShort(target)}`);
              setDay(target);
            }
          })
        }
      />
      <DatePicker visible={dayPicker} onClose={() => setDayPicker(false)} value={day} onSelect={setDay} />
      <SaveTemplateSheet
        kind={saveTpl}
        onClose={() => setSaveTpl(null)}
        onSave={async (name) => {
          const id = await mutate((db) => saveTemplateFromPlan(db, name, saveTpl!, saveTpl === 'week' ? week : day));
          if (id) {
            toast('Zapisano jadłospis');
            setSaveTpl(null);
          }
        }}
      />
      <PlanEntrySheet entry={edit} onClose={() => setEdit(null)} />
    </View>
  );
}

function SaveTemplateSheet({ kind, onClose, onSave }: { kind: 'day' | 'week' | null; onClose: () => void; onSave: (name: string) => void }) {
  const [name, setName] = useState('');
  return (
    <Sheet visible={!!kind} onClose={onClose} title={kind === 'week' ? 'Zapisz tydzień' : 'Zapisz dzień'} footer={<Button full title="Zapisz" icon="bookmark" disabled={!name.trim()} onPress={() => { onSave(name); setName(''); }} />}>
      <Field label="Nazwa" value={name} onChangeText={setName} placeholder={kind === 'week' ? 'np. Tydzień redukcja' : 'np. Dzień treningowy'} autoFocus />
    </Sheet>
  );
}

function PlanEntrySheet({ entry, onClose }: { entry: PlanEntry | null; onClose: () => void }) {
  const { c } = useTheme();
  const mutate = useMutate();
  const toast = useToast();
  const [qty, setQty] = useState<number | null>(null);
  const [slot, setSlot] = useState('');
  const [lastId, setLastId] = useState<number | null>(null);
  const [copy, setCopy] = useState(false);
  const [move, setMove] = useState(false);
  if (entry && entry.id !== lastId) {
    setLastId(entry.id);
    setQty(entry.qty);
    setSlot(entry.slot);
  }
  if (!entry && lastId != null) setLastId(null);
  const factor = entry && entry.qty ? (qty ?? 0) / entry.qty : 0;
  const v = entry ? { kcal: entry.values.kcal * factor, protein: entry.values.protein * factor, fat: entry.values.fat * factor, carbs: entry.values.carbs * factor } : null;
  const isMeal = entry?.kind === 'meal';

  return (
    <>
      <Sheet
        visible={!!entry && !copy && !move}
        onClose={onClose}
        title={entry?.name}
        footer={
          <Row gap={10}>
            <IconButton icon="trash-2" size={46} color={c.danger} bg={c.dangerSoft} onPress={() => entry && mutate((db) => deletePlanEntry(db, entry.id)).then(() => { toast('Usunięto z planu – lista zakupów zaktualizowana'); onClose(); })} />
            <Button
              title="Zapisz"
              icon="check"
              style={{ flex: 1 }}
              onPress={async () => {
                if (!entry) return;
                const r = await mutate((db) => updatePlanEntry(db, entry.id, { qty: qty ?? 0, slot }));
                if (r !== undefined) onClose();
              }}
            />
          </Row>
        }
      >
        {entry && v && (
          <>
            <Row style={{ justifyContent: 'space-between', backgroundColor: c.surface2, padding: 14, borderRadius: radius.md, marginBottom: 14 }}>
              <T v="h2">{fmt(v.kcal)} kcal</T>
              <MacroLine m={v} size="md" />
            </Row>
            <NumField label={isMeal ? 'Liczba porcji' : 'Ilość (g)'} value={qty} onChange={setQty} suffix={isMeal ? 'porc.' : 'g'} />
            <T v="label" style={{ marginBottom: 8 }}>Pora posiłku</T>
            <ChipRow>
              {SLOTS.map((s) => (
                <Chip key={s.key} label={s.label} active={slot === s.key} onPress={() => setSlot(s.key)} />
              ))}
            </ChipRow>
            <View style={{ gap: 10, marginTop: 16 }}>
              {entry.eaten ? (
                <Button title="Cofnij „zjedzone”" icon="rotate-ccw" variant="secondary" onPress={() => mutate((db) => unmarkPlanEaten(db, entry.id)).then(onClose)} />
              ) : (
                <Button title="Zjedzone – dodaj do bilansu" icon="check-circle" variant="secondary" onPress={() => mutate((db) => markPlanEaten(db, entry.id)).then(() => { toast('Dodano do bilansu dnia'); onClose(); })} />
              )}
              <Row gap={10}>
                <Button title="Kopiuj na…" icon="copy" variant="ghost" style={{ flex: 1 }} onPress={() => setCopy(true)} />
                <Button title="Przenieś na…" icon="move" variant="ghost" style={{ flex: 1 }} onPress={() => setMove(true)} />
              </Row>
              {isMeal && entry.meal_id && (
                <Button title="Otwórz przepis" icon="book-open" variant="ghost" size="sm" onPress={() => { onClose(); router.push({ pathname: '/meal/[id]', params: { id: String(entry.meal_id) } }); }} />
              )}
            </View>
          </>
        )}
      </Sheet>
      <DatePicker
        visible={copy}
        onClose={() => setCopy(false)}
        multi
        title="Kopiuj na dni"
        confirmLabel="Kopiuj"
        onSelectMany={async (days) => {
          if (!entry) return;
          for (const d of days) await mutate((db) => copyPlanEntry(db, entry.id, d));
          toast(`Skopiowano na ${days.length} dni`);
          onClose();
        }}
      />
      <DatePicker
        visible={move}
        onClose={() => setMove(false)}
        title="Przenieś na dzień"
        value={entry?.date}
        onSelect={async (d) => {
          if (!entry) return;
          await mutate((db) => updatePlanEntry(db, entry.id, { date: d }));
          toast('Przeniesiono');
          onClose();
        }}
      />
    </>
  );
}
