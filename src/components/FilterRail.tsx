"use client";

import { useState } from "react";
import { ChevronDown, ChevronRight, RotateCcw } from "lucide-react";
import { FilterState } from "@/types/inventory";
import { SCENARIO_PRESETS } from "@/lib/filterEngine";

interface FilterRailProps {
  draft: FilterState;
  hasPendingChanges: boolean;
  options: {
    platforms: string[];
    mediaTypes: string[];
    environments: string[];
    geographies: string[];
    categories: string[];
    languages: string[];
    affinities: string[];
    genders: string[];
    ages: string[];
    incomes: string[];
  };
  onChangeDraft: (updater: (prev: FilterState) => FilterState) => void;
  onApplyPreset: (filters: FilterState) => void;
  onApply: () => void;
  onClearAll: () => void;
}

function AccordionGroup({
  title,
  count,
  defaultOpen = false,
  children,
}: {
  title: string;
  count?: number;
  defaultOpen?: boolean;
  children: React.ReactNode;
}) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <div className="border-b border-stone-200/80 py-2.5">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className="flex w-full items-center justify-between text-left text-xs font-semibold text-[#0F172A] hover:text-indigo-700"
      >
        <span className="flex items-center gap-1.5">
          {open ? (
            <ChevronDown className="h-3.5 w-3.5 text-slate-400" />
          ) : (
            <ChevronRight className="h-3.5 w-3.5 text-slate-400" />
          )}
          {title}
        </span>
        {count !== undefined && count > 0 && (
          <span className="rounded-full bg-indigo-600 px-1.5 py-0.5 text-[10px] font-bold text-white">
            {count}
          </span>
        )}
      </button>
      {open && <div className="mt-2 space-y-1 pl-5">{children}</div>}
    </div>
  );
}

function CheckboxList({
  items,
  selected,
  onToggle,
}: {
  items: string[];
  selected: string[];
  onToggle: (val: string) => void;
}) {
  return (
    <div className="max-h-36 space-y-1 overflow-y-auto pr-1">
      {items.map((item) => {
        const checked = selected.includes(item);
        return (
          <label
            key={item}
            className="flex cursor-pointer items-center gap-2 rounded px-1 py-0.5 text-xs text-slate-700 hover:bg-stone-100"
          >
            <input
              type="checkbox"
              checked={checked}
              onChange={() => onToggle(item)}
              className="h-3.5 w-3.5 rounded border-stone-300 text-indigo-600 focus:ring-indigo-500"
            />
            <span className="truncate">{item}</span>
          </label>
        );
      })}
    </div>
  );
}

