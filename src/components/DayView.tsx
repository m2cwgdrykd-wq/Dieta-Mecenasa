import React, { useState } from 'react';
import { Image, Pressable, Text, View } from 'react-native';
import { router } from 'expo-router';
import { Feather } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useData, useMutate } from '../state/data';
import { dayTotals, listDiary, updateDiaryEntry, deleteDiaryEntry, copyDiaryEntry, entryMacros, type DiaryEntry } from '../repo/diary';
import { listPlan, markPlanEaten, markPlanDayEaten, copyDiaryDayToPlan, type PlanEntry } from '../repo/plan';
import { getGoal } from '../repo/goals';
import { addDays, relativeLabel, today, formatLong } from '../domain/dates';
import { SLOTS, slotLabel } from '../domain/constants';
import { goalStatus, type Macros } from '../domain/nutrition';
import { fonts, radius, useTheme } from '../theme/theme';
import { fmt } from '../utils/format';
import { Ring, MacroLine } from './charts';
import { ActionSheet, Button, Card, Chip, ChipRow, IconButton, NumField, PressScale, Row, SectionTitle, Sheet, T, Screen } from './ui';
import { DatePicker } from './DatePicker';
import { LogoMark } from './Logo';
import { useToast } from './Toast';

export function DayView({ date, setDate, home }: { date: string; setDate: (d: string) => void; home?: boolean }) {
  const { c } = useTheme();
  const insets = useSafeAreaInsets();
  const mutate = useMutate();
  const toast = useToast();
  const { data } = useData(
    async (db) => {
      const [entries, totals, goal, plan] = await Promise.all([listDiary(db, date), dayTotals(db, date), getGoal(db, date), listPlan(db, date, date)]);
      return { entries, totals, goal, plan };
    },
    [date],
  );
  const [edit, setEdit] = useState<DiaryEntry | null>(null);
  const [picker, setPicker] = useState(false);
  const [menu, setMenu] = useState(false);
  const [copyDayPicker, setCopyDayPicker] = useState(false);

  const totals = data?.totals ?? { kcal: 0, protein: 0, fat: 0, carbs: 0 };
  const goal = data?.goal ?? { kcal: 0, protein: 0, fat: 0, carbs: 0 };
  const remaining = goal.kcal - totals.kcal;
  const p = goal.kcal ? totals.kcal / goal.kcal : 0;
  const pending = (data?.plan ?? []).filter((e) => !e.eaten);
  const status = goalStatus(totals.kcal, goal.kcal);

  const addTo = (slot?: string, tab?: string) => router.push({ pathname: '/add', params: { date, target: 'diary', ...(slot ? { slot } : {}), ...(tab ? { tab } : {}) } });

  return (
    <View style={{ flex: 1, backgroundColor: c.bg }}>
      {/* Nagłówek z nawigacją po dniach */}
      <View style={{ paddingTop: insets.top + (home ? 6 : 0), paddingHorizontal: 18, paddingBottom: 6 }}>
        {home && (
          <Row style={{ justifyContent: 'space-between', marginBottom: 10 }}>
            <Row gap={10}>
              <LogoMark size={34} />
              <View>
                <Text style={{ fontSize: 8.5, letterSpacing: 3.5, color: c.textMuted, fontWeight: '700' }}>DIETA</Text>
                <Text style={{ fontFamily: fonts.serif, fontSize: 16, letterSpacing: 2, color: c.gold, marginTop: -2 }}>MECENASA</Text>
              </View>
            </Row>
            <Row gap={8}>
              <IconButton icon="clock" onPress={() => router.push('/history')} accessibilityLabel="Historia" />
              <IconButton icon="settings" onPress={() => router.push('/settings')} accessibilityLabel="Ustawienia" />
            </Row>
          </Row>
        )}
        <Row style={{ justifyContent: 'space-between' }}>
          <IconButton icon="chevron-left" onPress={() => setDate(addDays(date, -1))} size={36} />
          <Pressable onPress={() => setPicker(true)} style={{ alignItems: 'center', flex: 1 }}>
            <T v="h2">{relativeLabel(date)}</T>
            <T v="caption">{date === today() ? formatLong(date) : date.split('-').reverse().join('.')}</T>
          </Pressable>
          <Row gap={6}>
            <IconButton icon="more-horizontal" onPress={() => setMenu(true)} size={36} />
            <IconButton icon="chevron-right" onPress={() => setDate(addDays(date, 1))} size={36} />
          </Row>
        </Row>
      </View>

      <Screen>
        {/* Bilans dnia */}
        <View style={{ backgroundColor: c.hero, borderRadius: radius.xl, padding: 20, marginTop: 6, borderWidth: 1, borderColor: 'rgba(201,165,92,0.22)' }}>
          <Row style={{ alignItems: 'center' }} gap={18}>
            <Ring size={148} stroke={12} progress={p} track="rgba(255,255,255,0.10)">
              <Text style={{ color: 'rgba(255,255,255,0.6)', fontSize: 11, letterSpacing: 1.2, fontWeight: '700' }}>{remaining >= 0 ? 'ZOSTAŁO' : 'PONAD CEL'}</Text>
              <Text style={{ color: remaining >= 0 ? '#FFFFFF' : '#F29B8A', fontSize: 32, fontWeight: '800', fontVariant: ['tabular-nums'] }}>{fmt(Math.abs(remaining))}</Text>
              <Text style={{ color: 'rgba(255,255,255,0.6)', fontSize: 12 }}>kcal</Text>
            </Ring>
            <View style={{ flex: 1, gap: 12 }}>
              <View>
                <Text style={{ color: 'rgba(255,255,255,0.55)', fontSize: 11, fontWeight: '700', letterSpacing: 1.2 }}>SPOŻYTE</Text>
                <Text style={{ color: '#fff', fontSize: 22, fontWeight: '800', fontVariant: ['tabular-nums'] }}>
                  {fmt(totals.kcal)} <Text style={{ fontSize: 13, color: 'rgba(255,255,255,0.6)', fontWeight: '500' }}>kcal</Text>
                </Text>
              </View>
              <View>
                <Text style={{ color: 'rgba(255,255,255,0.55)', fontSize: 11, fontWeight: '700', letterSpacing: 1.2 }}>CEL DZIENNY</Text>
                <Text style={{ color: '#E2C88E', fontSize: 18, fontWeight: '700', fontVariant: ['tabular-nums'] }}>{fmt(goal.kcal)} kcal</Text>
              </View>
              <View style={{ alignSelf: 'flex-start', backgroundColor: 'rgba(255,255,255,0.08)', paddingHorizontal: 10, paddingVertical: 4, borderRadius: 99 }}>
                <Text style={{ color: status === 'over' ? '#F29B8A' : status === 'met' ? '#8FD9B5' : '#fff', fontWeight: '700', fontSize: 12 }}>
                  {Math.round(p * 100)}% celu{status === 'met' ? ' · w normie ✓' : status === 'over' ? ' · przekroczono' : ''}
                </Text>
              </View>
            </View>
          </Row>
          <View style={{ height: 1, backgroundColor: 'rgba(255,255,255,0.08)', marginVertical: 16 }} />
          <HeroMacros totals={totals} goal={goal} />
        </View>

        {/* Szybkie akcje */}
        {home && (
          <View style={{ marginTop: 16, gap: 10 }}>
            <Row gap={10}>
              <QuickAction icon="plus-circle" label="Dodaj posiłek" primary onPress={() => addTo(undefined, 'meals')} />
              <QuickAction icon="package" label="Dodaj produkt" onPress={() => addTo(undefined, 'products')} />
            </Row>
            <Row gap={10}>
              <QuickAction small icon="edit-3" label="Nowy przepis" onPress={() => router.push({ pathname: '/meal/[id]', params: { id: 'new' } })} />
              <QuickAction small icon="calendar" label="Planowanie" onPress={() => router.navigate('/plan')} />
              <QuickAction small icon="shopping-bag" label="Zakupy" onPress={() => router.navigate('/shopping')} />
            </Row>
          </View>
        )}

        {/* Z planu */}
        {pending.length > 0 && (
          <>
            <SectionTitle action="Zjedzone wszystko" onAction={() => mutate((db) => markPlanDayEaten(db, date)).then((n) => n && toast(`Dodano ${n} poz. z planu`))}>
              Zaplanowane na ten dzień
            </SectionTitle>
            <Card padded={false}>
              {pending.map((e, i) => (
                <PlanPendingRow key={e.id} e={e} last={i === pending.length - 1} onEat={() => mutate((db) => markPlanEaten(db, e.id)).then(() => toast(`${e.name} – dodano do bilansu`))} />
              ))}
            </Card>
          </>
        )}

        {/* Posiłki dnia */}
        {SLOTS.map((s) => {
          const list = (data?.entries ?? []).filter((e) => e.slot === s.key);
          const sum = list.reduce((a, e) => a + e.kcal, 0);
          return (
            <View key={s.key}>
              <Row style={{ justifyContent: 'space-between', marginTop: 20, marginBottom: 8 }}>
                <Row gap={8}>
                  <T v="label">{s.label}</T>
                  {sum > 0 && <T v="caption" color={c.gold}>{fmt(sum)} kcal</T>}
                </Row>
                <Pressable onPress={() => addTo(s.key)} hitSlop={10} style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                  <Feather name="plus" size={15} color={c.gold} />
                  <Text style={{ color: c.gold, fontWeight: '700', fontSize: 13 }}>Dodaj</Text>
                </Pressable>
              </Row>
              {list.length > 0 && (
                <Card padded={false}>
                  {list.map((e, i) => (
                    <EntryRow key={e.id} e={e} last={i === list.length - 1} onPress={() => setEdit(e)} />
                  ))}
                </Card>
              )}
            </View>
          );
        })}
        {data && data.entries.length === 0 && pending.length === 0 && (
          <Card style={{ marginTop: 18, alignItems: 'center' }}>
            <Feather name="feather" size={22} color={c.gold} />
            <T v="h3" style={{ marginTop: 8 }}>Brak wpisów</T>
            <T v="small" style={{ textAlign: 'center', marginTop: 4 }}>Dodaj pierwszy posiłek – wybierz go z biblioteki jednym dotknięciem.</T>
          </Card>
        )}
      </Screen>

      <EntrySheet entry={edit} onClose={() => setEdit(null)} />
      <DatePicker visible={picker} onClose={() => setPicker(false)} value={date} onSelect={setDate} />
      <ActionSheet
        visible={menu}
        onClose={() => setMenu(false)}
        title={relativeLabel(date)}
        actions={[
          { label: 'Zaplanuj ten dzień ponownie…', icon: 'repeat', hint: 'Kopiuje zjedzone posiłki do planu wybranych dni', onPress: () => setCopyDayPicker(true) },
          { label: 'Szybki wpis kalorii', icon: 'zap', hint: 'Np. posiłek w restauracji', onPress: () => addTo(undefined, 'quick') },
          { label: 'Przejdź do dzisiaj', icon: 'sun', onPress: () => setDate(today()) },
        ]}
      />
      <DatePicker
        visible={copyDayPicker}
        onClose={() => setCopyDayPicker(false)}
        multi
        title="Zaplanuj na dni"
        confirmLabel="Zaplanuj"
        onSelectMany={async (days) => {
          let n = 0;
          for (const d of days) n += (await mutate((db) => copyDiaryDayToPlan(db, date, d))) ?? 0;
          toast(`Zaplanowano ${n} poz. na ${days.length} dni`);
        }}
      />
    </View>
  );
}

