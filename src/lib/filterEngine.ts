import { FilterState, InventoryProperty } from "@/types/inventory";

export const TOP_8_METROS = [
  "Mumbai",
  "Delhi",
  "Bengaluru",
  "Hyderabad",
  "Chennai",
  "Pune",
  "Kolkata",
  "Ahmedabad",
] as const;

export const METRO_COLORS: Record<string, string> = {
  Mumbai: "#312E81",
  Delhi: "#D97706",
  Bengaluru: "#059669",
  Hyderabad: "#0284C7",
  Chennai: "#E11D48",
  Pune: "#7C3AED",
  Kolkata: "#0D9488",
  Ahmedabad: "#EA580C",
};

export const INITIAL_FILTERS: FilterState = {
  platforms: [],
  mediaTypes: [],
  environments: [],
  geographies: [],
  categories: [],
  languages: [],
  maxCpm: 400,
  maxFloorCpm: 400,
  qualityTier: "All",
  affinities: [],
  genders: [],
  ages: [],
  incomes: [],
  searchQuery: "",
  shortlistOnly: false,
};

export const TEST_BRIEF_TEXT =
  "Reach women 25-34 in metros, Hindi and English, on premium video, under ₹250 CPM.";

export const TEST_BRIEF_FILTERS: FilterState = {
  ...INITIAL_FILTERS,
  mediaTypes: ["Video"],
  geographies: ["Top 8 metros"],
  languages: ["Hindi", "English"],
  maxCpm: 250,
  qualityTier: "Premium",
  genders: ["Female"],
  ages: ["25-34"],
};

export const SCENARIO_PRESETS: { id: string; label: string; filters: FilterState }[] = [
  {
    id: "test-brief",
    label: "Test Brief: Women 25-34 Metros",
    filters: TEST_BRIEF_FILTERS,
  },
  {
    id: "cricket-sports",
    label: "Cricket & Live Sports",
    filters: {
      ...INITIAL_FILTERS,
      categories: ["Sports"],
      affinities: ["Cricket fans"],
    },
  },
  {
    id: "hindi-mass",
    label: "Hindi Belt Mass Reach",
    filters: {
      ...INITIAL_FILTERS,
      languages: ["Hindi"],
      geographies: ["Uttar Pradesh", "Bihar", "Delhi", "National"],
    },
  },
  {
    id: "affluent-ctv",
    label: "Affluent CTV Households",
    filters: {
      ...INITIAL_FILTERS,
      environments: ["CTV"],
      incomes: ["Premium (₹1,00,000+)", "Upper-Middle (₹60,000-99,999)"],
      qualityTier: "Premium",
    },
  },
];

export function computeAudienceFitScore(
  prop: InventoryProperty,
  f: FilterState
): number {
  let score = 78;
  if (prop.quality_tier === "Premium") score += 6;
  if (f.genders.includes("Female")) {
    score += Math.round((prop.gender_split.female - 35) * 0.25);
  }
  if (f.ages.includes("25-34")) {
    score += Math.round(((prop.age_bands["25-34"] || 25) - 25) * 0.4);
  }
  if (f.geographies.includes("Top 8 metros")) {
    const metroPct = 100 - (prop.metro_shares["Rest of India"] || 50);
    score += Math.round((metroPct - 40) * 0.15);
  }
  if (prop.cpm_inr <= f.maxCpm && f.maxCpm < 400) score += 4;
  return Math.max(62, Math.min(99, score));
}