export function FilterRail({
  draft,
  hasPendingChanges,
  options,
  onChangeDraft,
  onApplyPreset,
  onApply,
  onClearAll,
}: FilterRailProps) {
  const toggleArray = (key: keyof FilterState, val: string) => {
    onChangeDraft((prev) => {
      const arr = prev[key] as string[];
      const next = arr.includes(val) ? arr.filter((x) => x !== val) : [...arr, val];
      return { ...prev, [key]: next };
    });
  };

  return (
    <aside className="flex h-[calc(100vh-56px)] w-[290px] shrink-0 flex-col border-r border-[#E7E5E4] bg-white">
      <div className="flex-1 overflow-y-auto px-4 py-3">
        {/* Quick Scenario Presets */}
        <div className="mb-3 border-b border-stone-200 pb-3">
          <div className="mb-2 text-[10px] font-bold uppercase tracking-wider text-slate-400">
            Quick Scenario Presets
          </div>
          <div className="flex flex-wrap gap-1.5">
            {SCENARIO_PRESETS.map((preset) => (
              <button
                key={preset.id}
                type="button"
                onClick={() => onApplyPreset(preset.filters)}
                className="rounded-lg border border-[#E7E5E4] bg-[#F5F4EF] px-2.5 py-1 text-[11px] font-medium text-slate-700 transition-colors hover:border-indigo-300 hover:bg-indigo-50 hover:text-indigo-800"
              >
                {preset.label}
              </button>
            ))}
          </div>
        </div>

        <div className="mb-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">
          Inventory Specs
        </div>

        <AccordionGroup title="Platform" count={draft.platforms.length}>
          <CheckboxList
            items={options.platforms}
            selected={draft.platforms}
            onToggle={(v) => toggleArray("platforms", v)}
          />
        </AccordionGroup>

        <AccordionGroup title="Media Type" count={draft.mediaTypes.length} defaultOpen>
          <CheckboxList
            items={options.mediaTypes}
            selected={draft.mediaTypes}
            onToggle={(v) => toggleArray("mediaTypes", v)}
          />
        </AccordionGroup>

        <AccordionGroup title="Environment" count={draft.environments.length}>
          <CheckboxList
            items={options.environments}
            selected={draft.environments}
            onToggle={(v) => toggleArray("environments", v)}
          />
        </AccordionGroup>

        <AccordionGroup title="Geography" count={draft.geographies.length}>
          <CheckboxList
            items={options.geographies}
            selected={draft.geographies}
            onToggle={(v) => toggleArray("geographies", v)}
          />
        </AccordionGroup>

        <AccordionGroup title="Content Category" count={draft.categories.length}>
          <CheckboxList
            items={options.categories}
            selected={draft.categories}
            onToggle={(v) => toggleArray("categories", v)}
          />
        </AccordionGroup>

        <AccordionGroup title="Language" count={draft.languages.length} defaultOpen>
          <CheckboxList
            items={options.languages}
            selected={draft.languages}
            onToggle={(v) => toggleArray("languages", v)}
          />
        </AccordionGroup>

        <AccordionGroup
          title="CPM & Quality Tier"
          count={(draft.maxFloorCpm < 400 ? 1 : 0) + (draft.maxCpm < 400 ? 1 : 0) + (draft.qualityTier === "Premium" ? 1 : 0)}
          defaultOpen
        >
          <div className="space-y-2.5 pr-1">
            <div>
              <div className="flex justify-between text-[11px] text-slate-600">
                <span>Floor CPM</span>
                <span className="font-semibold tabular-nums">
                  {draft.maxFloorCpm >= 400 ? "Any" : `<= ₹${draft.maxFloorCpm}`}
                </span>
              </div>
              <input
                type="range"
                min={50}
                max={400}
                step={5}
                value={draft.maxFloorCpm}
                onChange={(e) =>
                  onChangeDraft((d) => ({ ...d, maxFloorCpm: Number(e.target.value) }))
                }
                className="mt-1 h-1.5 w-full accent-indigo-600"
              />
            </div>

            <div>
              <div className="flex justify-between text-[11px] text-slate-600">
                <span>Max Indicative CPM</span>
                <span className="font-semibold tabular-nums">
                  {draft.maxCpm >= 400 ? "Any" : `<= ₹${draft.maxCpm}`}
                </span>
              </div>
              <input
                type="range"
                min={70}
                max={400}
                step={5}
                value={draft.maxCpm}
                onChange={(e) =>
                  onChangeDraft((d) => ({ ...d, maxCpm: Number(e.target.value) }))
                }
                className="mt-1 h-1.5 w-full accent-indigo-600"
              />
            </div>

            <label className="flex cursor-pointer items-center gap-2 text-xs font-medium text-slate-700">
              <input
                type="checkbox"
                checked={draft.qualityTier === "Premium"}
                onChange={(e) =>
                  onChangeDraft((d) => ({
                    ...d,
                    qualityTier: e.target.checked ? "Premium" : "All",
                  }))
                }
                className="h-3.5 w-3.5 rounded border-stone-300 text-indigo-600 focus:ring-indigo-500"
              />
              Premium Tier Only
            </label>
          </div>
        </AccordionGroup>

        <div className="mb-1 mt-3 text-[10px] font-bold uppercase tracking-wider text-slate-400">
          Audience &amp; Demographics
        </div>

        <AccordionGroup title="Affinity" count={draft.affinities.length}>
          <CheckboxList
            items={options.affinities}
            selected={draft.affinities}
            onToggle={(v) => toggleArray("affinities", v)}
          />
        </AccordionGroup>

        <AccordionGroup title="Gender" count={draft.genders.length}>
          <CheckboxList
            items={options.genders}
            selected={draft.genders}
            onToggle={(v) => toggleArray("genders", v)}
          />
        </AccordionGroup>

        <AccordionGroup title="Age" count={draft.ages.length}>
          <CheckboxList
            items={options.ages}
            selected={draft.ages}
            onToggle={(v) => toggleArray("ages", v)}
          />
        </AccordionGroup>

        <AccordionGroup title="Household Income" count={draft.incomes.length}>
          <CheckboxList
            items={options.incomes}
            selected={draft.incomes}
            onToggle={(v) => toggleArray("incomes", v)}
          />
        </AccordionGroup>
      </div>

      {/* Sticky Bottom Action Footer */}
      <div className="flex items-center gap-2 border-t border-[#E7E5E4] bg-[#F5F4EF] px-4 py-3">
        <button
          type="button"
          onClick={onClearAll}
          className="inline-flex items-center justify-center gap-1 rounded-lg border border-[#E7E5E4] bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-stone-50"
        >
          <RotateCcw className="h-3.5 w-3.5" />
          Clear All
        </button>
        <button
          type="button"
          onClick={onApply}
          className={`flex-1 rounded-lg px-4 py-2 text-xs font-bold text-white transition-colors ${
            hasPendingChanges
              ? "bg-[#141229] ring-2 ring-indigo-300 hover:bg-indigo-950"
              : "bg-[#141229] hover:bg-indigo-950"
          }`}
        >
          ✓ Apply Filters
        </button>
      </div>
    </aside>
  );
}
