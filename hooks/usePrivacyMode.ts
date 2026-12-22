import { useCallback, useEffect, useSyncExternalStore } from 'react';
import * as SecureStore from 'expo-secure-store';

const KEY = 'prefs.hideValues';

let hidden = false;
let loaded = false;
const listeners = new Set<() => void>();

function emit() {
  listeners.forEach((l) => l());
}

async function load() {
  if (loaded) return;
  loaded = true;
  try {
    hidden = (await SecureStore.getItemAsync(KEY)) === '1';
    emit();
  } catch {
  }
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** Shared and persisted "hide values" preference across investment screens. */
export function usePrivacyMode() {
  const value = useSyncExternalStore(
    subscribe,
    () => hidden,
    () => hidden
  );

  useEffect(() => {
    void load();
  }, []);

  const toggle = useCallback(() => {
    hidden = !hidden;
    emit();
    SecureStore.setItemAsync(KEY, hidden ? '1' : '0').catch(() => {});
  }, []);

  return { hidden: value, toggle };
}
