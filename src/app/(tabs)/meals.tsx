import React, { useState } from 'react';
import { FlatList, Image, Pressable, View } from 'react-native';
import { router } from 'expo-router';
import { Feather } from '@expo/vector-icons';
import { useData, useMutate } from '../../state/data';
import { listMeals, toggleMealFavorite, duplicateMeal, type MealListItem } from '../../repo/meals';
import { listProducts } from '../../repo/products';
import { addMealToDiary } from '../../repo/diary';
import { MEAL_TAGS, CATEGORIES, slotForHour, slotLabel } from '../../domain/constants';
import { today } from '../../domain/dates';
import { radius, useTheme } from '../../theme/theme';
import { fmt } from '../../utils/format';
import { scanBus } from '../../state/scanBus';
import { ActionSheet, Chip, ChipRow, EmptyState, Header, IconButton, PressScale, Row, SearchBar, Segmented, T } from '../../components/ui';
import { MacroLine } from '../../components/charts';
import { ProductRow } from '../../components/ProductPicker';
import { useToast } from '../../components/Toast';

type Tab = 'meals' | 'products';
type Sort = 'name' | 'recent' | 'kcal';

export default function MealsScreen() {
  const { c } = useTheme();
  const mutate = useMutate();
  const toast = useToast();
  const [tab, setTab] = useState<Tab>('meals');
  const [q, setQ] = useState('');
  const [tag, setTag] = useState<string | null>(null);
  const [cat, setCat] = useState<string | null>(null);
  const [fav, setFav] = useState(false);
  const [sort, setSort] = useState<Sort>('name');
  const [menuFor, setMenuFor] = useState<MealListItem | null>(null);

  const { data: meals } = useData((db) => listMeals(db, { search: q, tag, favoritesOnly: fav, sort }), [q, tag, fav, sort]);
  const { data: products } = useData((db) => listProducts(db, { search: q, category: cat, favoritesOnly: fav, limit: 300 }), [q, cat, fav]);

  const quickAdd = async (m: MealListItem) => {
    const slot = slotForHour(new Date().getHours());
    const r = await mutate((db) => addMealToDiary(db, today(), slot, m.id, 1));
    if (r) toast(`${m.name} → dzisiaj, ${slotLabel(slot)}`);
  };

  const newItem = () => {
    if (tab === 'meals') router.push({ pathname: '/meal/[id]', params: { id: 'new' } });
    else router.push({ pathname: '/product/[id]', params: { id: 'new', name: q } });
  };

  const sortLabel = { name: 'A–Z', recent: 'Ostatnie', kcal: 'Kalorie' }[sort];

  return (
    <View style={{ flex: 1, backgroundColor: c.bg }}>
      <Header
        subtitle="Twoja biblioteka"
        title={tab === 'meals' ? 'Posiłki' : 'Produkty'}
        right={
          <>
            {tab === 'products' && (
              <IconButton
                icon="maximize"
                onPress={() => {
                  scanBus.clear();
                  router.push('/scan');
                }}
              />
            )}
            <IconButton icon="plus" bg={c.primary} color="#fff" onPress={newItem} />
          </>
        }
      />
      <View style={{ paddingHorizontal: 18, gap: 10, paddingBottom: 6 }}>
        <Segmented<Tab>
          value={tab}
          onChange={setTab}
          options={[
            { key: 'meals', label: `Posiłki${meals ? ` (${meals.length})` : ''}` },
            { key: 'products', label: 'Produkty' },
          ]}
        />
        <SearchBar value={q} onChange={setQ} placeholder={tab === 'meals' ? 'Szukaj po nazwie lub składniku…' : 'Szukaj produktu…'} />
        <ChipRow>
          <Chip icon="star" label="Ulubione" active={fav} onPress={() => setFav(!fav)} />
          {tab === 'meals' && <Chip icon="bar-chart" label={sortLabel} onPress={() => setSort(sort === 'name' ? 'recent' : sort === 'recent' ? 'kcal' : 'name')} />}
          {tab === 'meals'
            ? MEAL_TAGS.map((t) => <Chip key={t} label={t} active={tag === t} onPress={() => setTag(tag === t ? null : t)} />)
            : CATEGORIES.map((x) => <Chip key={x.key} label={x.label} active={cat === x.key} onPress={() => setCat(cat === x.key ? null : x.key)} />)}
        </ChipRow>
      </View>

      {tab === 'meals' ? (
        <FlatList
          data={meals ?? []}
          keyExtractor={(m) => String(m.id)}
          contentContainerStyle={{ padding: 18, paddingTop: 8, paddingBottom: 130, gap: 12 }}
          keyboardShouldPersistTaps="handled"
          renderItem={({ item }) => (
            <MealCard
              m={item}
              onPress={() => router.push({ pathname: '/meal/[id]', params: { id: String(item.id) } })}
              onLong={() => setMenuFor(item)}
              onQuick={() => quickAdd(item)}
              onFav={() => mutate((db) => toggleMealFavorite(db, item.id))}
            />
          )}
          ListEmptyComponent={
            meals ? (
              <EmptyState
                icon="book-open"
                title={q || tag || fav ? 'Brak wyników' : 'Stwórz swój pierwszy posiłek'}
                text="Dodaj składniki i gramatury – kalorie i makroskładniki policzą się automatycznie. Zapisany posiłek dodasz potem jednym dotknięciem."
                action="Nowy posiłek"
                onAction={newItem}
              />
            ) : undefined
          }
        />
      ) : (
        <FlatList
          data={products ?? []}
          keyExtractor={(p) => String(p.id)}
          contentContainerStyle={{ paddingHorizontal: 18, paddingBottom: 130 }}
          keyboardShouldPersistTaps="handled"
          renderItem={({ item }) => (
            <ProductRow p={item} onPress={() => router.push({ pathname: '/product/[id]', params: { id: String(item.id) } })} right={<Feather name="chevron-right" size={18} color={c.textFaint} />} />
          )}
          ListEmptyComponent={products ? <EmptyState icon="package" title="Brak produktów" text="Dodaj własny produkt albo zeskanuj kod kreskowy." action="Nowy produkt" onAction={newItem} /> : undefined}
        />
      )}

      <ActionSheet
        visible={!!menuFor}
        onClose={() => setMenuFor(null)}
        title={menuFor?.name}
        actions={
          menuFor
            ? [
                { label: 'Dodaj do dzisiaj (1 porcja)', icon: 'plus-circle', onPress: () => quickAdd(menuFor) },
                { label: 'Zaplanuj', icon: 'calendar', onPress: () => router.push({ pathname: '/meal/[id]', params: { id: String(menuFor.id), use: 'plan' } }) },
                { label: 'Edytuj', icon: 'edit-2', onPress: () => router.push({ pathname: '/meal/[id]', params: { id: String(menuFor.id) } }) },
                {
                  label: 'Duplikuj',
                  icon: 'copy',
                  onPress: async () => {
                    const id = await mutate((db) => duplicateMeal(db, menuFor.id));
                    if (id) router.push({ pathname: '/meal/[id]', params: { id: String(id) } });
                  },
                },
                { label: menuFor.favorite ? 'Usuń z ulubionych' : 'Dodaj do ulubionych', icon: 'star', onPress: () => mutate((db) => toggleMealFavorite(db, menuFor.id)) },
              ]
            : []
        }
      />
    </View>
  );
}

