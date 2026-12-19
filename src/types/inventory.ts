export type ConfidenceLevel = "High" | "Medium" | "Low";

export interface ProvenanceEntry {
  status: "Known" | "Estimated";
  method: string;
  confidence: ConfidenceLevel;
}

export interface LookalikeEntry {
  id: string;
  name: string;
  similarity_pct: number;
  reason: string;
}

export interface BrandTheme {
  headerBg: string;
  headerText: string;
  drawerBg: string;
  cardBg: string;
  cardBorder: string;
  primaryAccent: string;
  barFill: string;
  badgeBg: string;
  badgeText: string;
}

export interface InventoryProperty {
  id: string;
  brand_theme: BrandTheme;
  domain: string;
  brand_color: string;
  name: string;
  raw_sources: string[];
  merge_note: string | null;
  platform: string[];
  media_type: string[];
  environment: string[];
  geography: string[];
  content_category: string[];
  languages: string[];
  cpm_inr: number;
  floor_cpm_inr: number;
  total_mau: number;
  quality_tier: "Premium" | "Standard / Niche";
  data_flags: string[];
  gender_split: {
    male: number;
    female: number;
    unknown: number;
  };
  age_bands: Record<string, number>;
  household_income: Record<string, number>;
  metro_shares: Record<string, number>;
  affinities: string[];
  audience_confidence: ConfidenceLevel;
  lang_source: string;
  ml_archetype: string;
  efficiency_index: number;
  lookalikes: LookalikeEntry[];
  supply_status: string;
  ssps: string[];
  tentpole_signal: string;
  provenance: Record<string, ProvenanceEntry>;
}

export interface FilterState {
  platforms: string[];
  mediaTypes: string[];
  environments: string[];
  geographies: string[];
  categories: string[];
  languages: string[];
  maxCpm: number;
  maxFloorCpm: number;
  qualityTier: "All" | "Premium";
  affinities: string[];
  genders: string[];
  ages: string[];
  incomes: string[];
  searchQuery: string;
  shortlistOnly: boolean;
}
