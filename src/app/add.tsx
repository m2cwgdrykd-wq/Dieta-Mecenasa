import React, { useMemo, useState } from 'react';
import { ActivityIndicator, FlatList, Image, Pressable, Text, View } from 'react-native';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { Feather } from '@expo/vector-icons';
import { useData, useDb, useMutate } from '../state/data';
import { listMeals, type MealListItem } from '../repo/meals';
import { listProducts, saveProduct, findProductByBarcode, getProduct, per100, type Product } from '../repo/products';
import { addMealToDiary, addProductToDiary, addQuickEntry, recentDiaryItems } from '../repo/diary';
import { addPlanEntry } from '../repo/plan';
import { searchOff, type OffProduct } from '../services/openFoodFacts';
import { scanBus } from '../state/scanBus';
import { SLOTS, slotForHour, slotLabel, isSlot } from '../domain/constants';
import { forGrams, scale, type Macros } from '../domain/nutrition';
import { isValidISO, relativeLabel, today } from '../domain/dates';
import { useTheme, radius } from '../theme/theme';
import { fmt } from '../utils/format';
import { Button, Card, Chip, ChipRow, EmptyState, IconButton, NumField, Row, Segmented, SearchBar, Sheet, Stepper, T, Field } from '../components/ui';
import { MacroLine } from '../components/charts';
import { ProductRow } from '../components/ProductPicker';
import { useToast } from '../components/Toast';

type Tab = 'meals' | 'products' | 'quick';

