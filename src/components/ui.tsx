import React, { useEffect, useState } from 'react';
import {
  Animated,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleProp,
  StyleSheet,
  Text,
  TextInput,
  TextInputProps,
  TextStyle,
  View,
  ViewStyle,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Feather } from '@expo/vector-icons';
import { fonts, radius, useTheme } from '../theme/theme';
import { fmt, parseNum, toInput } from '../utils/format';
import { useAnimValue } from '../utils/anim';

export type IconName = React.ComponentProps<typeof Feather>['name'];

// ---------- Typografia ----------
export function T({
  children,
  v = 'body',
  color,
  style,
  numberOfLines,
}: {
  children: React.ReactNode;
  v?: 'display' | 'h1' | 'h2' | 'h3' | 'body' | 'small' | 'caption' | 'label' | 'num';
  color?: string;
  style?: StyleProp<TextStyle>;
  numberOfLines?: number;
}) {
  const { c } = useTheme();
  const base: Record<string, TextStyle> = {
    display: { fontFamily: fonts.serif, fontSize: 30, color: c.text, letterSpacing: 0.3 },
    h1: { fontFamily: fonts.serif, fontSize: 26, color: c.text, letterSpacing: 0.2 },
    h2: { fontSize: 18, fontWeight: '700', color: c.text, letterSpacing: 0.1 },
    h3: { fontSize: 15.5, fontWeight: '600', color: c.text },
    body: { fontSize: 15, color: c.text },
    small: { fontSize: 13, color: c.textMuted },
    caption: { fontSize: 11.5, color: c.textMuted },
    label: { fontSize: 11, fontWeight: '700', color: c.textMuted, letterSpacing: 1.4, textTransform: 'uppercase' },
    num: { fontSize: 15, fontWeight: '700', color: c.text, fontVariant: ['tabular-nums'] },
  };
  return (
    <Text numberOfLines={numberOfLines} style={[base[v], color ? { color } : null, style]}>
      {children}
    </Text>
  );
}

// ---------- Kontenery ----------
export function Screen({
  children,
  scroll = true,
  padded = true,
  bottomInset = true,
  contentStyle,
  refreshControl,
}: {
  children: React.ReactNode;
  scroll?: boolean;
  padded?: boolean;
  bottomInset?: boolean;
  contentStyle?: StyleProp<ViewStyle>;
  refreshControl?: React.ReactElement<any>;
}) {
  const { c } = useTheme();
  const insets = useSafeAreaInsets();
  const pad: ViewStyle = { paddingHorizontal: padded ? 18 : 0, paddingTop: 8, paddingBottom: bottomInset ? insets.bottom + 110 : 24 };
  if (!scroll) return <View style={[{ flex: 1, backgroundColor: c.bg }, pad, contentStyle]}>{children}</View>;
  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: c.bg }}
      contentContainerStyle={[pad, contentStyle]}
      keyboardShouldPersistTaps="handled"
      showsVerticalScrollIndicator={false}
      refreshControl={refreshControl}
    >
      {children}
    </ScrollView>
  );
}

export function Card({ children, style, onPress, padded = true }: { children: React.ReactNode; style?: StyleProp<ViewStyle>; onPress?: () => void; padded?: boolean }) {
  const { c } = useTheme();
  const s: ViewStyle = {
    backgroundColor: c.surface,
    borderRadius: radius.lg,
    padding: padded ? 16 : 0,
    borderWidth: c.dark ? 1 : 0,
    borderColor: c.border,
    shadowColor: '#0B1A13',
    shadowOpacity: c.dark ? 0 : 0.06,
    shadowRadius: 14,
    shadowOffset: { width: 0, height: 4 },
    elevation: c.dark ? 0 : 1,
  };
  if (onPress) return <PressScale onPress={onPress} style={[s, style]}>{children}</PressScale>;
  return <View style={[s, style]}>{children}</View>;
}

