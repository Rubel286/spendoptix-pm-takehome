"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  Briefcase,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Download,
  GitCompare,
  RefreshCw,
  Search,
  Sparkles,
  TrendingUp,
  X,
} from "lucide-react";
import rawInventory from "@/data/inventory.json";
import { FilterState, InventoryProperty } from "@/types/inventory";
import {
  computeFilteredReach,
  diagnoseEmptyFilters,
  formatUsers,
  INITIAL_FILTERS,
  matchesFilters,
  METRO_COLORS,
  parseBriefToFilters,
  TEST_BRIEF_FILTERS,
  TEST_BRIEF_TEXT,
  TOP_8_METROS,
} from "@/lib/filterEngine";
import { MultiSelectDropdown } from "@/components/MultiSelectDropdown";
import { PropertyDrawer } from "@/components/PropertyDrawer";
import { PropertyLogo } from "@/components/PropertyLogo";
import { CompareModal } from "@/components/CompareModal";
import { MediaPlanDrawer } from "@/components/MediaPlanDrawer";
import type { DemandOpportunity } from "@/app/api/demand-radar/route";

const INVENTORY = rawInventory as unknown as InventoryProperty[];

type SortKey =
  | "filteredReach"
  | "totalMau"
  | "cpm"
  | "floorCpm"
  | "femalePct"
  | "age2534Pct";

const CURATED_BUNDLES: { id: string; label: string; filters: FilterState }[] = [
  { id: "test-brief", label: "Test Brief: Women 25-34 Metros", filters: TEST_BRIEF_FILTERS },
  {
    id: "spx-ott-ctv",
    label: "SPX · Premium OTT & CTV Video",
    filters: { ...INITIAL_FILTERS, environments: ["OTT", "CTV"], mediaTypes: ["Video"], qualityTier: "Premium" },
  },
  {
    id: "spx-news",
    label: "SPX · Live News Cross-Screen",
    filters: { ...INITIAL_FILTERS, categories: ["News"], qualityTier: "Premium" },
  },
  {
    id: "spx-fast",
    label: "SPX · OEM & Smart TV FAST",
    filters: { ...INITIAL_FILTERS, environments: ["CTV"], platforms: ["CTV/Smart TV"] },
  },
  {
    id: "spx-bfsi",
    label: "SPX · BFSI & Affluent Intent",
    filters: { ...INITIAL_FILTERS, categories: ["Finance", "News"], incomes: ["Premium (₹1,00,000+)"], qualityTier: "Premium" },
  },
];

function uniqueSorted(values: string[]): string[] {
  return Array.from(new Set(values)).sort((a, b) => a.localeCompare(b));
}

