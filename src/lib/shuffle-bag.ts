import { shuffle } from "./seeded-rng";

const STORAGE_KEY = "duel_tiu_shuffle_bag_v1";

interface ShuffleBagStore {
  v: 1;
  bags: Record<string, string[]>;
  lastDrawn: Record<string, string[]>;
}

function getSafeStorage(): Storage | null {
  if (typeof window === "undefined") return null;
  try {
    return window.localStorage ?? null;
  } catch {
    return null;
  }
}

function readStore(): ShuffleBagStore {
  const storage = getSafeStorage();
  if (!storage) return { v: 1, bags: {}, lastDrawn: {} };
  try {
    const raw = storage.getItem(STORAGE_KEY);
    if (!raw) return { v: 1, bags: {}, lastDrawn: {} };
    const parsed = JSON.parse(raw) as Partial<ShuffleBagStore>;
    if (parsed && parsed.v === 1 && typeof parsed.bags === "object" && parsed.bags) {
      return {
        v: 1,
        bags: parsed.bags,
        lastDrawn:
          parsed.lastDrawn && typeof parsed.lastDrawn === "object"
            ? parsed.lastDrawn
            : {},
      };
    }
  } catch {
    // ignore corrupt storage
  }
  return { v: 1, bags: {}, lastDrawn: {} };
}

function writeStore(store: ShuffleBagStore): void {
  const storage = getSafeStorage();
  if (!storage) return;
  try {
    storage.setItem(STORAGE_KEY, JSON.stringify(store));
  } catch {
    // ignore quota / privacy errors
  }
}

function uniqueOrdered(ids: readonly string[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const id of ids) {
    if (!seen.has(id)) {
      seen.add(id);
      out.push(id);
    }
  }
  return out;
}

/**
 * Mengocok ulang seluruh ID dengan anti-tabrakan batas dek:
 * ID yang baru saja muncul di akhir batch sebelumnya didorong menjauh dari
 * posisi awal dek baru agar tidak langsung keluar berturut-turut.
 */
function createFreshBag(
  allIds: readonly string[],
  avoidFront: readonly string[]
): string[] {
  const fresh = shuffle(allIds);
  if (fresh.length <= 2 || avoidFront.length === 0) return fresh;

  const avoidSet = new Set(avoidFront);
  const frontLimit = Math.min(2, Math.floor(fresh.length / 2));

  for (let i = 0; i < frontLimit; i++) {
    if (!avoidSet.has(fresh[i])) continue;
    // Cari kandidat swap di paruh belakang yang tidak ada di avoidSet
    for (let j = fresh.length - 1; j >= frontLimit; j--) {
      if (!avoidSet.has(fresh[j])) {
        const tmp = fresh[i];
        fresh[i] = fresh[j];
        fresh[j] = tmp;
        break;
      }
    }
  }

  return fresh;
}

/**
 * Mengambil `count` ID dari Shuffle Bag.
 * - `persist: true` (unseeded / Solo vs Bot): sisa dek disimpan di localStorage
 *   agar game berikutnya melanjutkan template yang belum keluar.
 * - `persist: false` (seeded / Online & Lawan Teman): tidak menyentuh localStorage
 *   dan 100% deterministik terhadap seed PRNG yang sedang aktif.
 */
export function drawFromShuffleBag(
  bagKey: string,
  allIds: readonly string[],
  count: number,
  options?: { persist?: boolean }
): string[] {
  const pool = uniqueOrdered(allIds);
  if (pool.length === 0 || count <= 0) return [];

  const persist = options?.persist === true;
  const poolSet = new Set(pool);

  let store: ShuffleBagStore | null = null;
  let bag: string[] = [];
  let lastDrawn: string[] = [];

  if (persist) {
    store = readStore();
    const savedBag = Array.isArray(store.bags[bagKey]) ? store.bags[bagKey] : [];
    const seenBag = new Set<string>();
    bag = savedBag.filter((id) => {
      if (!poolSet.has(id) || seenBag.has(id)) return false;
      seenBag.add(id);
      return true;
    });
    const savedLast = Array.isArray(store.lastDrawn[bagKey])
      ? store.lastDrawn[bagKey]
      : [];
    lastDrawn = savedLast.filter((id) => poolSet.has(id)).slice(-2);
  } else {
    bag = createFreshBag(pool, []);
  }

  const drawnInBatch: string[] = [];
  const drawnSet = new Set<string>();

  for (let i = 0; i < count; i++) {
    if (bag.length === 0) {
      const avoid = [...lastDrawn, ...drawnInBatch].slice(-2);
      bag = createFreshBag(pool, avoid);
    }

    let pickIdx = 0;
    // Di dalam 1 batch (mis. 1 game 5 soal), prioritaskan ID yang belum terpakai
    // selama jumlah unik masih mencukupi agar tidak ada template kembar dalam 1 game.
    if (drawnSet.size < pool.length) {
      const freshIdx = bag.findIndex((id) => !drawnSet.has(id));
      if (freshIdx !== -1) {
        pickIdx = freshIdx;
      } else {
        // Semua sisa dek sudah pernah muncul di batch ini — refill dengan sisa belum terpakai dulu
        const avoid = [...lastDrawn, ...drawnInBatch].slice(-2);
        bag = createFreshBag(pool, avoid);
        const refillFreshIdx = bag.findIndex((id) => !drawnSet.has(id));
        pickIdx = refillFreshIdx !== -1 ? refillFreshIdx : 0;
      }
    }

    const [picked] = bag.splice(pickIdx, 1);
    drawnInBatch.push(picked);
    drawnSet.add(picked);
  }

  if (persist && store) {
    store.bags[bagKey] = bag;
    store.lastDrawn[bagKey] = drawnInBatch.slice(-2);
    writeStore(store);
  }

  return drawnInBatch;
}

export function resetShuffleBags(): void {
  const storage = getSafeStorage();
  if (!storage) return;
  try {
    storage.removeItem(STORAGE_KEY);
  } catch {
    // ignore
  }
}
