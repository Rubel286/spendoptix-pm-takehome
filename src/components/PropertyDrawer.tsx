"use client";

import { useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Check, CheckCircle2, Globe, Loader2, Plus, X } from "lucide-react";
import { ConfidenceLevel, InventoryProperty } from "@/types/inventory";
import { formatUsers, METRO_COLORS, TOP_8_METROS } from "@/lib/filterEngine";
import { PropertyLogo } from "@/components/PropertyLogo";

interface PropertyDrawerProps {
  property: InventoryProperty | null;
  filteredReach: number;
  isShortlisted: boolean;
  onToggleShortlist: (id: string) => void;
  onSelectProperty: (id: string) => void;
  onClose: () => void;
}

function ConfidenceBadge({ level }: { level: ConfidenceLevel }) {
  const cls =
    level === "High"
      ? "bg-[#E4F1EC] text-[#276756] border-[#B7DDD0]"
      : level === "Medium"
      ? "bg-[#FDF1DC] text-[#9A5B0B] border-[#F3D8A8]"
      : "bg-[#F7EAE0] text-[#6B5347] border-[#EBD5C5]";
  return (
    <span className={`inline-block rounded-full border px-2 py-0.5 text-[10px] font-semibold ${cls}`}>
      {level}
    </span>
  );
}

function SplitRow({
  label,
  subLabel,
  pct,
  baseReach,
  barColor,
}: {
  label: string;
  subLabel?: string;
  pct: number;
  baseReach: number;
  barColor: string;
}) {
  const count = Math.round((baseReach * pct) / 100);
  return (
    <div className="grid grid-cols-[128px_1fr_84px] items-center gap-2 py-1 text-xs">
      <div className="min-w-0">
        <div className="truncate font-medium text-[#221814]">{label}</div>
        {subLabel && <div className="truncate text-[10px] text-[#967D70]">{subLabel}</div>}
      </div>
      <div className="h-2 w-full overflow-hidden rounded-full bg-black/5">
        <div
          className="h-full rounded-full transition-all duration-300"
          style={{ width: `${Math.max(2, pct)}%`, background: barColor }}
        />
      </div>
      <div className="text-right tabular-nums text-[#6B5347]">
        <span className="font-semibold text-[#221814]">{formatUsers(count)}</span>{" "}
        <span className="text-[#967D70]">{pct}%</span>
      </div>
    </div>
  );
}

