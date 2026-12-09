import React, { createContext, useCallback, useContext, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Alert } from '../utils/alert';
import { useFocusEffect } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import * as Haptics from 'expo-haptics';
import type { Db } from '../db/types';

/**
 * Globalny licznik wersji danych. Każda zmiana (mutate) podbija wersję, a każdy
 * ekran korzystający z useData automatycznie przeładowuje dane – dzięki temu
 * dziennik, plan, lista zakupów i statystyki są zawsze spójne.
 */
const VersionCtx = createContext<{ version: number; bump: () => void }>({ version: 0, bump: () => {} });

export function DataProvider({ children }: { children: React.ReactNode }) {
  const [version, setVersion] = useState(0);
  const bump = useCallback(() => setVersion((v) => v + 1), []);
  return <VersionCtx.Provider value={{ version, bump }}>{children}</VersionCtx.Provider>;
}

export function useDb(): Db {
  return useSQLiteContext() as unknown as Db;
}

export function useData<T>(loader: (db: Db) => Promise<T>, deps: unknown[] = []): { data: T | undefined; loading: boolean; reload: () => void } {
  const db = useDb();
  const { version } = useContext(VersionCtx);
  const [data, setData] = useState<T>();
  const [loading, setLoading] = useState(true);
  const seq = useRef(0);
  const loaderRef = useRef(loader);
  useLayoutEffect(() => {
    loaderRef.current = loader;
  });
  const depsKey = JSON.stringify(deps);

  const load = useCallback(() => {
    const my = ++seq.current;
    loaderRef
      .current(db)
      .then((d) => {
        if (my === seq.current) {
          setData(d);
          setLoading(false);
        }
      })
      .catch((e) => {
        console.warn(e);
        if (my === seq.current) setLoading(false);
      });
    // depsKey celowo zastępuje listę zależności przekazaną przez wywołującego
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [db, version, depsKey]);

  useEffect(load, [load]);
  // odśwież po powrocie na ekran (np. po edycji w innym widoku)
  const first = useRef(true);
  useFocusEffect(
    useCallback(() => {
      if (first.current) {
        first.current = false;
        return;
      }
      load();
    }, [load]),
  );
  return { data, loading, reload: load };
}

/** Wykonuje zmianę w bazie, odświeża wszystkie ekrany i obsługuje błędy. */
export function useMutate() {
  const db = useDb();
  const { bump } = useContext(VersionCtx);
  return useCallback(
    async <R,>(fn: (db: Db) => Promise<R>, opts: { haptic?: boolean } = {}): Promise<R | undefined> => {
      try {
        const r = await fn(db);
        bump();
        if (opts.haptic !== false) Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
        return r;
      } catch (e: any) {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error).catch(() => {});
        Alert.alert('Nie udało się', e?.message ?? String(e));
        return undefined;
      }
    },
    [db, bump],
  );
}

export function useBump() {
  return useContext(VersionCtx).bump;
}
