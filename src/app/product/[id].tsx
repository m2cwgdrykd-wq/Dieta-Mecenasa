import React, { useEffect, useLayoutEffect, useState } from 'react';
import { View } from 'react-native';
import { Alert } from '../../utils/alert';
import { router, useLocalSearchParams, useNavigation } from 'expo-router';
import { useDb, useMutate } from '../../state/data';
import { archiveProduct, getProduct, productUsage, saveProduct, toggleProductFavorite, type ProductInput } from '../../repo/products';
import { CATEGORIES } from '../../domain/constants';
import { kcalFromMacros } from '../../domain/nutrition';
import { scanBus } from '../../state/scanBus';
import { useTheme } from '../../theme/theme';
import { fmt, parseNum } from '../../utils/format';
import { Badge, Button, Card, Chip, ChipRow, Field, IconButton, NumField, Row, Screen, T } from '../../components/ui';
import { useToast } from '../../components/Toast';

const EMPTY: ProductInput = { name: '', brand: '', category: 'pozostale', kcal: 0, protein: 0, fat: 0, carbs: 0, barcode: '', unit_name: '', unit_grams: null };

/**
 * Edytor produktu. Parametry:
 *  id = 'new' | liczba
 *  prefill = JSON z Open Food Facts (po skanowaniu)
 *  pick = '1' → po zapisie przekaż produkt do ekranu, który go zamówił (scanBus)
 */
