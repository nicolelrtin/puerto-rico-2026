import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  ExternalLink,
  KeyRound,
  MapPin,
  Navigation,
  Phone,
  ShieldAlert,
} from 'lucide-react';
import type {
  BookingEdit,
  BookingGroup,
  BookingItem,
  Place,
  UserEdits,
} from '../types';
import { getStatusBadgeClass } from '../lib/theme';
import { getGoogleMapsDirUrl } from '../lib/navigation';

interface BookingsViewProps {
  bookings: BookingItem[];
  placesById: Map<string, Place>;
  edits: UserEdits;
  focusedBookingId: string | null;
  onUpdateBookingEdit: (bookingId: string, patch: Partial<BookingEdit>) => void;
  onViewPlaceOnMap: (placeId: string) => void;
}

const GROUP_META: { id: BookingGroup; title: string; subtitle: string }[] = [
  {
    id: 'action',
    title: 'Action Needed & To Book',
    subtitle: 'Open items, cancel cutoff, and entry forms',
  },
  {
    id: 'stay',
    title: 'Stays & Lodging',
    subtitle: 'Add exact Airbnb addresses once hosts send check-in details',
  },
  {
    id: 'transport',
    title: 'Flights & Rental Car',
    subtitle: 'Flight locators, Enterprise pickup & insurance reminder',
  },
  {
    id: 'activity',
    title: 'Booked Activities',
    subtitle: 'Confirmed tours & passes',
  },
];

const STATUS_OPTIONS = [
  'Booked',
  'Confirm booked',
  'To book',
  'To do',
  'Booked – cancel if swapping',
  'Done',
  'Cancelled',
];

