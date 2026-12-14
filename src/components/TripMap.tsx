import { useEffect, useMemo, useRef, useState } from 'react';
import L from 'leaflet';
import {
  Compass,
  ExternalLink,
  Layers,
  List,
  MapPin,
  Navigation,
  Phone,
  Route,
  X,
} from 'lucide-react';
import type { Place, PlaceCategory, TripDay, UserEdits } from '../types';
import { CATEGORY_STYLES } from '../lib/theme';
import {
  fetchDayRoute,
  formatDistanceMiles,
  formatDuration,
  getAppleMapsDirUrl,
  getGoogleMapsDirUrl,
  haversineMiles,
} from '../lib/navigation';
import type { CachedRoute } from '../lib/storage';

type BaseLayerId = 'field' | 'satellite' | 'streets';
type MapMode = 'day' | 'explore';
type ExploreFilter = 'all' | 'food_bar' | 'nature' | 'history' | 'stay' | 'logistics';

interface TripMapProps {
  places: Place[];
  activeDay: TripDay;
  allDays: TripDay[];
  selectedPlaceId: string | null;
  onSelectPlace: (placeId: string | null) => void;
  edits: UserEdits;
  userCoords: { lat: number; lng: number } | null;
  gpsOutsidePR: boolean;
  gpsLoading: boolean;
  gpsError: string | null;
  onRequestGps: () => void;
  isVisible: boolean;
}

const PR_CENTER: [number, number] = [18.33, -66.08];

const BASE_LAYERS: Record<
  BaseLayerId,
  { label: string; url: string; attribution: string; maxZoom: number }
> = {
  field: {
    label: 'Field',
    url: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Topo_Map/MapServer/tile/{z}/{y}/{x}',
    attribution: '&copy; Esri',
    maxZoom: 19,
  },
  satellite: {
    label: 'Satellite',
    url: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
    attribution: '&copy; Esri',
    maxZoom: 18,
  },
  streets: {
    label: 'Streets',
    url: 'https://tile.openstreetmap.org/{z}/{x}/{y}.png',
    attribution: '&copy; OpenStreetMap contributors',
    maxZoom: 19,
  },
};

const QUICK_AREAS: { id: string; label: string; center: [number, number]; zoom: number }[] = [
  { id: 'osj', label: 'Old San Juan', center: [18.4662, -66.1148], zoom: 16 },
  { id: 'condado', label: 'Condado / Santurce', center: [18.454, -66.068], zoom: 14 },
  { id: 'yunque', label: 'El Yunque / Ceiba', center: [18.318, -65.725], zoom: 12 },
  { id: 'orocovis', label: 'Orocovis / Guavate', center: [18.185, -66.22], zoom: 11 },
  { id: 'island', label: 'Whole Island', center: PR_CENTER, zoom: 10 },
];

function createNumberedMarkerIcon(
  color: string,
  label: string,
  selected: boolean
): L.DivIcon {
  const size = selected ? 34 : 28;
  const ring = selected ? '#FFCC00' : '#FFFFFF';
  const strokeW = selected ? 3 : 2;
  const svg = `
    <svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 32 32">
      <circle cx="16" cy="16" r="13" fill="${color}" stroke="${ring}" stroke-width="${strokeW}"/>
      <text x="16" y="20" text-anchor="middle" font-family="Inter, sans-serif" font-weight="700" font-size="11.5" fill="#FFFFFF">${label}</text>
    </svg>
  `;
  return L.divIcon({
    className: 'natgeo-marker-icon',
    html: svg,
    iconSize: [size, size],
    iconAnchor: [size / 2, size / 2],
  });
}

function createDotMarkerIcon(color: string, selected: boolean): L.DivIcon {
  const size = selected ? 26 : 20;
  const ring = selected ? '#FFCC00' : '#FFFFFF';
  const svg = `
    <svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 24 24">
      <circle cx="12" cy="12" r="8.5" fill="${color}" stroke="${ring}" stroke-width="${selected ? 3 : 2}"/>
    </svg>
  `;
  return L.divIcon({
    className: 'natgeo-marker-icon',
    html: svg,
    iconSize: [size, size],
    iconAnchor: [size / 2, size / 2],
  });
}