function HeroMacros({ totals, goal }: { totals: Macros; goal: Macros }) {
  const { c } = useTheme();
  const items: [string, number, number, string][] = [
    ['Białko', totals.protein, goal.protein, c.protein],
    ['Tłuszcze', totals.fat, goal.fat, '#D4AF63'],
    ['Węglowodany', totals.carbs, goal.carbs, '#8FB0D0'],
  ];
  return (
    <Row gap={14} style={{ alignItems: 'flex-start' }}>
      {items.map(([l, v, g, col]) => {
        const p = g ? v / g : 0;
        return (
          <View key={l} style={{ flex: 1 }}>
            <Text style={{ color: 'rgba(255,255,255,0.6)', fontSize: 11.5, fontWeight: '600', marginBottom: 6 }}>{l}</Text>
            <View style={{ height: 6, borderRadius: 3, backgroundColor: 'rgba(255,255,255,0.10)', overflow: 'hidden' }}>
              <AnimatedWidth p={p} color={p > 1.1 ? '#F29B8A' : col} />
            </View>
            <Text style={{ color: '#fff', fontWeight: '700', fontSize: 14, marginTop: 6, fontVariant: ['tabular-nums'] }}>
              {fmt(v)}
              <Text style={{ color: 'rgba(255,255,255,0.5)', fontSize: 11.5, fontWeight: '500' }}> / {fmt(g)} g</Text>
            </Text>
          </View>
        );
      })}
    </Row>
  );
}

