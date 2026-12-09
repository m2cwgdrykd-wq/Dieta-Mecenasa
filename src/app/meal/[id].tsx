import React, { useEffect, useLayoutEffect, useMemo, useState } from 'react';
import { Image, Pressable, Text, TextInput, View } from 'react-native';
import { Alert } from '../../utils/alert';
import { router, useLocalSearchParams, useNavigation } from 'expo-router';
import { Feather } from '@expo/vector-icons';
import { useDb, useMutate } from '../../state/data';
import { getMeal, saveMeal, duplicateMeal, deleteMeal, mealUsage, type MealInput } from '../../repo/meals';
import { per100, type Product } from '../../repo/products';
import { addMealToDiary } from '../../repo/diary';
import { addPlanEntry } from '../../repo/plan';
import { forGrams, perServing, recipeTotals, scale, kcalFromMacros, type Macros } from '../../domain/nutrition';
import { MEAL_TAGS, SLOTS, slotForHour } from '../../domain/constants';
import { today } from '../../domain/dates';
import { radius, useTheme } from '../../theme/theme';
import { fmt, parseNum, toInput } from '../../utils/format';
import { pickPhoto } from '../../utils/photos';
import { ActionSheet, Button, Card, Chip, ChipRow, Field, IconButton, NumField, Row, Screen, SectionTitle, Sheet, Stepper, T } from '../../components/ui';
import { MacroLine, SplitBar } from '../../components/charts';
import { ProductPicker } from '../../components/ProductPicker';
import { DatePicker } from '../../components/DatePicker';
import { useToast } from '../../components/Toast';

type Ing = { key: string; product: Product; grams: number; text: string };

let keySeq = 0;
const k = () => `i${++keySeq}`;

