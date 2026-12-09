import React, { useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, Text, View } from 'react-native';
import { router } from 'expo-router';
import { Feather } from '@expo/vector-icons';
import { useData, useDb, useMutate } from '../state/data';
import { listProducts, saveProduct, findProductByBarcode, getProduct, type Product } from '../repo/products';
import { searchOff, type OffProduct } from '../services/openFoodFacts';
import { scanBus } from '../state/scanBus';
import { useTheme } from '../theme/theme';
import { fmt } from '../utils/format';
import { Button, IconButton, SearchBar, Sheet, T } from './ui';

/** Wiersz produktu (lokalnego lub z Open Food Facts). */
export function ProductRow({ p, onPress, right, sub }: { p: Pick<Product, 'name' | 'kcal' | 'protein' | 'fat' | 'carbs'> & { brand?: string | null; source?: string; favorite?: number }; onPress?: () => void; right?: React.ReactNode; sub?: string }) {
  const { c } = useTheme();
  return (
    <Pressable onPress={onPress} style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', paddingVertical: 12, gap: 12, opacity: pressed ? 0.6 : 1 })}>
      <View style={{ width: 38, height: 38, borderRadius: 12, backgroundColor: p.source === 'off' ? c.goldSoft : c.primarySoft, alignItems: 'center', justifyContent: 'center' }}>
        <Feather name={p.source === 'off' ? 'globe' : p.favorite ? 'star' : 'package'} size={16} color={p.source === 'off' ? c.gold : c.primary} />
      </View>
      <View style={{ flex: 1 }}>
        <T v="h3" numberOfLines={1}>{p.name}</T>
        <T v="caption" numberOfLines={1}>
          {sub ?? `${p.brand ? p.brand + ' · ' : ''}100 g: ${fmt(p.kcal)} kcal · B ${fmt(p.protein, 1)} · T ${fmt(p.fat, 1)} · W ${fmt(p.carbs, 1)}`}
        </T>
      </View>
      {right}
    </Pressable>
  );
}

/**
 * Arkusz wyboru produktu: lokalna baza + wyszukiwanie w Open Food Facts + skaner.
 * Produkt z OFF jest zapisywany w lokalnej bazie przy wyborze.
 */
export function ProductPicker({ visible, onClose, onPick, title }: { visible: boolean; onClose: () => void; onPick: (p: Product) => void; title?: string }) {
  const { c } = useTheme();
  const db = useDb();
  const mutate = useMutate();
  const [q, setQ] = useState('');
  const [off, setOff] = useState<OffProduct[] | null>(null);
  const [offLoading, setOffLoading] = useState(false);
  const [offError, setOffError] = useState<string | null>(null);
  const { data: local } = useData((d) => listProducts(d, { search: q, limit: 80 }), [q]);

  const search = (text: string) => {
    setQ(text);
    setOff(null);
    setOffError(null);
  };
  const [wasVisible, setWasVisible] = useState(visible);
  if (visible !== wasVisible) {
    setWasVisible(visible);
    if (!visible) search('');
  }

  const searchOnline = async () => {
    setOffLoading(true);
    setOffError(null);
    try {
      setOff(await searchOff(q));
    } catch (e: any) {
      setOffError(e.message);
    } finally {
      setOffLoading(false);
    }
  };

  const pickOff = async (p: OffProduct) => {
    const existing = p.barcode ? await findProductByBarcode(db, p.barcode) : null;
    const id = existing?.id ?? (await mutate((d) => saveProduct(d, p)));
    if (!id) return;
    const prod = await getProduct(db, id);
    if (prod) onPick(prod);
  };

  const scan = () => {
    onClose();
    scanBus.expect(async (id) => {
      const prod = await getProduct(db, id);
      if (prod) onPick(prod);
    });
    setTimeout(() => router.push('/scan'), 250);
  };

  return (
    <Sheet visible={visible} onClose={onClose} title={title ?? 'Wybierz produkt'} scroll={false}>
      <SearchBar value={q} onChange={search} placeholder="Szukaj produktu…" right={<IconButton icon="maximize" size={34} onPress={scan} bg={c.primarySoft} color={c.primary} />} />
      <FlatList
        style={{ maxHeight: 460, marginTop: 8 }}
        keyboardShouldPersistTaps="handled"
        data={local ?? []}
        keyExtractor={(p) => String(p.id)}
        renderItem={({ item }) => <ProductRow p={item} onPress={() => onPick(item)} />}
        ListEmptyComponent={q ? <T v="small" style={{ paddingVertical: 12 }}>Brak w Twojej bazie.</T> : undefined} 
        ListFooterComponent={
          <View style={{ paddingVertical: 8 }}>
            {q.trim().length >= 2 && off == null && (
              <Button title={offLoading ? 'Szukam…' : `Szukaj „${q.trim()}” w Open Food Facts`} icon="globe" variant="secondary" onPress={searchOnline} disabled={offLoading} />
            )}
            {offLoading && <ActivityIndicator color={c.gold} style={{ marginTop: 10 }} />}
            {offError && <T v="small" color={c.danger} style={{ marginTop: 8 }}>{offError}</T>}
            {off && (
              <>
                <T v="label" style={{ marginTop: 10 }}>Open Food Facts</T>
                {off.length === 0 && <T v="small" style={{ paddingVertical: 8 }}>Nic nie znaleziono.</T>}
                {off.map((p, i) => (
                  <ProductRow key={(p.barcode ?? '') + i} p={p} onPress={() => pickOff(p)} />
                ))}
              </>
            )}
            <Button
              title="Utwórz nowy produkt"
              icon="plus"
              variant="ghost"
              style={{ marginTop: 12 }}
              onPress={() => {
                onClose();
                scanBus.expect(async (id) => {
                  const prod = await getProduct(db, id);
                  if (prod) onPick(prod);
                });
                setTimeout(() => router.push({ pathname: '/product/[id]', params: { id: 'new', name: q, pick: '1' } }), 250);
              }}
            />
            <Text style={{ height: 8 }} />
          </View>
        }
      />
    </Sheet>
  );
}