export function PropertyDrawer({
  property,
  filteredReach,
  isShortlisted,
  onToggleShortlist,
  onSelectProperty,
  onClose,
}: PropertyDrawerProps) {
  const [liveCheck, setLiveCheck] = useState<{
    loading: boolean;
    result?: { ok: boolean; status: number; adsTxtFound: boolean; adsTxtLines: number };
  }>({ loading: false });

  const runLiveCheck = async () => {
    if (!property) return;
    setLiveCheck({ loading: true });
    try {
      const res = await fetch(`/api/verify-property?domain=${encodeURIComponent(property.domain)}`);
      const data = await res.json();
      setLiveCheck({ loading: false, result: data });
    } catch {
      setLiveCheck({ loading: false, result: { ok: false, status: 0, adsTxtFound: false, adsTxtLines: 0 } });
    }
  };

  if (!property) return null;

  const theme = property.brand_theme;
  const langSummary =
    property.languages.length > 2
      ? `${property.languages.slice(0, 2).join(", ")} +${property.languages.length - 2} languages`
      : property.languages.join(", ");

  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={{ duration: 0.2 }}
        onClick={onClose}
        className="fixed inset-0 z-40 flex justify-end bg-[#221814]/30 backdrop-blur-[2px]"
      >
        <motion.div
          initial={{ x: "100%" }}
          animate={{ x: 0 }}
          exit={{ x: "100%" }}
          transition={{ type: "spring", stiffness: 360, damping: 34 }}
          onClick={(e) => e.stopPropagation()}
          style={{ backgroundColor: theme.drawerBg }}
          className="flex h-full w-full max-w-[540px] flex-col shadow-2xl"
        >
          {/* Publisher-Branded Header */}
          <div
            style={{ background: theme.headerBg, color: theme.headerText }}
            className="flex items-start justify-between px-6 py-5"
          >
            <div className="flex items-start gap-3.5">
              <PropertyLogo
                name={property.name}
                domain={property.domain}
                brandColor={property.brand_color}
                size="md"
              />
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="font-heading text-lg font-bold">{property.name}</h2>
                  <span
                    style={{ backgroundColor: theme.badgeBg, color: theme.badgeText }}
                    className="rounded-full px-2 py-0.5 text-[10px] font-bold"
                  >
                    {property.quality_tier}
                  </span>
                </div>
                <p className="mt-0.5 text-xs opacity-90">
                  {property.environment.join(", ")} · {property.media_type.join(", ")} · {langSummary}
                </p>
                <div className="mt-2.5">
                  <button
                    type="button"
                    onClick={() => onToggleShortlist(property.id)}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-white/20 px-3 py-1 text-xs font-semibold text-white backdrop-blur-xs hover:bg-white/30"
                  >
                    {isShortlisted ? <Check className="h-3.5 w-3.5" /> : <Plus className="h-3.5 w-3.5" />}
                    {isShortlisted ? "Added to DV360 Deal" : "+ Add to DV360 Deal"}
                  </button>
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg p-1.5 text-white/80 hover:bg-white/15 hover:text-white"
              aria-label="Close detail drawer"
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          {/* Body */}
          <div className="flex-1 space-y-5 overflow-y-auto px-6 py-5">
            {property.merge_note && (
              <div
                style={{ backgroundColor: theme.cardBg, borderColor: theme.cardBorder }}
                className="rounded-xl border px-3.5 py-2.5 text-xs text-[#221814]"
              >
                <span className="font-semibold">Consolidation Note:</span> {property.merge_note}
              </div>
            )}

            {/* Reach Cards */}
            <div className="grid grid-cols-2 gap-3">
              <div
                style={{ backgroundColor: theme.cardBg, borderColor: theme.cardBorder }}
                className="rounded-2xl border p-4 shadow-xs"
              >
                <div className="text-[11px] font-medium text-[#6B5347]">Reach in current filters</div>
                <div
                  style={{ color: theme.primaryAccent }}
                  className="font-heading mt-1 text-2xl font-bold tabular-nums"
                >
                  {formatUsers(filteredReach)}
                </div>
                <div className="mt-0.5 text-[11px] text-[#967D70]">
                  {((filteredReach / property.total_mau) * 100).toFixed(1)}% of India MAU
                </div>
              </div>

              <div
                style={{ backgroundColor: theme.cardBg, borderColor: theme.cardBorder }}
                className="rounded-2xl border p-4 shadow-xs"
              >
                <div className="text-[11px] font-medium text-[#6B5347]">Max reach (India, MAU)</div>
                <div className="font-heading mt-1 text-2xl font-bold tabular-nums text-[#221814]">
                  {formatUsers(property.total_mau)}
                </div>
                <div className="mt-0.5 text-[11px] text-[#967D70]">
                  Rate Card ₹{property.cpm_inr} · Floor ₹{property.floor_cpm_inr}
                </div>
              </div>
            </div>

            {/* Gender */}
            <section style={{ backgroundColor: theme.cardBg, borderColor: theme.cardBorder }} className="rounded-2xl border p-4">
              <div className="mb-1.5 flex items-center justify-between">
                <h3 className="text-xs font-bold uppercase tracking-wide text-[#221814]">Gender Split</h3>
                <span className="text-[11px] text-[#967D70]">
                  of {formatUsers(filteredReach)} · est. {property.audience_confidence}
                </span>
              </div>
              <SplitRow label="Male" pct={property.gender_split.male} baseReach={filteredReach} barColor={theme.barFill} />
              <SplitRow label="Female" pct={property.gender_split.female} baseReach={filteredReach} barColor={theme.barFill} />
              <SplitRow label="Unknown" pct={property.gender_split.unknown} baseReach={filteredReach} barColor={theme.barFill} />
            </section>

            {/* Age */}
            <section style={{ backgroundColor: theme.cardBg, borderColor: theme.cardBorder }} className="rounded-2xl border p-4">
              <div className="mb-1.5 flex items-center justify-between">
                <h3 className="text-xs font-bold uppercase tracking-wide text-[#221814]">Age Bands</h3>
                <span className="text-[11px] text-[#967D70]">100% verified</span>
              </div>
              {Object.entries(property.age_bands).map(([band, pct]) => (
                <SplitRow key={band} label={band} pct={pct} baseReach={filteredReach} barColor={theme.barFill} />
              ))}
            </section>

            {/* Household Income */}
            <section style={{ backgroundColor: theme.cardBg, borderColor: theme.cardBorder }} className="rounded-2xl border p-4">
              <div className="mb-1.5 flex items-center justify-between">
                <h3 className="text-xs font-bold uppercase tracking-wide text-[#221814]">Household Income (Monthly)</h3>
                <span className="text-[11px] text-[#967D70]">est. {property.provenance.household_income?.confidence || "Medium"}</span>
              </div>
              {Object.entries(property.household_income).map(([label, pct]) => {
                const match = label.match(/^([^(]+)\(([^)]+)\)$/);
                return (
                  <SplitRow
                    key={label}
                    label={match ? match[1].trim() : label}
                    subLabel={match ? match[2].trim() : undefined}
                    pct={pct}
                    baseReach={filteredReach}
                    barColor={theme.barFill}
                  />
                );
              })}
            </section>

            {/* Top 8 Metros */}
            <section style={{ backgroundColor: theme.cardBg, borderColor: theme.cardBorder }} className="rounded-2xl border p-4">
              <div className="mb-1.5 flex items-center justify-between">
                <h3 className="text-xs font-bold uppercase tracking-wide text-[#221814]">Top 8 Metros</h3>
                <span className="text-[11px] text-[#967D70]">{100 - (property.metro_shares["Rest of India"] || 0)}% metro share</span>
              </div>
              {TOP_8_METROS.map((m) => (
                <SplitRow key={m} label={m} pct={property.metro_shares[m] || 0} baseReach={property.total_mau} barColor={METRO_COLORS[m]} />
              ))}
            </section>

            {/* Similar Alternatives (If Capped or Over Budget) */}
            {property.lookalikes && property.lookalikes.length > 0 && (
              <section style={{ backgroundColor: theme.cardBg, borderColor: theme.cardBorder }} className="rounded-2xl border p-4">
                <h3 className="mb-2 text-xs font-bold uppercase tracking-wide text-[#221814]">
                  Similar Alternatives (If Capped or Over Budget)
                </h3>
                <div className="space-y-2">
                  {property.lookalikes.map((lk) => (
                    <div
                      key={lk.id}
                      className="flex items-center justify-between gap-2 rounded-xl border border-[#EBD5C5]/70 bg-[#FBF3EA]/70 px-3 py-2 text-xs"
                    >
                      <button
                        type="button"
                        onClick={() => onSelectProperty(lk.id)}
                        className="text-left hover:underline"
                      >
                        <div className="font-semibold text-[#221814]">{lk.name}</div>
                        <div className="text-[11px] text-[#6B5347]">{lk.reason}</div>
                      </button>
                      <button
                        type="button"
                        onClick={() => onToggleShortlist(lk.id)}
                        className="shrink-0 rounded-lg border border-[#EBD5C5] bg-white px-2.5 py-1 text-[11px] font-semibold text-[#D45531] hover:bg-[#FBE2D0]"
                      >
                        + Add
                      </button>
                    </div>
                  ))}
                </div>
              </section>
            )}

            {/* Affinities */}
            <section style={{ backgroundColor: theme.cardBg, borderColor: theme.cardBorder }} className="rounded-2xl border p-4">
              <h3 className="mb-2 text-xs font-bold uppercase tracking-wide text-[#221814]">Affinities</h3>
              <div className="flex flex-wrap gap-1.5">
                {property.affinities.map((aff) => (
                  <span
                    key={aff}
                    style={{ backgroundColor: theme.badgeBg, color: theme.badgeText }}
                    className="rounded-full px-2.5 py-1 text-xs font-medium"
                  >
                    {aff}
                  </span>
                ))}
              </div>
            </section>

            {/* Programmatic Supply & Provenance */}
            <section style={{ backgroundColor: theme.cardBg, borderColor: theme.cardBorder }} className="rounded-2xl border p-4">
              <h3 className="mb-2 text-xs font-bold uppercase tracking-wide text-[#221814]">
                Programmatic Supply &amp; Data Provenance
              </h3>
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#EBD5C5] bg-[#FBF3EA] px-3 py-2 text-xs text-[#221814]">
                <div>
                  <span className="font-semibold">Supply:</span>{" "}
                  {property.quality_tier === "Premium"
                    ? "ads.txt Verified · Google Ad Manager, PubMatic, Magnite"
                    : "Estimated / Aggregator Exchange Path"}
                </div>
                <button
                  type="button"
                  onClick={runLiveCheck}
                  disabled={liveCheck.loading}
                  className="inline-flex items-center gap-1 rounded-lg border border-[#EBD5C5] bg-white px-2.5 py-1 text-[11px] font-semibold text-[#221814] hover:bg-[#F7EAE0]"
                >
                  {liveCheck.loading ? <Loader2 className="h-3 w-3 animate-spin" /> : <Globe className="h-3 w-3" />}
                  Ping Live Domain
                </button>
              </div>
              {liveCheck.result && (
                <div className="mb-3 flex items-center gap-2 rounded-xl border border-[#EBD5C5] bg-white px-3 py-2 text-xs text-[#221814]">
                  <CheckCircle2 className={`h-4 w-4 ${liveCheck.result.adsTxtFound ? "text-[#276756]" : "text-[#C97A16]"}`} />
                  <span>
                    <strong>{property.domain}</strong>: HTTP {liveCheck.result.status || "Timeout"} ·{" "}
                    {liveCheck.result.adsTxtFound
                      ? `ads.txt verified (${liveCheck.result.adsTxtLines} active lines)`
                      : "No public ads.txt / App-only domain"}
                  </span>
                </div>
              )}

              <div className="divide-y divide-[#EBD5C5]/60">
                {Object.entries(property.provenance).map(([field, info]) => (
                  <div key={field} className="flex items-start justify-between gap-3 py-1.5 text-xs">
                    <div>
                      <span className="font-semibold text-[#221814]">{field}</span>{" "}
                      <span className="rounded bg-[#F7EAE0] px-1.5 py-0.5 text-[10px] font-medium text-[#6B5347]">
                        {info.status}
                      </span>
                      <div className="mt-0.5 text-[11px] text-[#6B5347]">{info.method}</div>
                    </div>
                    <ConfidenceBadge level={info.confidence} />
                  </div>
                ))}
              </div>
            </section>
          </div>
        </motion.div>
      </motion.div>
    </AnimatePresence>
  );
}