export function BookingsView({
  bookings,
  placesById,
  edits,
  focusedBookingId,
  onUpdateBookingEdit,
  onViewPlaceOnMap,
}: BookingsViewProps) {
  const [expandedIds, setExpandedIds] = useState<Record<string, boolean>>({});
  const [copiedId, setCopiedId] = useState<string | null>(null);

  useEffect(() => {
    if (focusedBookingId) {
      setExpandedIds((prev) => ({ ...prev, [focusedBookingId]: true }));
    }
  }, [focusedBookingId]);

  const toggleExpand = (id: string) => {
    setExpandedIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const handleCopy = async (id: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      setTimeout(() => setCopiedId((curr) => (curr === id ? null : curr)), 1800);
    } catch {
      // Ignore clipboard failure
    }
  };

  const bacardi = bookings.find((b) => b.id === 'bk-bacardi');
  const bacardiStatus =
    (bacardi && edits.bookings[bacardi.id]?.statusOverride) || bacardi?.status || '';

  return (
    <div className="max-w-4xl mx-auto px-3.5 sm:px-6 py-5 space-y-6 pb-24 lg:pb-12">
      {/* Page Header */}
      <div className="border-b border-[#E5DFD2] pb-3">
        <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[#9A6B2F]">
          Confirmations &amp; Logistics
        </p>
        <h2 className="font-serif-display text-2xl sm:text-3xl font-semibold text-[#141E1A] mt-0.5">
          Bookings &amp; Travel Vault
        </h2>
        <p className="text-xs sm:text-sm text-[#55615B] mt-1">
          Tap <span className="font-semibold text-[#163326]">Vault</span> on any booking to save confirmation numbers, door codes, or exact Airbnb addresses (saved locally on your device &amp; transferable via QR Sync).
        </p>
      </div>

      {/* Urgent Deadlines Callout */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        <div className="rounded-xl border-2 border-[#C85A32]/50 bg-[#FFF8F5] p-3.5 shadow-xs">
          <div className="flex items-start gap-2.5">
            <AlertTriangle className="w-5 h-5 text-[#C85A32] shrink-0 mt-0.5" />
            <div className="min-w-0 flex-1">
              <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-[#9F3F1E]">
                Refund Deadline · Fri Dec 18, 3:15 PM AST
              </p>
              <p className="text-sm font-semibold text-[#141E1A] mt-0.5">
                Casa Bacardí Mixology + Ferry ($222)
              </p>
              <p className="text-xs text-[#55615B] mt-1">
                Cancel 48+ hrs before Sun 3:15 PM for a full refund if swapping for Sunset Salsa &amp; Santurce.
              </p>
              <div className="mt-2 flex items-center gap-2 flex-wrap">
                <span
                  className={`text-[10px] font-semibold uppercase px-2 py-0.5 rounded border ${getStatusBadgeClass(
                    bacardiStatus
                  )}`}
                >
                  {bacardiStatus}
                </span>
                {bacardi?.link && (
                  <a
                    href={bacardi.link}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-xs font-semibold text-[#C85A32] hover:underline"
                  >
                    Manage tickets <ExternalLink className="w-3 h-3" />
                  </a>
                )}
              </div>
            </div>
          </div>
        </div>

        <div className="rounded-xl border-2 border-[#D1A700]/55 bg-[#FFFDF2] p-3.5 shadow-xs">
          <div className="flex items-start gap-2.5">
            <ShieldAlert className="w-5 h-5 text-[#9A6B2F] shrink-0 mt-0.5" />
            <div className="min-w-0 flex-1">
              <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-[#744D1D]">
                Critical Pre-Trip &amp; Departure Checks
              </p>
              <ul className="mt-1 space-y-1 text-xs text-[#141E1A]/90">
                <li>
                  • <span className="font-semibold">Before Thu:</span> Bring physical credit card + screenshot CC rental CDW &amp; auto liability for Enterprise.
                </li>
                <li>
                  • <span className="font-semibold">By Sun Dec 20:</span> Complete{' '}
                  <a
                    href="https://dicardcuracao.com"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="font-semibold text-[#1F4E5F] underline"
                  >
                    Curaçao Digital Immigration Card
                  </a>{' '}
                  before Mon 3:30 AM flight.
                </li>
              </ul>
            </div>
          </div>
        </div>
      </div>

      {/* Grouped Bookings */}
      <div className="space-y-6">
        {GROUP_META.map((grp) => {
          const items = bookings.filter((b) => b.group === grp.id);
          if (!items.length) return null;

          return (
            <section key={grp.id} className="space-y-2.5">
              <div>
                <h3 className="font-serif-display text-xl font-semibold text-[#163326]">
                  {grp.title}
                </h3>
                <p className="text-xs text-[#55615B]">{grp.subtitle}</p>
              </div>

              <div className="space-y-2.5">
                {items.map((b) => {
                  const edit = edits.bookings[b.id] ?? {};
                  const effectiveStatus = edit.statusOverride || b.status;
                  const isExpanded = Boolean(expandedIds[b.id]);
                  const linkedPlace = b.linkedPlaceId
                    ? placesById.get(b.linkedPlaceId)
                    : undefined;
                  const hasVaultInfo = Boolean(
                    edit.confirmationCode?.trim() ||
                      edit.exactAddress?.trim() ||
                      edit.doorNotes?.trim()
                  );

                  return (
                    <div
                      key={b.id}
                      className={`rounded-xl bg-white border transition-colors shadow-xs overflow-hidden ${
                        focusedBookingId === b.id
                          ? 'border-2 border-[#163326]'
                          : 'border-[#E5DFD2]'
                      }`}
                    >
                      <div className="p-3.5 sm:p-4">
                        <div className="flex flex-wrap items-start justify-between gap-2">
                          <div className="min-w-0">
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="font-mono-tabular text-[11px] font-semibold text-[#9A6B2F] bg-[#FAF7F0] border border-[#E5DFD2] px-2 py-0.5 rounded">
                                {b.when}
                              </span>
                              {typeof b.costFor2 === 'number' && (
                                <span className="font-mono-tabular text-[11px] font-semibold text-[#1F4E5F]">
                                  ${b.costFor2.toFixed(0)} for 2
                                </span>
                              )}
                            </div>
                            <h4 className="font-serif-display text-lg font-semibold text-[#141E1A] mt-1">
                              {b.item}
                            </h4>
                          </div>

                          <select
                            aria-label={`Status for ${b.item}`}
                            value={effectiveStatus}
                            onChange={(e) =>
                              onUpdateBookingEdit(b.id, {
                                statusOverride: e.target.value,
                              })
                            }
                            className={`text-[11px] font-semibold uppercase tracking-wider px-2.5 py-1 rounded-md border cursor-pointer focus:outline-none ${getStatusBadgeClass(
                              effectiveStatus
                            )}`}
                          >
                            {!STATUS_OPTIONS.includes(effectiveStatus) && (
                              <option value={effectiveStatus}>{effectiveStatus}</option>
                            )}
                            {STATUS_OPTIONS.map((opt) => (
                              <option key={opt} value={opt}>
                                {opt}
                              </option>
                            ))}
                          </select>
                        </div>

                        {b.notes && (
                          <p className="text-xs text-[#55615B] mt-1.5 leading-relaxed">
                            {b.notes}
                          </p>
                        )}

                        {edit.confirmationCode && (
                          <div className="mt-2 inline-flex items-center gap-2 bg-[#FFCC00]/20 border border-[#D1A700]/40 rounded-md px-2.5 py-1">
                            <span className="text-[11px] font-semibold text-[#574200]">
                              Conf #:
                            </span>
                            <span className="font-mono-tabular text-xs font-bold text-[#141E1A]">
                              {edit.confirmationCode}
                            </span>
                            <button
                              type="button"
                              onClick={() => handleCopy(b.id, edit.confirmationCode!)}
                              className="text-[#163326] hover:text-[#2D6A4F] cursor-pointer"
                              aria-label="Copy confirmation code"
                            >
                              {copiedId === b.id ? (
                                <Check className="w-3.5 h-3.5 text-[#2D6A4F]" />
                              ) : (
                                <Copy className="w-3.5 h-3.5" />
                              )}
                            </button>
                          </div>
                        )}

                        {edit.exactAddress && (
                          <p className="mt-1.5 text-xs text-[#1B4332] flex items-center gap-1.5 font-medium">
                            <MapPin className="w-3.5 h-3.5 shrink-0" />
                            <span>{edit.exactAddress}</span>
                          </p>
                        )}

                        {/* Action Bar */}
                        <div className="mt-3 flex flex-wrap items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => toggleExpand(b.id)}
                            className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold border transition-colors cursor-pointer ${
                              hasVaultInfo || isExpanded
                                ? 'bg-[#163326] text-[#FFCC00] border-[#163326]'
                                : 'bg-[#FAF7F0] text-[#163326] border-[#D9D1C0] hover:bg-white'
                            }`}
                          >
                            <KeyRound className="w-3.5 h-3.5" />
                            <span>{hasVaultInfo ? 'Vault Saved' : 'Add Confirmation / Vault'}</span>
                            {isExpanded ? (
                              <ChevronUp className="w-3.5 h-3.5" />
                            ) : (
                              <ChevronDown className="w-3.5 h-3.5" />
                            )}
                          </button>

                          {linkedPlace && (
                            <>
                              <a
                                href={getGoogleMapsDirUrl(
                                  linkedPlace,
                                  edit.exactAddress
                                )}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[#D9D1C0] text-[#141E1A] text-xs font-medium hover:bg-[#FAF7F0]"
                              >
                                <Navigation className="w-3.5 h-3.5 text-[#1B4332]" />
                                Navigate
                              </a>
                              <button
                                type="button"
                                onClick={() => onViewPlaceOnMap(linkedPlace.id)}
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[#D9D1C0] text-[#1B4332] text-xs font-medium hover:bg-[#FAF7F0] cursor-pointer"
                              >
                                <MapPin className="w-3.5 h-3.5" />
                                Pin
                              </button>
                            </>
                          )}

                          {b.phone && (
                            <a
                              href={`tel:${b.phone.replace(/[^\d+]/g, '')}`}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[#D9D1C0] text-[#163326] text-xs font-medium hover:bg-[#FAF7F0]"
                            >
                              <Phone className="w-3.5 h-3.5" />
                              Call
                            </a>
                          )}

                          {b.link && (
                            <a
                              href={b.link}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[#D9D1C0] text-[#1F4E5F] text-xs font-medium hover:bg-[#FAF7F0]"
                            >
                              <ExternalLink className="w-3.5 h-3.5" />
                              Open Link
                            </a>
                          )}
                        </div>
                      </div>

                      {/* Expandable Private Vault Drawer */}
                      {isExpanded && (
                        <div className="bg-[#FAF7F0] border-t border-[#E5DFD2] p-3.5 sm:p-4 space-y-3">
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                            <div>
                              <label className="block text-[11px] font-semibold uppercase tracking-wider text-[#55615B] mb-1">
                                Confirmation / Flight # / Locator
                              </label>
                              <input
                                type="text"
                                value={edit.confirmationCode ?? ''}
                                onChange={(e) =>
                                  onUpdateBookingEdit(b.id, {
                                    confirmationCode: e.target.value,
                                  })
                                }
                                placeholder="e.g. HMQ8X2 or UA 1420"
                                className="w-full bg-white border border-[#D9D1C0] focus:border-[#163326] focus:outline-none rounded-lg px-3 py-2 text-sm text-[#141E1A]"
                              />
                            </div>

                            {b.supportsAddressOverride && (
                              <div>
                                <label className="block text-[11px] font-semibold uppercase tracking-wider text-[#55615B] mb-1">
                                  Exact Street Address (updates Map Route!)
                                </label>
                                <input
                                  type="text"
                                  value={edit.exactAddress ?? ''}
                                  onChange={(e) =>
                                    onUpdateBookingEdit(b.id, {
                                      exactAddress: e.target.value,
                                    })
                                  }
                                  placeholder="Paste exact address from Airbnb"
                                  className="w-full bg-white border border-[#D9D1C0] focus:border-[#163326] focus:outline-none rounded-lg px-3 py-2 text-sm text-[#141E1A]"
                                />
                              </div>
                            )}
                          </div>

                          <div>
                            <label className="block text-[11px] font-semibold uppercase tracking-wider text-[#55615B] mb-1">
                              Door Code / Host Instructions / Private Notes
                            </label>
                            <textarea
                              rows={2}
                              value={edit.doorNotes ?? ''}
                              onChange={(e) =>
                                onUpdateBookingEdit(b.id, {
                                  doorNotes: e.target.value,
                                })
                              }
                              placeholder="Gate code, Wi-Fi, baggage drop notes, flight times…"
                              className="w-full bg-white border border-[#D9D1C0] focus:border-[#163326] focus:outline-none rounded-lg px-3 py-2 text-sm text-[#141E1A]"
                            />
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </section>
          );
        })}
      </div>
    </div>
  );
}