export default function ProductEditor() {
  const { c } = useTheme();
  const params = useLocalSearchParams<{ id: string; name?: string; barcode?: string; prefill?: string; pick?: string }>();
  const isNew = params.id === 'new';
  const db = useDb();
  const mutate = useMutate();
  const toast = useToast();
  const navigation = useNavigation();
  const [p, setP] = useState<ProductInput>(() => {
    let init: ProductInput = { ...EMPTY, name: params.name ?? '', barcode: params.barcode ?? '' };
    if (params.prefill) {
      try {
        init = { ...init, ...JSON.parse(params.prefill) };
      } catch {}
    }
    return init;
  });
  const [fav, setFav] = useState(false);
  const [source, setSource] = useState<string>(params.prefill ? 'off' : 'user');
  const [usage, setUsage] = useState<{ meals: number; plan: number } | null>(null);

  useEffect(() => {
    if (isNew) return;
    const id = Number(params.id);
    getProduct(db, id).then((x) => {
      if (!x) return;
      setP({ name: x.name, brand: x.brand ?? '', category: x.category, kcal: x.kcal, protein: x.protein, fat: x.fat, carbs: x.carbs, barcode: x.barcode ?? '', unit_name: x.unit_name ?? '', unit_grams: x.unit_grams });
      setFav(!!x.favorite);
      setSource(x.source);
    });
    productUsage(db, id).then(setUsage);
  }, [db, params.id, isNew]);

  useLayoutEffect(() => {
    navigation.setOptions({
      title: isNew ? 'Nowy produkt' : 'Produkt',
      headerRight: isNew
        ? undefined
        : () => (
            <IconButton
              icon="star"
              size={36}
              color={fav ? c.gold : c.textMuted}
              bg={fav ? c.goldSoft : c.surface2}
              onPress={async () => {
                await mutate((d) => toggleProductFavorite(d, Number(params.id)));
                setFav(!fav);
              }}
            />
          ),
    });
  }, [navigation, fav, isNew, c, params.id, mutate]);

  const set = (patch: Partial<ProductInput>) => setP((x) => ({ ...x, ...patch }));
  const estimated = kcalFromMacros(p.protein, p.fat, p.carbs);
  const mismatch = p.kcal > 0 && Math.abs(estimated - p.kcal) / p.kcal > 0.2 && estimated > 0;

  const save = async () => {
    const id = await mutate((d) => saveProduct(d, { ...p, source: source as any }, isNew ? null : Number(params.id)));
    if (!id) return;
    toast(isNew ? 'Dodano produkt do bazy' : 'Zapisano zmiany (przepisy przeliczą się automatycznie)');
    if (params.pick === '1' && scanBus.has()) {
      router.back();
      setTimeout(() => scanBus.resolve(id), 300);
    } else router.back();
  };

  return (
    <View style={{ flex: 1, backgroundColor: c.bg }}>
      <Screen bottomInset={false} contentStyle={{ paddingBottom: 120 }}>
        {source === 'off' && (
          <Card style={{ backgroundColor: c.goldSoft, marginBottom: 14 }}>
            <T v="small" color={c.gold}>Dane z Open Food Facts – sprawdź je i popraw, jeśli trzeba. Wartości możesz zawsze zmienić.</T>
          </Card>
        )}
        <Field label="Nazwa" value={p.name} onChangeText={(t) => set({ name: t })} placeholder="np. Pierś z kurczaka" />
        <Field label="Marka (opcjonalnie)" value={p.brand ?? ''} onChangeText={(t) => set({ brand: t })} />
        <T v="label" style={{ marginBottom: 8 }}>Kategoria (do listy zakupów)</T>
        <ChipRow>
          {CATEGORIES.map((cat) => (
            <Chip key={cat.key} label={cat.label} active={p.category === cat.key} onPress={() => set({ category: cat.key })} />
          ))}
        </ChipRow>

        <Row style={{ marginTop: 22, marginBottom: 10, justifyContent: 'space-between' }}>
          <T v="label">Wartości odżywcze na 100 g</T>
          {source === 'base' && <Badge label="baza startowa" />}
        </Row>
        <Card>
          <Row gap={10}>
            <NumField style={{ flex: 1 }} label="Kalorie" suffix="kcal" value={p.kcal} onChange={(v) => set({ kcal: v ?? 0 })} />
            <NumField style={{ flex: 1 }} label="Białko" suffix="g" value={p.protein} onChange={(v) => set({ protein: v ?? 0 })} />
          </Row>
          <Row gap={10}>
            <NumField style={{ flex: 1 }} label="Tłuszcze" suffix="g" value={p.fat} onChange={(v) => set({ fat: v ?? 0 })} />
            <NumField style={{ flex: 1 }} label="Węglowodany" suffix="g" value={p.carbs} onChange={(v) => set({ carbs: v ?? 0 })} />
          </Row>
          <T v="caption" color={mismatch ? c.warning : c.textMuted}>
            Z makroskładników wychodzi ok. {fmt(estimated)} kcal{mismatch ? ' – sprawdź, czy wartości są poprawne.' : '.'}
          </T>
          {mismatch && <Button title="Ustaw kcal z makro" size="sm" variant="ghost" icon="refresh-cw" style={{ alignSelf: 'flex-start', marginTop: 8 }} onPress={() => set({ kcal: Math.round(estimated) })} />}
        </Card>

        <T v="label" style={{ marginTop: 22, marginBottom: 10 }}>Jednostka (opcjonalnie)</T>
        <Row gap={10}>
          <Field style={{ flex: 1 }} label="Nazwa" value={p.unit_name ?? ''} onChangeText={(t) => set({ unit_name: t })} placeholder="np. szt, kromka" />
          <Field style={{ flex: 1 }} label="Waga 1 jednostki" value={p.unit_grams ? String(p.unit_grams).replace('.', ',') : ''} onChangeText={(t) => set({ unit_grams: parseNum(t) })} keyboardType="decimal-pad" suffix="g" />
        </Row>
        <Field label="Kod kreskowy (opcjonalnie)" value={p.barcode ?? ''} onChangeText={(t) => set({ barcode: t })} keyboardType="number-pad" />

        {usage && (usage.meals > 0 || usage.plan > 0) && (
          <T v="caption" style={{ marginBottom: 12 }}>Używany w {usage.meals} przepisach i {usage.plan} pozycjach planu – zmiany wartości zaktualizują je automatycznie.</T>
        )}
        {!isNew && (
          <Button
            title="Usuń produkt"
            icon="trash-2"
            variant="danger"
            onPress={() =>
              Alert.alert('Usunąć produkt?', 'Produkt zniknie z wyszukiwania. Przepisy i historia, które go używają, pozostaną bez zmian.', [
                { text: 'Anuluj', style: 'cancel' },
                {
                  text: 'Usuń',
                  style: 'destructive',
                  onPress: async () => {
                    await mutate((d) => archiveProduct(d, Number(params.id)));
                    router.back();
                  },
                },
              ])
            }
          />
        )}
      </Screen>
      <View style={{ position: 'absolute', left: 18, right: 18, bottom: 28 }}>
        <Button full size="lg" icon="check" title={isNew ? 'Zapisz produkt' : 'Zapisz zmiany'} onPress={save} />
      </View>
    </View>
  );
}