export default function AddScreen() {
  const { c } = useTheme();
  const params = useLocalSearchParams<{ date?: string; target?: string; slot?: string; tab?: string }>();
  const date = params.date && isValidISO(params.date) ? params.date : today();
  const target = params.target === 'plan' ? 'plan' : 'diary';
  const [slot, setSlot] = useState<string>(isSlot(params.slot) ? params.slot : slotForHour(new Date().getHours()));
  const [tab, setTab] = useState<Tab>(params.tab === 'products' ? 'products' : params.tab === 'quick' && target === 'diary' ? 'quick' : 'meals');
  const [q, setQ] = useState('');
  const [favOnly, setFavOnly] = useState(false);
  const [mealSel, setMealSel] = useState<MealListItem | null>(null);
  const [prodSel, setProdSel] = useState<Product | null>(null);
  const db = useDb();
  const mutate = useMutate();
  const toast = useToast();

  const { data: meals } = useData((d) => listMeals(d, { search: q, favoritesOnly: favOnly }), [q, favOnly]);
  const { data: products } = useData((d) => listProducts(d, { search: q, favoritesOnly: favOnly, limit: 150 }), [q, favOnly]);
  const { data: recent } = useData((d) => recentDiaryItems(d, 10), []);

  const [off, setOff] = useState<OffProduct[] | null>(null);
  const [offLoading, setOffLoading] = useState(false);
  const [offErr, setOffErr] = useState<string | null>(null);
  const search = (text: string) => {
    setQ(text);
    setOff(null);
    setOffErr(null);
  };

  const added = (name: string) => toast(`${name} → ${target === 'plan' ? 'plan' : 'bilans'}: ${slotLabel(slot)}`);

  /** Jedno kliknięcie: dodaj 1 porcję posiłku. */
  const quickAddMeal = async (m: MealListItem, portions = 1) => {
    const r = await mutate((d) =>
      target === 'plan' ? addPlanEntry(d, { date, slot, kind: 'meal', refId: m.id, qty: portions }) : addMealToDiary(d, date, slot, m.id, portions),
    );
    if (r !== undefined) added(m.name);
    return r;
  };
  const addProduct = async (p: Product, grams: number) => {
    const r = await mutate((d) =>
      target === 'plan' ? addPlanEntry(d, { date, slot, kind: 'product', refId: p.id, qty: grams }) : addProductToDiary(d, date, slot, p.id, grams),
    );
    if (r !== undefined) added(p.name);
    return r;
  };

  const pickOff = async (p: OffProduct) => {
    const existing = p.barcode ? await findProductByBarcode(db, p.barcode) : null;
    const id = existing?.id ?? (await mutate((d) => saveProduct(d, p)));
    if (id) setProdSel(await getProduct(db, id));
  };

  const openScanner = () => {
    scanBus.expect(async (id) => {
      const p = await getProduct(db, id);
      if (p) {
        setTab('products');
        setProdSel(p);
      }
    });
    router.push('/scan');
  };

  const title = target === 'plan' ? `Zaplanuj · ${relativeLabel(date)}` : `Dodaj · ${relativeLabel(date)}`;

  return (
    <View style={{ flex: 1, backgroundColor: c.bg }}>
      <Stack.Screen
        options={{
          title,
          headerRight: () => (
            <Pressable onPress={() => router.back()} hitSlop={10}>
              <Text style={{ color: c.gold, fontWeight: '700', fontSize: 15 }}>Gotowe</Text>
            </Pressable>
          ),
        }}
      />
      <View style={{ paddingHorizontal: 18, gap: 12, paddingBottom: 8 }}>
        <Segmented<Tab>
          value={tab}
          onChange={setTab}
          options={[
            { key: 'meals', label: 'Posiłki' },
            { key: 'products', label: 'Produkty' },
            ...(target === 'diary' ? [{ key: 'quick' as Tab, label: 'Szybki wpis' }] : []),
          ]}
        />
        <ChipRow>
          {SLOTS.map((s) => (
            <Chip key={s.key} label={s.label} active={slot === s.key} onPress={() => setSlot(s.key)} />
          ))}
        </ChipRow>
        {tab !== 'quick' && (
          <Row gap={8}>
            <View style={{ flex: 1 }}>
              <SearchBar value={q} onChange={search} placeholder={tab === 'meals' ? 'Szukaj posiłku lub składnika…' : 'Szukaj produktu lub kodu…'} />
            </View>
            <IconButton icon="star" size={46} bg={favOnly ? c.goldSoft : c.surface} color={favOnly ? c.gold : c.textMuted} onPress={() => setFavOnly(!favOnly)} />
            {tab === 'products' && <IconButton icon="maximize" size={46} bg={c.primary} color="#fff" onPress={openScanner} />}
          </Row>
        )}
      </View>

      {tab === 'meals' && (
        <FlatList
          data={meals ?? []}
          keyExtractor={(m) => String(m.id)}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={{ paddingHorizontal: 18, paddingBottom: 40 }}
          ListHeaderComponent={
            !q && target === 'diary' && recent && recent.filter((r) => r.kind === 'meal').length > 0 ? (
              <T v="label" style={{ marginTop: 6, marginBottom: 2 }}>Twoja biblioteka</T>
            ) : undefined
          }
          renderItem={({ item }) => (
            <MealPickRow m={item} onPress={() => setMealSel(item)} onQuick={() => quickAddMeal(item)} />
          )}
          ListEmptyComponent={
            meals ? (
              <EmptyState
                icon="book-open"
                title={q ? 'Nic nie znaleziono' : 'Biblioteka jest pusta'}
                text="Utwórz własny posiłek – aplikacja sama policzy kalorie i makro. Potem dodasz go jednym kliknięciem."
                action="Nowy posiłek"
                onAction={() => router.push({ pathname: '/meal/[id]', params: { id: 'new', name: q } })}
              />
            ) : undefined
          }
          ListFooterComponent={
            meals && meals.length > 0 ? (
              <Button title="Nowy posiłek" icon="plus" variant="ghost" style={{ marginTop: 14 }} onPress={() => router.push({ pathname: '/meal/[id]', params: { id: 'new', name: q } })} />
            ) : undefined
          }
        />
      )}

      {tab === 'products' && (
        <FlatList
          data={products ?? []}
          keyExtractor={(p) => String(p.id)}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={{ paddingHorizontal: 18, paddingBottom: 40 }}
          ListHeaderComponent={
            !q && target === 'diary' && recent && recent.some((r) => r.kind === 'product') ? (
              <View style={{ marginBottom: 6 }}>
                <T v="label" style={{ marginTop: 6, marginBottom: 8 }}>Ostatnio jedzone</T>
                <ChipRow>
                  {recent.filter((r) => r.kind === 'product').map((r) => (
                    <Chip
                      key={r.product_id!}
                      icon="rotate-ccw"
                      label={`${r.name.slice(0, 22)} · ${fmt(r.qty)} g`}
                      onPress={async () => {
                        const p = await getProduct(db, r.product_id!);
                        if (p) addProduct(p, r.qty);
                      }}
                    />
                  ))}
                </ChipRow>
                <T v="label" style={{ marginTop: 14 }}>Baza produktów</T>
              </View>
            ) : undefined
          }
          renderItem={({ item }) => <ProductRow p={item} onPress={() => setProdSel(item)} right={<Feather name="chevron-right" size={18} color={c.textFaint} />} />}
          ListEmptyComponent={products && !q ? <EmptyState icon="package" title="Brak produktów" /> : undefined}
          ListFooterComponent={
            <View style={{ paddingTop: 10, gap: 10 }}>
              {q.trim().length >= 2 && off == null && (
                <Button
                  title={offLoading ? 'Szukam w Open Food Facts…' : `Szukaj „${q.trim()}” w Open Food Facts`}
                  icon="globe"
                  variant="secondary"
                  disabled={offLoading}
                  onPress={async () => {
                    setOffLoading(true);
                    setOffErr(null);
                    try {
                      setOff(await searchOff(q));
                    } catch (e: any) {
                      setOffErr(e.message);
                    } finally {
                      setOffLoading(false);
                    }
                  }}
                />
              )}
              {offLoading && <ActivityIndicator color={c.gold} />}
              {offErr && <T v="small" color={c.danger}>{offErr}</T>}
              {off && (
                <View>
                  <T v="label" style={{ marginBottom: 2 }}>Open Food Facts</T>
                  {off.length === 0 && <T v="small">Brak wyników z wartościami odżywczymi.</T>}
                  {off.map((p, i) => (
                    <ProductRow key={(p.barcode ?? '') + i} p={p} onPress={() => pickOff(p)} />
                  ))}
                </View>
              )}
              <Button title="Nowy produkt" icon="plus" variant="ghost" onPress={() => {
                scanBus.expect(async (id) => {
                  const p = await getProduct(db, id);
                  if (p) setProdSel(p);
                });
                router.push({ pathname: '/product/[id]', params: { id: 'new', name: q, pick: '1' } });
              }} />
            </View>
          }
        />
      )}

      {tab === 'quick' && <QuickEntry onAdd={async (name, m) => {
        const r = await mutate((d) => addQuickEntry(d, date, slot, name, m));
        if (r !== undefined) {
          added(name);
          router.back();
        }
      }} />}

      <MealAmountSheet
        meal={mealSel}
        target={target}
        onClose={() => setMealSel(null)}
        onAdd={async (m, portions) => {
          const r = await quickAddMeal(m, portions);
          if (r !== undefined) {
            setMealSel(null);
            router.back();
          }
        }}
      />
      <ProductAmountSheet
        product={prodSel}
        target={target}
        onClose={() => setProdSel(null)}
        onAdd={async (p, g) => {
          const r = await addProduct(p, g);
          if (r !== undefined) {
            setProdSel(null);
            router.back();
          }
        }}
      />
    </View>
  );
}

