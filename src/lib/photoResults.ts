// A photo already worked out is not sent again: the answer is kept on the phone under a fingerprint of the picture and its
// description. Storage is passed in, so this is pure and tested in scripts/test-orchestrator.ts.
import type { MealResult } from './mealAi';

type Store = { getItem: (k: string) => Promise<string | null>; setItem: (k: string, v: string) => Promise<unknown> };
type Entry = { key: string; at: number; result: MealResult };

const KEY = 'kabe.photoResults.v1';
export const KEEP = 20;
export const KEEP_MS = 7 * 24 * 3600 * 1000;

/** FNV-1a over the picture's text and the note, plus the length: enough to tell two pictures apart. */
export function photoKey(base64: string, note: string): string {
  const text = `${base64}|${note.trim().toLowerCase()}`;
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 0x01000193);
  return `${(h >>> 0).toString(36)}-${text.length}`;
}

async function load(store: Store, now: number): Promise<Entry[]> {
  try {
    const list = JSON.parse((await store.getItem(KEY)) ?? '[]');
    return Array.isArray(list) ? list.filter((e: Entry) => e?.result?.items?.length && now - e.at < KEEP_MS) : [];
  } catch {
    return [];
  }
}

export async function getPhotoResult(store: Store, key: string, now = Date.now()): Promise<MealResult | null> {
  return (await load(store, now)).find((e) => e.key === key)?.result ?? null;
}

export async function putPhotoResult(store: Store, key: string, result: MealResult, now = Date.now()): Promise<void> {
  if (!result.items.length) return;
  const rest = (await load(store, now)).filter((e) => e.key !== key);
  try {
    await store.setItem(KEY, JSON.stringify([{ key, at: now, result }, ...rest].slice(0, KEEP)));
  } catch {
    /* storage full: the photo is simply asked again next time */
  }
}
