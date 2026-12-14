export type PlaceCategory =
  | 'stay'
  | 'food'
  | 'bar'
  | 'history'
  | 'nature'
  | 'beach'
  | 'adventure'
  | 'logistics';

export interface Place {
  id: string;
  name: string;
  category: PlaceCategory;
  typeLabel: string;
  area: string;
  address: string;
  hours?: string;
  notes?: string;
  phone?: string;
  lat: number;
  lng: number;
  isApproximate?: boolean;
  googleMapsUrl?: string;
  externalUrl?: string;
  bookingId?: string;
}

export interface ItineraryItem {
  id: string;
  timeLabel: string;
  startMinutes?: number; // Minutes from midnight AST (0-1439) for Up Next detection
  plan: string;
  placeName?: string;
  placeId?: string;
  subPlaceIds?: string[];
  addressArea?: string;
  status?: string;
  notes?: string;
  phone?: string;
  linkUrl?: string;
  linkLabel?: string;
  isTransit?: boolean;
}

export interface TripDay {
  id: string;
  dateIso: string; // YYYY-MM-DD
  shortDate: string; // e.g. "Tue 15"
  displayDate: string; // e.g. "Tue, Dec 15"
  title: string;
  region: string;
  defaultTravelMode: 'walking' | 'driving';
  items: ItineraryItem[];
}

export type BookingGroup = 'action' | 'stay' | 'transport' | 'activity';

export interface BookingItem {
  id: string;
  item: string;
  when: string;
  group: BookingGroup;
  status: string;
  costFor2?: number;
  link?: string;
  notes?: string;
  phone?: string;
  deadlineIso?: string;
  deadlineLabel?: string;
  linkedPlaceId?: string;
  supportsAddressOverride?: boolean;
}

export type BudgetCategory = 'Lodging' | 'Activities' | 'Transport' | 'Food';

export interface BudgetItem {
  id: string;
  item: string;
  category: BudgetCategory;
  costFor2: number;
  included: boolean;
  source: string;
}

export type PackingCategory =
  | 'Documents & Criticals'
  | 'Rainforest, Swim & Adventure'
  | 'City, Food & Nightlife'
  | 'Car, Tech & Flights'
  | 'Toiletries & Health';

export interface PackingItem {
  id: string;
  name: string;
  category: PackingCategory;
  critical?: boolean;
  tripContext?: string;
}

export interface TripData {
  meta: {
    title: string;
    subtitle: string;
    startDate: string;
    endDate: string;
    timezone: string;
    defaultTravelers: number;
  };
  places: Place[];
  days: TripDay[];
  bookings: BookingItem[];
  budget: BudgetItem[];
  packing: PackingItem[];
}

export interface EncryptedEnvelope {
  v: number;
  alg: 'AES-GCM';
  kdf: 'PBKDF2-SHA256';
  iterations: number;
  salt: string;
  iv: string;
  ct: string;
}

export interface BookingEdit {
  statusOverride?: string;
  confirmationCode?: string;
  exactAddress?: string;
  doorNotes?: string;
}

export interface BudgetOverride {
  included?: boolean;
  costFor2?: number;
}

export interface CustomBudgetItem {
  id: string;
  item: string;
  category: BudgetCategory;
  costFor2: number;
  included: boolean;
  source: string;
}

export interface CustomPackingItem {
  id: string;
  name: string;
  category: PackingCategory;
  critical?: boolean;
  tripContext?: string;
}

export interface UserEdits {
  version: number;
  updatedAt: string;
  bookings: Record<string, BookingEdit>;
  budget: {
    travelers?: number;
    overrides: Record<string, BudgetOverride>;
    customItems: CustomBudgetItem[];
  };
  packing: {
    checkedIds: string[];
    removedIds: string[];
    customItems: CustomPackingItem[];
  };
}