/** Pressable z delikatną animacją skali – „premium” odczucie dotyku. */
export function PressScale({
  children,
  onPress,
  onLongPress,
  style,
  disabled,
  hitSlop,
}: {
  children: React.ReactNode;
  onPress?: () => void;
  onLongPress?: () => void;
  style?: StyleProp<ViewStyle>;
  disabled?: boolean;
  hitSlop?: number;
}) {
  const scale = useAnimValue(1);
  const to = (v: number) => Animated.spring(scale, { toValue: v, useNativeDriver: Platform.OS !== 'web', speed: 40, bounciness: 4 }).start();
  // Styl układu (flex, marginesy, szerokość) musi trafić do zewnętrznego Pressable
  const { flex, flexGrow, flexShrink, alignSelf, width, margin, marginTop, marginBottom, marginLeft, marginRight, marginHorizontal, marginVertical, ...inner } =
    (StyleSheet.flatten(style) ?? {}) as ViewStyle;
  const outer: ViewStyle = { flex, flexGrow, flexShrink, alignSelf, width, margin, marginTop, marginBottom, marginLeft, marginRight, marginHorizontal, marginVertical };
  return (
    <Pressable
      onPress={onPress}
      onLongPress={onLongPress}
      disabled={disabled}
      hitSlop={hitSlop}
      onPressIn={() => to(0.97)}
      onPressOut={() => to(1)}
      style={outer}
    >
      <Animated.View style={[inner, flex != null || alignSelf === 'stretch' ? { flexGrow: 1 } : null, { transform: [{ scale }], opacity: disabled ? 0.45 : 1 }]}>{children}</Animated.View>
    </Pressable>
  );
}

export function Row({ children, style, gap = 10 }: { children: React.ReactNode; style?: StyleProp<ViewStyle>; gap?: number }) {
  return <View style={[{ flexDirection: 'row', alignItems: 'center', gap }, style]}>{children}</View>;
}

export function Spacer({ h = 12 }: { h?: number }) {
  return <View style={{ height: h }} />;
}

export function Divider({ style }: { style?: StyleProp<ViewStyle> }) {
  const { c } = useTheme();
  return <View style={[{ height: 1, backgroundColor: c.border, marginVertical: 10 }, style]} />;
}

export function SectionTitle({ children, action, onAction }: { children: React.ReactNode; action?: string; onAction?: () => void }) {
  const { c } = useTheme();
  return (
    <Row style={{ justifyContent: 'space-between', marginTop: 22, marginBottom: 10 }}>
      <T v="label">{children}</T>
      {action && (
        <Pressable onPress={onAction} hitSlop={10}>
          <Text style={{ color: c.gold, fontWeight: '600', fontSize: 13 }}>{action}</Text>
        </Pressable>
      )}
    </Row>
  );
}

// ---------- Przyciski ----------
export function Button({
  title,
  onPress,
  icon,
  variant = 'primary',
  size = 'md',
  style,
  disabled,
  full,
}: {
  title: string;
  onPress?: () => void;
  icon?: IconName;
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger' | 'gold';
  size?: 'sm' | 'md' | 'lg';
  style?: StyleProp<ViewStyle>;
  disabled?: boolean;
  full?: boolean;
}) {
  const { c } = useTheme();
  const v = {
    primary: { bg: c.primary, fg: c.onPrimary, border: c.primary },
    secondary: { bg: c.surface2, fg: c.text, border: c.border },
    ghost: { bg: 'transparent', fg: c.text, border: c.border },
    danger: { bg: c.dangerSoft, fg: c.danger, border: 'transparent' },
    gold: { bg: c.gold, fg: '#14110A', border: c.gold },
  }[variant];
  const h = size === 'lg' ? 54 : size === 'sm' ? 36 : 46;
  return (
    <PressScale
      onPress={onPress}
      disabled={disabled}
      style={[
        {
          height: h,
          borderRadius: radius.pill,
          backgroundColor: v.bg,
          borderWidth: variant === 'ghost' || variant === 'secondary' ? 1 : 0,
          borderColor: v.border,
          paddingHorizontal: size === 'sm' ? 14 : 20,
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'center',
          gap: 8,
          alignSelf: full ? 'stretch' : 'auto',
        },
        style,
      ]}
    >
      {icon && <Feather name={icon} size={size === 'sm' ? 15 : 18} color={v.fg} />}
      <Text style={{ color: v.fg, fontWeight: '700', fontSize: size === 'sm' ? 13 : 15, letterSpacing: 0.2 }}>{title}</Text>
    </PressScale>
  );
}

