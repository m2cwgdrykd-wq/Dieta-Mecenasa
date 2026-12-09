import React, { useState } from 'react';
import { Platform, Pressable, Share, Text, View } from 'react-native';
import { Alert } from '../../utils/alert';
import { router } from 'expo-router';
import { Feather } from '@expo/vector-icons';
import { useData, useMutate } from '../../state/data';
import {
  buildShoppingList, setShoppingRange, setChecked, setHidden, setCustomGrams, setPantry, addManualItem, updateManualItem, deleteManualItem,
  resetShoppingState, moveCheckedToPantry, shoppingListText, formatQty, groupByCategory, type ManualItem,
} from '../../repo/shopping';
import type { ShoppingRow } from '../../domain/shopping';
import { CATEGORIES } from '../../domain/constants';
import { addDays, diffDays, formatShort, startOfWeek, today } from '../../domain/dates';
import { radius, useTheme } from '../../theme/theme';
import { fmt } from '../../utils/format';
import { ActionSheet, Button, Card, Chip, ChipRow, EmptyState, Field, Header, IconButton, NumField, Row, Screen, Sheet, T } from '../../components/ui';
import { DatePicker } from '../../components/DatePicker';
import { useToast } from '../../components/Toast';

type Item = { kind: 'auto'; row: ShoppingRow; category: string } | { kind: 'manual'; item: ManualItem; category: string };

