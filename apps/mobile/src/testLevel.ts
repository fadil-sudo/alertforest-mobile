// Store mode uji global AlertForest.
// Tombol di Beranda mengatur level simulasi; semua layar membaca nilai
// yang sama. Store ini hanya mengubah tampilan/fase simulasi, tidak
// mengubah data asli, skor, jarak, atau hasil layanan mana pun.
import { useSyncExternalStore } from 'react';

export type TestLevel = null | 'siaga' | 'bahaya';

export const TEST_LEVEL_LABEL: Record<Exclude<TestLevel, null>, string> = {
  siaga: 'MODE UJI SIAGA — bukan peringatan asli',
  bahaya: 'MODE UJI BAHAYA — bukan peringatan asli',
};

let current: TestLevel = null;
const listeners = new Set<() => void>();

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}

function getSnapshot(): TestLevel { return current; }

export function getTestLevel(): TestLevel { return current; }

export function setTestLevel(level: TestLevel) {
  if (current === level) return;
  current = level;
  listeners.forEach((listener) => listener());
}

export function useTestLevel(): TestLevel {
  return useSyncExternalStore(subscribe, getSnapshot, getSnapshot);
}