export function IconButton({
  icon,
  onPress,
  color,
  bg,
  size = 40,
  style,
  accessibilityLabel,
}: {
  icon: IconName;
  onPress?: () => void;
  color?: string;
  bg?: string;
  size?: number;
  style?: StyleProp<ViewStyle>;
  accessibilityLabel?: string;
}) {
  const { c } = useTheme();
  return (
    <PressScale
      onPress={onPress}
      hitSlop={6}
      style={[{ width: size, height: size, borderRadius: size / 2, backgroundColor: bg ?? c.surface2, alignItems: 'center', justifyContent: 'center' }, style]}
    >
      <Feather name={icon} size={size * 0.46} color={color ?? c.text} accessibilityLabel={accessibilityLabel} />
    </PressScale>
  );
}

export function Chip({ label, active, onPress, icon }: { label: string; active?: boolean; onPress?: () => void; icon?: IconName }) {
  const { c } = useTheme();
  return (
    <PressScale
      onPress={onPress}
      style={{
        paddingHorizontal: 14,
        height: 34,
        borderRadius: radius.pill,
        backgroundColor: active ? c.primary : c.surface,
        borderWidth: 1,
        borderColor: active ? c.primary : c.border,
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
      }}
    >
      {icon && <Feather name={icon} size={13} color={active ? c.onPrimary : c.textMuted} />}
      <Text style={{ color: active ? c.onPrimary : c.text, fontWeight: '600', fontSize: 13 }}>{label}</Text>
    </PressScale>
  );
}

export function ChipRow({ children }: { children: React.ReactNode }) {
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingVertical: 2 }} keyboardShouldPersistTaps="handled">
      {children}
    </ScrollView>
  );
}