export function matchesFilters(
  prop: InventoryProperty,
  f: FilterState,
  shortlistIds: Set<string>
): boolean {
  if (f.shortlistOnly && !shortlistIds.has(prop.id)) return false;

  if (f.searchQuery.trim()) {
    const q = f.searchQuery.toLowerCase();
    const hay = `${prop.name} ${prop.content_category.join(" ")} ${prop.languages.join(" ")} ${prop.environment.join(" ")}`.toLowerCase();
    if (!hay.includes(q)) return false;
  }

  if (f.qualityTier === "Premium" && prop.quality_tier !== "Premium") return false;
  if (prop.cpm_inr > f.maxCpm) return false;
  if (prop.floor_cpm_inr > f.maxFloorCpm) return false;

  // Multi-select within a filter = OR; across filters = AND
  if (f.platforms.length > 0 && !f.platforms.some((v) => prop.platform.includes(v))) return false;
  if (f.mediaTypes.length > 0 && !f.mediaTypes.some((v) => prop.media_type.includes(v))) return false;
  if (f.environments.length > 0 && !f.environments.some((v) => prop.environment.includes(v))) return false;
  if (f.geographies.length > 0) {
    const hasGeo = f.geographies.some((g) => {
      if (g === "Top 8 metros") {
        return prop.geography.includes("Top 8 metros") || 100 - prop.metro_shares["Rest of India"] > 0;
      }
      return prop.geography.includes(g) || prop.geography.includes("National");
    });
    if (!hasGeo) return false;
  }
  if (f.categories.length > 0 && !f.categories.some((v) => prop.content_category.includes(v))) return false;
  if (f.languages.length > 0 && !f.languages.some((v) => prop.languages.includes(v))) return false;
  if (f.affinities.length > 0 && !f.affinities.some((v) => prop.affinities.includes(v))) return false;

  // Audience filters ensure non-zero share
  if (f.genders.length > 0) {
    const share = f.genders.reduce((acc, g) => {
      const key = g.toLowerCase() as "male" | "female" | "unknown";
      return acc + (prop.gender_split[key] || 0);
    }, 0);
    if (share <= 0) return false;
  }
  if (f.ages.length > 0) {
    const share = f.ages.reduce((acc, a) => acc + (prop.age_bands[a] || 0), 0);
    if (share <= 0) return false;
  }
  if (f.incomes.length > 0) {
    const share = f.incomes.reduce((acc, inc) => acc + (prop.household_income[inc] || 0), 0);
    if (share <= 0) return false;
  }

  return true;
}

export function computeFilteredReach(prop: InventoryProperty, f: FilterState): number {
  let geoMult = 1.0;
  if (f.geographies.length > 0 && !f.geographies.includes("National")) {
    if (f.geographies.includes("Top 8 metros")) {
      geoMult = (100 - (prop.metro_shares["Rest of India"] || 0)) / 100;
    } else {
      // Named states heuristic multiplier when state-filtered
      geoMult = prop.geography.includes("National") ? 0.14 : 0.65;
    }
  }

  let genderMult = 1.0;
  if (f.genders.length > 0) {
    const pct = f.genders.reduce((acc, g) => {
      const key = g.toLowerCase() as "male" | "female" | "unknown";
      return acc + (prop.gender_split[key] || 0);
    }, 0);
    genderMult = pct / 100;
  }

  let ageMult = 1.0;
  if (f.ages.length > 0) {
    const pct = f.ages.reduce((acc, a) => acc + (prop.age_bands[a] || 0), 0);
    ageMult = pct / 100;
  }

  let incomeMult = 1.0;
  if (f.incomes.length > 0) {
    const pct = f.incomes.reduce((acc, inc) => acc + (prop.household_income[inc] || 0), 0);
    incomeMult = pct / 100;
  }

  const raw = Math.round(prop.total_mau * geoMult * genderMult * ageMult * incomeMult);
  // Never zero for a live property
  return Math.max(1000, raw);
}

export function formatUsers(n: number): string {
  if (n >= 1_000_000) {
    const m = n / 1_000_000;
    return m >= 10 ? `${m.toFixed(1).replace(/\.0$/, "")}M` : `${m.toFixed(2).replace(/\.?0+$/, "")}M`;
  }
  if (n >= 1_000) {
    return `${Math.round(n / 1_000)}K`;
  }
  return n.toLocaleString("en-IN");
}

