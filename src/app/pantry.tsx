import React, { useState } from 'react';
import { View } from 'react-native';
import { useData, useMutate } from '../state/data';
import { listPantry, setPantry, formatQty, type PantryItem } from '../repo/shopping';
import type { Product } from '../repo/products';
import { categoryLabel } from '../domain/constants';
import { useTheme } from '../theme/theme';
import { Button, Card, EmptyState, IconButton, NumField, Row, Screen, Sheet, T } from '../components/ui';
import { ProductPicker } from '../components/ProductPicker';
import { useToast } from '../components/Toast';

/** „Mam już w domu” – zapasy odejmowane automatycznie od listy zakupów. */
export default function PantryScreen() {
  const { c } = useTheme();
  const mutate = useMutate();
  const toast = useToast();
  const { data } = useData((db) => listPantry(db), []);
  const [picker, setPicker] = useState(false);
  const [edit, setEdit] = useState<{ id: number; name: string; grams: number | null; unitName?: string | null; unitGrams?: number | null } | null>(null);

  const open = (p: PantryItem | Product, grams: number | null) =>
    setEdit({ id: 'product_id' in p ? p.product_id : p.id, name: p.name, grams, unitName: p.unit_name, unitGrams: p.unit_grams });

  return (
    <View style={{ flex: 1, backgroundColor: c.bg }}>
      <Screen>
        <T v="small" style={{ marginBottom: 14 }}>
          Produkty, które masz w domu. Ich ilość jest automatycznie odejmowana od listy zakupów wyliczonej z planu.
        </T>
        <Button title="Dodaj produkt" icon="plus" onPress={() => setPicker(true)} style={{ marginBottom: 14 }} />
        {data && data.length === 0 && <EmptyState icon="home" title="Brak zapasów" text="Dodaj produkty, które już masz – nie pojawią się na liście zakupów." />}
        {data && data.length > 0 && (
          <Card padded={false}>
            {data.map((p, i) => (
              <Row key={p.product_id} style={{ padding: 14, borderBottomWidth: i === data.length - 1 ? 0 : 1, borderBottomColor: c.border }}>
                <View style={{ flex: 1 }}>
                  <T v="h3">{p.name}</T>
                  <T v="caption">{categoryLabel(p.category)}</T>
                </View>
                <Button title={formatQty(p.grams, p.unit_name, p.unit_grams)} size="sm" variant="secondary" onPress={() => open(p, p.grams)} />
                <IconButton icon="x" size={32} onPress={() => mutate((db) => setPantry(db, p.product_id, 0))} />
              </Row>
            ))}
          </Card>
        )}
      </Screen>
      <ProductPicker
        visible={picker}
        onClose={() => setPicker(false)}
        title="Co masz w domu?"
        onPick={(p) => {
          setPicker(false);
          setTimeout(() => open(p, p.unit_grams ?? 100), 250);
        }}
      />
      <Sheet
        visible={!!edit}
        onClose={() => setEdit(null)}
        title={edit?.name}
        footer={
          <Button
            full
            title="Zapisz"
            icon="check"
            onPress={async () => {
              if (!edit) return;
              await mutate((db) => setPantry(db, edit.id, edit.grams ?? 0));
              toast('Zapasy zaktualizowane – lista zakupów przeliczona');
              setEdit(null);
            }}
          />
        }
      >
        {edit && (
          <>
            <NumField label="Ile masz w domu?" value={edit.grams} onChange={(g) => setEdit({ ...edit, grams: g })} suffix="g" autoFocus />
            {edit.unitName && edit.unitGrams ? <T v="caption">1 {edit.unitName} ≈ {edit.unitGrams} g</T> : null}
          </>
        )}
      </Sheet>
    </View>
  );
}