function AnimatedWidth({ p, color }: { p: number; color: string }) {
  // korzystamy z MacroBar-owej animacji przez prosty widok (bez dodatkowych bibliotek)
  const width = `${Math.min(100, Math.max(0, p * 100))}%` as const;
  return <View style={{ height: 6, borderRadius: 3, width, backgroundColor: color }} />;
}

function QuickAction({ icon, label, onPress, primary, small }: { icon: any; label: string; onPress: () => void; primary?: boolean; small?: boolean }) {
  const { c } = useTheme();
  return (
    <PressScale
      onPress={onPress}
      style={{
        flex: 1,
        height: small ? 72 : 58,
        borderRadius: radius.lg,
        backgroundColor: primary ? c.primary : c.surface,
        borderWidth: primary ? 0 : 1,
        borderColor: c.border,
        flexDirection: small ? 'column' : 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: small ? 6 : 10,
      }}
    >
      <Feather name={icon} size={small ? 19 : 20} color={primary ? '#fff' : c.gold} />
      <Text style={{ color: primary ? '#fff' : c.text, fontWeight: '700', fontSize: small ? 12.5 : 14.5 }}>{label}</Text>
    </PressScale>
  );
}

function EntryRow({ e, last, onPress }: { e: DiaryEntry; last: boolean; onPress: () => void }) {
  const { c } = useTheme();
  const qty = e.kind === 'product' ? `${fmt(e.qty)} g` : e.kind === 'meal' ? `${fmt(e.qty, 2)} porc.` : 'szybki wpis';
  return (
    <Pressable onPress={onPress} style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14, borderBottomWidth: last ? 0 : 1, borderBottomColor: c.border, opacity: pressed ? 0.6 : 1 })}>
      {e.photo_uri ? (
        <Image source={{ uri: e.photo_uri }} style={{ width: 40, height: 40, borderRadius: 12 }} />
      ) : (
        <View style={{ width: 40, height: 40, borderRadius: 12, backgroundColor: e.kind === 'meal' ? c.goldSoft : c.primarySoft, alignItems: 'center', justifyContent: 'center' }}>
          <Feather name={e.kind === 'meal' ? 'book-open' : e.kind === 'product' ? 'package' : 'zap'} size={16} color={e.kind === 'meal' ? c.gold : c.primary} />
        </View>
      )}
      <View style={{ flex: 1 }}>
        <T v="h3" numberOfLines={1}>{e.name}</T>
        <Row gap={8} style={{ marginTop: 3 }}>
          <T v="caption">{qty}{e.plan_entry_id ? ' · z planu' : ''}{e.manual ? ' · ręcznie' : ''}</T>
        </Row>
        <View style={{ marginTop: 4 }}>
          <MacroLine m={entryMacros(e)} />
        </View>
      </View>
      <T v="num">{fmt(e.kcal)}</T>
    </Pressable>
  );
}