function createUserLocationIcon(): L.DivIcon {
  return L.divIcon({
    className: 'natgeo-marker-icon',
    html: `
      <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24">
        <circle cx="12" cy="12" r="10" fill="#2563EB" fill-opacity="0.22"/>
        <circle cx="12" cy="12" r="6" fill="#2563EB" stroke="#FFFFFF" stroke-width="2.5"/>
      </svg>
    `,
    iconSize: [24, 24],
    iconAnchor: [12, 12],
  });
}

function matchesExploreFilter(cat: PlaceCategory, filter: ExploreFilter): boolean {
  if (filter === 'all') return true;
  if (filter === 'food_bar') return cat === 'food' || cat === 'bar';
  if (filter === 'nature') return cat === 'nature' || cat === 'beach' || cat === 'adventure';
  if (filter === 'history') return cat === 'history';
  if (filter === 'stay') return cat === 'stay';
  if (filter === 'logistics') return cat === 'logistics';
  return true;
}

export function TripMap({
  places,
  activeDay,
  allDays,
  selectedPlaceId,
  onSelectPlace,
  edits,
  userCoords,
  gpsOutsidePR,
  gpsLoading,
  gpsError,
  onRequestGps,
  isVisible,
}: TripMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const tileLayerRef = useRef<L.TileLayer | null>(null);
  const markersLayerRef = useRef<L.LayerGroup | null>(null);
  const routeLayerRef = useRef<L.LayerGroup | null>(null);
  const userMarkerRef = useRef<L.Marker | null>(null);

  const [mode, setMode] = useState<MapMode>('day');
  const [baseLayer, setBaseLayer] = useState<BaseLayerId>('field');
  const [exploreFilter, setExploreFilter] = useState<ExploreFilter>('all');
  const [showNearbyDrawer, setShowNearbyDrawer] = useState(false);
  const [showLayersMenu, setShowLayersMenu] = useState(false);
  const [mapCenter, setMapCenter] = useState<{ lat: number; lng: number }>({
    lat: PR_CENTER[0],
    lng: PR_CENTER[1],
  });
  const [dayRoute, setDayRoute] = useState<CachedRoute | null>(null);

  const placeMap = useMemo(() => {
    const m = new Map<string, Place>();
    for (const p of places) m.set(p.id, p);
    return m;
  }, [places]);

  // Extract ordered unique stops for the active day (expanding subPlaceIds like DIY food crawl)
  const dayStops = useMemo(() => {
    const seen = new Set<string>();
    const list: Place[] = [];
    for (const item of activeDay.items) {
      const ids = item.subPlaceIds?.length
        ? item.subPlaceIds
        : item.placeId
          ? [item.placeId]
          : [];
      for (const id of ids) {
        if (seen.has(id)) continue;
        const p = placeMap.get(id);
        if (p) {
          seen.add(id);
          list.push(p);
        }
      }
    }
    return list;
  }, [activeDay, placeMap]);

  const visiblePlaces = useMemo(() => {
    if (mode === 'day') return dayStops;
    return places.filter((p) => matchesExploreFilter(p.category, exploreFilter));
  }, [mode, dayStops, places, exploreFilter]);

  // Schedule cross-link lookup for selected place
  const scheduleByPlaceId = useMemo(() => {
    const map = new Map<string, string[]>();
    for (const d of allDays) {
      for (const it of d.items) {
        const ids = [
          ...(it.placeId ? [it.placeId] : []),
          ...(it.subPlaceIds ?? []),
        ];
        for (const id of ids) {
          const arr = map.get(id) ?? [];
          const label = `${d.shortDate} · ${it.timeLabel}`;
          if (!arr.includes(label)) arr.push(label);
          map.set(id, arr);
        }
      }
    }
    return map;
  }, [allDays]);

  const selectedPlace = selectedPlaceId ? placeMap.get(selectedPlaceId) ?? null : null;

  const getCustomAddressForPlace = (place: Place): string | undefined => {
    if (!place.bookingId) return undefined;
    return edits.bookings[place.bookingId]?.exactAddress?.trim() || undefined;
  };

  // Initialize Leaflet map once
  useEffect(() => {
    const el = containerRef.current;
    if (!el || mapRef.current) return;

    const map = L.map(el, {
      center: PR_CENTER,
      zoom: 11,
      zoomControl: false,
    });
    L.control.zoom({ position: 'bottomright' }).addTo(map);

    const cfg = BASE_LAYERS.field;
    const tile = L.tileLayer(cfg.url, {
      attribution: cfg.attribution,
      maxZoom: cfg.maxZoom,
    }).addTo(map);

    const routeGroup = L.layerGroup().addTo(map);
    const markerGroup = L.layerGroup().addTo(map);

    map.on('moveend', () => {
      const c = map.getCenter();
      setMapCenter({ lat: c.lat, lng: c.lng });
    });

    mapRef.current = map;
    tileLayerRef.current = tile;
    routeLayerRef.current = routeGroup;
    markersLayerRef.current = markerGroup;

    const ro = new ResizeObserver(() => {
      if (el.clientWidth > 0 && el.clientHeight > 0 && mapRef.current) {
        mapRef.current.invalidateSize({ animate: false });
      }
    });
    ro.observe(el);

    return () => {
      ro.disconnect();
      map.stop();
      map.remove();
      mapRef.current = null;
      tileLayerRef.current = null;
      routeLayerRef.current = null;
      markersLayerRef.current = null;
    };
  }, []);

  // Invalidate size whenever tab becomes visible on mobile
  useEffect(() => {
    const el = containerRef.current;
    if (isVisible && mapRef.current && el) {
      const timer = setTimeout(() => {
        if (el.clientWidth > 0 && el.clientHeight > 0 && mapRef.current) {
          mapRef.current.invalidateSize({ animate: false });
        }
      }, 80);
      return () => clearTimeout(timer);
    }
  }, [isVisible]);

  // Swap base tile layer
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    if (tileLayerRef.current) {
      map.removeLayer(tileLayerRef.current);
    }
    const cfg = BASE_LAYERS[baseLayer];
    const nextTile = L.tileLayer(cfg.url, {
      attribution: cfg.attribution,
      maxZoom: cfg.maxZoom,
    }).addTo(map);
    tileLayerRef.current = nextTile;
  }, [baseLayer]);

  // Fetch OSRM route when in Day Route mode
  useEffect(() => {
    let cancelled = false;
    if (mode !== 'day' || dayStops.length < 2) {
      setDayRoute(null);
      return;
    }
    fetchDayRoute(
      dayStops.map((p) => ({ lat: p.lat, lng: p.lng })),
      activeDay.defaultTravelMode
    ).then((res) => {
      if (!cancelled) setDayRoute(res);
    });
    return () => {
      cancelled = true;
    };
  }, [mode, dayStops, activeDay.defaultTravelMode]);

  // Draw markers & route polyline
  useEffect(() => {
    const map = mapRef.current;
    const markerGroup = markersLayerRef.current;
    const routeGroup = routeLayerRef.current;
    if (!map || !markerGroup || !routeGroup) return;

    markerGroup.clearLayers();
    routeGroup.clearLayers();

    if (mode === 'day' && dayRoute && dayRoute.coords.length >= 2) {
      L.polyline(dayRoute.coords, {
        color: activeDay.defaultTravelMode === 'walking' ? '#C85A32' : '#1B4332',
        weight: 4,
        opacity: 0.85,
        dashArray: dayRoute.isFallback ? '6 8' : undefined,
      }).addTo(routeGroup);
    }

    visiblePlaces.forEach((place, idx) => {
      const style = CATEGORY_STYLES[place.category];
      const isSelected = place.id === selectedPlaceId;
      const icon =
        mode === 'day'
          ? createNumberedMarkerIcon(style.color, String(idx + 1), isSelected)
          : createDotMarkerIcon(style.color, isSelected);

      const marker = L.marker([place.lat, place.lng], {
        icon,
        zIndexOffset: isSelected ? 900 : 100 + idx,
      });

      marker.bindTooltip(
        mode === 'day' ? `${idx + 1}. ${place.name}` : place.name,
        {
          direction: 'top',
          offset: [0, -14],
          className: 'natgeo-tooltip',
        }
      );

      marker.on('click', () => {
        onSelectPlace(place.id);
      });

      marker.addTo(markerGroup);
    });
  }, [
    visiblePlaces,
    mode,
    dayRoute,
    selectedPlaceId,
    activeDay.defaultTravelMode,
    onSelectPlace,
  ]);

  // Fit bounds when activeDay changes in Day mode
  useEffect(() => {
    const map = mapRef.current;
    const el = containerRef.current;
    if (!map || !el || el.clientWidth === 0 || mode !== 'day' || dayStops.length === 0) return;
    if (dayStops.length === 1) {
      map.setView([dayStops[0].lat, dayStops[0].lng], 15, { animate: false });
      return;
    }
    const bounds = L.latLngBounds(dayStops.map((p) => [p.lat, p.lng]));
    map.fitBounds(bounds, { padding: [52, 52], maxZoom: 15, animate: false });
  }, [activeDay.id, mode, dayStops, isVisible]);

  // Fly to selected place when user taps a card in the itinerary
  useEffect(() => {
    const map = mapRef.current;
    const el = containerRef.current;
    if (!map || !el || el.clientWidth === 0 || !selectedPlace) return;
    map.panTo([selectedPlace.lat, selectedPlace.lng], { animate: false });
  }, [selectedPlace]);

  // Render live GPS user marker if in PR
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    if (userMarkerRef.current) {
      map.removeLayer(userMarkerRef.current);
      userMarkerRef.current = null;
    }
    if (userCoords && !gpsOutsidePR) {
      const m = L.marker([userCoords.lat, userCoords.lng], {
        icon: createUserLocationIcon(),
        zIndexOffset: 1000,
      })
        .bindTooltip('You are here', { className: 'natgeo-tooltip', direction: 'top' })
        .addTo(map);
      userMarkerRef.current = m;
    }
  }, [userCoords, gpsOutsidePR]);

  // Nearby sorted places (from user GPS if in PR, otherwise from current map center)
  const distanceOrigin = useMemo(() => {
    if (userCoords && !gpsOutsidePR) {
      return { ...userCoords, label: 'your GPS location' };
    }
    return { ...mapCenter, label: 'map center' };
  }, [userCoords, gpsOutsidePR, mapCenter]);

  const nearbySorted = useMemo(() => {
    return [...places]
      .map((p) => ({
        place: p,
        miles: haversineMiles(distanceOrigin.lat, distanceOrigin.lng, p.lat, p.lng),
      }))
      .sort((a, b) => a.miles - b.miles);
  }, [places, distanceOrigin]);

  const handleJumpArea = (center: [number, number], zoom: number) => {
    mapRef.current?.setView(center, zoom, { animate: true });
  };

  const handleNearMeClick = () => {
    onRequestGps();
    setShowNearbyDrawer(true);
    if (userCoords && !gpsOutsidePR && mapRef.current) {
      mapRef.current.setView([userCoords.lat, userCoords.lng], 15, { animate: true });
    }
  };

  return (
    <div className="relative w-full h-full min-h-[420px] bg-[#E9E4D8] overflow-hidden">
      <div ref={containerRef} className="w-full h-full" />

      {/* Top Map Controls Overlay */}
      <div className="absolute top-3 left-3 right-3 z-[500] flex flex-col gap-2 pointer-events-none">
        <div className="flex flex-wrap items-center justify-between gap-2">
          {/* Mode Switcher: Day Route vs Explore All */}
          <div className="pointer-events-auto inline-flex items-center bg-[#FAF7F0]/95 backdrop-blur-md border border-[#D9D1C0] rounded-lg p-1 shadow-md">
            <button
              type="button"
              onClick={() => setMode('day')}
              className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs font-semibold transition-colors cursor-pointer ${
                mode === 'day'
                  ? 'bg-[#163326] text-[#FFCC00]'
                  : 'text-[#141E1A]/75 hover:bg-[#141E1A]/5'
              }`}
            >
              <Route className="w-3.5 h-3.5" />
              <span>Day Route</span>
            </button>
            <button
              type="button"
              onClick={() => setMode('explore')}
              className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs font-semibold transition-colors cursor-pointer ${
                mode === 'explore'
                  ? 'bg-[#163326] text-[#FFCC00]'
                  : 'text-[#141E1A]/75 hover:bg-[#141E1A]/5'
              }`}
            >
              <Compass className="w-3.5 h-3.5" />
              <span>Explore All ({places.length})</span>
            </button>
          </div>

          {/* Right Action Pills: Around Me + Base Layer */}
          <div className="pointer-events-auto flex items-center gap-1.5">
            <button
              type="button"
              onClick={handleNearMeClick}
              className={`flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold border shadow-md transition-colors cursor-pointer ${
                showNearbyDrawer
                  ? 'bg-[#FFCC00] text-[#141E1A] border-[#D1A700]'
                  : 'bg-[#FAF7F0]/95 backdrop-blur-md text-[#163326] border-[#D9D1C0] hover:bg-white'
              }`}
            >
              <Navigation className="w-3.5 h-3.5" />
              <span>{gpsLoading ? 'Locating…' : 'Around Me'}</span>
            </button>

            <div className="relative">
              <button
                type="button"
                onClick={() => setShowLayersMenu((v) => !v)}
                aria-label="Map base layers"
                className="flex items-center gap-1.5 px-2.5 py-2 rounded-lg text-xs font-semibold bg-[#FAF7F0]/95 backdrop-blur-md text-[#141E1A] border border-[#D9D1C0] shadow-md hover:bg-white cursor-pointer"
              >
                <Layers className="w-3.5 h-3.5 text-[#1B4332]" />
                <span className="hidden sm:inline">{BASE_LAYERS[baseLayer].label}</span>
              </button>
              {showLayersMenu && (
                <div className="absolute right-0 mt-1.5 w-32 bg-[#FAF7F0] border border-[#D9D1C0] rounded-lg shadow-xl p-1 z-[600]">
                  {(Object.keys(BASE_LAYERS) as BaseLayerId[]).map((id) => (
                    <button
                      key={id}
                      type="button"
                      onClick={() => {
                        setBaseLayer(id);
                        setShowLayersMenu(false);
                      }}
                      className={`w-full text-left px-2.5 py-1.5 rounded text-xs font-medium cursor-pointer ${
                        baseLayer === id
                          ? 'bg-[#163326] text-[#FFCC00]'
                          : 'text-[#141E1A] hover:bg-[#141E1A]/5'
                      }`}
                    >
                      {BASE_LAYERS[id].label}
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Explore Category Filters OR Day Route Stats + Area Quick Jumps */}
        {mode === 'explore' ? (
          <div className="pointer-events-auto flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
            {(
              [
                ['all', 'All'],
                ['food_bar', 'Food & Bars'],
                ['nature', 'Nature & Swim'],
                ['history', 'History & Art'],
                ['stay', 'Stays'],
                ['logistics', 'Transit'],
              ] as [ExploreFilter, string][]
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => setExploreFilter(id)}
                className={`shrink-0 px-2.5 py-1 rounded-full text-[11px] font-semibold border shadow-sm transition-colors cursor-pointer ${
                  exploreFilter === id
                    ? 'bg-[#163326] text-[#FFCC00] border-[#163326]'
                    : 'bg-[#FAF7F0]/95 text-[#141E1A]/80 border-[#D9D1C0] hover:bg-white'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        ) : (
          dayRoute && (
            <div className="pointer-events-auto self-start inline-flex items-center gap-2 bg-[#163326]/90 text-[#FAF7F0] text-[11px] font-medium px-3 py-1 rounded-full shadow-md">
              <span className="text-[#FFCC00] font-semibold uppercase tracking-wider">
                {activeDay.shortDate}
              </span>
              <span className="font-mono-tabular">
                {dayStops.length} stops · {formatDistanceMiles(dayRoute.distanceMeters / 1609.34)} ·{' '}
                {formatDuration(dayRoute.durationSeconds)} {activeDay.defaultTravelMode}
                {dayRoute.isFallback ? ' (est.)' : ''}
              </span>
            </div>
          )
        )}

        {/* Quick Region Jump Chips */}
        <div className="pointer-events-auto flex items-center gap-1.5 overflow-x-auto no-scrollbar">
          {QUICK_AREAS.map((area) => (
            <button
              key={area.id}
              type="button"
              onClick={() => handleJumpArea(area.center, area.zoom)}
              className="shrink-0 px-2.5 py-1 rounded-md text-[11px] font-medium bg-[#FAF7F0]/90 hover:bg-white text-[#141E1A]/85 border border-[#D9D1C0] shadow-sm cursor-pointer"
            >
              {area.label}
            </button>
          ))}
        </div>

        {/* Friendly GPS notice if user is currently outside PR (e.g. in California) */}
        {(gpsOutsidePR || gpsError) && (
          <div className="pointer-events-auto self-start bg-[#FAF7F0]/95 border border-[#9A6B2F]/40 text-[#5C411C] text-[11px] px-2.5 py-1 rounded-md shadow-sm">
            {gpsOutsidePR
              ? 'GPS is outside Puerto Rico — centered on island; will auto-center on arrival in San Juan.'
              : gpsError}
          </div>
        )}
      </div>

      {/* Around Me / Nearby Drawer */}
      {showNearbyDrawer && (
        <div className="absolute top-28 bottom-3 left-3 w-[calc(100%-1.5rem)] sm:w-80 z-[550] bg-[#FAF7F0]/98 backdrop-blur-md border border-[#D9D1C0] rounded-xl shadow-2xl flex flex-col overflow-hidden">
          <div className="px-3.5 py-2.5 bg-[#163326] text-[#FAF7F0] flex items-center justify-between">
            <div>
              <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-[#FFCC00]">
                Around Me
              </p>
              <p className="text-xs text-[#FAF7F0]/80">
                Sorted from {distanceOrigin.label}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowNearbyDrawer(false)}
              aria-label="Close Around Me list"
              className="p-1 text-[#FAF7F0]/75 hover:text-[#FFCC00] cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          <div className="flex-1 overflow-y-auto divide-y divide-[#E5DFD2]">
            {nearbySorted.map(({ place, miles }) => {
              const style = CATEGORY_STYLES[place.category];
              const customAddr = getCustomAddressForPlace(place);
              return (
                <div
                  key={place.id}
                  className={`p-3 hover:bg-white transition-colors ${
                    selectedPlaceId === place.id ? 'bg-[#FFCC00]/15' : ''
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        onSelectPlace(place.id);
                        mapRef.current?.setView([place.lat, place.lng], 15, {
                          animate: true,
                        });
                      }}
                      className="text-left flex-1 cursor-pointer"
                    >
                      <div className="flex items-center gap-1.5 mb-0.5">
                        <span
                          className="w-2 h-2 rounded-full shrink-0"
                          style={{ backgroundColor: style.color }}
                        />
                        <span className="text-xs font-semibold text-[#141E1A] leading-snug">
                          {place.name}
                        </span>
                      </div>
                      <p className="text-[11px] text-[#55615B]">
                        {place.typeLabel} · {place.area}
                      </p>
                    </button>
                    <span className="font-mono-tabular text-[11px] font-semibold text-[#1B4332] bg-[#2D6A4F]/10 px-1.5 py-0.5 rounded shrink-0">
                      {formatDistanceMiles(miles)}
                    </span>
                  </div>
                  <div className="mt-2 flex items-center gap-1.5">
                    <a
                      href={getGoogleMapsDirUrl(place, customAddr)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-[#163326] text-[#FFCC00] text-[11px] font-semibold hover:bg-[#1B4332]"
                    >
                      <Navigation className="w-3 h-3" />
                      Google Maps
                    </a>
                    <a
                      href={getAppleMapsDirUrl(place, customAddr)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 px-2 py-1 rounded border border-[#D9D1C0] text-[#141E1A] text-[11px] font-medium hover:bg-white"
                    >
                      Apple Maps
                    </a>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Selected Place Bottom Sheet / Card */}
      {selectedPlace && (
        <div className="absolute bottom-3 left-3 right-14 sm:left-auto sm:right-14 sm:w-96 z-[540] bg-[#FFFFFF] border-2 border-[#163326] rounded-xl shadow-2xl overflow-hidden">
          <div className="h-1 bg-[#FFCC00]" />
          <div className="p-3.5">
            <div className="flex items-start justify-between gap-2">
              <div>
                <div className="flex items-center gap-1.5 flex-wrap mb-1">
                  <span
                    className={`text-[10px] font-semibold uppercase tracking-wider px-2 py-0.5 rounded border ${
                      CATEGORY_STYLES[selectedPlace.category].bgTint
                    } ${CATEGORY_STYLES[selectedPlace.category].textColor} ${
                      CATEGORY_STYLES[selectedPlace.category].borderColor
                    }`}
                  >
                    {selectedPlace.typeLabel}
                  </span>
                  <span className="text-[11px] text-[#55615B] font-medium">
                    {selectedPlace.area}
                  </span>
                  {selectedPlace.isApproximate && !getCustomAddressForPlace(selectedPlace) && (
                    <span className="text-[10px] font-medium bg-[#FFCC00]/30 text-[#574200] px-1.5 py-0.5 rounded">
                      Approx area
                    </span>
                  )}
                </div>
                <h3 className="font-serif-display text-lg font-semibold text-[#141E1A] leading-snug">
                  {selectedPlace.name}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => onSelectPlace(null)}
                aria-label="Close place card"
                className="p-1 text-[#55615B] hover:text-[#141E1A] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <p className="text-xs text-[#55615B] mt-1 flex items-start gap-1.5">
              <MapPin className="w-3.5 h-3.5 shrink-0 mt-0.5 text-[#C85A32]" />
              <span>{getCustomAddressForPlace(selectedPlace) || selectedPlace.address}</span>
            </p>

            {selectedPlace.hours && (
              <p className="text-xs text-[#141E1A]/80 mt-1.5">
                <span className="font-semibold">Hours:</span> {selectedPlace.hours}
              </p>
            )}
            {selectedPlace.notes && (
              <p className="text-xs text-[#141E1A]/85 mt-1 leading-relaxed">
                {selectedPlace.notes}
              </p>
            )}

            {(scheduleByPlaceId.get(selectedPlace.id)?.length ?? 0) > 0 && (
              <p className="text-[11px] font-medium text-[#1B4332] bg-[#2D6A4F]/10 rounded px-2 py-1 mt-2 inline-flex items-center gap-1">
                <List className="w-3 h-3" />
                Scheduled: {scheduleByPlaceId.get(selectedPlace.id)?.join(' · ')}
              </p>
            )}

            <div className="mt-3 flex flex-wrap items-center gap-2">
              <a
                href={getGoogleMapsDirUrl(
                  selectedPlace,
                  getCustomAddressForPlace(selectedPlace),
                  activeDay.defaultTravelMode
                )}
                target="_blank"
                rel="noopener noreferrer"
                className="flex-1 min-w-[130px] inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-[#163326] text-[#FFCC00] text-xs font-semibold hover:bg-[#1B4332] transition-colors"
              >
                <Navigation className="w-3.5 h-3.5" />
                Route in Google Maps
              </a>
              <a
                href={getAppleMapsDirUrl(
                  selectedPlace,
                  getCustomAddressForPlace(selectedPlace),
                  activeDay.defaultTravelMode
                )}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center justify-center gap-1 px-3 py-2 rounded-lg border border-[#D9D1C0] text-[#141E1A] text-xs font-semibold hover:bg-[#FAF7F0] transition-colors"
              >
                Apple Maps
              </a>
              {selectedPlace.phone && (
                <a
                  href={`tel:${selectedPlace.phone.replace(/[^\d+]/g, '')}`}
                  className="inline-flex items-center gap-1 px-2.5 py-2 rounded-lg border border-[#D9D1C0] text-[#163326] text-xs font-semibold hover:bg-[#FAF7F0]"
                >
                  <Phone className="w-3.5 h-3.5" />
                  Call
                </a>
              )}
              {selectedPlace.externalUrl && (
                <a
                  href={selectedPlace.externalUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 px-2.5 py-2 rounded-lg border border-[#D9D1C0] text-[#1F4E5F] text-xs font-semibold hover:bg-[#FAF7F0]"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  Listing
                </a>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