export default function MealEditor() {
  const { c } = useTheme();
  const params = useLocalSearchParams<{ id: string; name?: string; use?: string }>();
  const isNew = params.id === 'new';
  const [mealId, setMealId] = useState<number | null>(isNew ? null : Number(params.id));
  const db = useDb();
  const mutate = useMutate();
  const toast = useToast();
  const navigation = useNavigation();

  const [loaded, setLoaded] = useState(isNew);
  const [name, setName] = useState(params.name ?? '');
  const [description, setDescription] = useState('');
  const [tag, setTag] = useState<string | null>(null);
  const [servings, setServings] = useState(1);
  const [photo, setPhoto] = useState<string | null>(null);
  const [favorite, setFavorite] = useState(false);
  const [ings, setIngs] = useState<Ing[]>([]);
  const [manual, setManual] = useState<Macros | null>(null);
  const [dirty, setDirty] = useState(false);

  const [picker, setPicker] = useState(false);
  const [menu, setMenu] = useState(false);
  const [photoMenu, setPhotoMenu] = useState(false);
  const [useSheet, setUseSheet] = useState<'diary' | 'plan' | null>(null);

  useEffect(() => {
    if (isNew) return;
    getMeal(db, Number(params.id)).then((m) => {
      if (!m) {
        Alert.alert('Nie znaleziono posiłku');
        router.back();
        return;
      }
      setName(m.name);
      setDescription(m.description ?? '');
      setTag(m.tag);
      setServings(m.servings);
      setPhoto(m.photo_uri);
      setFavorite(!!m.favorite);
      setIngs(m.ingredients.map((i) => ({ key: k(), product: i.product, grams: i.grams, text: toInput(i.grams, 1) })));
      setManual(m.manual ? { kcal: m.m_kcal ?? 0, protein: m.m_protein ?? 0, fat: m.m_fat ?? 0, carbs: m.m_carbs ?? 0 } : null);
      setLoaded(true);
      if (params.use === 'plan' || params.use === 'diary') setTimeout(() => setUseSheet(params.use as 'plan' | 'diary'), 350);
    });
  }, [db, params.id, params.use, isNew]);

  // Automatyczne przeliczanie – liczone z pełną precyzją przy każdej zmianie
  const computedTotal = useMemo(() => recipeTotals(ings.map((i) => ({ per100: per100(i.product), grams: i.grams }))), [ings]);
  const portion = manual ?? perServing(computedTotal, servings);
  const total = manual ? scale(manual, servings) : computedTotal;
  const totalGrams = ings.reduce((a, i) => a + i.grams, 0);

  const touch = () => setDirty(true);
  const changeIngredients = (next: Ing[]) => {
    setIngs(next);
    touch();
    if (manual && next.length > 0) {
      // zmiana składników = automatyczne przeliczenie (ręczna korekta wyłączona)
      setManual(null);
      toast('Przeliczono wartości ze składników');
    }
  };

  const input = (): MealInput => ({
    name,
    description,
    tag,
    servings,
    photo_uri: photo,
    favorite,
    manual,
    ingredients: ings.map((i) => ({ product_id: i.product.id, grams: i.grams })),
  });

  const save = async (silent = false) => {
    const id = await mutate((d) => saveMeal(d, input(), mealId));
    if (id) {
      setMealId(id);
      setDirty(false);
      if (!silent) toast(mealId ? 'Zapisano zmiany' : 'Zapisano w Twojej bibliotece');
    }
    return id;
  };

  useLayoutEffect(() => {
    navigation.setOptions({
      title: isNew && !mealId ? 'Nowy posiłek' : 'Posiłek',
      headerRight: () => (
        <Row gap={6}>
          <IconButton
            icon="star"
            size={36}
            color={favorite ? c.gold : c.textMuted}
            bg={favorite ? c.goldSoft : c.surface2}
            onPress={() => {
              setFavorite(!favorite);
              touch();
            }}
          />
          {mealId && <IconButton icon="more-horizontal" size={36} onPress={() => setMenu(true)} />}
        </Row>
      ),
    });
  }, [navigation, favorite, mealId, isNew, c]);

  // Ostrzeżenie przed utratą niezapisanych zmian
  useEffect(() => {
    const sub = navigation.addListener('beforeRemove' as any, (e: any) => {
      if (!dirty) return;
      e.preventDefault();
      Alert.alert('Niezapisane zmiany', 'Zapisać posiłek przed wyjściem?', [
        { text: 'Odrzuć', style: 'destructive', onPress: () => navigation.dispatch(e.data.action) },
        { text: 'Anuluj', style: 'cancel' },
        {
          text: 'Zapisz',
          onPress: async () => {
            const id = await mutate((d) => saveMeal(d, input(), mealId));
            if (id) navigation.dispatch(e.data.action);
          },
        },
      ]);
    });
    return sub;
  });

  if (!loaded) return <View style={{ flex: 1, backgroundColor: c.bg }} />;

  const ensureSaved = async () => (dirty || !mealId ? await save(true) : mealId);

  return (
    <View style={{ flex: 1, backgroundColor: c.bg }}>
      <Screen bottomInset={false} contentStyle={{ paddingBottom: 130 }}>
        {/* Zdjęcie */}
        <Pressable onPress={() => setPhotoMenu(true)} style={{ height: photo ? 190 : 110, borderRadius: radius.lg, overflow: 'hidden', backgroundColor: c.surface, borderWidth: 1, borderColor: c.border, borderStyle: photo ? 'solid' : 'dashed', alignItems: 'center', justifyContent: 'center' }}>
          {photo ? (
            <Image source={{ uri: photo }} style={{ width: '100%', height: '100%' }} />
          ) : (
            <>
              <Feather name="camera" size={22} color={c.gold} />
              <T v="small" style={{ marginTop: 6 }}>Dodaj zdjęcie</T>
            </>
          )}
        </Pressable>

        <Field label="Nazwa posiłku" value={name} onChangeText={(t) => { setName(t); touch(); }} placeholder="np. Pizza z kurczakiem" style={{ marginTop: 16 }} />

        <T v="label" style={{ marginBottom: 8 }}>Kategoria</T>
        <ChipRow>
          {MEAL_TAGS.map((t) => (
            <Chip key={t} label={t} active={tag === t} onPress={() => { setTag(tag === t ? null : t); touch(); }} />
          ))}
        </ChipRow>

        {/* Podsumowanie */}
        <Card style={{ marginTop: 18 }}>
          <Row style={{ justifyContent: 'space-between', alignItems: 'flex-start' }}>
            <View>
              <T v="label">Na 1 porcję</T>
              <Text style={{ color: c.text, fontSize: 34, fontWeight: '800', fontVariant: ['tabular-nums'], marginTop: 2 }}>
                {fmt(portion.kcal)} <Text style={{ fontSize: 15, color: c.textMuted, fontWeight: '600' }}>kcal</Text>
              </Text>
            </View>
            <View style={{ alignItems: 'flex-end' }}>
              <T v="label">Porcje</T>
              <View style={{ marginTop: 4 }}>
                <Stepper value={servings} onChange={(v) => { setServings(v); touch(); }} step={1} min={1} />
              </View>
            </View>
          </Row>
          <Row gap={10} style={{ marginTop: 14 }}>
            <MacroBox label="Białko" v={portion.protein} color={c.protein} />
            <MacroBox label="Tłuszcze" v={portion.fat} color={c.fat} />
            <MacroBox label="Węglowodany" v={portion.carbs} color={c.carbs} />
          </Row>
          <View style={{ marginTop: 14 }}>
            <SplitBar m={portion} />
          </View>
          <T v="caption" style={{ marginTop: 10 }}>
            Cały przepis: {fmt(total.kcal)} kcal · B {fmt(total.protein, 1)} · T {fmt(total.fat, 1)} · W {fmt(total.carbs, 1)}
            {totalGrams > 0 ? ` · ${fmt(totalGrams)} g (${fmt(totalGrams / servings)} g/porcja)` : ''}
          </T>
          {manual && (
            <View style={{ marginTop: 10, padding: 10, borderRadius: radius.md, backgroundColor: c.goldSoft }}>
              <T v="caption" color={c.gold}>Wartości ustawione ręcznie. Zmiana składników przywróci automatyczne liczenie.</T>
            </View>
          )}
        </Card>

        {/* Składniki */}
        <SectionTitle action="+ Dodaj składnik" onAction={() => setPicker(true)}>
          Składniki ({ings.length})
        </SectionTitle>
        <Card padded={false}>
          {ings.length === 0 && (
            <Pressable onPress={() => setPicker(true)} style={{ padding: 18, alignItems: 'center' }}>
              <Feather name="plus-circle" size={22} color={c.gold} />
              <T v="small" style={{ marginTop: 6, textAlign: 'center' }}>Dodaj składniki i gramatury – kalorie i makro policzą się same.</T>
            </Pressable>
          )}
          {ings.map((i, idx) => {
            const m = forGrams(per100(i.product), i.grams);
            return (
              <View key={i.key} style={{ flexDirection: 'row', alignItems: 'center', gap: 10, padding: 12, paddingLeft: 14, borderBottomWidth: idx === ings.length - 1 ? 0 : 1, borderBottomColor: c.border }}>
                <View style={{ flex: 1 }}>
                  <T v="h3" numberOfLines={2}>{i.product.name}</T>
                  <T v="caption">{fmt(m.kcal)} kcal · B {fmt(m.protein, 1)} · T {fmt(m.fat, 1)} · W {fmt(m.carbs, 1)}</T>
                </View>
                <GramInput
                  value={i.text}
                  onChange={(t) => {
                    const g = parseNum(t);
                    changeIngredients(ings.map((x) => (x.key === i.key ? { ...x, text: t, grams: g != null && g >= 0 ? g : 0 } : x)));
                  }}
                />
                <IconButton icon="x" size={30} color={c.textMuted} onPress={() => changeIngredients(ings.filter((x) => x.key !== i.key))} />
              </View>
            );
          })}
        </Card>

        {/* Ręczna korekta */}
        <Pressable
          onPress={() => {
            setManual(manual ? null : { ...portion });
            touch();
          }}
          style={{ flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 20 }}
        >
          <Feather name={manual ? 'check-square' : 'square'} size={20} color={manual ? c.gold : c.textMuted} />
          <View style={{ flex: 1 }}>
            <T v="h3">Ręcznie ustaw wartości odżywcze porcji</T>
            <T v="caption">Np. dla posiłku bez przepisu lub z etykiety</T>
          </View>
        </Pressable>
        {manual && (
          <Card style={{ marginTop: 10 }}>
            <Row gap={10}>
              <NumField style={{ flex: 1 }} label="Kalorie" suffix="kcal" value={manual.kcal} onChange={(v) => { setManual({ ...manual, kcal: v ?? 0 }); touch(); }} />
              <NumField style={{ flex: 1 }} label="Białko" suffix="g" value={manual.protein} onChange={(v) => { setManual({ ...manual, protein: v ?? 0 }); touch(); }} />
            </Row>
            <Row gap={10}>
              <NumField style={{ flex: 1 }} label="Tłuszcze" suffix="g" value={manual.fat} onChange={(v) => { setManual({ ...manual, fat: v ?? 0 }); touch(); }} />
              <NumField style={{ flex: 1 }} label="Węglowodany" suffix="g" value={manual.carbs} onChange={(v) => { setManual({ ...manual, carbs: v ?? 0 }); touch(); }} />
            </Row>
            <Button
              title={`Przelicz kcal z makro (${fmt(kcalFromMacros(manual.protein, manual.fat, manual.carbs))})`}
              size="sm"
              variant="ghost"
              icon="refresh-cw"
              onPress={() => { setManual({ ...manual, kcal: kcalFromMacros(manual.protein, manual.fat, manual.carbs) }); touch(); }}
            />
          </Card>
        )}

        <Field label="Przepis / notatki" value={description} onChangeText={(t) => { setDescription(t); touch(); }} multiline placeholder="Sposób przygotowania, uwagi…" style={{ marginTop: 20 }} />

        {mealId && (
          <Row gap={10} style={{ marginTop: 6 }}>
            <Button title="Do bilansu" icon="plus-circle" variant="secondary" style={{ flex: 1 }} onPress={() => setUseSheet('diary')} />
            <Button title="Zaplanuj" icon="calendar" variant="secondary" style={{ flex: 1 }} onPress={() => setUseSheet('plan')} />
          </Row>
        )}
      </Screen>

      {/* Stały przycisk zapisu – w zasięgu kciuka */}
      <View style={{ position: 'absolute', left: 18, right: 18, bottom: 28 }}>
        <Button full size="lg" icon="check" title={mealId ? (dirty ? 'Zapisz zmiany' : 'Zapisano') : 'Zapisz posiłek'} variant={dirty || !mealId ? 'primary' : 'secondary'} onPress={() => save()} />
      </View>

      <ProductPicker
        visible={picker}
        onClose={() => setPicker(false)}
        title="Dodaj składnik"
        onPick={(p) => {
          setPicker(false);
          const g = p.unit_grams ?? 100;
          changeIngredients([...ings, { key: k(), product: p, grams: g, text: toInput(g, 1) }]);
        }}
      />
      <ActionSheet
        visible={photoMenu}
        onClose={() => setPhotoMenu(false)}
        title="Zdjęcie posiłku"
        actions={[
          { label: 'Zrób zdjęcie', icon: 'camera', onPress: async () => { const u = await pickPhoto('camera'); if (u) { setPhoto(u); touch(); } } },
          { label: 'Wybierz z galerii', icon: 'image', onPress: async () => { const u = await pickPhoto('library'); if (u) { setPhoto(u); touch(); } } },
          ...(photo ? [{ label: 'Usuń zdjęcie', icon: 'trash-2' as const, danger: true, onPress: () => { setPhoto(null); touch(); } }] : []),
        ]}
      />
      <ActionSheet
        visible={menu}
        onClose={() => setMenu(false)}
        title={name}
        actions={[
          {
            label: 'Duplikuj posiłek',
            icon: 'copy',
            hint: 'Utwórz kopię do modyfikacji',
            onPress: async () => {
              const id = await ensureSaved();
              if (!id) return;
              const nid = await mutate((d) => duplicateMeal(d, id));
              if (nid) {
                toast('Utworzono kopię');
                router.replace({ pathname: '/meal/[id]', params: { id: String(nid) } });
              }
            },
          },
          {
            label: 'Usuń posiłek',
            icon: 'trash-2',
            danger: true,
            onPress: async () => {
              const u = await mealUsage(db, mealId!);
              Alert.alert(
                'Usunąć posiłek?',
                `${u.plan ? `Zostanie usunięty z planu (${u.plan} poz.). ` : ''}Historia dziennika zachowa zapisane wartości.`,
                [
                  { text: 'Anuluj', style: 'cancel' },
                  {
                    text: 'Usuń',
                    style: 'destructive',
                    onPress: async () => {
                      await mutate((d) => deleteMeal(d, mealId!));
                      setDirty(false);
                      toast('Usunięto posiłek');
                      setTimeout(() => router.back(), 50);
                    },
                  },
                ],
              );
            },
          },
        ]}
      />
      <UseMealSheet
        mode={useSheet}
        portion={portion}
        onClose={() => setUseSheet(null)}
        onConfirm={async (date, slot, portions) => {
          const id = await ensureSaved();
          if (!id) return;
          const r = await mutate((d) => (useSheet === 'plan' ? addPlanEntry(d, { date, slot, kind: 'meal', refId: id, qty: portions }) : addMealToDiary(d, date, slot, id, portions)));
          if (r) {
            toast(useSheet === 'plan' ? 'Dodano do planu' : 'Dodano do bilansu');
            setUseSheet(null);
          }
        }}
      />
    </View>
  );
}