export default function ShoppingScreen() {
  const { c } = useTheme();
  const mutate = useMutate();
  const toast = useToast();
  const { data: list } = useData((db) => buildShoppingList(db), []);
  const [rangePicker, setRangePicker] = useState(false);
  const [menu, setMenu] = useState(false);
  const [edit, setEdit] = useState<ShoppingRow | null>(null);
  const [adding, setAdding] = useState(false);
  const [showCovered, setShowCovered] = useState(false);

  const setRange = (from: string, to: string) => mutate((db) => setShoppingRange(db, from, to), { haptic: false });

  const items: Item[] = [
    ...(list?.toBuy ?? []).map((row) => ({ kind: 'auto' as const, row, category: row.category })),
    ...(list?.manual ?? []).map((item) => ({ kind: 'manual' as const, item, category: item.category })),
  ];
  const total = items.length;
  const done = items.filter((i) => (i.kind === 'auto' ? i.row.checked : !!i.item.checked)).length;
  const groups = groupByCategory(items);

  const share = async () => {
    if (!list) return;
    const text = shoppingListText(list);
    if (Platform.OS === 'web') {
      // komputer: udostępnianie systemowe (jeśli jest) albo kopia do schowka
      try {
        if (navigator.share) await navigator.share({ title: 'Lista zakupów', text });
        else {
          await navigator.clipboard.writeText(text);
          toast('Skopiowano listę do schowka – wklej ją np. w mailu');
        }
      } catch {}
      return;
    }
    try {
      await Share.share({ message: text, title: 'Lista zakupów' });
    } catch {}
  };

  const week = startOfWeek(today());
  const presets = [
    { label: 'Najbliższe 7 dni', from: today(), to: addDays(today(), 6) },
    { label: 'Ten tydzień', from: week, to: addDays(week, 6) },
    { label: 'Następny tydzień', from: addDays(week, 7), to: addDays(week, 13) },
    { label: 'Jutro', from: addDays(today(), 1), to: addDays(today(), 1) },
  ];

  return (
    <View style={{ flex: 1, backgroundColor: c.bg }}>
      <Header
        subtitle="Automatycznie z planu"
        title="Zakupy"
        right={
          <>
            <IconButton icon="share-2" onPress={share} />
            <IconButton icon="more-horizontal" onPress={() => setMenu(true)} />
          </>
        }
      />
      <Screen>
        {/* Zakres dat */}
        <Card onPress={() => setRangePicker(true)}>
          <Row>
            <View style={{ width: 42, height: 42, borderRadius: 14, backgroundColor: c.primarySoft, alignItems: 'center', justifyContent: 'center' }}>
              <Feather name="calendar" size={18} color={c.primary} />
            </View>
            <View style={{ flex: 1 }}>
              <T v="label">Zakres planu</T>
              <T v="h3">
                {list ? `${formatShort(list.from)} – ${formatShort(list.to)} · ${diffDays(list.to, list.from) + 1} dni` : '…'}
              </T>
            </View>
            <Feather name="chevron-right" size={18} color={c.textFaint} />
          </Row>
        </Card>
        <View style={{ marginTop: 10 }}>
          <ChipRow>
            {presets.map((p) => (
              <Chip key={p.label} label={p.label} active={list?.from === p.from && list?.to === p.to} onPress={() => setRange(p.from, p.to)} />
            ))}
          </ChipRow>
        </View>

        {/* Postęp */}
        {list && total > 0 && (
          <View style={{ marginTop: 16 }}>
            <Row style={{ justifyContent: 'space-between', marginBottom: 6 }}>
              <T v="small">
                Kupione {done} z {total} · z {list.plannedMeals} zaplanowanych pozycji
              </T>
              <T v="small" color={c.gold}>{Math.round((done / total) * 100)}%</T>
            </Row>
            <View style={{ height: 6, backgroundColor: c.track, borderRadius: 3, overflow: 'hidden' }}>
              <View style={{ height: 6, width: `${(done / total) * 100}%`, backgroundColor: c.gold }} />
            </View>
          </View>
        )}

        {list && list.mealsWithoutIngredients.length > 0 && (
          <Card style={{ marginTop: 14, backgroundColor: c.goldSoft }}>
            <T v="caption" color={c.gold}>
              Bez składników (nie trafią na listę): {list.mealsWithoutIngredients.join(', ')}. Dodaj składniki w przepisie, aby je uwzględnić.
            </T>
          </Card>
        )}

        <Row gap={10} style={{ marginTop: 16 }}>
          <Button title="Dodaj ręcznie" icon="plus" variant="secondary" size="sm" style={{ flex: 1 }} onPress={() => setAdding(true)} />
          <Button title="Mam w domu" icon="home" variant="secondary" size="sm" style={{ flex: 1 }} onPress={() => router.push('/pantry')} />
        </Row>

        {list && total === 0 && (
          <EmptyState
            icon="shopping-bag"
            title="Lista jest pusta"
            text={list.plannedMeals ? 'Wszystko, czego potrzebujesz, masz już w domu.' : 'Zaplanuj posiłki w zakładce Plan – lista zakupów utworzy się sama, z sumowaniem składników.'}
            action={list.plannedMeals ? undefined : 'Przejdź do planu'}
            onAction={() => router.navigate('/plan')}
          />
        )}

        {groups.map((g) => (
          <View key={g.key} style={{ marginTop: 18 }}>
            <T v="label" style={{ marginBottom: 8 }}>
              {g.label} · {g.rows.length}
            </T>
            <Card padded={false}>
              {g.rows.map((it, i) => {
                const last = i === g.rows.length - 1;
                if (it.kind === 'auto') {
                  const r = it.row;
                  return (
                    <CheckRow
                      key={'a' + r.productId}
                      checked={r.checked}
                      last={last}
                      title={r.name}
                      qty={formatQty(r.toBuy, r.unitName, r.unitGrams)}
                      sub={
                        r.custom
                          ? `ilość ustawiona ręcznie · z planu ${fmt(r.required)} g`
                          : r.pantry > 0
                            ? `z planu ${fmt(r.required)} g − w domu ${fmt(r.pantry)} g`
                            : undefined
                      }
                      onToggle={() => mutate((db) => setChecked(db, r.productId, !r.checked))}
                      onMore={() => setEdit(r)}
                    />
                  );
                }
                const m = it.item;
                return (
                  <CheckRow
                    key={'m' + m.id}
                    checked={!!m.checked}
                    last={last}
                    title={m.name}
                    qty={m.amount ?? ''}
                    sub="dodane ręcznie"
                    onToggle={() => mutate((db) => updateManualItem(db, m.id, { checked: !m.checked }))}
                    onMore={() =>
                      Alert.alert(m.name, undefined, [
                        { text: 'Anuluj', style: 'cancel' },
                        { text: 'Usuń z listy', style: 'destructive', onPress: () => mutate((db) => deleteManualItem(db, m.id)) },
                      ])
                    }
                  />
                );
              })}
            </Card>
          </View>
        ))}

        {list && list.covered.length > 0 && (
          <View style={{ marginTop: 18 }}>
            <Pressable onPress={() => setShowCovered(!showCovered)} style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 8 }}>
              <T v="label">Masz w domu · {list.covered.length}</T>
              <Feather name={showCovered ? 'chevron-up' : 'chevron-down'} size={14} color={c.textMuted} />
            </Pressable>
            {showCovered && (
              <Card padded={false}>
                {list.covered.map((r, i) => (
                  <Row key={r.productId} style={{ padding: 13, borderBottomWidth: i === list.covered.length - 1 ? 0 : 1, borderBottomColor: c.border }}>
                    <Feather name="home" size={15} color={c.success} />
                    <View style={{ flex: 1 }}>
                      <T v="body">{r.name}</T>
                      <T v="caption">potrzeba {fmt(r.required)} g · w domu {fmt(r.pantry)} g</T>
                    </View>
                  </Row>
                ))}
              </Card>
            )}
          </View>
        )}

        {list && list.hidden.length > 0 && (
          <View style={{ marginTop: 18 }}>
            <T v="label" style={{ marginBottom: 8 }}>Usunięte z listy · {list.hidden.length}</T>
            <ChipRow>
              {list.hidden.map((r) => (
                <Chip key={r.productId} icon="rotate-ccw" label={r.name} onPress={() => mutate((db) => setHidden(db, r.productId, false))} />
              ))}
            </ChipRow>
          </View>
        )}
      </Screen>

      <DatePicker
        visible={rangePicker}
        onClose={() => setRangePicker(false)}
        range
        title="Zakres dat listy zakupów"
        rangeValue={list ? { from: list.from, to: list.to } : undefined}
        onSelectRange={(r) => setRange(r.from, r.to)}
      />
      <ActionSheet
        visible={menu}
        onClose={() => setMenu(false)}
        title="Lista zakupów"
        actions={[
          { label: 'Udostępnij listę', icon: 'share-2', hint: 'SMS, WhatsApp, e-mail, notatki…', onPress: share },
          {
            label: 'Kupione → do zapasów',
            icon: 'home',
            hint: 'Zaznaczone produkty trafią do „Mam w domu”',
            onPress: async () => {
              if (!list) return;
              await mutate((db) => moveCheckedToPantry(db, list));
              toast('Przeniesiono kupione do zapasów');
            },
          },
          { label: 'Odznacz wszystko', icon: 'square', onPress: () => mutate((db) => resetShoppingState(db)) },
          {
            label: 'Nowe zakupy (wyczyść)',
            icon: 'refresh-cw',
            danger: true,
            hint: 'Odznacza wszystko, przywraca usunięte i usuwa kupione pozycje ręczne',
            onPress: () => mutate((db) => resetShoppingState(db, { manualToo: true })),
          },
        ]}
      />
      <ItemSheet row={edit} onClose={() => setEdit(null)} />
      <AddManualSheet
        visible={adding}
        onClose={() => setAdding(false)}
        onAdd={async (name, amount, cat) => {
          const r = await mutate((db) => addManualItem(db, name, amount, cat));
          if (r !== undefined) toast(`Dodano: ${name}`);
        }}
      />
    </View>
  );
}

