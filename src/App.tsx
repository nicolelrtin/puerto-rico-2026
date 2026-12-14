import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  CalendarDays,
  CheckSquare,
  Compass,
  DollarSign,
  Map as MapIcon,
  QrCode,
  Ticket,
} from 'lucide-react';
import type {
  BookingEdit,
  BudgetCategory,
  EncryptedEnvelope,
  PackingCategory,
  Place,
  TripData,
  UserEdits,
} from './types';
import { decryptObject, decryptPayload } from './lib/crypto';
import {
  clearStoredSession,
  createEmptyEdits,
  loadStoredSession,
  loadUserEdits,
  saveStoredSession,
  saveUserEdits,
} from './lib/storage';
import {
  getPuertoRicoNow,
  haversineMiles,
  resolveActiveDayAndUpNext,
} from './lib/navigation';
import { LockScreen } from './components/LockScreen';
import { ItineraryView } from './components/ItineraryView';
import { TripMap } from './components/TripMap';
import { BookingsView } from './components/BookingsView';
import { PackingView } from './components/PackingView';
import { BudgetView } from './components/BudgetView';
import { SyncModal } from './components/SyncModal';

type AppTab = 'plan' | 'map' | 'bookings' | 'packing' | 'budget';

const PR_ISLAND_CENTER = { lat: 18.22, lng: -66.35 };

