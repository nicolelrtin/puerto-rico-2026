import type { ItineraryItem, Place, TripDay } from '../types';
import { loadCachedRoute, saveCachedRoute, type CachedRoute } from './storage';

export function getGoogleMapsDirUrl(
  place: Pick<Place, 'lat' | 'lng' | 'name' | 'address' | 'area' | 'isApproximate'>,
  customAddress?: string,
  mode: 'walking' | 'driving' = 'driving'
): string {
  const dest = customAddress?.trim()
    ? customAddress.trim()
    : place.isApproximate
      ? `${place.name}, ${place.area}, Puerto Rico`
      : `${place.lat},${place.lng}`;
  const params = new URLSearchParams({
    api: '1',
    destination: dest,
    travelmode: mode === 'walking' ? 'walking' : 'driving',
  });
  return `https://www.google.com/maps/dir/?${params.toString()}`;
}

export function getAppleMapsDirUrl(
  place: Pick<Place, 'lat' | 'lng' | 'name' | 'address' | 'area' | 'isApproximate'>,
  customAddress?: string,
  mode: 'walking' | 'driving' = 'driving'
): string {
  const dest = customAddress?.trim()
    ? customAddress.trim()
    : place.isApproximate
      ? `${place.name}, ${place.area}, Puerto Rico`
      : `${place.lat},${place.lng}`;
  const params = new URLSearchParams({
    daddr: dest,
    dirflg: mode === 'walking' ? 'w' : 'd',
  });
  return `https://maps.apple.com/?${params.toString()}`;
}

export function haversineMiles(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number
): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const R = 3958.8; // Earth radius in miles
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

export function formatDistanceMiles(miles: number): string {
  if (miles < 0.2) {
    const feet = Math.round(miles * 5280);
    return `${feet} ft`;
  }
  if (miles < 10) {
    return `${miles.toFixed(1)} mi`;
  }
  return `${Math.round(miles)} mi`;
}

export function formatDuration(seconds: number): string {
  const mins = Math.round(seconds / 60);
  if (mins < 60) return `${mins} min`;
  const hrs = Math.floor(mins / 60);
  const rem = mins % 60;
  return rem === 0 ? `${hrs} hr` : `${hrs} hr ${rem} min`;
}

export interface PuertoRicoClock {
  dateIso: string;
  timeFormatted: string;
  minutesFromMidnight: number;
}

export function getPuertoRicoNow(now = new Date()): PuertoRicoClock {
  const fmtDate = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Puerto_Rico',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  });
  const dateIso = fmtDate.format(now);

  const fmtParts = new Intl.DateTimeFormat('en-US', {
    timeZone: 'America/Puerto_Rico',
    hour: 'numeric',
    minute: '2-digit',
    hour12: false,
  }).formatToParts(now);

  const hourPart = Number(fmtParts.find((p) => p.type === 'hour')?.value ?? '0');
  const minPart = Number(fmtParts.find((p) => p.type === 'minute')?.value ?? '0');
  const hour = hourPart === 24 ? 0 : hourPart;

  const timeFormatted = new Intl.DateTimeFormat('en-US', {
    timeZone: 'America/Puerto_Rico',
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  }).format(now);

  return {
    dateIso,
    timeFormatted,
    minutesFromMidnight: hour * 60 + minPart,
  };
}

export interface UpNextResult {
  day: TripDay;
  item: ItineraryItem;
  isPreTrip: boolean;
  isPostTrip: boolean;
}

export function resolveActiveDayAndUpNext(
  days: TripDay[],
  prNow: PuertoRicoClock
): UpNextResult | null {
  if (!days.length) return null;

  const firstDate = days[0].dateIso;
  const lastDate = days[days.length - 1].dateIso;

  if (prNow.dateIso < firstDate) {
    return {
      day: days[0],
      item: days[0].items[0],
      isPreTrip: true,
      isPostTrip: false,
    };
  }

  if (prNow.dateIso > lastDate) {
    const lastDay = days[days.length - 1];
    return {
      day: lastDay,
      item: lastDay.items[lastDay.items.length - 1],
      isPreTrip: false,
      isPostTrip: true,
    };
  }

  const todayIdx = days.findIndex((d) => d.dateIso === prNow.dateIso);
  const day = todayIdx >= 0 ? days[todayIdx] : days[0];

  // Find first item whose startMinutes is >= now - 30 min (grace window), else next day's first stop
  const upcoming = day.items.find(
    (it) =>
      typeof it.startMinutes === 'number' &&
      it.startMinutes >= prNow.minutesFromMidnight - 30
  );

  if (upcoming) {
    return { day, item: upcoming, isPreTrip: false, isPostTrip: false };
  }

  if (todayIdx >= 0 && todayIdx + 1 < days.length) {
    const nextDay = days[todayIdx + 1];
    return {
      day,
      item: nextDay.items[0],
      isPreTrip: false,
      isPostTrip: false,
    };
  }

  return {
    day,
    item: day.items[day.items.length - 1],
    isPreTrip: false,
    isPostTrip: false,
  };
}

export async function fetchDayRoute(
  points: { lat: number; lng: number }[],
  mode: 'walking' | 'driving'
): Promise<CachedRoute | null> {
  if (points.length < 2) return null;

  // Deduplicate consecutive identical points
  const clean: { lat: number; lng: number }[] = [];
  for (const p of points) {
    const prev = clean[clean.length - 1];
    if (!prev || Math.abs(prev.lat - p.lat) > 0.0001 || Math.abs(prev.lng - p.lng) > 0.0001) {
      clean.push(p);
    }
  }
  if (clean.length < 2) return null;

  const coordStr = clean.map((p) => `${p.lng.toFixed(5)},${p.lat.toFixed(5)}`).join(';');
  const profile = mode === 'walking' ? 'foot' : 'driving';
  const cacheKey = `${profile}:${coordStr}`;

  const cached = loadCachedRoute(cacheKey);
  if (cached && !cached.isFallback) {
    return cached;
  }

  const fallbackRoute = (): CachedRoute => {
    let distMiles = 0;
    for (let i = 1; i < clean.length; i++) {
      distMiles += haversineMiles(
        clean[i - 1].lat,
        clean[i - 1].lng,
        clean[i].lat,
        clean[i].lng
      );
    }
    const meters = distMiles * 1609.34;
    const speedMps = mode === 'walking' ? 1.3 : 13.5;
    return {
      coords: clean.map((p) => [p.lat, p.lng]),
      distanceMeters: meters,
      durationSeconds: meters / speedMps,
      isFallback: true,
      cachedAt: Date.now(),
    };
  };

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 5000);
    const res = await fetch(
      `https://router.project-osrm.org/route/v1/${profile}/${coordStr}?overview=full&geometries=geojson`,
      { signal: controller.signal }
    );
    clearTimeout(timer);
    if (!res.ok) return cached || fallbackRoute();

    const json = await res.json();
    const route = json?.routes?.[0];
    const geoCoords: [number, number][] | undefined = route?.geometry?.coordinates;
    if (!geoCoords?.length) return cached || fallbackRoute();

    const result: CachedRoute = {
      coords: geoCoords.map(([lng, lat]) => [lat, lng]),
      distanceMeters: route.distance ?? 0,
      durationSeconds: route.duration ?? 0,
      isFallback: false,
      cachedAt: Date.now(),
    };
    saveCachedRoute(cacheKey, result);
    return result;
  } catch {
    return cached || fallbackRoute();
  }
}