function CheckRow({ checked, title, qty, sub, onToggle, onMore, last }: { checked: boolean; title: string; qty: string; sub?: string; onToggle: () => void; onMore: () => void; last: boolean }) {
  const { c } = useTheme();
  return (
    <Pressable onPress={onToggle} onLongPress={onMore} style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 13, paddingLeft: 14, paddingRight: 6, borderBottomWidth: last ? 0 : 1, borderBottomColor: c.border, opacity: pressed ? 0.7 : 1 })}>
      <View style={{ width: 24, height: 24, borderRadius: 8, borderWidth: 2, borderColor: checked ? c.primary : c.textFaint, backgroundColor: checked ? c.primary : 'transparent', alignItems: 'center', justifyContent: 'center' }}>
        {checked && <Feather name="check" size={15} color="#fff" />}
      </View>
      <View style={{ flex: 1 }}>
        <Text style={{ color: checked ? c.textMuted : c.text, fontSize: 15.5, fontWeight: '600', textDecorationLine: checked ? 'line-through' : 'none' }}>{title}</Text>
        {sub && <T v="caption">{sub}</T>}
      </View>
      <Text style={{ color: checked ? c.textMuted : c.text, fontWeight: '700', fontSize: 14, fontVariant: ['tabular-nums'], maxWidth: 140, textAlign: 'right' }}>{qty}</Text>
      <IconButton icon="more-vertical" size={30} bg="transparent" color={c.textMuted} onPress={onMore} />
    </Pressable>
  );
}

