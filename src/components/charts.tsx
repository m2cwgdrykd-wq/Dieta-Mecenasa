import React, { useEffect, useState } from 'react';
import { Animated, Easing, Pressable, Text, View } from 'react-native';
import Svg, { Circle, Defs, G, Line, LinearGradient, Rect, Stop, Text as SvgText } from 'react-native-svg';
import { useTheme } from '../theme/theme';
import { useAnimValue } from '../utils/anim';
import { fmt } from '../utils/format';
import type { Macros } from '../domain/nutrition';
import { Row, T } from './ui';

const AnimatedCircle = Animated.createAnimatedComponent(Circle);

/** Animowany pierścień postępu (kalorie). Powyżej 100% rysuje drugi pierścień ostrzegawczy. */
export function Ring({
  size = 200,
  stroke = 14,
  progress,
  color,
  track,
  children,
}: {
  size?: number;
  stroke?: number;
  progress: number;
  color?: string;
  track?: string;
  children?: React.ReactNode;
}) {
  const { c } = useTheme();
  const r = (size - stroke) / 2;
  const circ = 2 * Math.PI * r;
  const anim = useAnimValue(0);
  const over = useAnimValue(0);
  useEffect(() => {
    Animated.parallel([
      Animated.timing(anim, { toValue: Math.min(1, Math.max(0, progress)), duration: 900, easing: Easing.out(Easing.cubic), useNativeDriver: false }),
      Animated.timing(over, { toValue: Math.min(1, Math.max(0, progress - 1)), duration: 900, easing: Easing.out(Easing.cubic), useNativeDriver: false }),
    ]).start();
  }, [progress, anim, over]);
  const offset = anim.interpolate({ inputRange: [0, 1], outputRange: [circ, 0] });
  const overOffset = over.interpolate({ inputRange: [0, 1], outputRange: [circ, 0] });
  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      <Svg width={size} height={size} style={{ position: 'absolute' }}>
        <Defs>
          <LinearGradient id="ring" x1="0" y1="0" x2="1" y2="1">
            <Stop offset="0" stopColor="#E9D29B" />
            <Stop offset="1" stopColor={color ?? c.gold} />
          </LinearGradient>
        </Defs>
        <G rotation={-90} origin={`${size / 2}, ${size / 2}`}>
          <Circle cx={size / 2} cy={size / 2} r={r} stroke={track ?? 'rgba(255,255,255,0.09)'} strokeWidth={stroke} fill="none" />
          <AnimatedCircle
            cx={size / 2}
            cy={size / 2}
            r={r}
            stroke="url(#ring)"
            strokeWidth={stroke}
            fill="none"
            strokeLinecap="round"
            strokeDasharray={`${circ} ${circ}`}
            strokeDashoffset={offset as any}
          />
          {progress > 1 && (
            <AnimatedCircle
              cx={size / 2}
              cy={size / 2}
              r={r}
              stroke={c.danger}
              strokeWidth={stroke}
              fill="none"
              strokeLinecap="round"
              strokeDasharray={`${circ} ${circ}`}
              strokeDashoffset={overOffset as any}
            />
          )}
        </G>
      </Svg>
      {children}
    </View>
  );
}

/** Pasek postępu makroskładnika z animacją szerokości. */
export function MacroBar({ label, value, goal, color, unit = 'g', compact }: { label: string; value: number; goal: number; color: string; unit?: string; compact?: boolean }) {
  const { c } = useTheme();
  const p = goal > 0 ? value / goal : 0;
  const anim = useAnimValue(0);
  useEffect(() => {
    Animated.timing(anim, { toValue: Math.min(1, p), duration: 800, easing: Easing.out(Easing.cubic), useNativeDriver: false }).start();
  }, [p, anim]);
  const width = anim.interpolate({ inputRange: [0, 1], outputRange: ['0%', '100%'] });
  return (
    <View style={{ flex: 1 }}>
      <Row style={{ justifyContent: 'space-between', marginBottom: 6 }} gap={4}>
        <T v="caption" style={{ fontWeight: '600' }}>{label}</T>
        {!compact && <T v="caption" color={p > 1.05 ? c.danger : c.textMuted}>{Math.round(p * 100)}%</T>}
      </Row>
      <View style={{ height: 7, borderRadius: 4, backgroundColor: c.track, overflow: 'hidden' }}>
        <Animated.View style={{ height: 7, borderRadius: 4, width, backgroundColor: p > 1.05 ? c.danger : color }} />
      </View>
      <Text style={{ marginTop: 6, color: c.text, fontWeight: '700', fontSize: 14, fontVariant: ['tabular-nums'] }}>
        {fmt(value)}
        <Text style={{ color: c.textMuted, fontWeight: '500', fontSize: 12 }}> / {fmt(goal)} {unit}</Text>
      </Text>
    </View>
  );
}

