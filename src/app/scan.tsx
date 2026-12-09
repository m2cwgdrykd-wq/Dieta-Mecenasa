import React, { useRef, useState } from 'react';
import { ActivityIndicator, Platform, Text, View } from 'react-native';
import { router } from 'expo-router';
import { CameraView, useCameraPermissions, type BarcodeScanningResult } from 'expo-camera';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';
import { useDb, useMutate } from '../state/data';
import { findProductByBarcode, saveProduct } from '../repo/products';
import { fetchByBarcode } from '../services/openFoodFacts';
import { scanBus } from '../state/scanBus';
import { useTheme } from '../theme/theme';
import { Button, Field, IconButton, Row, T } from '../components/ui';
import { useToast } from '../components/Toast';

/**
 * Skaner kodów kreskowych (EAN-13/EAN-8/UPC).
 * 1) szuka w lokalnej bazie, 2) pobiera z Open Food Facts i zapisuje,
 * 3) gdy brak danych – otwiera formularz z wpisanym kodem.
 */
export default function ScanScreen() {
  const { c } = useTheme();
  const insets = useSafeAreaInsets();
  const [perm, requestPerm] = useCameraPermissions();
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState<string | null>(null);
  const [manual, setManual] = useState('');
  const [torch, setTorch] = useState(false);
  const lock = useRef(false);
  const db = useDb();
  const mutate = useMutate();
  const toast = useToast();

  const finish = (id: number) => {
    if (scanBus.has()) {
      router.back();
      setTimeout(() => scanBus.resolve(id), 250);
    } else {
      router.replace({ pathname: '/product/[id]', params: { id: String(id) } });
    }
  };

  const handle = async (code: string) => {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    try {
      setStatus(`Kod ${code} – szukam w Twojej bazie…`);
      const local = await findProductByBarcode(db, code);
      if (local) {
        toast(local.name);
        return finish(local.id);
      }
      setStatus('Pobieram dane z Open Food Facts…');
      let off = null;
      try {
        off = await fetchByBarcode(code);
      } catch (e: any) {
        setStatus(e.message);
      }
      if (off && off.hasNutrition) {
        const { hasNutrition, quantity, ...input } = off;
        const id = await mutate((d) => saveProduct(d, input));
        if (id) {
          toast(`Dodano: ${off.name}`);
          return finish(id);
        }
      }
      // brak w OFF lub brak wartości – formularz z kodem
      const { hasNutrition, quantity, ...prefill } = off ?? ({ barcode: code } as any);
      router.replace({
        pathname: '/product/[id]',
        params: { id: 'new', barcode: code, prefill: JSON.stringify({ ...prefill, barcode: code }), pick: scanBus.has() ? '1' : '0' },
      });
      toast(off ? 'Produkt bez pełnych wartości – uzupełnij je' : 'Nie znaleziono – wpisz wartości z etykiety');
    } finally {
      setBusy(false);
      setTimeout(() => (lock.current = false), 1500);
    }
  };

  const onScan = (r: BarcodeScanningResult) => {
    const code = r.data?.replace(/\D/g, '');
    if (code && code.length >= 8) handle(code);
  };

  return (
    <View style={{ flex: 1, backgroundColor: '#000' }}>
      {perm?.granted && Platform.OS !== 'web' ? (
        <CameraView
          style={{ flex: 1 }}
          facing="back"
          enableTorch={torch}
          barcodeScannerSettings={{ barcodeTypes: ['ean13', 'ean8', 'upc_a', 'upc_e'] }}
          onBarcodeScanned={busy ? undefined : onScan}
        />
      ) : (
        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', padding: 30 }}>
          <T v="h2" color="#fff" style={{ textAlign: 'center' }}>Dostęp do aparatu</T>
          <T v="small" color="#bbb" style={{ textAlign: 'center', marginTop: 8 }}>
            {Platform.OS === 'web' ? 'Skanowanie działa w aplikacji na telefonie. Możesz wpisać kod ręcznie poniżej.' : 'Aparat jest potrzebny do skanowania kodów kreskowych produktów.'}
          </T>
          {Platform.OS !== 'web' && <Button title="Zezwól na aparat" icon="camera" style={{ marginTop: 18 }} onPress={requestPerm} />}
        </View>
      )}

      {/* Nakładka */}
      <View pointerEvents="box-none" style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 }}>
        <Row style={{ paddingTop: insets.top + 8, paddingHorizontal: 16, justifyContent: 'space-between' }}>
          <IconButton icon="x" bg="rgba(0,0,0,0.5)" color="#fff" onPress={() => { scanBus.clear(); router.back(); }} />
          <Text style={{ color: '#fff', fontWeight: '700', fontSize: 16 }}>Skanuj kod kreskowy</Text>
          <IconButton icon={torch ? 'zap-off' : 'zap'} bg="rgba(0,0,0,0.5)" color="#fff" onPress={() => setTorch(!torch)} />
        </Row>
        <View pointerEvents="none" style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
          <View style={{ width: 280, height: 170, borderRadius: 22, borderWidth: 2, borderColor: c.gold, backgroundColor: 'rgba(255,255,255,0.03)' }} />
          {busy ? <ActivityIndicator color={c.gold} style={{ marginTop: 18 }} /> : null}
          {status && <Text style={{ color: '#fff', marginTop: 12, textAlign: 'center', paddingHorizontal: 30 }}>{status}</Text>}
        </View>
        <View style={{ padding: 16, paddingBottom: insets.bottom + 16, backgroundColor: 'rgba(0,0,0,0.65)' }}>
          <Row gap={10} style={{ alignItems: 'flex-end' }}>
            <Field style={{ flex: 1, marginBottom: 0 }} placeholder="lub wpisz kod ręcznie" value={manual} onChangeText={setManual} keyboardType="number-pad" />
            <Button title="Szukaj" onPress={() => manual.replace(/\D/g, '').length >= 6 && handle(manual.replace(/\D/g, ''))} />
          </Row>
        </View>
      </View>
    </View>
  );
}