function ItemSheet({ row, onClose }: { row: ShoppingRow | null; onClose: () => void }) {
  const { c } = useTheme();
  const mutate = useMutate();
  const toast = useToast();
  const [qty, setQty] = useState<number | null>(null);
  const [have, setHave] = useState<number | null>(null);
  const [id, setId] = useState<number | null>(null);
  if (row && row.productId !== id) {
    setId(row.productId);
    setQty(Math.ceil(row.toBuy));
    setHave(row.pantry || null);
  }
  if (!row && id != null) setId(null);
  return (
    <Sheet visible={!!row} onClose={onClose} title={row?.name}>
      {row && (
        <>
          <Card style={{ backgroundColor: c.surface2, marginBottom: 16 }}>
            <T v="small">Potrzeba wg planu: {fmt(row.required)} g</T>
            <T v="small">W domu: {fmt(row.pantry)} g</T>
            <T v="h3" style={{ marginTop: 4 }}>Do kupienia: {formatQty(row.toBuy, row.unitName, row.unitGrams)}</T>
          </Card>
          <T v="label" style={{ marginBottom: 8 }}>Mam już w domu</T>
          <Row gap={10} style={{ alignItems: 'flex-start' }}>
            <NumField style={{ flex: 1 }} value={have} onChange={setHave} suffix="g" />
            <Button title="Zapisz" size="lg" variant="secondary" onPress={async () => { await mutate((db) => setPantry(db, row.productId, have ?? 0)); toast('Odjęto zapasy od listy'); onClose(); }} />
          </Row>
          <T v="label" style={{ marginBottom: 8 }}>Ilość do kupienia (ręcznie)</T>
          <Row gap={10} style={{ alignItems: 'flex-start' }}>
            <NumField style={{ flex: 1 }} value={qty} onChange={setQty} suffix="g" />
            <Button title="Ustaw" size="lg" variant="secondary" onPress={async () => { await mutate((db) => setCustomGrams(db, row.productId, qty ?? 0)); onClose(); }} />
          </Row>
          {row.custom && <Button title="Przywróć ilość z planu" icon="rotate-ccw" variant="ghost" size="sm" style={{ alignSelf: 'flex-start' }} onPress={async () => { await mutate((db) => setCustomGrams(db, row.productId, null)); onClose(); }} />}
          <Button title="Usuń z listy" icon="trash-2" variant="danger" style={{ marginTop: 14 }} onPress={async () => { await mutate((db) => setHidden(db, row.productId, true)); toast('Usunięto z listy'); onClose(); }} />
        </>
      )}
    </Sheet>
  );
}

function AddManualSheet({ visible, onClose, onAdd }: { visible: boolean; onClose: () => void; onAdd: (n: string, a: string, c: string) => void }) {
  const [name, setName] = useState('');
  const [amount, setAmount] = useState('');
  const [cat, setCat] = useState('pozostale');
  return (
    <Sheet
      visible={visible}
      onClose={onClose}
      title="Dodaj do listy"
      footer={
        <Button
          full
          title="Dodaj"
          icon="plus"
          disabled={!name.trim()}
          onPress={() => {
            onAdd(name, amount, cat);
            setName('');
            setAmount('');
          }}
        />
      }
    >
      <Field label="Produkt" value={name} onChangeText={setName} placeholder="np. Papier do pieczenia" autoFocus />
      <Field label="Ilość (opcjonalnie)" value={amount} onChangeText={setAmount} placeholder="np. 2 szt, 1 kg" />
      <T v="label" style={{ marginBottom: 8 }}>Kategoria</T>
      <ChipRow>
        {CATEGORIES.map((x) => (
          <Chip key={x.key} label={x.label} active={cat === x.key} onPress={() => setCat(x.key)} />
        ))}
      </ChipRow>
      <View style={{ height: 8, borderRadius: radius.sm }} />
    </Sheet>
  );
}