/** Kompaktowa linia makro: B / T / W. */
export function MacroLine({ m, size = 'sm' }: { m: Macros; size?: 'sm' | 'md' }) {
  const { c } = useTheme();
  const fs = size === 'md' ? 13 : 12;
  const item = (l: string, v: number, col: string) => (
    <Row gap={4}>
      <View style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: col }} />
      <Text style={{ color: c.textMuted, fontSize: fs, fontVariant: ['tabular-nums'] }}>
        {l} {fmt(v, 1)}
      </Text>
    </Row>
  );
  return (
    <Row gap={10}>
      {item('B', m.protein, c.protein)}
      {item('T', m.fat, c.fat)}
      {item('W', m.carbs, c.carbs)}
    </Row>
  );
}

/** Proporcja energii z makro – pasek dzielony. */
export function SplitBar({ m }: { m: Macros }) {
  const { c } = useTheme();
  const p = m.protein * 4;
  const f = m.fat * 9;
  const cb = m.carbs * 4;
  const t = p + f + cb || 1;
  return (
    <View style={{ flexDirection: 'row', height: 8, borderRadius: 4, overflow: 'hidden', backgroundColor: c.track }}>
      <View style={{ flex: p / t, backgroundColor: c.protein }} />
      <View style={{ flex: f / t, backgroundColor: c.fat }} />
      <View style={{ flex: cb / t, backgroundColor: c.carbs }} />
    </View>
  );
}

/**
 * Wykres słupkowy z linią celu. Kliknięcie słupka pokazuje wartość.
 * values: kcal; goals: cel w danym dniu (może się zmieniać w czasie).
 */
export function BarChart({
  data,
  height = 170,
  onPressBar,
}: {
  data: { label: string; value: number; goal?: number; status?: 'none' | 'under' | 'met' | 'over' }[];
  height?: number;
  onPressBar?: (i: number) => void;
}) {
  const { c } = useTheme();
  const [w, setW] = useState(0);
  const [sel, setSel] = useState<number | null>(null);
  const max = Math.max(1, ...data.map((d) => Math.max(d.value, d.goal ?? 0))) * 1.12;
  const padB = 20;
  const chartH = height - padB;
  const n = data.length || 1;
  const gap = n > 40 ? 1 : n > 14 ? 2 : 6;
  const bw = Math.max(2, (w - gap * (n - 1)) / n);
  const showEvery = n > 40 ? 15 : n > 14 ? 5 : 1;
  const colorFor = (s?: string) => (s === 'met' ? c.success : s === 'over' ? c.danger : s === 'under' ? c.carbs : c.primary);
  const y = (v: number) => chartH - (v / max) * chartH;
  return (
    <View onLayout={(e) => setW(e.nativeEvent.layout.width)}>
      {w > 0 && (
        <Svg width={w} height={height}>
          {[0.25, 0.5, 0.75].map((f) => (
            <Line key={f} x1={0} x2={w} y1={chartH * f} y2={chartH * f} stroke={c.border} strokeWidth={1} strokeDasharray="3 5" />
          ))}
          {data.map((d, i) => {
            const x = i * (bw + gap);
            const h = Math.max(d.value > 0 ? 3 : 0, (d.value / max) * chartH);
            return (
              <G key={i}>
                <Rect
                  x={x}
                  y={chartH - h}
                  width={bw}
                  height={h}
                  rx={Math.min(6, bw / 2)}
                  fill={colorFor(d.status)}
                  opacity={sel == null || sel === i ? 1 : 0.4}
                  onPress={() => {
                    setSel(sel === i ? null : i);
                    onPressBar?.(i);
                  }}
                />
                {d.goal != null && d.goal > 0 && (
                  <Line x1={x - gap / 2} x2={x + bw + gap / 2} y1={y(d.goal)} y2={y(d.goal)} stroke={c.gold} strokeWidth={1.6} />
                )}
                {i % showEvery === 0 && (
                  <SvgText x={x + bw / 2} y={height - 4} fontSize={10} fill={c.textMuted} textAnchor="middle">
                    {d.label}
                  </SvgText>
                )}
              </G>
            );
          })}
        </Svg>
      )}
      {sel != null && data[sel] && (
        <Pressable onPress={() => setSel(null)} style={{ position: 'absolute', top: 0, right: 0, backgroundColor: c.surface2, borderRadius: 10, paddingHorizontal: 10, paddingVertical: 6, borderWidth: 1, borderColor: c.border }}>
          <Text style={{ color: c.text, fontWeight: '700', fontSize: 12 }}>
            {data[sel].label}: {fmt(data[sel].value)} kcal{data[sel].goal ? ` / cel ${fmt(data[sel].goal!)}` : ''}
          </Text>
        </Pressable>
      )}
    </View>
  );
}

export function Legend({ items }: { items: { label: string; color: string; line?: boolean }[] }) {
  const { c } = useTheme();
  return (
    <Row gap={14} style={{ flexWrap: 'wrap', marginTop: 10 }}>
      {items.map((i) => (
        <Row key={i.label} gap={6}>
          <View style={{ width: i.line ? 14 : 8, height: i.line ? 2 : 8, borderRadius: 4, backgroundColor: i.color }} />
          <Text style={{ color: c.textMuted, fontSize: 11.5 }}>{i.label}</Text>
        </Row>
      ))}
    </Row>
  );
}
