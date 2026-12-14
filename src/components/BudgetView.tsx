import { useMemo, useState, type FormEvent } from 'react';
import { Minus, Plus, RotateCcw, Trash2 } from 'lucide-react';
import type {
  BudgetCategory,
  BudgetItem,
  CustomBudgetItem,
  UserEdits,
} from '../types';

interface BudgetViewProps {
  defaultItems: BudgetItem[];
  defaultTravelers: number;
  edits: UserEdits;
  onToggleInclude: (id: string, nextVal: boolean) => void;
  onChangeCost: (id: string, cost: number) => void;
  onChangeTravelers: (travelers: number) => void;
  onAddCustomBudgetItem: (
    item: string,
    category: BudgetCategory,
    costFor2: number
  ) => void;
  onRemoveCustomBudgetItem: (id: string) => void;
  onResetBudget: () => void;
}

const CATEGORIES: BudgetCategory[] = [
  'Lodging',
  'Activities',
  'Transport',
  'Food',
];

const CAT_COLORS: Record<BudgetCategory, string> = {
  Lodging: '#1F4E5F',
  Activities: '#2D6A4F',
  Transport: '#9A6B2F',
  Food: '#C85A32',
};

function formatUSD(n: number): string {
  return n.toLocaleString('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

export function BudgetView({
  defaultItems,
  defaultTravelers,
  edits,
  onToggleInclude,
  onChangeCost,
  onChangeTravelers,
  onAddCustomBudgetItem,
  onRemoveCustomBudgetItem,
  onResetBudget,
}: BudgetViewProps) {
  const [newName, setNewName] = useState('');
  const [newCategory, setNewCategory] = useState<BudgetCategory>('Activities');
  const [newCost, setNewCost] = useState('');

  const travelers = edits.budget.travelers ?? defaultTravelers;

  const mergedItems = useMemo(() => {
    const base = defaultItems.map((it) => {
      const ov = edits.budget.overrides[it.id];
      return {
        ...it,
        included: ov?.included ?? it.included,
        costFor2: ov?.costFor2 ?? it.costFor2,
        isCustom: false,
      };
    });
    const custom = edits.budget.customItems.map((it: CustomBudgetItem) => {
      const ov = edits.budget.overrides[it.id];
      return {
        ...it,
        included: ov?.included ?? it.included,
        costFor2: ov?.costFor2 ?? it.costFor2,
        isCustom: true,
      };
    });
    return [...base, ...custom];
  }, [defaultItems, edits.budget.overrides, edits.budget.customItems]);

  const categoryTotals = useMemo(() => {
    const sums: Record<BudgetCategory, number> = {
      Lodging: 0,
      Activities: 0,
      Transport: 0,
      Food: 0,
    };
    for (const it of mergedItems) {
      if (it.included) {
        sums[it.category] += it.costFor2;
      }
    }
    return sums;
  }, [mergedItems]);

  const grandTotal =
    categoryTotals.Lodging +
    categoryTotals.Activities +
    categoryTotals.Transport +
    categoryTotals.Food;
  const perPerson = travelers > 0 ? grandTotal / travelers : 0;
  const withoutMealsPerPerson =
    travelers > 0 ? (grandTotal - categoryTotals.Food) / travelers : 0;

  const handleAdd = (e: FormEvent) => {
    e.preventDefault();
    const parsed = parseFloat(newCost);
    if (!newName.trim() || Number.isNaN(parsed) || parsed < 0) return;
    onAddCustomBudgetItem(newName.trim(), newCategory, parsed);
    setNewName('');
    setNewCost('');
  };

  return (
    <div className="max-w-4xl mx-auto px-3.5 sm:px-6 py-5 space-y-6 pb-24 lg:pb-12">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-3 border-b border-[#E5DFD2] pb-3">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[#9A6B2F]">
            Interactive Ledger · Excludes Flights
          </p>
          <h2 className="font-serif-display text-2xl sm:text-3xl font-semibold text-[#141E1A] mt-0.5">
            Expedition Budget
          </h2>
        </div>

        <button
          type="button"
          onClick={onResetBudget}
          className="inline-flex items-center gap-1.5 text-xs font-medium text-[#55615B] hover:text-[#141E1A] px-2.5 py-1.5 rounded-lg border border-[#D9D1C0] bg-white cursor-pointer"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          Reset to Excel Defaults
        </button>
      </div>

      {/* Hero Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="rounded-xl bg-[#163326] text-[#FAF7F0] p-4 border-t-4 border-[#FFCC00] shadow-md">
          <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-[#FFCC00]">
            Total for {travelers}
          </p>
          <p className="font-mono-tabular text-2xl sm:text-3xl font-bold mt-1">
            {formatUSD(grandTotal)}
          </p>
          <p className="text-[11px] text-[#FAF7F0]/70 mt-1">
            All included (`Y`) line items
          </p>
        </div>

        <div className="rounded-xl bg-white border border-[#E5DFD2] p-4 shadow-xs">
          <div className="flex items-center justify-between">
            <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-[#55615B]">
              Per Person
            </p>
            <div className="inline-flex items-center gap-1.5 bg-[#FAF7F0] border border-[#D9D1C0] rounded-md px-1.5 py-0.5">
              <button
                type="button"
                aria-label="Decrease travelers"
                onClick={() => onChangeTravelers(Math.max(1, travelers - 1))}
                className="p-0.5 text-[#141E1A] hover:text-[#C85A32] cursor-pointer"
              >
                <Minus className="w-3 h-3" />
              </button>
              <span className="font-mono-tabular text-xs font-bold px-1">
                {travelers}
              </span>
              <button
                type="button"
                aria-label="Increase travelers"
                onClick={() => onChangeTravelers(Math.min(10, travelers + 1))}
                className="p-0.5 text-[#141E1A] hover:text-[#2D6A4F] cursor-pointer"
              >
                <Plus className="w-3 h-3" />
              </button>
            </div>
          </div>
          <p className="font-mono-tabular text-2xl font-bold text-[#141E1A] mt-1">
            {formatUSD(perPerson)}
          </p>
          <p className="text-[11px] text-[#55615B] mt-1">
            Split across {travelers} travelers
          </p>
        </div>

        <div className="rounded-xl bg-white border border-[#E5DFD2] p-4 shadow-xs">
          <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-[#55615B]">
            Without Meals / PP
          </p>
          <p className="font-mono-tabular text-2xl font-bold text-[#1F4E5F] mt-1">
            {formatUSD(withoutMealsPerPerson)}
          </p>
          <p className="text-[11px] text-[#55615B] mt-1">
            Lodging + Activities + Transport
          </p>
        </div>
      </div>

      {/* Category Breakdown Bar */}
      <div className="rounded-xl bg-white border border-[#E5DFD2] p-4 shadow-xs space-y-3">
        <div className="h-3 w-full rounded-full overflow-hidden flex bg-[#FAF7F0]">
          {CATEGORIES.map((cat) => {
            const pct = grandTotal > 0 ? (categoryTotals[cat] / grandTotal) * 100 : 0;
            if (pct <= 0) return null;
            return (
              <div
                key={cat}
                style={{ width: `${pct}%`, backgroundColor: CAT_COLORS[cat] }}
                title={`${cat}: ${formatUSD(categoryTotals[cat])}`}
              />
            );
          })}
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
          {CATEGORIES.map((cat) => (
            <div key={cat} className="flex items-center justify-between text-xs">
              <span className="flex items-center gap-1.5 text-[#55615B] font-medium">
                <span
                  className="w-2.5 h-2.5 rounded-full shrink-0"
                  style={{ backgroundColor: CAT_COLORS[cat] }}
                />
                {cat}
              </span>
              <span className="font-mono-tabular font-semibold text-[#141E1A]">
                {formatUSD(categoryTotals[cat])}
              </span>
            </div>
          ))}
        </div>
      </div>

      {/* Add Custom Expense */}
      <form
        onSubmit={handleAdd}
        className="rounded-xl bg-white border border-[#E5DFD2] p-3.5 shadow-xs flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5"
      >
        <input
          type="text"
          value={newName}
          onChange={(e) => setNewName(e.target.value)}
          placeholder="Add custom expense item…"
          className="flex-1 bg-[#FAF7F0] border border-[#D9D1C0] focus:border-[#163326] focus:outline-none rounded-lg px-3 py-2 text-sm text-[#141E1A]"
        />
        <select
          aria-label="Expense category"
          value={newCategory}
          onChange={(e) => setNewCategory(e.target.value as BudgetCategory)}
          className="bg-[#FAF7F0] border border-[#D9D1C0] rounded-lg px-2.5 py-2 text-xs font-medium text-[#141E1A]"
        >
          {CATEGORIES.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>
        <input
          type="number"
          step="0.01"
          min="0"
          value={newCost}
          onChange={(e) => setNewCost(e.target.value)}
          placeholder="$ Cost"
          className="w-full sm:w-28 bg-[#FAF7F0] border border-[#D9D1C0] focus:border-[#163326] focus:outline-none rounded-lg px-3 py-2 text-sm font-mono-tabular text-[#141E1A]"
        />
        <button
          type="submit"
          disabled={!newName.trim() || !newCost}
          className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg bg-[#163326] hover:bg-[#1B4332] disabled:opacity-45 text-[#FFCC00] text-xs font-semibold cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          Add
        </button>
      </form>

      {/* Line Items by Category */}
      <div className="space-y-5">
        {CATEGORIES.map((cat) => {
          const items = mergedItems.filter((it) => it.category === cat);
          if (!items.length) return null;

          return (
            <section
              key={cat}
              className="rounded-xl bg-white border border-[#E5DFD2] shadow-xs overflow-hidden"
            >
              <div className="px-4 py-3 bg-[#FAF7F0] border-b border-[#E5DFD2] flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span
                    className="w-2.5 h-2.5 rounded-full"
                    style={{ backgroundColor: CAT_COLORS[cat] }}
                  />
                  <h3 className="font-serif-display text-lg font-semibold text-[#163326]">
                    {cat}
                  </h3>
                </div>
                <span className="font-mono-tabular text-sm font-bold text-[#141E1A]">
                  {formatUSD(categoryTotals[cat])}
                </span>
              </div>

              <div className="divide-y divide-[#EFE9DC]">
                {items.map((it) => (
                  <div
                    key={it.id}
                    className={`px-4 py-3 flex flex-wrap sm:flex-nowrap items-center justify-between gap-3 ${
                      !it.included ? 'opacity-60 bg-[#FAF7F0]/50' : ''
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0 flex-1">
                      <button
                        type="button"
                        role="switch"
                        aria-checked={it.included}
                        aria-label={`Include ${it.item}`}
                        onClick={() => onToggleInclude(it.id, !it.included)}
                        className={`shrink-0 px-2.5 py-1 rounded-md text-xs font-bold border transition-colors cursor-pointer ${
                          it.included
                            ? 'bg-[#2D6A4F] text-white border-[#1B4332]'
                            : 'bg-[#FAF7F0] text-[#55615B] border-[#D9D1C0]'
                        }`}
                      >
                        {it.included ? 'Y' : 'N'}
                      </button>
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-[#141E1A] truncate">
                          {it.item}
                        </p>
                        <p className="text-[11px] text-[#55615B]">{it.source}</p>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0 ml-auto">
                      <div className="relative">
                        <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-xs text-[#55615B] font-mono-tabular">
                          $
                        </span>
                        <input
                          type="number"
                          step="0.01"
                          min="0"
                          aria-label={`Cost for ${it.item}`}
                          value={it.costFor2}
                          onChange={(e) => {
                            const val = parseFloat(e.target.value);
                            onChangeCost(it.id, Number.isNaN(val) ? 0 : val);
                          }}
                          className="w-28 bg-[#FAF7F0] border border-[#D9D1C0] focus:border-[#163326] focus:outline-none rounded-lg pl-6 pr-2.5 py-1.5 text-right text-sm font-mono-tabular font-semibold text-[#141E1A]"
                        />
                      </div>
                      {it.isCustom && (
                        <button
                          type="button"
                          onClick={() => onRemoveCustomBudgetItem(it.id)}
                          aria-label={`Delete ${it.item}`}
                          className="p-1.5 text-[#55615B] hover:text-[#C85A32] cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </section>
          );
        })}
      </div>
    </div>
  );
}