function MealPickRow({ m, onPress, onQuick }: { m: MealListItem; onPress: () => void; onQuick: () => void }) {
  const { c } = useTheme();
  return (
    <Pressable onPress={onPress} style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 11, opacity: pressed ? 0.6 : 1 })}>
      {m.photo_uri ? (
        <Image source={{ uri: m.photo_uri }} style={{ width: 48, height: 48, borderRadius: 14 }} />
      ) : (
        <View style={{ width: 48, height: 48, borderRadius: 14, backgroundColor: c.goldSoft, alignItems: 'center', justifyContent: 'center' }}>
          <Feather name={m.favorite ? 'star' : 'book-open'} size={18} color={c.gold} />
        </View>
      )}
      <View style={{ flex: 1 }}>
        <Row gap={6}>
          <T v="h3" numberOfLines={1} style={{ flexShrink: 1 }}>{m.name}</T>
          {m.favorite ? <Feather name="star" size={12} color={c.gold} /> : null}
        </Row>
        <T v="caption">{fmt(m.portion.kcal)} kcal / porcja{m.servings !== 1 ? ` · przepis na ${fmt(m.servings, 1)} porc.` : ''}</T>
        <View style={{ marginTop: 3 }}>
          <MacroLine m={m.portion} />
        </View>
      </View>
      <IconButton icon="plus" bg={c.primary} color="#fff" size={40} onPress={onQuick} accessibilityLabel="Dodaj 1 porcję" />
    </Pressable>
  );
}

function MealAmountSheet({ meal, target, onClose, onAdd }: { meal: MealListItem | null; target: string; onClose: () => void; onAdd: (m: MealListItem, portions: number) => void }) {
  const { c } = useTheme();
  const [portions, setPortions] = useState(1);
  const [forId, setForId] = useState<number | undefined>(meal?.id);
  if (meal?.id !== forId) {
    setForId(meal?.id);
    setPortions(1);
  }
  const v = meal ? scale(meal.portion, portions) : null;
  return (
    <Sheet
      visible={!!meal}
      onClose={onClose}
      title={meal?.name}
      footer={meal && <Button full size="lg" icon="check" title={target === 'plan' ? 'Dodaj do planu' : 'Dodaj do bilansu'} onPress={() => onAdd(meal, portions)} />}
    >
      {meal && v && (
        <>
          {meal.photo_uri && <Image source={{ uri: meal.photo_uri }} style={{ width: '100%', height: 150, borderRadius: radius.lg, marginBottom: 14 }} />}
          <View style={{ alignItems: 'center', marginBottom: 12 }}>
            <Stepper value={portions} onChange={setPortions} suffix="porc." step={0.5} />
          </View>
          <Card style={{ backgroundColor: c.surface2 }}>
            <Row style={{ justifyContent: 'space-between' }}>
              <T v="h1">{fmt(v.kcal)} <T v="small">kcal</T></T>
              <MacroLine m={v} size="md" />
            </Row>
          </Card>
          <Button title="Otwórz / edytuj przepis" icon="edit-2" variant="ghost" size="sm" style={{ alignSelf: 'center', marginTop: 12 }} onPress={() => { onClose(); router.push({ pathname: '/meal/[id]', params: { id: String(meal.id) } }); }} />
        </>
      )}
    </Sheet>
  );
}