function PlanPendingRow({ e, last, onEat }: { e: PlanEntry; last: boolean; onEat: () => void }) {
  const { c } = useTheme();
  return (
    <Row style={{ padding: 14, borderBottomWidth: last ? 0 : 1, borderBottomColor: c.border }} gap={12}>
      <View style={{ flex: 1 }}>
        <T v="h3" numberOfLines={1}>{e.name}</T>
        <T v="caption">
          {slotLabel(e.slot)} · {e.kind === 'meal' ? `${fmt(e.qty, 2)} porc.` : `${fmt(e.qty)} g`} · {fmt(e.values.kcal)} kcal
        </T>
      </View>
      <Button title="Zjedzone" icon="check" size="sm" variant="secondary" onPress={onEat} />
    </Row>
  );
}

/** Edycja wpisu dziennika: ilość, pora posiłku, ręczne wartości, kopiowanie, usuwanie. */
function EntrySheet({ entry, onClose }: { entry: DiaryEntry | null; onClose: () => void }) {
  const { c } = useTheme();
  const mutate = useMutate();
  const toast = useToast();
  const [qty, setQty] = useState<number | null>(null);
  const [slot, setSlot] = useState('');
  const [manual, setManual] = useState(false);
  const [vals, setVals] = useState<Macros>({ kcal: 0, protein: 0, fat: 0, carbs: 0 });
  const [copyPicker, setCopyPicker] = useState(false);
  const [lastId, setLastId] = useState<number | null>(null);

  if (entry && entry.id !== lastId) {
    setLastId(entry.id);
    setQty(entry.qty);
    setSlot(entry.slot);
    setManual(false);
    setVals(entryMacros(entry));
  }
  if (!entry && lastId != null && !copyPicker) setLastId(null);

  const isProduct = entry?.kind === 'product';
  const f = entry ? (isProduct ? (qty ?? 0) / 100 : qty ?? 0) : 0;
  const preview: Macros = entry
    ? manual
      ? vals
      : { kcal: entry.unit_kcal * f, protein: entry.unit_protein * f, fat: entry.unit_fat * f, carbs: entry.unit_carbs * f }
    : vals;

  const save = async () => {
    if (!entry) return;
    const ok = await mutate((db) => updateDiaryEntry(db, entry.id, { qty: qty ?? 0, slot, ...(manual ? { totals: vals } : {}) }));
    if (ok !== undefined) {
      toast('Zapisano zmiany');
      onClose();
    }
  };

  return (
    <>
      <Sheet
        visible={!!entry && !copyPicker}
        onClose={onClose}
        title={entry?.name}
        footer={
          <Row gap={10}>
            <IconButton icon="trash-2" color={c.danger} bg={c.dangerSoft} size={46} onPress={() => entry && mutate((db) => deleteDiaryEntry(db, entry.id)).then(() => { toast('Usunięto wpis'); onClose(); })} />
            <IconButton icon="copy" size={46} onPress={() => setCopyPicker(true)} />
            <Button title="Zapisz" icon="check" style={{ flex: 1 }} onPress={save} />
          </Row>
        }
      >
        {entry && (
          <>
            <Card style={{ backgroundColor: c.surface2, marginBottom: 14 }}>
              <Row style={{ justifyContent: 'space-between' }}>
                <T v="h1">{fmt(preview.kcal)} <T v="small">kcal</T></T>
                <MacroLine m={preview} size="md" />
              </Row>
            </Card>
            {entry.kind !== 'quick' && (
              <NumField label={isProduct ? 'Ilość (g)' : 'Liczba porcji'} value={qty} onChange={setQty} suffix={isProduct ? 'g' : 'porc.'} />
            )}
            <T v="label" style={{ marginBottom: 8 }}>Pora posiłku</T>
            <ChipRow>
              {SLOTS.map((s) => (
                <Chip key={s.key} label={s.label} active={slot === s.key} onPress={() => setSlot(s.key)} />
              ))}
            </ChipRow>
            <Pressable onPress={() => { setManual(!manual); setVals(preview); }} style={{ flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 18, marginBottom: 10 }}>
              <Feather name={manual ? 'check-square' : 'square'} size={20} color={manual ? c.gold : c.textMuted} />
              <T v="h3">Ręcznie zmień wartości odżywcze</T>
            </Pressable>
            {manual && (
              <>
                <Row gap={10}>
                  <NumField style={{ flex: 1 }} label="Kalorie" suffix="kcal" value={vals.kcal} onChange={(v) => setVals({ ...vals, kcal: v ?? 0 })} />
                  <NumField style={{ flex: 1 }} label="Białko" suffix="g" value={vals.protein} onChange={(v) => setVals({ ...vals, protein: v ?? 0 })} />
                </Row>
                <Row gap={10}>
                  <NumField style={{ flex: 1 }} label="Tłuszcze" suffix="g" value={vals.fat} onChange={(v) => setVals({ ...vals, fat: v ?? 0 })} />
                  <NumField style={{ flex: 1 }} label="Węglowodany" suffix="g" value={vals.carbs} onChange={(v) => setVals({ ...vals, carbs: v ?? 0 })} />
                </Row>
              </>
            )}
            {entry.meal_id && (
              <Button title="Otwórz przepis" icon="book-open" variant="ghost" size="sm" style={{ alignSelf: 'flex-start', marginTop: 6 }} onPress={() => { onClose(); router.push({ pathname: '/meal/[id]', params: { id: String(entry.meal_id) } }); }} />
            )}
          </>
        )}
      </Sheet>
      <DatePicker
        visible={copyPicker}
        onClose={() => setCopyPicker(false)}
        multi
        title="Kopiuj wpis na dni"
        confirmLabel="Kopiuj"
        onSelectMany={async (days) => {
          if (!entry) return;
          for (const d of days) await mutate((db) => copyDiaryEntry(db, entry.id, d));
          toast(`Skopiowano na ${days.length} dni`);
          onClose();
        }}
      />
    </>
  );
}