export function Segmented<K extends string>({ value, options, onChange }: { value: K; options: { key: K; label: string }[]; onChange: (k: K) => void }) {
  const { c } = useTheme();
  return (
    <View style={{ flexDirection: 'row', backgroundColor: c.surface2, borderRadius: radius.pill, padding: 4, borderWidth: c.dark ? 1 : 0, borderColor: c.border }}>
      {options.map((o) => {
        const active = o.key === value;
        return (
          <Pressable
            key={o.key}
            onPress={() => onChange(o.key)}
            style={{ flex: 1, height: 36, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center', backgroundColor: active ? c.surface : 'transparent' }}
          >
            <Text style={{ fontWeight: '700', fontSize: 13.5, color: active ? c.text : c.textMuted }}>{o.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

// ---------- Pola ----------
export function Field({ label, style, suffix, ...props }: TextInputProps & { label?: string; suffix?: string }) {
  const { c } = useTheme();
  const [focus, setFocus] = useState(false);
  return (
    <View style={[{ marginBottom: 12 }, style as any]}>
      {label && <T v="label" style={{ marginBottom: 6 }}>{label}</T>}
      <View
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          backgroundColor: c.surface2,
          borderRadius: radius.md,
          borderWidth: 1,
          borderColor: focus ? c.primary : c.border,
          paddingHorizontal: 14,
        }}
      >
        <TextInput
          placeholderTextColor={c.textFaint}
          {...props}
          onFocus={(e) => {
            setFocus(true);
            props.onFocus?.(e);
          }}
          onBlur={(e) => {
            setFocus(false);
            props.onBlur?.(e);
          }}
          style={{ flex: 1, minHeight: props.multiline ? 90 : 48, color: c.text, fontSize: 15.5, paddingVertical: 12, textAlignVertical: props.multiline ? 'top' : 'center' }}
        />
        {suffix && <Text style={{ color: c.textMuted, fontWeight: '600', marginLeft: 6 }}>{suffix}</Text>}
      </View>
    </View>
  );
}

/** Pole liczbowe – trzyma tekst lokalnie (pozwala wpisać „12,”), oddaje liczbę. */
export function NumField({
  label,
  value,
  onChange,
  suffix,
  decimals = 2,
  style,
  autoFocus,
  placeholder,
}: {
  label?: string;
  value: number | null;
  onChange: (n: number | null) => void;
  suffix?: string;
  decimals?: number;
  style?: StyleProp<ViewStyle>;
  autoFocus?: boolean;
  placeholder?: string;
}) {
  const [text, setText] = useState(toInput(value, decimals));
  const [last, setLast] = useState(value);
  // wartość zmieniona z zewnątrz → zaktualizuj tekst (bez nadpisywania np. „12,”)
  if (value !== last) {
    setLast(value);
    if (parseNum(text) !== value) setText(toInput(value, decimals));
  }
  return (
    <Field
      label={label}
      value={text}
      suffix={suffix}
      autoFocus={autoFocus}
      placeholder={placeholder ?? '0'}
      keyboardType="decimal-pad"
      selectTextOnFocus
      style={style as any}
      onChangeText={(t) => {
        setText(t);
        const n = parseNum(t);
        setLast(n);
        onChange(n);
      }}
    />
  );
}

export function SearchBar({ value, onChange, placeholder, autoFocus, right }: { value: string; onChange: (s: string) => void; placeholder?: string; autoFocus?: boolean; right?: React.ReactNode }) {
  const { c } = useTheme();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: c.surface, borderRadius: radius.pill, borderWidth: 1, borderColor: c.border, paddingLeft: 14, paddingRight: 6, height: 46 }}>
      <Feather name="search" size={17} color={c.textMuted} />
      <TextInput
        value={value}
        onChangeText={onChange}
        placeholder={placeholder ?? 'Szukaj…'}
        placeholderTextColor={c.textFaint}
        autoFocus={autoFocus}
        returnKeyType="search"
        style={{ flex: 1, color: c.text, fontSize: 15, marginLeft: 10, height: 44 }}
      />
      {value.length > 0 && (
        <Pressable onPress={() => onChange('')} hitSlop={10} style={{ padding: 6 }}>
          <Feather name="x-circle" size={16} color={c.textMuted} />
        </Pressable>
      )}
      {right}
    </View>
  );
}

/** Stepper z wartością – np. porcje. */
export function Stepper({ value, onChange, step = 0.5, min = 0.25, suffix }: { value: number; onChange: (n: number) => void; step?: number; min?: number; suffix?: string }) {
  const { c } = useTheme();
  return (
    <Row gap={14}>
      <IconButton icon="minus" onPress={() => onChange(Math.max(min, Math.round((value - step) * 100) / 100))} />
      <Text style={{ minWidth: 64, textAlign: 'center', color: c.text, fontSize: 22, fontWeight: '700', fontVariant: ['tabular-nums'] }}>
        {fmt(value, 2)}
        {suffix ? <Text style={{ fontSize: 14, color: c.textMuted }}> {suffix}</Text> : null}
      </Text>
      <IconButton icon="plus" onPress={() => onChange(Math.round((value + step) * 100) / 100)} />
    </Row>
  );
}

export function EmptyState({ icon, title, text, action, onAction }: { icon: IconName; title: string; text?: string; action?: string; onAction?: () => void }) {
  const { c } = useTheme();
  return (
    <View style={{ alignItems: 'center', paddingVertical: 36, paddingHorizontal: 24 }}>
      <View style={{ width: 64, height: 64, borderRadius: 32, backgroundColor: c.goldSoft, alignItems: 'center', justifyContent: 'center', marginBottom: 14 }}>
        <Feather name={icon} size={26} color={c.gold} />
      </View>
      <T v="h2" style={{ textAlign: 'center' }}>{title}</T>
      {text && <T v="small" style={{ textAlign: 'center', marginTop: 6, lineHeight: 19 }}>{text}</T>}
      {action && <Button title={action} onPress={onAction} style={{ marginTop: 18 }} icon="plus" />}
    </View>
  );
}

export function Badge({ label, color, bg }: { label: string; color?: string; bg?: string }) {
  const { c } = useTheme();
  return (
    <View style={{ paddingHorizontal: 8, paddingVertical: 3, borderRadius: radius.pill, backgroundColor: bg ?? c.goldSoft }}>
      <Text style={{ fontSize: 11, fontWeight: '700', color: color ?? c.gold }}>{label}</Text>
    </View>
  );
}

// ---------- Arkusz (bottom sheet) ----------
export function Sheet({
  visible,
  onClose,
  title,
  children,
  footer,
  scroll = true,
}: {
  visible: boolean;
  onClose: () => void;
  title?: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
  scroll?: boolean;
}) {
  const { c } = useTheme();
  const insets = useSafeAreaInsets();
  const anim = useAnimValue(0);
  const [mounted, setMounted] = useState(visible);
  if (visible && !mounted) setMounted(true);
  useEffect(() => {
    if (visible) {
      Animated.spring(anim, { toValue: 1, useNativeDriver: Platform.OS !== 'web', speed: 16, bounciness: 2 }).start();
    } else {
      Animated.timing(anim, { toValue: 0, duration: 180, useNativeDriver: Platform.OS !== 'web' }).start(() => setMounted(false));
    }
  }, [visible, anim]);
  if (!mounted) return null;
  const Body = scroll ? ScrollView : View;
  return (
    <Modal transparent visible animationType="none" onRequestClose={onClose} statusBarTranslucent>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1, justifyContent: 'flex-end' }}>
        <Animated.View style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: c.overlay, opacity: anim }}>
          <Pressable style={{ flex: 1 }} onPress={onClose} />
        </Animated.View>
        <Animated.View
          style={{
            backgroundColor: c.surface,
            borderTopLeftRadius: radius.xl,
            borderTopRightRadius: radius.xl,
            maxHeight: '90%',
            paddingBottom: insets.bottom + 12,
            borderWidth: c.dark ? 1 : 0,
            borderColor: c.border,
            transform: [{ translateY: anim.interpolate({ inputRange: [0, 1], outputRange: [500, 0] }) }],
          }}
        >
          <View style={{ alignItems: 'center', paddingTop: 10 }}>
            <View style={{ width: 40, height: 4, borderRadius: 2, backgroundColor: c.surface3 }} />
          </View>
          {title && (
            <Row style={{ justifyContent: 'space-between', paddingHorizontal: 20, paddingTop: 12, paddingBottom: 4 }}>
              <T v="h2" style={{ flex: 1 }}>{title}</T>
              <IconButton icon="x" size={34} onPress={onClose} />
            </Row>
          )}
          <Body {...(scroll ? { keyboardShouldPersistTaps: 'handled' as const, contentContainerStyle: { padding: 20, paddingTop: 12 } } : { style: { padding: 20, paddingTop: 12 } })}>
            {children}
          </Body>
          {footer && <View style={{ paddingHorizontal: 20, paddingTop: 4 }}>{footer}</View>}
        </Animated.View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

/** Lista akcji w arkuszu (menu kontekstowe). */
export type Action = { label: string; icon: IconName; onPress: () => void; danger?: boolean; hint?: string };
export function ActionSheet({ visible, onClose, title, actions }: { visible: boolean; onClose: () => void; title?: string; actions: Action[] }) {
  const { c } = useTheme();
  return (
    <Sheet visible={visible} onClose={onClose} title={title}>
      {actions.map((a) => (
        <Pressable
          key={a.label}
          onPress={() => {
            onClose();
            setTimeout(a.onPress, 220);
          }}
          style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 14, paddingVertical: 13, paddingHorizontal: 4, opacity: pressed ? 0.6 : 1 })}
        >
          <View style={{ width: 38, height: 38, borderRadius: 19, backgroundColor: a.danger ? c.dangerSoft : c.surface2, alignItems: 'center', justifyContent: 'center' }}>
            <Feather name={a.icon} size={17} color={a.danger ? c.danger : c.text} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={{ color: a.danger ? c.danger : c.text, fontSize: 15.5, fontWeight: '600' }}>{a.label}</Text>
            {a.hint && <T v="caption">{a.hint}</T>}
          </View>
        </Pressable>
      ))}
    </Sheet>
  );
}

export function Header({ title, subtitle, right, left }: { title: string; subtitle?: string; right?: React.ReactNode; left?: React.ReactNode }) {
  const insets = useSafeAreaInsets();
  const { c } = useTheme();
  return (
    <View style={{ paddingTop: insets.top + 10, paddingHorizontal: 18, paddingBottom: 10, backgroundColor: c.bg }}>
      <Row style={{ justifyContent: 'space-between' }}>
        {left}
        <View style={{ flex: 1 }}>
          {subtitle && <T v="label" color={c.gold}>{subtitle}</T>}
          <T v="h1" numberOfLines={1}>{title}</T>
        </View>
        {right && <Row gap={8}>{right}</Row>}
      </Row>
    </View>
  );
}