export default function InventoryExplorerPage() {
  const [draft, setDraft] = useState<FilterState>(INITIAL_FILTERS);
  const [applied, setApplied] = useState<FilterState>(INITIAL_FILTERS);
  const [shortlist, setShortlist] = useState<Set<string>>(new Set());
  const [sortKey, setSortKey] = useState<SortKey>("filteredReach");
  const [sortDir, setSortDir] = useState<"asc" | "desc">("desc");
  const [selectedProp, setSelectedProp] = useState<InventoryProperty | null>(null);

  const [showRadar, setShowRadar] = useState<boolean>(true);
  const [radarLoading, setRadarLoading] = useState<boolean>(false);
  const [radarData, setRadarData] = useState<{
    updatedAt: string;
    source: string;
    opportunities: DemandOpportunity[];
  } | null>(null);

  const [budgetInr, setBudgetInr] = useState<number>(1_000_000);
  const [showBriefModal, setShowBriefModal] = useState<boolean>(false);
  const [showCompareModal, setShowCompareModal] = useState<boolean>(false);
  const [showPlanDrawer, setShowPlanDrawer] = useState<boolean>(false);
  const [briefInput, setBriefInput] = useState<string>(TEST_BRIEF_TEXT);

  const searchInputRef = useRef<HTMLInputElement>(null);

  const fetchRadar = async (refresh = false) => {
    setRadarLoading(true);
    try {
      const res = await fetch(`/api/demand-radar${refresh ? "?refresh=1" : ""}`);
      const data = await res.json();
      setRadarData(data);
    } catch {
      // ignore
    } finally {
      setRadarLoading(false);
    }
  };

  useEffect(() => {
    fetchRadar(false);
  }, []);

  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      const tag = document.activeElement?.tagName;
      if (e.key === "/" && tag !== "INPUT" && tag !== "TEXTAREA") {
        e.preventDefault();
        searchInputRef.current?.focus();
      } else if (e.key === "Escape") {
        setSelectedProp(null);
        setShowBriefModal(false);
        setShowCompareModal(false);
        setShowPlanDrawer(false);
      }
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  const options = useMemo(() => {
    return {
      platforms: uniqueSorted(INVENTORY.flatMap((p) => p.platform)),
      mediaTypes: uniqueSorted(INVENTORY.flatMap((p) => p.media_type)),
      environments: uniqueSorted(INVENTORY.flatMap((p) => p.environment)),
      geographies: uniqueSorted(INVENTORY.flatMap((p) => p.geography)),
      categories: uniqueSorted(INVENTORY.flatMap((p) => p.content_category)),
      languages: uniqueSorted(INVENTORY.flatMap((p) => p.languages)),
      affinities: uniqueSorted(INVENTORY.flatMap((p) => p.affinities)),
      genders: ["Male", "Female", "Unknown"],
      ages: ["18-24", "25-34", "35-44", "45-54", "55+"],
      incomes: [
        "Premium (₹1,00,000+)",
        "Upper-Middle (₹60,000-99,999)",
        "Middle (₹30,000-59,999)",
        "Lower-Middle (₹15,000-29,999)",
        "Value (Under ₹15,000)",
      ],
    };
  }, []);

  const activeChips = useMemo(() => {
    const chips: { id: string; label: string; onRemove: () => void }[] = [];
    const removeArrayItem = (key: keyof FilterState, val: string) => {
      const next = (applied[key] as string[]).filter((x) => x !== val);
      setDraft((d) => ({ ...d, [key]: next }));
      setApplied((a) => ({ ...a, [key]: next }));
    };

    Array.from(new Set(applied.platforms)).forEach((v) =>
      chips.push({ id: `plat-${v}`, label: `Platform: ${v}`, onRemove: () => removeArrayItem("platforms", v) })
    );
    Array.from(new Set(applied.mediaTypes)).forEach((v) =>
      chips.push({ id: `media-${v}`, label: `Media: ${v}`, onRemove: () => removeArrayItem("mediaTypes", v) })
    );
    Array.from(new Set(applied.environments)).forEach((v) =>
      chips.push({ id: `env-${v}`, label: `Env: ${v}`, onRemove: () => removeArrayItem("environments", v) })
    );
    Array.from(new Set(applied.geographies)).forEach((v) =>
      chips.push({ id: `geo-${v}`, label: `Geo: ${v}`, onRemove: () => removeArrayItem("geographies", v) })
    );
    Array.from(new Set(applied.categories)).forEach((v) =>
      chips.push({ id: `cat-${v}`, label: `Category: ${v}`, onRemove: () => removeArrayItem("categories", v) })
    );
    Array.from(new Set(applied.languages)).forEach((v) =>
      chips.push({ id: `lang-${v}`, label: `Language: ${v}`, onRemove: () => removeArrayItem("languages", v) })
    );
    Array.from(new Set(applied.affinities)).forEach((v) =>
      chips.push({ id: `aff-${v}`, label: `Affinity: ${v}`, onRemove: () => removeArrayItem("affinities", v) })
    );
    Array.from(new Set(applied.genders)).forEach((v) =>
      chips.push({ id: `gen-${v}`, label: `Gender: ${v}`, onRemove: () => removeArrayItem("genders", v) })
    );
    Array.from(new Set(applied.ages)).forEach((v) =>
      chips.push({ id: `age-${v}`, label: `Age: ${v}`, onRemove: () => removeArrayItem("ages", v) })
    );
    Array.from(new Set(applied.incomes)).forEach((v) =>
      chips.push({ id: `inc-${v}`, label: `Income: ${v.split("(")[0].trim()}`, onRemove: () => removeArrayItem("incomes", v) })
    );

    if (applied.maxCpm < 400) {
      chips.push({
        id: "max-cpm",
        label: `CPM <= ₹${applied.maxCpm}`,
        onRemove: () => {
          setDraft((d) => ({ ...d, maxCpm: 400 }));
          setApplied((a) => ({ ...a, maxCpm: 400 }));
        },
      });
    }
    if (applied.maxFloorCpm < 400) {
      chips.push({
        id: "max-floor",
        label: `Floor <= ₹${applied.maxFloorCpm}`,
        onRemove: () => {
          setDraft((d) => ({ ...d, maxFloorCpm: 400 }));
          setApplied((a) => ({ ...a, maxFloorCpm: 400 }));
        },
      });
    }
    if (applied.qualityTier === "Premium") {
      chips.push({
        id: "tier-prem",
        label: "Premium Only",
        onRemove: () => {
          setDraft((d) => ({ ...d, qualityTier: "All" }));
          setApplied((a) => ({ ...a, qualityTier: "All" }));
        },
      });
    }
    return chips;
  }, [applied]);

  const hasPendingChanges = useMemo(
    () => JSON.stringify(draft) !== JSON.stringify(applied),
    [draft, applied]
  );

  const filteredRows = useMemo(() => {
    const matched = INVENTORY.filter((p) => matchesFilters(p, applied, shortlist)).map((p) => ({
      prop: p,
      filteredReach: computeFilteredReach(p, applied),
    }));

    matched.sort((a, b) => {
      const getVal = (item: typeof a): number => {
        switch (sortKey) {
          case "filteredReach":
            return item.filteredReach;
          case "totalMau":
            return item.prop.total_mau;
          case "cpm":
            return item.prop.cpm_inr;
          case "floorCpm":
            return item.prop.floor_cpm_inr;
          case "femalePct":
            return item.prop.gender_split.female;
          case "age2534Pct":
            return item.prop.age_bands["25-34"] || 0;
        }
      };
      const diff = getVal(a) - getVal(b);
      return sortDir === "asc" ? diff : -diff;
    });
    return matched;
  }, [applied, shortlist, sortKey, sortDir]);

  const summary = useMemo(() => {
    const n = filteredRows.length;
    if (n === 0) return { count: 0, avgCpm: 0, avgFloorCpm: 0, grossReach: 0, netReach: 0, estImpressions: 0 };
    const avgCpm = Math.round(filteredRows.reduce((acc, r) => acc + r.prop.cpm_inr, 0) / n);
    const avgFloorCpm = Math.round(filteredRows.reduce((acc, r) => acc + r.prop.floor_cpm_inr, 0) / n);
    const grossReach = filteredRows.reduce((acc, r) => acc + r.filteredReach, 0);
    const overlapFactor = n <= 1 ? 1 : Math.max(0.58, 1 - 0.16 * ((n - 1) / n));
    const netReach = Math.round(grossReach * overlapFactor);
    const estImpressions = avgFloorCpm > 0 ? Math.round((budgetInr / avgFloorCpm) * 1000) : 0;
    return { count: n, avgCpm, avgFloorCpm, grossReach, netReach, estImpressions };
  }, [filteredRows, budgetInr]);

  const shortlistedProps = useMemo(() => INVENTORY.filter((p) => shortlist.has(p.id)), [shortlist]);
  const matchedProps = useMemo(() => filteredRows.map((r) => r.prop), [filteredRows]);
  const emptyDiagnostics = useMemo(
    () => (filteredRows.length > 0 ? [] : diagnoseEmptyFilters(INVENTORY, applied, shortlist)),
    [filteredRows.length, applied, shortlist]
  );

  const toggleSort = (key: SortKey) => {
    if (sortKey === key) setSortDir((d) => (d === "desc" ? "asc" : "desc"));
    else {
      setSortKey(key);
      setSortDir("desc");
    }
  };

  const renderSortIcon = (key: SortKey) => {
    if (sortKey !== key) return <ArrowUpDown className="h-3.5 w-3.5 opacity-40" />;
    return sortDir === "desc" ? <ArrowDown className="h-3.5 w-3.5 text-[#D45531]" /> : <ArrowUp className="h-3.5 w-3.5 text-[#D45531]" />;
  };

  const toggleShortlist = (id: string) => {
    setShortlist((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const handleAutoBuildFromMatches = () => {
    const top4 = matchedProps.slice(0, 4).map((p) => p.id);
    setShortlist(new Set(top4));
  };

  const handleExportCsv = () => {
    const headers = ["Property", "Environment", "Media Type", "Filtered Reach", "Total India MAU", "Rate Card CPM (INR)", "Floor CPM (INR)", "Female %", "Age 25-34 %", "Languages"];
    const lines = filteredRows.map(({ prop, filteredReach }) =>
      [`"${prop.name}"`, `"${prop.environment.join(", ")}"`, `"${prop.media_type.join(", ")}"`, filteredReach, prop.total_mau, prop.cpm_inr, prop.floor_cpm_inr, prop.gender_split.female, prop.age_bands["25-34"] || 0, `"${prop.languages.join(", ")}"`].join(",")
    );
    const blob = new Blob([[headers.join(","), ...lines].join("\n")], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "spendoptix_filtered_inventory.csv";
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="min-h-screen text-[#221814]">
      {/* Single Clean Sticky Glassmorphic Top Navigation Bar (h-16) */}
      <header className="sticky top-0 z-30 border-b border-[#EBD5C5] bg-[#FFFDF9]/95 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-[1400px] items-center justify-between gap-4 px-6">
          {/* Left Group: Exact Multi-Color SpendOptix Wordmark + Integrated Search */}
          <div className="flex items-center gap-5">
            <h1 className="font-heading text-[22px] font-extrabold tracking-[-0.03em] select-none">
              <span className="text-[#4285F4]">Spend</span>
              <span className="text-[#EA4335]">Op</span>
              <span className="text-[#FBBC05]">t</span>
              <span className="text-[#34A853]">i</span>
              <span className="text-[#4285F4]">x</span>
            </h1>

            <div className="relative hidden sm:block">
              <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-[#967D70]" />
              <input
                ref={searchInputRef}
                type="text"
                value={draft.searchQuery}
                onChange={(e) => {
                  const val = e.target.value;
                  setDraft((d) => ({ ...d, searchQuery: val }));
                  setApplied((a) => ({ ...a, searchQuery: val }));
                }}
                placeholder="Search properties, languages, categories... ( / )"
                className="h-9 w-72 rounded-xl border border-[#EBD5C5] bg-[#F7EAE0]/55 pl-9 pr-8 text-xs text-[#221814] placeholder:text-[#967D70] focus:border-[#D45531] focus:bg-[#FFFDF9] focus:outline-none lg:w-80"
              />
              {draft.searchQuery && (
                <button
                  type="button"
                  onClick={() => {
                    setDraft((d) => ({ ...d, searchQuery: "" }));
                    setApplied((a) => ({ ...a, searchQuery: "" }));
                  }}
                  className="absolute right-2.5 top-2 text-[#967D70] hover:text-[#221814]"
                  aria-label="Clear search"
                >
                  <X className="h-4 w-4" />
                </button>
              )}
            </div>
          </div>

          {/* Right Group: Uniform h-10 Aligned Action Buttons */}
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => {
                setDraft(TEST_BRIEF_FILTERS);
                setApplied(TEST_BRIEF_FILTERS);
              }}
              className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-[#E6CBB8] bg-[#F7EAE0] px-3.5 text-xs font-semibold text-[#221814] transition-colors hover:bg-[#FBE2D0]"
              title={TEST_BRIEF_TEXT}
            >
              <CheckCircle2 className="h-3.5 w-3.5 text-[#276756]" />
              Run Test Brief
            </button>

            <button
              type="button"
              onClick={() => setShowBriefModal(true)}
              className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-[#EBD5C5] bg-[#FFFDF9] px-3.5 text-xs font-medium text-[#221814] transition-colors hover:bg-[#F7EAE0]"
            >
              <Sparkles className="h-3.5 w-3.5 text-[#D45531]" />
              Paste Brief
            </button>

            <button
              type="button"
              onClick={() => setShowPlanDrawer(true)}
              className="inline-flex h-10 items-center gap-2 rounded-xl bg-[#D45531] px-4 text-xs font-semibold text-[#FFFDF9] shadow-xs transition-colors hover:bg-[#B84322]"
            >
              <Briefcase className="h-3.5 w-3.5" />
              <span>DV360 Deal Builder</span>
              <span className="rounded-full bg-white/20 px-2 py-0.5 text-[11px] font-bold tabular-nums">
                {shortlist.size}
              </span>
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-[1400px] space-y-6 px-6 py-6 pb-20">
        {/* Demand Surge & Arbitrage Radar */}
        <section className="rounded-2xl border border-[#EBD5C5] bg-[#FFFDF9] p-5 shadow-[0_8px_28px_-8px_rgba(92,48,24,0.08)]">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#FDF1DC] text-[#C97A16]">
                <TrendingUp className="h-4 w-4" />
              </span>
              <div>
                <h2 className="font-heading text-sm font-bold text-[#221814]">
                  Demand Surge &amp; Arbitrage Radar
                </h2>
                <p className="text-xs text-[#6B5347]">
                  {radarData
                    ? `${radarData.source} · Updated ${new Date(radarData.updatedAt).toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" })}`
                    : "Checking live category demand signals..."}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => fetchRadar(true)}
                disabled={radarLoading}
                className="inline-flex items-center gap-1 rounded-lg border border-[#EBD5C5] bg-[#F7EAE0] px-2.5 py-1 text-xs font-semibold text-[#221814] hover:bg-[#FBE2D0]"
              >
                <RefreshCw className={`h-3 w-3 ${radarLoading ? "animate-spin" : ""}`} />
                Refresh Signals
              </button>
              <button
                type="button"
                onClick={() => setShowRadar((s) => !s)}
                className="inline-flex items-center gap-1 text-xs font-semibold text-[#D45531] hover:underline"
              >
                {showRadar ? <>Hide <ChevronUp className="h-3.5 w-3.5" /></> : <>Show <ChevronDown className="h-3.5 w-3.5" /></>}
              </button>
            </div>
          </div>

          {showRadar && radarData && (
            <div className="mt-4 grid grid-cols-1 gap-3.5 md:grid-cols-2 xl:grid-cols-4">
              {radarData.opportunities.map((op) => (
                <div key={op.id} className="flex flex-col justify-between rounded-xl border border-[#EBD5C5] bg-[#F7EAE0]/55 p-4">
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-[#221814]">{op.wave}</span>
                      {op.liveSignalVerified && (
                        <span className="rounded-full bg-[#E4F1EC] px-2 py-0.5 text-[10px] font-bold text-[#276756]">
                          Live
                        </span>
                      )}
                    </div>
                    <div className="mt-1 inline-block rounded-md bg-[#FDF1DC] px-2 py-0.5 text-[10px] font-bold text-[#C97A16]">
                      {op.rateImpact}
                    </div>
                    <p className="mt-2 text-xs leading-relaxed text-[#6B5347]">{op.arbitragePlay}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setShortlist(new Set(op.bundleIds));
                      setShowPlanDrawer(true);
                    }}
                    className="mt-3 w-full rounded-lg border border-[#EBD5C5] bg-[#FFFDF9] px-2.5 py-1.5 text-xs font-semibold text-[#D45531] transition-colors hover:bg-[#FBE2D0]"
                  >
                    Load Arbitrage Bundle into Deal Builder
                  </button>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Filter Console + SpendOptix Curated Bundles */}
        <section className="rounded-2xl border border-[#EBD5C5] bg-[#FFFDF9] p-5 shadow-[0_8px_28px_-8px_rgba(92,48,24,0.08)]">
          <div className="mb-3.5 flex flex-wrap items-center gap-2 border-b border-[#EBD5C5]/70 pb-3.5">
            <span className="text-xs font-semibold text-[#967D70]">Curated Bundles:</span>
            {CURATED_BUNDLES.map((b) => (
              <button
                key={b.id}
                type="button"
                onClick={() => {
                  setDraft(b.filters);
                  setApplied(b.filters);
                }}
                className="rounded-full border border-[#EBD5C5] bg-[#F7EAE0] px-3 py-1 text-xs font-medium text-[#221814] hover:border-[#D45531] hover:bg-[#FBE2D0]"
              >
                {b.label}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2 border-b border-[#EBD5C5]/70 pb-3.5">
            <span className="pr-1 text-xs font-semibold text-[#6B5347]">Inventory</span>
            <MultiSelectDropdown label="Platform" options={options.platforms} selected={draft.platforms} onChange={(platforms) => setDraft((d) => ({ ...d, platforms }))} />
            <MultiSelectDropdown label="Media type" options={options.mediaTypes} selected={draft.mediaTypes} onChange={(mediaTypes) => setDraft((d) => ({ ...d, mediaTypes }))} />
            <MultiSelectDropdown label="Environment" options={options.environments} selected={draft.environments} onChange={(environments) => setDraft((d) => ({ ...d, environments }))} />
            <MultiSelectDropdown label="Geography" options={options.geographies} selected={draft.geographies} onChange={(geographies) => setDraft((d) => ({ ...d, geographies }))} />
            <MultiSelectDropdown label="Content category" options={options.categories} selected={draft.categories} onChange={(categories) => setDraft((d) => ({ ...d, categories }))} />
            <MultiSelectDropdown label="Language" options={options.languages} selected={draft.languages} onChange={(languages) => setDraft((d) => ({ ...d, languages }))} />

            <div className="inline-flex items-center gap-2 rounded-full border border-[#EBD5C5] bg-[#FFFDF9] px-3 py-1 text-xs text-[#221814]">
              <span className="font-medium">Floor &lt;=</span>
              <input
                type="range"
                min={50}
                max={400}
                step={5}
                value={draft.maxFloorCpm}
                onChange={(e) => setDraft((d) => ({ ...d, maxFloorCpm: Number(e.target.value) }))}
                className="h-1.5 w-16 accent-[#D45531]"
              />
              <span className="w-10 font-semibold tabular-nums">
                {draft.maxFloorCpm >= 400 ? "Any" : `₹${draft.maxFloorCpm}`}
              </span>
            </div>

            <button
              type="button"
              onClick={() => setDraft((d) => ({ ...d, maxCpm: d.maxCpm === 250 ? 400 : 250 }))}
              className={`rounded-full border px-3 py-1.5 text-xs font-medium transition-colors ${
                draft.maxCpm <= 250
                  ? "border-[#D45531] bg-[#FDF1DC] text-[#9A5B0B]"
                  : "border-[#EBD5C5] bg-[#FFFDF9] text-[#221814] hover:bg-[#F7EAE0]"
              }`}
            >
              {draft.maxCpm <= 250 ? `✓ CPM <= ₹${draft.maxCpm}` : "CPM <= ₹250"}
            </button>

            <button
              type="button"
              onClick={() => setDraft((d) => ({ ...d, qualityTier: d.qualityTier === "Premium" ? "All" : "Premium" }))}
              className={`rounded-full border px-3 py-1.5 text-xs font-medium transition-colors ${
                draft.qualityTier === "Premium"
                  ? "border-[#D45531] bg-[#FDF1DC] text-[#9A5B0B]"
                  : "border-[#EBD5C5] bg-[#FFFDF9] text-[#221814] hover:bg-[#F7EAE0]"
              }`}
            >
              {draft.qualityTier === "Premium" ? "✓ Premium Only" : "Tier: All"}
            </button>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-3.5">
            <div className="flex flex-wrap items-center gap-2">
              <span className="pr-1 text-xs font-semibold text-[#6B5347]">Audience</span>
              <MultiSelectDropdown label="Affinity" options={options.affinities} selected={draft.affinities} onChange={(affinities) => setDraft((d) => ({ ...d, affinities }))} />
              <MultiSelectDropdown label="Gender" options={options.genders} selected={draft.genders} onChange={(genders) => setDraft((d) => ({ ...d, genders }))} />
              <MultiSelectDropdown label="Age" options={options.ages} selected={draft.ages} onChange={(ages) => setDraft((d) => ({ ...d, ages }))} />
              <MultiSelectDropdown label="Household income" options={options.incomes} selected={draft.incomes} onChange={(incomes) => setDraft((d) => ({ ...d, incomes }))} />
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  setDraft(INITIAL_FILTERS);
                  setApplied(INITIAL_FILTERS);
                }}
                className="rounded-xl px-3.5 py-2 text-xs font-medium text-[#6B5347] hover:bg-[#F7EAE0]"
              >
                Clear all
              </button>
              <button
                type="button"
                onClick={() => setApplied(draft)}
                className={`rounded-xl px-4 py-2 text-xs font-semibold text-[#FFFDF9] transition-colors ${
                  hasPendingChanges
                    ? "bg-[#D45531] ring-2 ring-[#F9C7A8] hover:bg-[#B84322]"
                    : "bg-[#D45531] hover:bg-[#B84322]"
                }`}
              >
                ✓ Apply
              </button>
            </div>
          </div>
        </section>

        {/* 4-Card KPI Strip */}
        <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <motion.div whileHover={{ y: -2 }} className="rounded-2xl border border-[#EBD5C5] bg-[#FFFDF9] p-5 shadow-[0_8px_28px_-8px_rgba(92,48,24,0.08)]">
            <div className="text-xs font-medium text-[#6B5347]">Matching Properties</div>
            <div className="font-heading mt-1 text-[28px] font-bold leading-tight tabular-nums text-[#221814]">
              {summary.count} <span className="text-base font-normal text-[#967D70]">/ {INVENTORY.length}</span>
            </div>
          </motion.div>

          <motion.div whileHover={{ y: -2 }} className="rounded-2xl border border-[#EBD5C5] bg-[#FFFDF9] p-5 shadow-[0_8px_28px_-8px_rgba(92,48,24,0.08)]">
            <div className="text-xs font-medium text-[#6B5347]">Avg Rate Card vs Floor PMP</div>
            <div className="font-heading mt-1 flex items-baseline gap-2 text-[28px] font-bold leading-tight tabular-nums text-[#221814]">
              <span>₹{summary.avgCpm}</span>
              <span className="text-sm font-semibold text-[#276756]">(Floor ₹{summary.avgFloorCpm})</span>
            </div>
          </motion.div>

          <motion.div
            whileHover={{ y: -2 }}
            title="Net Reach applies a cross-screen overlap discount across multiple OTT/CTV/Web publishers."
            className="rounded-2xl border border-[#EBD5C5] bg-[#FFFDF9] p-5 shadow-[0_8px_28px_-8px_rgba(92,48,24,0.08)]"
          >
            <div className="text-xs font-medium text-[#6B5347]">Gross vs. Est. Net Reach</div>
            <div className="font-heading mt-1 flex items-baseline gap-2 text-[28px] font-bold leading-tight tabular-nums text-[#D45531]">
              <span>{formatUsers(summary.netReach)}</span>
              <span className="text-xs font-medium text-[#967D70]">Net ({formatUsers(summary.grossReach)} Gross)</span>
            </div>
          </motion.div>

          <motion.div whileHover={{ y: -2 }} className="rounded-2xl border border-[#EBD5C5] bg-[#FFFDF9] p-5 shadow-[0_8px_28px_-8px_rgba(92,48,24,0.08)]">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-[#6B5347]">Est. Impressions</span>
              <button
                type="button"
                onClick={() => {
                  handleAutoBuildFromMatches();
                  setShowPlanDrawer(true);
                }}
                className="text-[11px] font-semibold text-[#D45531] hover:underline"
              >
                Auto-Build Deal →
              </button>
            </div>
            <div className="font-heading mt-1 text-[28px] font-bold leading-tight tabular-nums text-[#221814]">
              {formatUsers(summary.estImpressions)}
            </div>
          </motion.div>
        </section>

        {/* Active Filter Chips + Metro Legend + Export */}
        <section className="flex flex-wrap items-center justify-between gap-3">
          <div className="space-y-2">
            {activeChips.length > 0 && (
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-xs font-semibold text-[#6B5347]">Active:</span>
                <AnimatePresence>
                  {activeChips.map((chip) => (
                    <motion.button
                      key={chip.id}
                      layout
                      initial={{ opacity: 0, scale: 0.9 }}
                      animate={{ opacity: 1, scale: 1 }}
                      exit={{ opacity: 0, scale: 0.9 }}
                      type="button"
                      onClick={chip.onRemove}
                      className="inline-flex items-center gap-1 rounded-full border border-[#EBD5C5] bg-[#FDF1DC] px-2.5 py-0.5 text-xs font-medium text-[#9A5B0B] hover:bg-[#FBE2D0]"
                    >
                      {chip.label} <X className="h-3 w-3" />
                    </motion.button>
                  ))}
                </AnimatePresence>
              </div>
            )}

            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#6B5347]">
              <span className="font-medium text-[#221814]">Top 8 Metros bar:</span>
              {TOP_8_METROS.map((m) => (
                <span key={m} className="inline-flex items-center gap-1">
                  <span className="inline-block h-2 w-2 rounded-full" style={{ backgroundColor: METRO_COLORS[m] }} />
                  {m}
                </span>
              ))}
            </div>
          </div>

          <button
            type="button"
            onClick={handleExportCsv}
            disabled={filteredRows.length === 0}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#EBD5C5] bg-[#FFFDF9] px-3.5 py-2 text-xs font-medium text-[#221814] hover:bg-[#FBE2D0] disabled:opacity-40"
          >
            <Download className="h-3.5 w-3.5" />
            Export Filtered CSV ({filteredRows.length})
          </button>
        </section>

        {/* Scannable Table or Smart Empty State */}
        {filteredRows.length === 0 ? (
          <section className="rounded-2xl border border-[#EBD5C5] bg-[#FFFDF9] p-10 text-center shadow-[0_8px_28px_-8px_rgba(92,48,24,0.08)]">
            <h3 className="font-heading text-base font-bold text-[#221814]">No properties match all active filters</h3>
            <p className="mt-1 text-sm text-[#6B5347]">Loosen one of the restrictive filters below:</p>
            <div className="mt-4 flex flex-wrap justify-center gap-2">
              {emptyDiagnostics.map((d) => (
                <button
                  key={String(d.key)}
                  type="button"
                  onClick={() => {
                    const updated = { ...applied, [d.key]: d.resetValue } as FilterState;
                    setDraft(updated);
                    setApplied(updated);
                  }}
                  className="rounded-xl border border-[#EBD5C5] bg-[#F7EAE0] px-3.5 py-2 text-xs font-semibold text-[#D45531] hover:bg-[#FBE2D0]"
                >
                  {d.label}
                </button>
              ))}
            </div>
          </section>
        ) : (
          <section className="overflow-x-auto rounded-2xl border border-[#EBD5C5] bg-[#FFFDF9] shadow-[0_8px_28px_-8px_rgba(92,48,24,0.08)]">
            <table className="w-full min-w-[1040px] border-collapse text-left text-[14px]">
              <thead>
                <tr className="border-b border-[#EBD5C5] bg-[#F7EAE0] text-xs font-semibold text-[#6B5347]">
                  <th className="w-12 px-4 py-3.5 text-center">Deal</th>
                  <th className="px-4 py-3.5">Property</th>
                  <th className="px-4 py-3.5">Environment</th>
                  <th className="px-4 py-3.5">Media</th>
                  <th className="px-4 py-3.5">
                    <button type="button" onClick={() => toggleSort("filteredReach")} className="inline-flex items-center gap-1 hover:text-[#221814]">
                      Filtered Reach (MAU) {renderSortIcon("filteredReach")}
                    </button>
                  </th>
                  <th className="px-4 py-3.5">
                    <button type="button" onClick={() => toggleSort("totalMau")} className="inline-flex items-center gap-1 hover:text-[#221814]">
                      Total India {renderSortIcon("totalMau")}
                    </button>
                  </th>
                  <th className="px-4 py-3.5">
                    <button type="button" onClick={() => toggleSort("cpm")} className="inline-flex items-center gap-1 hover:text-[#221814]">
                      CPM (₹) {renderSortIcon("cpm")}
                    </button>
                  </th>
                  <th className="px-4 py-3.5">
                    <button type="button" onClick={() => toggleSort("floorCpm")} className="inline-flex items-center gap-1 hover:text-[#221814]">
                      Floor (₹) {renderSortIcon("floorCpm")}
                    </button>
                  </th>
                  <th className="px-4 py-3.5">
                    <button type="button" onClick={() => toggleSort("femalePct")} className="inline-flex items-center gap-1 hover:text-[#221814]">
                      Female % {renderSortIcon("femalePct")}
                    </button>
                  </th>
                  <th className="px-4 py-3.5">
                    <button type="button" onClick={() => toggleSort("age2534Pct")} className="inline-flex items-center gap-1 hover:text-[#221814]">
                      Age 25-34 % {renderSortIcon("age2534Pct")}
                    </button>
                  </th>
                  <th className="px-4 py-3.5">Languages</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EBD5C5]/60">
                {filteredRows.map(({ prop, filteredReach }) => {
                  const pctOfIndia = ((filteredReach / prop.total_mau) * 100).toFixed(1);
                  const langLabel = prop.languages.length > 1 ? `${prop.languages[0]} +${prop.languages.length - 1}` : prop.languages[0];
                  const isSaved = shortlist.has(prop.id);
                  const statusLabel = prop.merge_note
                    ? "Merged Web + App/CTV"
                    : prop.audience_confidence === "High"
                    ? "Verified · High Confidence"
                    : `Estimated · ${prop.audience_confidence} Confidence`;

                  return (
                    <motion.tr
                      key={prop.id}
                      layout
                      onClick={() => setSelectedProp(prop)}
                      className="cursor-pointer transition-colors hover:bg-[#FBE2D0]/35"
                    >
                      <td
                        className="px-4 py-4 text-center"
                        onClick={(e) => {
                          e.stopPropagation();
                          toggleShortlist(prop.id);
                        }}
                      >
                        <input
                          type="checkbox"
                          checked={isSaved}
                          onChange={() => {}}
                          aria-label={`Add ${prop.name} to DV360 Deal`}
                          className="h-4 w-4 cursor-pointer rounded border-[#EBD5C5] text-[#D45531] focus:ring-[#D45531]"
                        />
                      </td>

                      <td className="px-4 py-4">
                        <div className="flex items-center gap-3">
                          <motion.div whileHover={{ y: -2 }}>
                            <PropertyLogo name={prop.name} domain={prop.domain} brandColor={prop.brand_color} />
                          </motion.div>
                          <div>
                            <div className="font-semibold text-[#221814]">{prop.name}</div>
                            <div className="mt-0.5 text-xs text-[#967D70]">{statusLabel}</div>
                          </div>
                        </div>
                      </td>

                      <td className="px-4 py-4 text-[#6B5347]">{prop.environment.join(", ")}</td>
                      <td className="px-4 py-4 text-[#6B5347]">{prop.media_type.join(", ")}</td>

                      <td className="min-w-[205px] px-4 py-4">
                        <div className="flex items-baseline justify-between gap-2">
                          <span className="font-bold tabular-nums text-[#221814]">{formatUsers(filteredReach)}</span>
                          <span className="text-xs tabular-nums text-[#967D70]">
                            {pctOfIndia}% of {formatUsers(prop.total_mau)}
                          </span>
                        </div>
                        <div className="mt-1.5 flex h-1.5 w-full overflow-hidden rounded-full bg-[#F7EAE0]">
                          {TOP_8_METROS.map((m) => {
                            const s = prop.metro_shares[m] || 0;
                            if (s <= 0) return null;
                            const cityReach = Math.round((prop.total_mau * s) / 100);
                            return (
                              <div
                                key={m}
                                title={`${m}: ${formatUsers(cityReach)} (${s}%)`}
                                style={{ width: `${s}%`, backgroundColor: METRO_COLORS[m] }}
                              />
                            );
                          })}
                        </div>
                      </td>

                      <td className="px-4 py-4 tabular-nums text-[#6B5347]">{formatUsers(prop.total_mau)}</td>
                      <td className="px-4 py-4 font-semibold tabular-nums text-[#221814]">₹{prop.cpm_inr}</td>
                      <td className="px-4 py-4 font-semibold tabular-nums text-[#276756]">₹{prop.floor_cpm_inr}</td>
                      <td className="px-4 py-4 tabular-nums text-[#6B5347]">{prop.gender_split.female}%</td>
                      <td className="px-4 py-4 tabular-nums text-[#6B5347]">{prop.age_bands["25-34"] || 0}%</td>
                      <td className="px-4 py-4 text-[#6B5347]">{langLabel}</td>
                    </motion.tr>
                  );
                })}
              </tbody>
            </table>
          </section>
        )}
      </main>

      {/* Floating Compare Bar */}
      <AnimatePresence>
        {shortlistedProps.length >= 2 && shortlistedProps.length <= 3 && (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 20 }}
            className="fixed bottom-5 left-1/2 z-40 flex -translate-x-1/2 items-center gap-3 rounded-full bg-[#221814] px-5 py-2.5 text-xs text-[#FFFDF9] shadow-xl"
          >
            <span className="font-semibold text-[#F7EAE0]">{shortlistedProps.length} selected</span>
            <button
              type="button"
              onClick={() => setShowCompareModal(true)}
              className="inline-flex items-center gap-1.5 rounded-full bg-[#D45531] px-3.5 py-1 font-bold text-white hover:bg-[#B84322]"
            >
              <GitCompare className="h-3.5 w-3.5" />
              Compare Selected ({shortlistedProps.length})
            </button>
            <button
              type="button"
              onClick={() => setShowPlanDrawer(true)}
              className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3.5 py-1 font-semibold text-white hover:bg-white/25"
            >
              <Briefcase className="h-3.5 w-3.5" />
              Add to Deal Builder
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Paste Brief Modal */}
      <AnimatePresence>
        {showBriefModal && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setShowBriefModal(false)}
            className="fixed inset-0 z-50 flex items-center justify-center bg-[#221814]/35 p-4 backdrop-blur-[2px]"
          >
            <motion.div
              initial={{ scale: 0.96, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.96, opacity: 0 }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-lg rounded-2xl border border-[#EBD5C5] bg-[#FFFDF9] p-6 shadow-2xl"
            >
              <div className="flex items-center justify-between">
                <h2 className="font-heading text-base font-bold text-[#221814]">
                  Paste a Planner Brief -&gt; Auto-Set Filters
                </h2>
                <button type="button" onClick={() => setShowBriefModal(false)} className="rounded-lg p-1 text-[#967D70] hover:bg-[#F7EAE0]">
                  <X className="h-4 w-4" />
                </button>
              </div>
              <p className="mt-1 text-xs text-[#6B5347]">
                Paste a plain-English campaign brief to automatically set gender, age, metro/state, language, format, tier, and CPM cap.
              </p>
              <textarea
                rows={3}
                value={briefInput}
                onChange={(e) => setBriefInput(e.target.value)}
                className="mt-3 w-full rounded-xl border border-[#EBD5C5] bg-white p-3 text-sm text-[#221814] focus:border-[#D45531] focus:outline-none"
              />
              <div className="mt-4 flex justify-end gap-2">
                <button type="button" onClick={() => setShowBriefModal(false)} className="rounded-xl px-4 py-2 text-xs font-medium text-[#6B5347] hover:bg-[#F7EAE0]">
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const parsed = parseBriefToFilters(briefInput);
                    setDraft(parsed);
                    setApplied(parsed);
                    setShowBriefModal(false);
                  }}
                  className="rounded-xl bg-[#D45531] px-4 py-2 text-xs font-semibold text-white hover:bg-[#B84322]"
                >
                  Apply Brief Filters
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {showCompareModal && (
        <CompareModal properties={shortlistedProps.slice(0, 3)} appliedFilters={applied} onClose={() => setShowCompareModal(false)} />
      )}

      <PropertyDrawer
        property={selectedProp}
        filteredReach={selectedProp ? computeFilteredReach(selectedProp, applied) : 0}
        isShortlisted={selectedProp ? shortlist.has(selectedProp.id) : false}
        onToggleShortlist={toggleShortlist}
        onSelectProperty={(id) => {
          const found = INVENTORY.find((p) => p.id === id);
          if (found) setSelectedProp(found);
        }}
        onClose={() => setSelectedProp(null)}
      />

      <MediaPlanDrawer
        open={showPlanDrawer}
        shortlistedProps={shortlistedProps}
        matchedProps={matchedProps}
        appliedFilters={applied}
        budgetInr={budgetInr}
        onBudgetChange={setBudgetInr}
        onAutoBuildFromMatches={handleAutoBuildFromMatches}
        onRemove={toggleShortlist}
        onClose={() => setShowPlanDrawer(false)}
      />
    </div>
  );
}