function MealCard({ m, onPress, onLong, onQuick, onFav }: { m: MealListItem; onPress: () => void; onLong: () => void; onQuick: () => void; onFav: () => void }) {
  const { c } = useTheme();
  return (
    <PressScale
      onPress={onPress}
      onLongPress={onLong}
      style={{ backgroundColor: c.surface, borderRadius: radius.lg, borderWidth: c.dark ? 1 : 0, borderColor: c.border, overflow: 'hidden', flexDirection: 'row' }}
    >
      {m.photo_uri ? (
        <Image source={{ uri: m.photo_uri }} style={{ width: 92, minHeight: 104 }} />
      ) : (
        <View style={{ width: 92, backgroundColor: c.goldSoft, alignItems: 'center', justifyContent: 'center' }}>
          <Feather name="book-open" size={24} color={c.gold} />
        </View>
      )}
      <View style={{ flex: 1, padding: 13, gap: 4 }}>
        <Row style={{ justifyContent: 'space-between', alignItems: 'flex-start' }}>
          <T v="h3" numberOfLines={2} style={{ flex: 1 }}>{m.name}</T>
          <Pressable onPress={onFav} hitSlop={12}>
            <Feather name="star" size={17} color={m.favorite ? c.gold : c.textFaint} />
          </Pressable>
        </Row>
        <T v="caption">
          {m.tag ? `${m.tag} · ` : ''}
          {m.ingredient_count ? `${m.ingredient_count} skł.` : 'wartości ręczne'}
          {m.servings !== 1 ? ` · ${fmt(m.servings, 1)} porc.` : ''}
        </T>
        <Row style={{ justifyContent: 'space-between', marginTop: 4 }}>
          <View>
            <T v="num" style={{ fontSize: 17 }}>
              {fmt(m.portion.kcal)} <T v="caption">kcal/porcja</T>
            </T>
            <View style={{ marginTop: 3 }}>
              <MacroLine m={m.portion} />
            </View>
          </View>
          <IconButton icon="plus" size={38} bg={c.primary} color="#fff" onPress={onQuick} accessibilityLabel="Dodaj do dzisiaj" />
        </Row>
      </View>
    </PressScale>
  );
}