function MacroBox({ label, v, color }: { label: string; v: number; color: string }) {
  const { c } = useTheme();
  return (
    <View style={{ flex: 1, backgroundColor: c.surface2, borderRadius: radius.md, padding: 10 }}>
      <Row gap={6}>
        <View style={{ width: 7, height: 7, borderRadius: 4, backgroundColor: color }} />
        <T v="caption">{label}</T>
      </Row>
      <Text style={{ color: c.text, fontSize: 18, fontWeight: '800', marginTop: 4, fontVariant: ['tabular-nums'] }}>
        {fmt(v, 1)}<Text style={{ fontSize: 12, color: c.textMuted }}> g</Text>
      </Text>
    </View>
  );
}

function GramInput({ value, onChange }: { value: string; onChange: (t: string) => void }) {
  const { c } = useTheme();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: c.surface2, borderRadius: 10, borderWidth: 1, borderColor: c.border, paddingHorizontal: 8, height: 38 }}>
      <TextInput
        value={value}
        onChangeText={onChange}
        keyboardType="decimal-pad"
        selectTextOnFocus
        style={{ width: 52, color: c.text, fontWeight: '700', fontSize: 15, textAlign: 'right', paddingVertical: 0 }}
      />
      <Text style={{ color: c.textMuted, marginLeft: 3, fontWeight: '600' }}>g</Text>
    </View>
  );
}

