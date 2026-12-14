import {
  ChevronRight,
  Clock,
  ExternalLink,
  Map as MapIcon,
  MapPin,
  Navigation,
  Phone,
  Sparkles,
} from 'lucide-react';
import type { ItineraryItem, Place, TripDay, UserEdits } from '../types';
import { CATEGORY_STYLES, getStatusBadgeClass } from '../lib/theme';
import {
  formatDistanceMiles,
  getAppleMapsDirUrl,
  getGoogleMapsDirUrl,
  haversineMiles,
  type UpNextResult,
} from '../lib/navigation';

interface ItineraryViewProps {
  days: TripDay[];
  activeDay: TripDay;
  todayDateIso: string;
  onSelectDay: (dayId: string) => void;
  placesById: Map<string, Place>;
  selectedPlaceId: string | null;
  onSelectPlace: (placeId: string) => void;
  onOpenMobileMap: (placeId?: string) => void;
  onOpenBookings: (bookingId?: string) => void;
  upNext: UpNextResult | null;
  edits: UserEdits;
  userCoords: { lat: number; lng: number } | null;
  gpsOutsidePR: boolean;
}

export function ItineraryView({
  days,
  activeDay,
  todayDateIso,
  onSelectDay,
  placesById,
  selectedPlaceId,
  onSelectPlace,
  onOpenMobileMap,
  onOpenBookings,
  upNext,
  edits,
  userCoords,
  gpsOutsidePR,
}: ItineraryViewProps) {
  const getEffectiveAddress = (place?: Place, fallback?: string): string | undefined => {
    if (!place) return fallback;
    const custom = place.bookingId
      ? edits.bookings[place.bookingId]?.exactAddress?.trim()
      : undefined;
    return custom || fallback || place.address;
  };

  const getEffectiveStatus = (item: ItineraryItem, place?: Place): string | undefined => {
    if (place?.bookingId) {
      const override = edits.bookings[place.bookingId]?.statusOverride;
      if (override) return override;
    }
    return item.status;
  };

  const upNextPlace = upNext?.item.placeId ? placesById.get(upNext.item.placeId) : undefined;
  const upNextDist =
    upNextPlace && userCoords && !gpsOutsidePR
      ? haversineMiles(userCoords.lat, userCoords.lng, upNextPlace.lat, upNextPlace.lng)
      : null;

  return (
    <div className="flex flex-col h-full">
      {/* Sticky Horizontal Day Strip */}
      <div className="sticky top-0 z-20 bg-[#FAF7F0]/95 backdrop-blur-md border-b border-[#E5DFD2] px-3 sm:px-5 py-2.5">
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
          {days.map((day) => {
            const isActive = day.id === activeDay.id;
            const isToday = day.dateIso === todayDateIso;
            return (
              <button
                key={day.id}
                type="button"
                onClick={() => onSelectDay(day.id)}
                className={`relative shrink-0 px-3 py-1.5 rounded-lg text-left transition-all cursor-pointer border ${
                  isActive
                    ? 'bg-[#163326] text-[#FAF7F0] border-[#163326] shadow-sm'
                    : 'bg-white text-[#141E1A] border-[#E5DFD2] hover:border-[#1B4332]/40'
                }`}
              >
                <div className="flex items-center gap-1.5">
                  <span
                    className={`text-xs font-semibold ${
                      isActive ? 'text-[#FFCC00]' : 'text-[#141E1A]'
                    }`}
                  >
                    {day.shortDate}
                  </span>
                  {isToday && (
                    <span className="text-[9px] font-bold uppercase tracking-wider px-1.5 py-0.2 rounded bg-[#FFCC00] text-[#141E1A]">
                      Today
                    </span>
                  )}
                </div>
              </button>
            );
          })}
        </div>
      </div>

      <div className="flex-1 overflow-y-auto px-3.5 sm:px-5 py-4 space-y-4 pb-24 lg:pb-8">
        {/* Up Next Dispatch Callout */}
        {upNext && (
          <div className="rounded-xl bg-[#163326] text-[#FAF7F0] p-3.5 border-l-4 border-[#FFCC00] shadow-md">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <div className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.18em] text-[#FFCC00]">
                  <Sparkles className="w-3 h-3" />
                  <span>
                    {upNext.isPreTrip
                      ? 'First Up · Trip Starts Tue Dec 15'
                      : upNext.isPostTrip
                        ? 'Final Stop · Expedition Wrap'
                        : `Up Next · ${upNext.day.shortDate}`}
                  </span>
                </div>
                <p className="font-serif-display text-base sm:text-lg font-semibold mt-0.5 truncate">
                  {upNext.item.placeName || upNext.item.plan}
                </p>
                <p className="text-xs text-[#FAF7F0]/75 flex items-center gap-2 mt-0.5 flex-wrap">
                  <span className="font-mono-tabular text-[#FFCC00]/95">
                    {upNext.item.timeLabel}
                  </span>
                  {upNext.item.placeName && (
                    <span>· {upNext.item.plan}</span>
                  )}
                  {upNextDist !== null && (
                    <span className="font-mono-tabular text-[#95D5B2]">
                      · {formatDistanceMiles(upNextDist)} away
                    </span>
                  )}
                </p>
              </div>
              {upNextPlace && (
                <a
                  href={getGoogleMapsDirUrl(
                    upNextPlace,
                    edits.bookings[upNextPlace.bookingId ?? '']?.exactAddress,
                    upNext.day.defaultTravelMode
                  )}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="shrink-0 inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#FFCC00] hover:bg-[#FFD633] text-[#141E1A] text-xs font-bold transition-colors"
                >
                  <Navigation className="w-3.5 h-3.5" />
                  Go
                </a>
              )}
            </div>
          </div>
        )}

        {/* Day Masthead */}
        <div className="border-b border-[#E5DFD2] pb-3">
          <div className="flex items-center justify-between gap-2">
            <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[#9A6B2F]">
              {activeDay.displayDate} · {activeDay.region}
            </p>
            <span className="text-[11px] font-mono-tabular text-[#55615B]">
              {activeDay.items.length} entries
            </span>
          </div>
          <h2 className="font-serif-display text-2xl font-semibold text-[#141E1A] mt-1 leading-tight">
            {activeDay.title}
          </h2>
        </div>

        {/* Chronological Timeline Cards */}
        <div className="space-y-3">
          {activeDay.items.map((item) => {
            const primaryPlace = item.placeId ? placesById.get(item.placeId) : undefined;
            const subPlaces = (item.subPlaceIds ?? [])
              .map((id) => placesById.get(id))
              .filter((p): p is Place => Boolean(p));

            const isSelected = Boolean(
              primaryPlace && selectedPlaceId === primaryPlace.id
            );
            const effectiveStatus = getEffectiveStatus(item, primaryPlace);
            const effectiveAddress = getEffectiveAddress(
              primaryPlace,
              item.addressArea
            );
            const hasCustomAddress = Boolean(
              primaryPlace?.bookingId &&
                edits.bookings[primaryPlace.bookingId]?.exactAddress?.trim()
            );
            const catStyle = primaryPlace
              ? CATEGORY_STYLES[primaryPlace.category]
              : null;

            const vaultCode = primaryPlace?.bookingId
              ? edits.bookings[primaryPlace.bookingId]?.confirmationCode?.trim()
              : undefined;

            return (
              <article
                key={item.id}
                onClick={() => {
                  if (primaryPlace) onSelectPlace(primaryPlace.id);
                }}
                className={`rounded-xl border transition-all ${
                  item.isTransit
                    ? 'bg-[#F4EFE4] border-dashed border-[#D3CAB7] px-3.5 py-2.5'
                    : isSelected
                      ? 'bg-white border-2 border-[#163326] shadow-md p-3.5 sm:p-4 cursor-pointer'
                      : 'bg-white border-[#E5DFD2] hover:border-[#2D6A4F]/50 shadow-xs p-3.5 sm:p-4'
                } ${primaryPlace && !item.isTransit ? 'cursor-pointer' : ''}`}
              >
                <div className="flex items-start justify-between gap-2.5">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="inline-flex items-center gap-1 font-mono-tabular text-xs font-semibold text-[#163326] bg-[#FAF7F0] border border-[#E5DFD2] px-2 py-0.5 rounded">
                      <Clock className="w-3 h-3 text-[#9A6B2F]" />
                      {item.timeLabel}
                    </span>
                    {catStyle && (
                      <span
                        className={`inline-flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wider px-2 py-0.5 rounded border ${catStyle.bgTint} ${catStyle.textColor} ${catStyle.borderColor}`}
                      >
                        <span
                          className="w-1.5 h-1.5 rounded-full"
                          style={{ backgroundColor: catStyle.color }}
                        />
                        {primaryPlace?.typeLabel}
                      </span>
                    )}
                  </div>
                  {effectiveStatus && (
                    <span
                      className={`shrink-0 text-[10px] font-semibold uppercase tracking-wider px-2 py-0.5 rounded border ${getStatusBadgeClass(
                        effectiveStatus
                      )}`}
                    >
                      {effectiveStatus}
                    </span>
                  )}
                </div>

                <div className="mt-2">
                  <h3 className="font-serif-display text-lg font-semibold text-[#141E1A] leading-snug">
                    {item.placeName || item.plan}
                  </h3>
                  {item.placeName && (
                    <p className="text-xs font-semibold uppercase tracking-wider text-[#2D6A4F] mt-0.5">
                      {item.plan}
                    </p>
                  )}
                </div>

                {effectiveAddress && (
                  <p className="mt-1.5 text-xs text-[#55615B] flex items-start gap-1.5">
                    <MapPin className="w-3.5 h-3.5 shrink-0 mt-0.5 text-[#C85A32]" />
                    <span>
                      {effectiveAddress}
                      {hasCustomAddress && (
                        <span className="ml-1.5 text-[10px] font-semibold text-[#1B4332] bg-[#2D6A4F]/10 px-1.5 py-0.5 rounded">
                          Saved Address
                        </span>
                      )}
                    </span>
                  </p>
                )}

                {primaryPlace?.isApproximate && !hasCustomAddress && primaryPlace.bookingId && (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onOpenBookings(primaryPlace.bookingId);
                    }}
                    className="mt-1.5 inline-flex items-center gap-1 text-[11px] font-medium text-[#9A6B2F] hover:text-[#744D1D] underline underline-offset-2 cursor-pointer"
                  >
                    + Add exact Airbnb address in Bookings Vault
                    <ChevronRight className="w-3 h-3" />
                  </button>
                )}

                {vaultCode && (
                  <p className="mt-1.5 text-[11px] font-mono-tabular text-[#163326] bg-[#FFCC00]/20 border border-[#D1A700]/35 px-2 py-0.5 rounded inline-block">
                    Conf #: {vaultCode}
                  </p>
                )}

                {item.notes && (
                  <p className="mt-2 text-xs text-[#141E1A]/80 leading-relaxed bg-[#FAF7F0] border border-[#EAE4D7] rounded-lg px-2.5 py-1.5">
                    {item.notes}
                  </p>
                )}

                {/* Sub-stops (e.g. Wed Dec 16 5-stop DIY food crawl) */}
                {subPlaces.length > 0 && (
                  <div className="mt-3 pt-2.5 border-t border-[#EAE4D7] space-y-1.5">
                    <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-[#9A6B2F]">
                      Route Stops ({subPlaces.length})
                    </p>
                    <div className="space-y-1.5">
                      {subPlaces.map((sp, i) => (
                        <div
                          key={sp.id}
                          onClick={(e) => {
                            e.stopPropagation();
                            onSelectPlace(sp.id);
                          }}
                          className={`flex items-center justify-between gap-2 p-2 rounded-lg border text-xs transition-colors cursor-pointer ${
                            selectedPlaceId === sp.id
                              ? 'bg-[#FFCC00]/18 border-[#D1A700]'
                              : 'bg-[#FAF7F0] border-[#E5DFD2] hover:bg-white'
                          }`}
                        >
                          <div className="min-w-0">
                            <span className="font-mono-tabular font-bold text-[#C85A32] mr-1.5">
                              {i + 1}.
                            </span>
                            <span className="font-semibold text-[#141E1A]">
                              {sp.name}
                            </span>
                            {sp.notes && (
                              <span className="text-[#55615B] ml-1.5 text-[11px]">
                                — {sp.notes.split('·')[0].trim()}
                              </span>
                            )}
                          </div>
                          <div className="flex items-center gap-1 shrink-0">
                            <a
                              href={getGoogleMapsDirUrl(
                                sp,
                                undefined,
                                activeDay.defaultTravelMode
                              )}
                              target="_blank"
                              rel="noopener noreferrer"
                              onClick={(e) => e.stopPropagation()}
                              className="inline-flex items-center gap-1 px-2 py-1 rounded bg-[#163326] text-[#FFCC00] text-[10px] font-semibold"
                            >
                              <Navigation className="w-2.5 h-2.5" />
                              Route
                            </a>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Action Row */}
                {(primaryPlace || item.linkUrl || item.phone) && (
                  <div
                    className="mt-3 flex flex-wrap items-center gap-1.5"
                    onClick={(e) => e.stopPropagation()}
                  >
                    {primaryPlace && (
                      <>
                        <a
                          href={getGoogleMapsDirUrl(
                            primaryPlace,
                            hasCustomAddress ? effectiveAddress : undefined,
                            activeDay.defaultTravelMode
                          )}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#163326] hover:bg-[#1B4332] text-[#FFCC00] text-xs font-semibold transition-colors"
                        >
                          <Navigation className="w-3.5 h-3.5" />
                          Google Maps
                        </a>
                        <a
                          href={getAppleMapsDirUrl(
                            primaryPlace,
                            hasCustomAddress ? effectiveAddress : undefined,
                            activeDay.defaultTravelMode
                          )}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[#D9D1C0] hover:bg-[#FAF7F0] text-[#141E1A] text-xs font-medium transition-colors"
                        >
                          Apple Maps
                        </a>
                        <button
                          type="button"
                          onClick={() => onOpenMobileMap(primaryPlace.id)}
                          className="lg:hidden inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[#D9D1C0] text-[#1B4332] text-xs font-medium hover:bg-[#FAF7F0] cursor-pointer"
                        >
                          <MapIcon className="w-3.5 h-3.5" />
                          Pin
                        </button>
                      </>
                    )}

                    {item.phone && (
                      <a
                        href={`tel:${item.phone.replace(/[^\d+]/g, '')}`}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[#D9D1C0] text-[#163326] text-xs font-medium hover:bg-[#FAF7F0]"
                      >
                        <Phone className="w-3.5 h-3.5" />
                        Call
                      </a>
                    )}

                    {item.linkUrl && !item.linkUrl.includes('google.com/maps') && (
                      <a
                        href={item.linkUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[#D9D1C0] text-[#1F4E5F] text-xs font-medium hover:bg-[#FAF7F0]"
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                        {item.linkLabel || 'Open'}
                      </a>
                    )}
                  </div>
                )}
              </article>
            );
          })}
        </div>
      </div>
    </div>
  );
}