export function App() {
  const initialSession = useMemo(() => loadStoredSession(), []);
  const [tripData, setTripData] = useState<TripData | null>(
    initialSession?.tripData ?? null
  );
  const [passphrase, setPassphrase] = useState<string | null>(
    initialSession?.passphrase ?? null
  );
  const [unlockError, setUnlockError] = useState<string | null>(null);
  const [unlockLoading, setUnlockLoading] = useState(false);

  const [edits, setEdits] = useState<UserEdits>(() => loadUserEdits());
  const [activeTab, setActiveTab] = useState<AppTab>('plan');
  const [activeDayId, setActiveDayId] = useState<string>('day-1');
  const [selectedPlaceId, setSelectedPlaceId] = useState<string | null>(null);
  const [focusedBookingId, setFocusedBookingId] = useState<string | null>(null);
  const [syncOpen, setSyncOpen] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  // Live Puerto Rico AST clock
  const [prNow, setPrNow] = useState(() => getPuertoRicoNow());
  useEffect(() => {
    const id = setInterval(() => setPrNow(getPuertoRicoNow()), 30000);
    return () => clearInterval(id);
  }, []);

  // Geolocation state
  const [userCoords, setUserCoords] = useState<{ lat: number; lng: number } | null>(
    null
  );
  const [gpsLoading, setGpsLoading] = useState(false);
  const [gpsError, setGpsError] = useState<string | null>(null);

  const gpsOutsidePR = useMemo(() => {
    if (!userCoords) return false;
    return (
      haversineMiles(
        userCoords.lat,
        userCoords.lng,
        PR_ISLAND_CENTER.lat,
        PR_ISLAND_CENTER.lng
      ) > 100
    );
  }, [userCoords]);

  const requestGps = useCallback(() => {
    if (!('geolocation' in navigator)) {
      setGpsError('Geolocation is not supported on this browser.');
      return;
    }
    setGpsLoading(true);
    setGpsError(null);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setUserCoords({
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
        });
        setGpsLoading(false);
      },
      () => {
        setGpsLoading(false);
        setGpsError('Location access denied — enable GPS to see live distance.');
      },
      { enableHighAccuracy: true, timeout: 8000, maximumAge: 60000 }
    );
  }, []);

  // Resolve Up Next & initialize active day to Today when tripData loads
  const upNext = useMemo(() => {
    if (!tripData) return null;
    return resolveActiveDayAndUpNext(tripData.days, prNow);
  }, [tripData, prNow]);

  useEffect(() => {
    if (tripData && upNext) {
      setActiveDayId(upNext.day.id);
    }
    // Only auto-select on initial unlock/load
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [Boolean(tripData)]);

  // Persist edits whenever updated
  const updateEdits = useCallback((updater: (prev: UserEdits) => UserEdits) => {
    setEdits((prev) => {
      const next = updater(prev);
      saveUserEdits(next);
      return next;
    });
  }, []);

  // Check #sync= hash when unlocked
  useEffect(() => {
    if (!passphrase || !tripData) return;
    const hash = window.location.hash;
    if (!hash.startsWith('#sync=')) return;
    const token = hash.slice(6);
    if (!token) return;

    decryptObject<UserEdits>(token, passphrase)
      .then((synced) => {
        updateEdits(() => synced);
        window.history.replaceState(null, '', window.location.pathname + window.location.search);
        setToast('Synced trip edits from link!');
      })
      .catch(() => {
        setToast('Could not read sync link.');
      });
  }, [passphrase, tripData, updateEdits]);

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), 3200);
    return () => clearTimeout(timer);
  }, [toast]);

  const handleUnlock = async (inputPass: string) => {
    setUnlockLoading(true);
    setUnlockError(null);
    try {
      const res = await fetch('./trip-data.enc.json', { cache: 'no-cache' });
      if (!res.ok) {
        throw new Error('Could not load encrypted trip data.');
      }
      const envelope = (await res.json()) as EncryptedEnvelope;
      const decrypted = await decryptPayload<TripData>(envelope, inputPass);
      saveStoredSession(inputPass, decrypted);
      setPassphrase(inputPass);
      setTripData(decrypted);
    } catch {
      setUnlockError('Incorrect passphrase — please try again.');
    } finally {
      setUnlockLoading(false);
    }
  };

  const handleLockApp = () => {
    clearStoredSession();
    setTripData(null);
    setPassphrase(null);
    setSyncOpen(false);
  };

  const placesById = useMemo(() => {
    const m = new Map<string, Place>();
    if (tripData) {
      for (const p of tripData.places) m.set(p.id, p);
    }
    return m;
  }, [tripData]);

  const activeDay = useMemo(() => {
    if (!tripData) return null;
    return (
      tripData.days.find((d) => d.id === activeDayId) ?? tripData.days[0] ?? null
    );
  }, [tripData, activeDayId]);

  if (!tripData || !passphrase || !activeDay) {
    return (
      <LockScreen
        onUnlock={handleUnlock}
        error={unlockError}
        loading={unlockLoading}
      />
    );
  }

  // Booking vault handlers
  const handleUpdateBookingEdit = (
    bookingId: string,
    patch: Partial<BookingEdit>
  ) => {
    updateEdits((prev) => ({
      ...prev,
      bookings: {
        ...prev.bookings,
        [bookingId]: {
          ...(prev.bookings[bookingId] ?? {}),
          ...patch,
        },
      },
    }));
  };

  // Packing handlers
  const handleTogglePacked = (id: string) => {
    updateEdits((prev) => {
      const set = new Set(prev.packing.checkedIds);
      if (set.has(id)) set.delete(id);
      else set.add(id);
      return {
        ...prev,
        packing: {
          ...prev.packing,
          checkedIds: Array.from(set),
        },
      };
    });
  };

  const handleAddCustomPacking = (
    name: string,
    category: PackingCategory,
    critical: boolean
  ) => {
    const id = `pk-custom-${Date.now()}`;
    updateEdits((prev) => ({
      ...prev,
      packing: {
        ...prev.packing,
        customItems: [
          ...prev.packing.customItems,
          { id, name, category, critical, tripContext: 'Custom' },
        ],
      },
    }));
  };

  const handleRemovePacking = (id: string) => {
    updateEdits((prev) => ({
      ...prev,
      packing: {
        ...prev.packing,
        checkedIds: prev.packing.checkedIds.filter((c) => c !== id),
        customItems: prev.packing.customItems.filter((c) => c.id !== id),
      },
    }));
  };

  const handleResetPacking = () => {
    updateEdits((prev) => ({
      ...prev,
      packing: {
        ...prev.packing,
        checkedIds: [],
      },
    }));
  };

  // Budget handlers
  const handleToggleBudgetInclude = (id: string, nextVal: boolean) => {
    updateEdits((prev) => ({
      ...prev,
      budget: {
        ...prev.budget,
        overrides: {
          ...prev.budget.overrides,
          [id]: {
            ...(prev.budget.overrides[id] ?? {}),
            included: nextVal,
          },
        },
      },
    }));
  };

  const handleChangeBudgetCost = (id: string, cost: number) => {
    updateEdits((prev) => ({
      ...prev,
      budget: {
        ...prev.budget,
        overrides: {
          ...prev.budget.overrides,
          [id]: {
            ...(prev.budget.overrides[id] ?? {}),
            costFor2: cost,
          },
        },
      },
    }));
  };

  const handleChangeTravelers = (travelers: number) => {
    updateEdits((prev) => ({
      ...prev,
      budget: {
        ...prev.budget,
        travelers,
      },
    }));
  };

  const handleAddCustomBudget = (
    item: string,
    category: BudgetCategory,
    costFor2: number
  ) => {
    const id = `bd-custom-${Date.now()}`;
    updateEdits((prev) => ({
      ...prev,
      budget: {
        ...prev.budget,
        customItems: [
          ...prev.budget.customItems,
          { id, item, category, costFor2, included: true, source: 'Custom' },
        ],
      },
    }));
  };

  const handleRemoveCustomBudget = (id: string) => {
    updateEdits((prev) => ({
      ...prev,
      budget: {
        ...prev.budget,
        customItems: prev.budget.customItems.filter((c) => c.id !== id),
      },
    }));
  };

  const handleResetBudget = () => {
    updateEdits((prev) => ({
      ...prev,
      budget: createEmptyEdits().budget,
    }));
  };

  return (
    <div className="h-[100dvh] flex flex-col overflow-hidden bg-[#FAF7F0] text-[#141E1A]">
      {/* Signature 4px NatGeo Gold Top Bar */}
      <div className="h-1 bg-[#FFCC00] shrink-0" />

      {/* Top Masthead */}
      <header className="bg-[#163326] text-[#FAF7F0] px-3.5 sm:px-5 py-2.5 shrink-0 border-b border-[#2D6A4F]/50 z-30">
        <div className="max-w-[1600px] mx-auto flex items-center justify-between gap-3">
          {/* Brand */}
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-6 h-8 border-[2.5px] border-[#FFCC00] shrink-0 flex items-center justify-center">
              <Compass className="w-3.5 h-3.5 text-[#FFCC00]" />
            </div>
            <div className="min-w-0">
              <h1 className="font-serif-display text-base sm:text-lg font-semibold leading-none truncate">
                {tripData.meta.title}
              </h1>
              <p className="text-[10px] uppercase tracking-[0.16em] text-[#FFCC00]/90 mt-1 font-mono-tabular">
                AST {prNow.timeFormatted} · {prNow.dateIso}
              </p>
            </div>
          </div>

          {/* Desktop Tab Switcher */}
          <nav className="hidden lg:flex items-center gap-1 bg-[#0E2018] p-1 rounded-xl border border-[#2D6A4F]/50">
            {(
              [
                ['plan', 'Itinerary & Map', CalendarDays],
                ['bookings', 'Bookings Vault', Ticket],
                ['packing', 'Packing', CheckSquare],
                ['budget', 'Budget', DollarSign],
              ] as [AppTab, string, typeof CalendarDays][]
            ).map(([id, label, Icon]) => {
              const isActive =
                activeTab === id || (id === 'plan' && activeTab === 'map');
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => setActiveTab(id)}
                  className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                    isActive
                      ? 'bg-[#FFCC00] text-[#141E1A]'
                      : 'text-[#FAF7F0]/80 hover:text-white hover:bg-white/5'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>{label}</span>
                </button>
              );
            })}
          </nav>

          {/* Right Action: Sync / Lock */}
          <button
            type="button"
            onClick={() => setSyncOpen(true)}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[#0E2018] hover:bg-[#1B4332] border border-[#2D6A4F] text-xs font-semibold text-[#FFCC00] shrink-0 cursor-pointer"
          >
            <QrCode className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Sync / Tools</span>
          </button>
        </div>
      </header>

      {/* Toast */}
      {toast && (
        <div className="fixed top-16 left-1/2 -translate-x-1/2 z-[900] bg-[#163326] text-[#FFCC00] border border-[#FFCC00] px-4 py-2 rounded-full text-xs font-semibold shadow-xl">
          {toast}
        </div>
      )}

      {/* Main Content Workspace */}
      <main className="flex-1 min-h-0 relative flex flex-col lg:flex-row pb-[calc(3.65rem+env(safe-area-inset-bottom))] lg:pb-0">
        {/* Itinerary Column (visible on desktop in plan/map, visible on mobile only in 'plan') */}
        <section
          className={`${
            activeTab === 'plan'
              ? 'flex'
              : activeTab === 'map'
                ? 'hidden lg:flex'
                : 'hidden'
          } flex-col w-full lg:w-[46%] lg:max-w-[580px] lg:border-r border-[#E5DFD2] min-h-0 flex-1 lg:flex-none`}
        >
          <ItineraryView
            days={tripData.days}
            activeDay={activeDay}
            todayDateIso={prNow.dateIso}
            onSelectDay={(dayId) => {
              setActiveDayId(dayId);
              setSelectedPlaceId(null);
            }}
            placesById={placesById}
            selectedPlaceId={selectedPlaceId}
            onSelectPlace={(id) => setSelectedPlaceId(id)}
            onOpenMobileMap={(placeId) => {
              if (placeId) setSelectedPlaceId(placeId);
              setActiveTab('map');
            }}
            onOpenBookings={(bookingId) => {
              if (bookingId) setFocusedBookingId(bookingId);
              setActiveTab('bookings');
            }}
            upNext={upNext}
            edits={edits}
            userCoords={userCoords}
            gpsOutsidePR={gpsOutsidePR}
          />
        </section>

        {/* Map Column (kept mounted so Leaflet state & tiles persist cleanly across tab switches) */}
        <section
          className={`${
            activeTab === 'map'
              ? 'flex flex-1 min-h-0 w-full'
              : activeTab === 'plan'
                ? 'hidden lg:flex lg:flex-1 min-h-0'
                : 'hidden'
          }`}
        >
          <TripMap
            places={tripData.places}
            activeDay={activeDay}
            allDays={tripData.days}
            selectedPlaceId={selectedPlaceId}
            onSelectPlace={setSelectedPlaceId}
            edits={edits}
            userCoords={userCoords}
            gpsOutsidePR={gpsOutsidePR}
            gpsLoading={gpsLoading}
            gpsError={gpsError}
            onRequestGps={requestGps}
            isVisible={activeTab === 'map' || activeTab === 'plan'}
          />
        </section>

        {/* Mobile Floating "Map" Pill while viewing Plan */}
        {activeTab === 'plan' && (
          <button
            type="button"
            onClick={() => setActiveTab('map')}
            className="lg:hidden fixed right-4 bottom-[calc(4.6rem+env(safe-area-inset-bottom))] z-30 inline-flex items-center gap-2 px-4 py-2.5 rounded-full bg-[#163326] text-[#FFCC00] border-2 border-[#FFCC00] shadow-xl text-xs font-bold uppercase tracking-wider cursor-pointer"
          >
            <MapIcon className="w-4 h-4" />
            Map
          </button>
        )}

        {activeTab === 'bookings' && (
          <div className="flex-1 overflow-y-auto">
            <BookingsView
              bookings={tripData.bookings}
              placesById={placesById}
              edits={edits}
              focusedBookingId={focusedBookingId}
              onUpdateBookingEdit={handleUpdateBookingEdit}
              onViewPlaceOnMap={(placeId) => {
                setSelectedPlaceId(placeId);
                setActiveTab('map');
              }}
            />
          </div>
        )}

        {activeTab === 'packing' && (
          <div className="flex-1 overflow-y-auto">
            <PackingView
              defaultItems={tripData.packing}
              edits={edits}
              onTogglePacked={handleTogglePacked}
              onAddCustomItem={handleAddCustomPacking}
              onRemoveItem={handleRemovePacking}
              onResetPacking={handleResetPacking}
            />
          </div>
        )}

        {activeTab === 'budget' && (
          <div className="flex-1 overflow-y-auto">
            <BudgetView
              defaultItems={tripData.budget}
              defaultTravelers={tripData.meta.defaultTravelers}
              edits={edits}
              onToggleInclude={handleToggleBudgetInclude}
              onChangeCost={handleChangeBudgetCost}
              onChangeTravelers={handleChangeTravelers}
              onAddCustomBudgetItem={handleAddCustomBudget}
              onRemoveCustomBudgetItem={handleRemoveCustomBudget}
              onResetBudget={handleResetBudget}
            />
          </div>
        )}
      </main>

      {/* Mobile Fixed Bottom Nav */}
      <nav
        aria-label="Mobile navigation"
        className="lg:hidden fixed bottom-0 left-0 right-0 z-40 bg-[#163326] border-t border-[#2D6A4F]/60 px-2 pt-1.5 pb-[calc(0.45rem+env(safe-area-inset-bottom))]"
      >
        <div className="grid grid-cols-5 gap-1">
          {(
            [
              ['plan', 'Plan', CalendarDays],
              ['map', 'Map', MapIcon],
              ['bookings', 'Bookings', Ticket],
              ['packing', 'Packing', CheckSquare],
              ['budget', 'Budget', DollarSign],
            ] as [AppTab, string, typeof CalendarDays][]
          ).map(([id, label, Icon]) => {
            const active = activeTab === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => setActiveTab(id)}
                className={`flex flex-col items-center justify-center py-1 rounded-lg transition-colors cursor-pointer ${
                  active
                    ? 'text-[#FFCC00] bg-[#0E2018]'
                    : 'text-[#FAF7F0]/70 hover:text-[#FAF7F0]'
                }`}
              >
                <Icon className="w-4 h-4" />
                <span className="text-[10px] font-semibold mt-0.5">{label}</span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* Sync & Tools Modal */}
      <SyncModal
        isOpen={syncOpen}
        onClose={() => setSyncOpen(false)}
        edits={edits}
        passphrase={passphrase}
        onImportEdits={(next) => updateEdits(() => next)}
        onLockApp={handleLockApp}
      />
    </div>
  );
}

export default App;