function UseMealSheet({ mode, portion, onClose, onConfirm }: { mode: 'diary' | 'plan' | null; portion: Macros; onClose: () => void; onConfirm: (date: string, slot: string, portions: number) => void }) {
  const { c } = useTheme();
  const [date, setDate] = useState(today());
  const [slot, setSlot] = useState<string>(slotForHour(new Date().getHours()));
  const [portions, setPortions] = useState(1);
  const [dp, setDp] = useState(false);
  const v = scale(portion, portions);
  return (
    <>
      <Sheet
        visible={!!mode && !dp}
        onClose={onClose}
        title={mode === 'plan' ? 'Zaplanuj posiłek' : 'Dodaj do bilansu'}
        footer={<Button full size="lg" icon="check" title="Dodaj" onPress={() => onConfirm(date, slot, portions)} />}
      >
        <Button title={date === today() ? 'Dzisiaj' : date.split('-').reverse().join('.')} icon="calendar" variant="secondary" onPress={() => setDp(true)} style={{ alignSelf: 'flex-start', marginBottom: 12 }} />
        <ChipRow>
          {SLOTS.map((s) => (
            <Chip key={s.key} label={s.label} active={slot === s.key} onPress={() => setSlot(s.key)} />
          ))}
        </ChipRow>
        <View style={{ alignItems: 'center', marginVertical: 16 }}>
          <Stepper value={portions} onChange={setPortions} suffix="porc." />
        </View>
        <Row style={{ justifyContent: 'space-between', backgroundColor: c.surface2, padding: 14, borderRadius: radius.md }}>
          <T v="h2">{fmt(v.kcal)} kcal</T>
          <MacroLine m={v} size="md" />
        </Row>
      </Sheet>
      <DatePicker visible={dp} onClose={() => setDp(false)} value={date} onSelect={setDate} />
    </>
  );
}
