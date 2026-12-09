import { useState } from 'react';
import { Animated } from 'react-native';

/** Stabilna wartość animacji (działa na iOS, Androidzie i w wersji web). */
export function useAnimValue(initial: number): Animated.Value {
  const [v] = useState(() => new Animated.Value(initial));
  return v;
}
