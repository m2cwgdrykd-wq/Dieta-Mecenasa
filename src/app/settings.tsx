import React, { useState } from 'react';
import { Linking, Platform, View } from 'react-native';
import { Alert } from '../utils/alert';
import * as Sharing from 'expo-sharing';
import * as DocumentPicker from 'expo-document-picker';
import { File, Paths } from 'expo-file-system';
import Constants from 'expo-constants';
import { useData, useDb, useMutate } from '../state/data';
import { listGoals, setGoal, deleteGoal, goalForDate } from '../repo/goals';
import { exportBackup, exportDiaryCsv, parseBackup, restoreBackup } from '../repo/backup';
import { formatNumeric, today } from '../domain/dates';
import { kcalFromMacros, type Macros } from '../domain/nutrition';
import { useTheme, type ThemeMode } from '../theme/theme';
import { fmt } from '../utils/format';
import { Button, Card, IconButton, NumField, Row, Screen, SectionTitle, Segmented, T } from '../components/ui';
import { DatePicker } from '../components/DatePicker';
import { Logo } from '../components/Logo';
import { useToast } from '../components/Toast';

async function shareFile(name: string, content: string, mime: string) {
  if (Platform.OS === 'web') {
    const blob = new Blob([content], { type: mime });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = name;
    a.click();
    return;
  }
  const f = new File(Paths.cache, name);
  if (f.exists) f.delete();
  f.create();
  f.write(content);
  if (!(await Sharing.isAvailableAsync())) throw new Error('Udostępnianie plików nie jest dostępne na tym urządzeniu.');
  await Sharing.shareAsync(f.uri, { mimeType: mime, dialogTitle: name });
}

