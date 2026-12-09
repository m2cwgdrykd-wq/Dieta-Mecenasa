import React from 'react';
import { Text, View } from 'react-native';
import Svg, { Circle, Defs, G, Line, LinearGradient, Path, RadialGradient, Stop } from 'react-native-svg';
import { fonts, useTheme } from '../theme/theme';

/**
 * Znak DIETA MECENASA: pieczęć z liściem (dieta), którego łodyga tworzy
 * belkę wagi (mecenas – prawo, równowaga, kontrola). Złoto na głębokiej zieleni.
 */
export function LogoMark({ size = 64, background = true }: { size?: number; background?: boolean }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 100 100">
      <Defs>
        <RadialGradient id="bg" cx="50%" cy="35%" r="75%">
          <Stop offset="0" stopColor="#1F5C45" />
          <Stop offset="1" stopColor="#0B261C" />
        </RadialGradient>
        <LinearGradient id="gold" x1="0" y1="0" x2="1" y2="1">
          <Stop offset="0" stopColor="#EED9A4" />
          <Stop offset="0.5" stopColor="#C9A55C" />
          <Stop offset="1" stopColor="#9C7A35" />
        </LinearGradient>
      </Defs>
      {background && <Circle cx="50" cy="50" r="50" fill="url(#bg)" />}
      <Circle cx="50" cy="50" r="44" stroke="url(#gold)" strokeWidth="1.6" fill="none" />
      <Circle cx="50" cy="50" r="40.5" stroke="url(#gold)" strokeWidth="0.6" fill="none" opacity={0.6} />
      <G>
        {/* liść */}
        <Path d="M50 17 C67 28 68 50 50 63 C32 50 33 28 50 17 Z" fill="url(#gold)" />
        <Path d="M50 23 L50 62" stroke="#123A2B" strokeWidth="1.6" strokeLinecap="round" />
        <Path d="M50 34 L58 29 M50 42 L60 36 M50 50 L58 45 M50 34 L42 29 M50 42 L40 36 M50 50 L42 45" stroke="#123A2B" strokeWidth="1.1" strokeLinecap="round" />
        {/* łodyga i belka wagi */}
        <Line x1="50" y1="62" x2="50" y2="80" stroke="url(#gold)" strokeWidth="2.6" strokeLinecap="round" />
        <Line x1="25" y1="66" x2="75" y2="66" stroke="url(#gold)" strokeWidth="2.4" strokeLinecap="round" />
        <Circle cx="50" cy="66" r="2.6" fill="url(#gold)" />
        {/* szale */}
        <Path d="M27 66 L21 77 M27 66 L33 77" stroke="url(#gold)" strokeWidth="1" />
        <Path d="M73 66 L67 77 M73 66 L79 77" stroke="url(#gold)" strokeWidth="1" />
        <Path d="M19.5 77 Q27 84.5 34.5 77 Z" fill="url(#gold)" />
        <Path d="M65.5 77 Q73 84.5 80.5 77 Z" fill="url(#gold)" />
        <Path d="M42 81 L58 81" stroke="url(#gold)" strokeWidth="2.6" strokeLinecap="round" />
      </G>
    </Svg>
  );
}

export function Wordmark({ size = 'md', color }: { size?: 'sm' | 'md' | 'lg'; color?: string }) {
  const { c } = useTheme();
  const s = size === 'lg' ? 1.5 : size === 'sm' ? 0.8 : 1;
  return (
    <View>
      <Text style={{ fontFamily: fonts.sans, fontSize: 10 * s, letterSpacing: 5 * s, color: color ?? c.textMuted, fontWeight: '600' }}>
        DIETA
      </Text>
      <Text style={{ fontFamily: fonts.serif, fontSize: 20 * s, letterSpacing: 2.5 * s, color: c.gold, marginTop: -1 }}>MECENASA</Text>
    </View>
  );
}

export function Logo({ size = 44, wordmark = true }: { size?: number; wordmark?: boolean }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
      <LogoMark size={size} />
      {wordmark && <Wordmark size={size > 60 ? 'lg' : 'md'} />}
    </View>
  );
}