function ProductAmountSheet({ product, target, onClose, onAdd }: { product: Product | null; target: string; onClose: () => void; onAdd: (p: Product, g: number) => void }) {
  const { c } = useTheme();
  const [g, setG] = useState<number | null>(product?.unit_grams ?? 100);
  const [forId, setForId] = useState<number | undefined>(product?.id);
  if (product?.id !== forId) {
    setForId(product?.id);
    setG(product?.unit_grams ?? 100);
  }
  const v: Macros | null = product ? forGrams(per100(product), g ?? 0) : null;
  const presets = useMemo(() => {
    const list: { label: string; g: number }[] = [];
    if (product?.unit_name && product.unit_grams) {
      [1, 2, 3].forEach((n) => list.push({ label: `${n} ${product.unit_name}`, g: n * product.unit_grams! }));
    }
    [50, 100, 150, 200, 250].forEach((x) => list.push({ label: `${x} g`, g: x }));
    return list;
  }, [product]);
  return (
    <Sheet
      visible={!!product}
      onClose={onClose}
      title={product?.name}
      footer={product && <Button full size="lg" icon="check" title={target === 'plan' ? 'Dodaj do planu' : 'Dodaj do bilansu'} disabled={!g || g <= 0} onPress={() => g && onAdd(product, g)} />}
    >
      {product && v && (
        <>
          <NumField label="Ilość" value={g} onChange={setG} suffix="g" autoFocus />
          <ChipRow>
            {presets.map((p) => (
              <Chip key={p.label} label={p.label} active={g === p.g} onPress={() => setG(p.g)} />
            ))}
          </ChipRow>
          <Card style={{ backgroundColor: c.surface2, marginTop: 14 }}>
            <Row style={{ justifyContent: 'space-between' }}>
              <T v="h1">{fmt(v.kcal)} <T v="small">kcal</T></T>
              <MacroLine m={v} size="md" />
            </Row>
            <T v="caption" style={{ marginTop: 8 }}>
              Na 100 g: {fmt(product.kcal)} kcal · B {fmt(product.protein, 1)} · T {fmt(product.fat, 1)} · W {fmt(product.carbs, 1)}
            </T>
          </Card>
          <Button title="Edytuj produkt" icon="edit-2" variant="ghost" size="sm" style={{ alignSelf: 'center', marginTop: 12 }} onPress={() => { onClose(); router.push({ pathname: '/product/[id]', params: { id: String(product.id) } }); }} />
        </>
      )}
    </Sheet>
  );
}

function QuickEntry({ onAdd }: { onAdd: (name: string, m: Macros) => void }) {
  const [name, setName] = useState('');
  const [m, setM] = useState<Macros>({ kcal: 0, protein: 0, fat: 0, carbs: 0 });
  return (
    <View style={{ paddingHorizontal: 18, paddingTop: 6 }}>
      <Card>
        <T v="small" style={{ marginBottom: 12 }}>Dodaj kalorie bez przepisu – np. obiad w restauracji. Wpis trafi tylko do bilansu dnia.</T>
        <Field label="Nazwa" value={name} onChangeText={setName} placeholder="np. Burger w restauracji" />
        <Row gap={10}>
          <NumField style={{ flex: 1 }} label="Kalorie" suffix="kcal" value={m.kcal || null} onChange={(v) => setM({ ...m, kcal: v ?? 0 })} />
          <NumField style={{ flex: 1 }} label="Białko" suffix="g" value={m.protein || null} onChange={(v) => setM({ ...m, protein: v ?? 0 })} />
        </Row>
        <Row gap={10}>
          <NumField style={{ flex: 1 }} label="Tłuszcze" suffix="g" value={m.fat || null} onChange={(v) => setM({ ...m, fat: v ?? 0 })} />
          <NumField style={{ flex: 1 }} label="Węglowodany" suffix="g" value={m.carbs || null} onChange={(v) => setM({ ...m, carbs: v ?? 0 })} />
        </Row>
        <Button full title="Dodaj do bilansu" icon="check" disabled={!name.trim() || m.kcal <= 0} onPress={() => onAdd(name, m)} />
      </Card>
    </View>
  );
}
