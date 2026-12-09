import React, { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { addMonths, daysInMonth, dayIndex, DAY_SHORT, monthLabel, startOfMonth, today, addDays } from '../domain/dates';
import { useTheme } from '../theme/theme';
import { Button, IconButton, Row, Sheet, T } from './ui';

type Props = {
  visible: boolean;
  onClose: () => void;
  title?: string;
  /** tryb pojedynczy */
  value?: string;
  onSelect?: (d: string) => void;
  /** tryb wielokrotny (np. „Powtórz dzień” na kilka dni) */
  multi?: boolean;
  onSelectMany?: (d: string[]) => void;
  /** tryb zakresu (lista zakupów) */
  range?: boolean;
  rangeValue?: { from: string; to: string };
  onSelectRange?: (r: { from: string; to: string }) => void;
  marks?: Record<string, string>; // data -> kolor kropki
  confirmLabel?: string;
};

export function DatePicker(p: Props) {
  const { c } = useTheme();
  const [month, setMonth] = useState(startOfMonth(p.value ?? p.rangeValue?.from ?? today()));
  const [many, setMany] = useState<string[]>([]);
  const [rFrom, setRFrom] = useState<string | null>(p.rangeValue?.from ?? null);
  const [rTo, setRTo] = useState<string | null>(p.rangeValue?.to ?? null);

  const [wasVisible, setWasVisible] = useState(p.visible);
  if (p.visible !== wasVisible) {
    setWasVisible(p.visible);
    if (p.visible) {
      setMonth(startOfMonth(p.value ?? p.rangeValue?.from ?? today()));
      setMany([]);
      setRFrom(p.rangeValue?.from ?? null);
      setRTo(p.rangeValue?.to ?? null);
    }
  }

  const first = dayIndex(month);
  const count = daysInMonth(month);
  const cells: (string | null)[] = [...Array(first).fill(null), ...Array.from({ length: count }, (_, i) => addDays(month, i))];
  while (cells.length % 7) cells.push(null);
  const t = today();

  const press = (d: string) => {
    if (p.multi) setMany((m) => (m.includes(d) ? m.filter((x) => x !== d) : [...m, d].sort()));
    else if (p.range) {
      if (!rFrom || (rFrom && rTo)) {
        setRFrom(d);
        setRTo(null);
      } else if (d < rFrom) {
        setRTo(rFrom);
        setRFrom(d);
      } else setRTo(d);
    } else {
      p.onSelect?.(d);
      p.onClose();
    }
  };

  const isSel = (d: string) => {
    if (p.multi) return many.includes(d);
    if (p.range) return d === rFrom || d === rTo;
    return d === p.value;
  };
  const inRange = (d: string) => p.range && rFrom && rTo && d > rFrom && d < rTo;

  const footer =
    p.multi || p.range ? (
      <Button
        full
        title={
          p.multi
            ? many.length
              ? `${p.confirmLabel ?? 'Wybierz'} (${many.length})`
              : 'Zaznacz dni'
            : rFrom && rTo
              ? p.confirmLabel ?? 'Zastosuj zakres'
              : 'Wybierz datę końcową'
        }
        disabled={p.multi ? !many.length : !(rFrom && rTo)}
        onPress={() => {
          if (p.multi) p.onSelectMany?.(many);
          else if (rFrom && rTo) p.onSelectRange?.({ from: rFrom, to: rTo });
          p.onClose();
        }}
      />
    ) : undefined;

  return (
    <Sheet visible={p.visible} onClose={p.onClose} title={p.title ?? 'Wybierz datę'} footer={footer}>
      <Row style={{ justifyContent: 'space-between', marginBottom: 12 }}>
        <IconButton icon="chevron-left" onPress={() => setMonth(addMonths(month, -1))} />
        <T v="h3" style={{ textTransform: 'capitalize' }}>{monthLabel(month)}</T>
        <IconButton icon="chevron-right" onPress={() => setMonth(addMonths(month, 1))} />
      </Row>
      <View style={{ flexDirection: 'row' }}>
        {DAY_SHORT.map((d) => (
          <Text key={d} style={{ flex: 1, textAlign: 'center', color: c.textMuted, fontSize: 11, fontWeight: '700', marginBottom: 6 }}>
            {d}
          </Text>
        ))}
      </View>
      {Array.from({ length: cells.length / 7 }, (_, w) => (
        <View key={w} style={{ flexDirection: 'row' }}>
          {cells.slice(w * 7, w * 7 + 7).map((d, i) => {
            if (!d) return <View key={i} style={{ flex: 1, height: 46 }} />;
            const sel = isSel(d);
            const mid = inRange(d);
            return (
              <Pressable key={d} onPress={() => press(d)} style={{ flex: 1, height: 46, alignItems: 'center', justifyContent: 'center', backgroundColor: mid ? c.primarySoft : 'transparent' }}>
                <View
                  style={{
                    width: 38,
                    height: 38,
                    borderRadius: 19,
                    alignItems: 'center',
                    justifyContent: 'center',
                    backgroundColor: sel ? c.primary : 'transparent',
                    borderWidth: d === t && !sel ? 1 : 0,
                    borderColor: c.gold,
                  }}
                >
                  <Text style={{ color: sel ? c.onPrimary : c.text, fontWeight: sel || d === t ? '700' : '500', fontSize: 14.5 }}>{Number(d.slice(8))}</Text>
                </View>
                {p.marks?.[d] && <View style={{ position: 'absolute', bottom: 3, width: 5, height: 5, borderRadius: 3, backgroundColor: p.marks[d] }} />}
              </Pressable>
            );
          })}
        </View>
      ))}
      {!p.multi && !p.range && (
        <Button title="Dzisiaj" variant="ghost" size="sm" icon="calendar" style={{ alignSelf: 'center', marginTop: 12 }} onPress={() => press(t)} />
      )}
    </Sheet>
  );
}
