import type { TripData, UserEdits } from '../types';

const UNLOCKED_KEY = 'pr2026_unlocked_v1';
const EDITS_KEY = 'pr2026_edits_v1';
const ROUTES_KEY = 'pr2026_routes_v1';

interface StoredSession {
  passphrase: string;
  tripData: TripData;
  unlockedAt: string;
}

export function createEmptyEdits(): UserEdits {
  return {
    version: 1,
    updatedAt: new Date().toISOString(),
    bookings: {},
    budget: {
      overrides: {},
      customItems: [],
    },
    packing: {
      checkedIds: [],
      removedIds: [],
      customItems: [],
    },
  };
}

export function loadStoredSession(): StoredSession | null {
  try {
    const raw = localStorage.getItem(UNLOCKED_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as StoredSession;
    if (!parsed?.tripData?.days || !parsed?.passphrase) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function saveStoredSession(passphrase: string, tripData: TripData): void {
  try {
    const session: StoredSession = {
      passphrase,
      tripData,
      unlockedAt: new Date().toISOString(),
    };
    localStorage.setItem(UNLOCKED_KEY, JSON.stringify(session));
  } catch {
    // Ignore storage quota errors
  }
}

export function clearStoredSession(): void {
  try {
    localStorage.removeItem(UNLOCKED_KEY);
  } catch {
    // Ignore
  }
}

export function loadUserEdits(): UserEdits {
  try {
    const raw = localStorage.getItem(EDITS_KEY);
    if (!raw) return createEmptyEdits();
    const parsed = JSON.parse(raw) as Partial<UserEdits>;
    return {
      version: parsed.version ?? 1,
      updatedAt: parsed.updatedAt ?? new Date().toISOString(),
      bookings: parsed.bookings ?? {},
      budget: {
        travelers: parsed.budget?.travelers,
        overrides: parsed.budget?.overrides ?? {},
        customItems: parsed.budget?.customItems ?? [],
      },
      packing: {
        checkedIds: parsed.packing?.checkedIds ?? [],
        removedIds: parsed.packing?.removedIds ?? [],
        customItems: parsed.packing?.customItems ?? [],
      },
    };
  } catch {
    return createEmptyEdits();
  }
}

export function saveUserEdits(edits: UserEdits): void {
  try {
    const toSave: UserEdits = {
      ...edits,
      updatedAt: new Date().toISOString(),
    };
    localStorage.setItem(EDITS_KEY, JSON.stringify(toSave));
  } catch {
    // Ignore
  }
}

export interface CachedRoute {
  coords: [number, number][];
  distanceMeters: number;
  durationSeconds: number;
  isFallback?: boolean;
  cachedAt: number;
}

export function loadCachedRoute(key: string): CachedRoute | null {
  try {
    const raw = localStorage.getItem(ROUTES_KEY);
    if (!raw) return null;
    const map = JSON.parse(raw) as Record<string, CachedRoute>;
    return map[key] ?? null;
  } catch {
    return null;
  }
}

export function saveCachedRoute(key: string, route: CachedRoute): void {
  try {
    const raw = localStorage.getItem(ROUTES_KEY);
    const map = raw ? (JSON.parse(raw) as Record<string, CachedRoute>) : {};
    map[key] = route;
    localStorage.setItem(ROUTES_KEY, JSON.stringify(map));
  } catch {
    // Ignore
  }
}