export function parseBriefToFilters(text: string): FilterState {
  const lower = text.toLowerCase();
  const next: FilterState = { ...INITIAL_FILTERS };

  if (/\b(women|female|ladies|mothers|moms)\b/.test(lower)) next.genders.push("Female");
  if (/\b(men|male)\b/.test(lower) && !/\bwomen\b/.test(lower)) next.genders.push("Male");

  for (const band of ["18-24", "25-34", "35-44", "45-54", "55+"]) {
    if (lower.includes(band) || lower.includes(band.replace("-", "–"))) next.ages.push(band);
  }

  if (/\b(metro|metros|top 8)\b/.test(lower)) next.geographies.push("Top 8 metros");
  for (const st of ["Uttar Pradesh", "Maharashtra", "Tamil Nadu", "Telangana", "Andhra Pradesh", "Karnataka", "Kerala", "Bihar", "Delhi"]) {
    if (lower.includes(st.toLowerCase())) next.geographies.push(st);
  }

  if (/\bvideo\b/.test(lower)) next.mediaTypes.push("Video");
  if (/\bdisplay\b/.test(lower)) next.mediaTypes.push("Display");
  if (/\bpremium\b/.test(lower)) next.qualityTier = "Premium";

  for (const env of ["OTT", "CTV", "App"]) {
    if (new RegExp(`\\b${env.toLowerCase()}\\b`).test(lower)) next.environments.push(env);
  }

  for (const lang of ["Hindi", "English", "Tamil", "Telugu", "Kannada", "Malayalam", "Bengali", "Marathi", "Gujarati", "Punjabi", "Odia"]) {
    if (lower.includes(lang.toLowerCase())) next.languages.push(lang);
  }

  for (const cat of ["Sports", "News", "Kids", "Entertainment", "Music", "Regional", "Finance", "Lifestyle", "Education", "Utilities"]) {
    if (lower.includes(cat.toLowerCase())) next.categories.push(cat);
  }

  const cpmMatch = lower.match(/(?:under|below|<=?|max)\s*(?:₹|rs\.?|inr)?\s*(\d{2,4})/);
  if (cpmMatch) {
    next.maxCpm = Number(cpmMatch[1]);
  }

  return next;
}

export function diagnoseEmptyFilters(
  allProps: InventoryProperty[],
  f: FilterState,
  shortlistIds: Set<string>
): { label: string; key: keyof FilterState; resetValue: unknown }[] {
  const suggestions: { label: string; key: keyof FilterState; resetValue: unknown }[] = [];
  const checks: { label: string; key: keyof FilterState; resetValue: unknown; active: boolean }[] = [
    { label: "Shortlist only", key: "shortlistOnly", resetValue: false, active: f.shortlistOnly },
    { label: `Max CPM <= ₹${f.maxCpm}`, key: "maxCpm", resetValue: 400, active: f.maxCpm < 400 },
    { label: `Floor CPM <= ₹${f.maxFloorCpm}`, key: "maxFloorCpm", resetValue: 400, active: f.maxFloorCpm < 400 },
    { label: "Premium Only tier", key: "qualityTier", resetValue: "All", active: f.qualityTier === "Premium" },
    { label: `Language (${f.languages.join(", ")})`, key: "languages", resetValue: [], active: f.languages.length > 0 },
    { label: `Content category (${f.categories.join(", ")})`, key: "categories", resetValue: [], active: f.categories.length > 0 },
    { label: `Environment (${f.environments.join(", ")})`, key: "environments", resetValue: [], active: f.environments.length > 0 },
    { label: `Platform (${f.platforms.join(", ")})`, key: "platforms", resetValue: [], active: f.platforms.length > 0 },
    { label: `Geography (${f.geographies.join(", ")})`, key: "geographies", resetValue: [], active: f.geographies.length > 0 },
    { label: `Affinity (${f.affinities.join(", ")})`, key: "affinities", resetValue: [], active: f.affinities.length > 0 },
    { label: `Search "${f.searchQuery}"`, key: "searchQuery", resetValue: "", active: f.searchQuery.trim().length > 0 },
  ];

  for (const c of checks) {
    if (!c.active) continue;
    const relaxed = { ...f, [c.key]: c.resetValue } as FilterState;
    const count = allProps.filter((p) => matchesFilters(p, relaxed, shortlistIds)).length;
    if (count > 0) {
      suggestions.push({ label: `Clear ${c.label} (${count} matches)`, key: c.key, resetValue: c.resetValue });
    }
  }
  return suggestions;
}
