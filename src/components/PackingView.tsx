import { useMemo, useState, type FormEvent } from 'react';
import {
  CheckSquare,
  Plus,
  RotateCcw,
  Square,
  Star,
  Trash2,
} from 'lucide-react';
import type { PackingCategory, PackingItem, UserEdits } from '../types';

interface PackingViewProps {
  defaultItems: PackingItem[];
  edits: UserEdits;
  onTogglePacked: (id: string) => void;
  onAddCustomItem: (name: string, category: PackingCategory, critical: boolean) => void;
  onRemoveItem: (id: string) => void;
  onResetPacking: () => void;
}

const CATEGORIES: PackingCategory[] = [
  'Documents & Criticals',
  'Rainforest, Swim & Adventure',
  'City, Food & Nightlife',
  'Car, Tech & Flights',
  'Toiletries & Health',
];

type PackingFilter = 'all' | 'remaining' | 'packed' | 'critical';

export function PackingView({
  defaultItems,
  edits,
  onTogglePacked,
  onAddCustomItem,
  onRemoveItem,
  onResetPacking,
}: PackingViewProps) {
  const [filter, setFilter] = useState<PackingFilter>('all');
  const [newName, setNewName] = useState('');
  const [newCategory, setNewCategory] = useState<PackingCategory>(
    'Documents & Criticals'
  );
  const [newCritical, setNewCritical] = useState(false);

  const checkedSet = useMemo(
    () => new Set(edits.packing.checkedIds),
    [edits.packing.checkedIds]
  );
  const removedSet = useMemo(
    () => new Set(edits.packing.removedIds),
    [edits.packing.removedIds]
  );

  const allItems = useMemo(() => {
    const activeDefaults = defaultItems
      .filter((it) => !removedSet.has(it.id))
      .map((it) => ({ ...it, isCustom: false }));
    const customs = edits.packing.customItems.map((it) => ({
      ...it,
      isCustom: true,
    }));
    return [...activeDefaults, ...customs];
  }, [defaultItems, removedSet, edits.packing.customItems]);

  const totalCount = allItems.length;
  const packedCount = allItems.filter((it) => checkedSet.has(it.id)).length;
  const criticalRemaining = allItems.filter(
    (it) => it.critical && !checkedSet.has(it.id)
  ).length;
  const pct = totalCount > 0 ? Math.round((packedCount / totalCount) * 100) : 0;

  const matchesFilter = (item: PackingItem) => {
    const packed = checkedSet.has(item.id);
    if (filter === 'remaining') return !packed;
    if (filter === 'packed') return packed;
    if (filter === 'critical') return Boolean(item.critical);
    return true;
  };

  const handleAdd = (e: FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) return;
    onAddCustomItem(newName.trim(), newCategory, newCritical);
    setNewName('');
    setNewCritical(false);
  };

  return (
    <div className="max-w-4xl mx-auto px-3.5 sm:px-6 py-5 space-y-6 pb-24 lg:pb-12">
      {/* Header + Progress */}
      <div className="rounded-2xl bg-[#163326] text-[#FAF7F0] p-4 sm:p-6 border-t-4 border-[#FFCC00] shadow-md">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[#FFCC00]">
              Pre-Departure Checklist · Ready for Tomorrow
            </p>
            <h2 className="font-serif-display text-2xl sm:text-3xl font-semibold mt-0.5">
              Expedition Packing List
            </h2>
          </div>
          <div className="text-right">
            <span className="font-mono-tabular text-2xl font-bold text-[#FFCC00]">
              {packedCount}/{totalCount}
            </span>
            <p className="text-[11px] text-[#FAF7F0]/75">
              {criticalRemaining > 0
                ? `${criticalRemaining} must-have left`
                : 'All must-haves packed!'}
            </p>
          </div>
        </div>

        {/* Progress Bar */}
        <div className="mt-4 h-2.5 w-full rounded-full bg-[#0E2018] overflow-hidden">
          <div
            className="h-full bg-[#FFCC00] transition-all duration-300"
            style={{ width: `${pct}%` }}
          />
        </div>

        {/* Filter Chips */}
        <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 flex-wrap">
            {(
              [
                ['all', 'All'],
                ['remaining', 'Remaining'],
                ['critical', 'Must-Have'],
                ['packed', 'Packed'],
              ] as [PackingFilter, string][]
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => setFilter(id)}
                className={`px-3 py-1 rounded-full text-xs font-semibold transition-colors cursor-pointer ${
                  filter === id
                    ? 'bg-[#FFCC00] text-[#141E1A]'
                    : 'bg-[#0E2018]/70 text-[#FAF7F0]/80 hover:bg-[#0E2018]'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={onResetPacking}
            className="inline-flex items-center gap-1 text-[11px] text-[#FAF7F0]/70 hover:text-[#FFCC00] cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Reset checks
          </button>
        </div>
      </div>

      {/* Add Custom Item Bar */}
      <form
        onSubmit={handleAdd}
        className="rounded-xl bg-white border border-[#E5DFD2] p-3.5 shadow-xs flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5"
      >
        <input
          type="text"
          value={newName}
          onChange={(e) => setNewName(e.target.value)}
          placeholder="Add packing item (e.g. GoPro, Dramamine, snorkel mask)…"
          className="flex-1 bg-[#FAF7F0] border border-[#D9D1C0] focus:border-[#163326] focus:outline-none rounded-lg px-3 py-2 text-sm text-[#141E1A]"
        />
        <select
          aria-label="Packing category"
          value={newCategory}
          onChange={(e) => setNewCategory(e.target.value as PackingCategory)}
          className="bg-[#FAF7F0] border border-[#D9D1C0] rounded-lg px-2.5 py-2 text-xs font-medium text-[#141E1A]"
        >
          {CATEGORIES.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>
        <label className="inline-flex items-center gap-1.5 text-xs font-medium text-[#141E1A] px-1 cursor-pointer">
          <input
            type="checkbox"
            checked={newCritical}
            onChange={(e) => setNewCritical(e.target.checked)}
            className="accent-[#163326] w-4 h-4"
          />
          Must-Have
        </label>
        <button
          type="submit"
          disabled={!newName.trim()}
          className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg bg-[#163326] hover:bg-[#1B4332] disabled:opacity-45 text-[#FFCC00] text-xs font-semibold cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          Add
        </button>
      </form>

      {/* Category Sections */}
      <div className="space-y-5">
        {CATEGORIES.map((cat) => {
          const catAll = allItems.filter((it) => it.category === cat);
          const catVisible = catAll.filter(matchesFilter);
          if (!catVisible.length) return null;

          const catPacked = catAll.filter((it) => checkedSet.has(it.id)).length;

          return (
            <section
              key={cat}
              className="rounded-xl bg-white border border-[#E5DFD2] shadow-xs overflow-hidden"
            >
              <div className="px-4 py-3 bg-[#FAF7F0] border-b border-[#E5DFD2] flex items-center justify-between gap-2">
                <h3 className="font-serif-display text-lg font-semibold text-[#163326]">
                  {cat}
                </h3>
                <span className="font-mono-tabular text-xs font-semibold text-[#2D6A4F] bg-[#2D6A4F]/10 px-2 py-0.5 rounded">
                  {catPacked}/{catAll.length}
                </span>
              </div>

              <div className="divide-y divide-[#EFE9DC]">
                {catVisible.map((item) => {
                  const isChecked = checkedSet.has(item.id);
                  return (
                    <div
                      key={item.id}
                      className={`flex items-center justify-between gap-3 px-4 py-3 transition-colors ${
                        isChecked ? 'bg-[#FAF7F0]/60' : 'hover:bg-[#FAF7F0]/40'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => onTogglePacked(item.id)}
                        className="flex items-start gap-3 flex-1 text-left cursor-pointer"
                      >
                        {isChecked ? (
                          <CheckSquare className="w-5 h-5 text-[#2D6A4F] shrink-0 mt-0.5" />
                        ) : (
                          <Square className="w-5 h-5 text-[#9A6B2F] shrink-0 mt-0.5" />
                        )}
                        <div className="min-w-0">
                          <span
                            className={`text-sm leading-snug block ${
                              isChecked
                                ? 'line-through text-[#55615B]'
                                : 'text-[#141E1A] font-medium'
                            }`}
                          >
                            {item.name}
                          </span>
                          <div className="flex items-center gap-1.5 flex-wrap mt-1">
                            {item.critical && (
                              <span className="inline-flex items-center gap-0.5 text-[10px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded bg-[#FFCC00]/30 text-[#574200]">
                                <Star className="w-2.5 h-2.5 fill-current" />
                                Must-Have
                              </span>
                            )}
                            {item.tripContext && (
                              <span className="text-[10px] font-medium text-[#1F4E5F] bg-[#1F4E5F]/10 px-1.5 py-0.5 rounded">
                                {item.tripContext}
                              </span>
                            )}
                          </div>
                        </div>
                      </button>

                      {item.isCustom && (
                        <button
                          type="button"
                          onClick={() => onRemoveItem(item.id)}
                          aria-label={`Remove ${item.name}`}
                          className="p-1.5 text-[#55615B] hover:text-[#C85A32] cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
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
