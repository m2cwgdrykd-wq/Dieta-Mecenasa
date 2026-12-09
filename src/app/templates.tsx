import React, { useState } from 'react';
import { View } from 'react-native';
import { Alert } from '../utils/alert';
import { Feather } from '@expo/vector-icons';
import { useData, useMutate } from '../state/data';
import { applyTemplate, deleteTemplate, listTemplates, renameTemplate, type Template } from '../repo/templates';
import { startOfWeek, formatShort, addDays, today, formatNumeric } from '../domain/dates';
import { useTheme } from '../theme/theme';
import { ActionSheet, Button, Card, EmptyState, Field, Row, Screen, Sheet, T } from '../components/ui';
import { DatePicker } from '../components/DatePicker';
import { useToast } from '../components/Toast';
import type { CopyMode } from '../repo/plan';

export default function TemplatesScreen() {
  const { c } = useTheme();
  const mutate = useMutate();
  const toast = useToast();
  const { data } = useData((db) => listTemplates(db), []);
  const [sel, setSel] = useState<Template | null>(null);
  const [apply, setApply] = useState<Template | null>(null);
  const [rename, setRename] = useState<Template | null>(null);
  const [name, setName] = useState('');

  const doApply = (t: Template, d: string) => {
    const start = t.kind === 'week' ? startOfWeek(d) : d;
    const run = async (mode: CopyMode) => {
      const n = await mutate((db) => applyTemplate(db, t.id, start, mode));
      if (n != null) toast(`Wstawiono ${n} poz. ${t.kind === 'week' ? `na tydzień od ${formatShort(start)}` : `na ${formatNumeric(start)}`}`);
    };
    Alert.alert('Wstaw jadłospis', 'Co zrobić z posiłkami już zaplanowanymi w tych dniach?', [
      { text: 'Anuluj', style: 'cancel' },
      { text: 'Zastąp', style: 'destructive', onPress: () => run('replace') },
      { text: 'Dołącz', onPress: () => run('append') },
    ]);
  };

  return (
    <Screen>
      <T v="small" style={{ marginBottom: 14 }}>
        Zapisane dni i tygodnie możesz w każdej chwili wstawić do planu. Zapisz je z zakładki Plan (menu dnia lub tygodnia).
      </T>
      {data && data.length === 0 && <EmptyState icon="bookmark" title="Brak zapisanych jadłospisów" text="W zakładce Plan wybierz „Zapisz dzień” lub „Zapisz tydzień”." />}
      {(data ?? []).map((t) => (
        <Card key={t.id} onPress={() => setSel(t)} style={{ marginBottom: 10 }}>
          <Row>
            <View style={{ width: 42, height: 42, borderRadius: 14, backgroundColor: c.goldSoft, alignItems: 'center', justifyContent: 'center' }}>
              <Feather name={t.kind === 'week' ? 'calendar' : 'sun'} size={18} color={c.gold} />
            </View>
            <View style={{ flex: 1 }}>
              <T v="h3">{t.name}</T>
              <T v="caption">
                {t.kind === 'week' ? `Tydzień · ${t.days} dni z posiłkami` : 'Dzień'} · {t.items} poz.
              </T>
            </View>
            <Button title="Wstaw" size="sm" icon="corner-down-right" onPress={() => setApply(t)} />
          </Row>
        </Card>
      ))}
      <ActionSheet
        visible={!!sel}
        onClose={() => setSel(null)}
        title={sel?.name}
        actions={
          sel
            ? [
                { label: 'Wstaw do planu…', icon: 'corner-down-right', onPress: () => setApply(sel) },
                { label: 'Zmień nazwę', icon: 'edit-2', onPress: () => { setName(sel.name); setRename(sel); } },
                { label: 'Usuń', icon: 'trash-2', danger: true, onPress: () => mutate((db) => deleteTemplate(db, sel.id)) },
              ]
            : []
        }
      />
      <DatePicker
        visible={!!apply}
        onClose={() => setApply(null)}
        title={apply?.kind === 'week' ? 'Wybierz tydzień (dowolny dzień)' : 'Wybierz dzień'}
        value={apply?.kind === 'week' ? addDays(startOfWeek(today()), 7) : today()}
        onSelect={(d) => apply && doApply(apply, d)}
      />
      <Sheet
        visible={!!rename}
        onClose={() => setRename(null)}
        title="Zmień nazwę"
        footer={<Button full title="Zapisz" onPress={async () => { if (rename) await mutate((db) => renameTemplate(db, rename.id, name)); setRename(null); }} />}
      >
        <Field value={name} onChangeText={setName} autoFocus />
      </Sheet>
    </Screen>
  );
}