export default function SettingsScreen() {
  const { c, mode, setMode } = useTheme();
  const db = useDb();
  const mutate = useMutate();
  const toast = useToast();
  const { data: goals } = useData((d) => listGoals(d), []);
  const [from, setFrom] = useState(today());
  const [g, setG] = useState<Macros | null>(null);
  const [dp, setDp] = useState(false);
  const [busy, setBusy] = useState(false);

  if (goals && !g) setG({ ...goalForDate(goals, today()) });

  const macroKcal = g ? kcalFromMacros(g.protein, g.fat, g.carbs) : 0;

  const saveGoal = async () => {
    if (!g) return;
    const r = await mutate((d) => setGoal(d, from, g));
    if (r !== undefined) toast(`Cel obowiązuje od ${formatNumeric(from)} – wcześniejsze dni bez zmian`);
  };

  const doExport = async () => {
    setBusy(true);
    try {
      const data = await exportBackup(db);
      await shareFile(`dieta-mecenasa-kopia-${today()}.json`, JSON.stringify(data), 'application/json');
    } catch (e: any) {
      Alert.alert('Eksport nieudany', e.message);
    } finally {
      setBusy(false);
    }
  };

  const doCsv = async () => {
    try {
      await shareFile(`dieta-mecenasa-dziennik-${today()}.csv`, await exportDiaryCsv(db), 'text/csv');
    } catch (e: any) {
      Alert.alert('Eksport nieudany', e.message);
    }
  };

  const doImport = async () => {
    const res = await DocumentPicker.getDocumentAsync({ type: ['application/json', 'text/plain', '*/*'], copyToCacheDirectory: true });
    if (res.canceled || !res.assets?.[0]) return;
    try {
      const asset = res.assets[0];
      const text = Platform.OS === 'web' && asset.file ? await asset.file.text() : await new File(asset.uri).text();
      const backup = parseBackup(text);
      Alert.alert('Przywrócić kopię?', `Kopia z ${new Date(backup.exported_at).toLocaleString('pl-PL')}. Obecne dane zostaną zastąpione.`, [
        { text: 'Anuluj', style: 'cancel' },
        {
          text: 'Przywróć',
          style: 'destructive',
          onPress: async () => {
            const r = await mutate((d) => restoreBackup(d, backup));
            if (r !== undefined) {
              setG(null);
              toast('Przywrócono dane z kopii');
            }
          },
        },
      ]);
    } catch (e: any) {
      Alert.alert('Nie można wczytać kopii', e.message);
    }
  };

  return (
    <Screen>
      <Card style={{ alignItems: 'center', paddingVertical: 22 }}>
        <Logo size={64} />
        <T v="small" style={{ marginTop: 12, fontStyle: 'italic' }} color={c.gold}>
          Twoja dieta. Twoje zasady. Twoja kontrola.
        </T>
      </Card>

      <SectionTitle>Cele dzienne</SectionTitle>
      <Card>
        {g && (
          <>
            <Row gap={10}>
              <NumField style={{ flex: 1 }} label="Kalorie" suffix="kcal" value={g.kcal} onChange={(v) => setG({ ...g, kcal: v ?? 0 })} decimals={0} />
              <NumField style={{ flex: 1 }} label="Białko" suffix="g" value={g.protein} onChange={(v) => setG({ ...g, protein: v ?? 0 })} />
            </Row>
            <Row gap={10}>
              <NumField style={{ flex: 1 }} label="Tłuszcze" suffix="g" value={g.fat} onChange={(v) => setG({ ...g, fat: v ?? 0 })} />
              <NumField style={{ flex: 1 }} label="Węglowodany" suffix="g" value={g.carbs} onChange={(v) => setG({ ...g, carbs: v ?? 0 })} />
            </Row>
            <T v="caption" color={Math.abs(macroKcal - g.kcal) > g.kcal * 0.1 ? c.warning : c.textMuted}>
              Makroskładniki dają {fmt(macroKcal)} kcal (B×4 + T×9 + W×4).
            </T>
            {Math.abs(macroKcal - g.kcal) > 1 && (
              <Button title="Ustaw kalorie z makro" size="sm" variant="ghost" icon="refresh-cw" style={{ alignSelf: 'flex-start', marginTop: 8 }} onPress={() => setG({ ...g, kcal: Math.round(macroKcal) })} />
            )}
            <Row gap={10} style={{ marginTop: 14 }}>
              <Button title={`Od ${from === today() ? 'dziś' : formatNumeric(from)}`} icon="calendar" variant="secondary" onPress={() => setDp(true)} />
              <Button title="Zapisz cele" icon="check" style={{ flex: 1 }} onPress={saveGoal} />
            </Row>
            <T v="caption" style={{ marginTop: 10 }}>Zmiana celu obowiązuje od wybranej daty. Wcześniejsze dni są oceniane według celów, które wtedy obowiązywały.</T>
          </>
        )}
      </Card>
      {goals && goals.length > 1 && (
        <>
          <SectionTitle>Historia celów</SectionTitle>
          <Card padded={false}>
            {[...goals].reverse().map((x, i) => (
              <Row key={x.id} style={{ padding: 13, borderBottomWidth: i === goals.length - 1 ? 0 : 1, borderBottomColor: c.border }}>
                <View style={{ flex: 1 }}>
                  <T v="h3">{x.effective_from === '2000-01-01' ? 'Cel początkowy' : `Od ${formatNumeric(x.effective_from)}`}</T>
                  <T v="caption">{fmt(x.kcal)} kcal · B {fmt(x.protein)} · T {fmt(x.fat)} · W {fmt(x.carbs)}</T>
                </View>
                <IconButton icon="trash-2" size={32} color={c.textMuted} onPress={() => mutate((d) => deleteGoal(d, x.id))} />
              </Row>
            ))}
          </Card>
        </>
      )}

      <SectionTitle>Wygląd</SectionTitle>
      <Segmented<ThemeMode>
        value={mode}
        onChange={setMode}
        options={[
          { key: 'system', label: 'Systemowy' },
          { key: 'light', label: 'Jasny' },
          { key: 'dark', label: 'Ciemny' },
        ]}
      />

      <SectionTitle>Dane i kopia zapasowa</SectionTitle>
      <Card>
        <T v="small" style={{ marginBottom: 12 }}>
          Wszystkie dane są przechowywane lokalnie na telefonie (SQLite). Rób kopie zapasowe i zapisuj je np. na Dysku Google, iCloud lub w mailu.
        </T>
        <View style={{ gap: 10 }}>
          <Button title={busy ? 'Przygotowuję…' : 'Utwórz kopię zapasową (JSON)'} icon="download" onPress={doExport} disabled={busy} />
          <Button title="Przywróć z kopii" icon="upload" variant="secondary" onPress={doImport} />
          <Button title="Eksport dziennika do CSV (Excel)" icon="file-text" variant="secondary" onPress={doCsv} />
        </View>
        <T v="caption" style={{ marginTop: 10 }}>Kopia zawiera produkty, przepisy, plan, dziennik, cele, szablony i listę zakupów. Zdjęcia posiłków pozostają w pamięci telefonu.</T>
      </Card>

      <SectionTitle>O aplikacji</SectionTitle>
      <Card>
        <T v="small">DIETA MECENASA · wersja {Constants.expoConfig?.version ?? '1.0.0'}</T>
        <T v="caption" style={{ marginTop: 6 }}>
          Dane produktów z kodów kreskowych: Open Food Facts (licencja ODbL). Wartości odżywcze mają charakter informacyjny.
        </T>
        <Button title="openfoodfacts.org" variant="ghost" size="sm" icon="external-link" style={{ alignSelf: 'flex-start', marginTop: 10 }} onPress={() => Linking.openURL('https://world.openfoodfacts.org')} />
      </Card>
      <DatePicker visible={dp} onClose={() => setDp(false)} value={from} onSelect={setFrom} title="Cel obowiązuje od" />
    </Screen>
  );
}
