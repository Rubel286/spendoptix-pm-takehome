"use client";

import { Sparkles, X } from "lucide-react";
import { ConfidenceLevel, InventoryProperty } from "@/types/inventory";
import { formatUsers, METRO_COLORS, TOP_8_METROS } from "@/lib/filterEngine";
import { PropertyLogo } from "@/components/PropertyLogo";

interface PropertyInspectorProps {
  property: InventoryProperty | null;
  filteredReach: number;
  onSelectById: (id: string) => void;
  onFilterSimilar: (prop: InventoryProperty) => void;
  onClose: () => void;
}

function ConfidenceBadge({ level }: { level: ConfidenceLevel }) {
  const cls =
    level === "High"
      ? "bg-emerald-50 text-emerald-700 border-emerald-200"
      : level === "Medium"
      ? "bg-amber-50 text-amber-700 border-amber-200"
      : "bg-stone-100 text-slate-600 border-stone-200";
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
  barColor = "#312E81",
}: {
  label: string;
  subLabel?: string;
  pct: number;
  baseReach: number;
  barColor?: string;
}) {
  const count = Math.round((baseReach * pct) / 100);
  return (
    <div className="grid grid-cols-[112px_1fr_76px] items-center gap-2 py-1 text-[11px]">
      <div className="min-w-0">
        <div className="truncate font-medium text-slate-700">{label}</div>
        {subLabel && <div className="truncate text-[10px] text-slate-400">{subLabel}</div>}
      </div>
      <div className="h-1.5 w-full overflow-hidden rounded-full bg-stone-100">
        <div
          className="h-full rounded-full"
          style={{ width: `${Math.max(2, pct)}%`, backgroundColor: barColor }}
        />
      </div>
      <div className="text-right tabular-nums text-slate-600">
        <span className="font-semibold text-slate-800">{formatUsers(count)}</span>{" "}
        <span className="text-slate-400">{pct}%</span>
      </div>
    </div>
  );
}

export function PropertyInspector({
  property,
  filteredReach,
  onSelectById,
  onFilterSimilar,
  onClose,
}: PropertyInspectorProps) {
  if (!property) return null;

  return (
    <aside className="flex h-[calc(100vh-56px)] w-[380px] shrink-0 flex-col border-l border-[#E7E5E4] bg-white">
      {/* Header */}
      <div className="flex items-start justify-between border-b border-[#E7E5E4] px-5 py-3.5">
        <div className="flex items-start gap-2.5">
          <PropertyLogo
            name={property.name}
            domain={property.domain}
            brandColor={property.brand_color}
            size="md"
          />
          <div>
            <div className="flex flex-wrap items-center gap-1.5">
              <h2 className="font-heading text-sm font-bold text-[#0F172A]">
                {property.name}
              </h2>
              <span className="rounded-full bg-indigo-50 px-2 py-0.5 text-[10px] font-semibold text-indigo-700">
                Eff. {property.efficiency_index}/100
              </span>
            </div>
            <p className="mt-0.5 text-[11px] text-slate-500">
              {property.environment.join(", ")} · {property.media_type.join(", ")}
            </p>
            <span className="mt-1 inline-block rounded-full border border-indigo-200 bg-indigo-50/70 px-2 py-0.5 text-[10px] font-semibold text-indigo-800">
              ML Archetype: {property.ml_archetype}
            </span>
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="rounded-lg p-1 text-slate-400 hover:bg-stone-100 hover:text-slate-700"
          aria-label="Close inspector"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* Scrollable Body */}
      <div className="flex-1 space-y-4 overflow-y-auto px-5 py-4">
        {property.merge_note && (
          <div className="rounded-lg border border-indigo-200 bg-indigo-50/70 px-3 py-2 text-[11px] text-indigo-950">
            <strong>Merged Variant:</strong> {property.merge_note}
          </div>
        )}

        {/* KPI Pair */}
        <div className="grid grid-cols-2 gap-2.5">
          <div className="rounded-xl border border-[#E7E5E4] bg-[#F5F4EF] p-3">
            <div className="text-[10px] font-medium text-slate-500">Reach in current filters</div>
            <div className="font-heading mt-0.5 text-xl font-bold tabular-nums text-indigo-700">
              {formatUsers(filteredReach)}
            </div>
            <div className="text-[10px] text-slate-400">
              {((filteredReach / property.total_mau) * 100).toFixed(1)}% of India MAU
            </div>
          </div>
          <div className="rounded-xl border border-[#E7E5E4] bg-[#F5F4EF] p-3">
            <div className="text-[10px] font-medium text-slate-500">Max reach (India, MAU)</div>
            <div className="font-heading mt-0.5 text-xl font-bold tabular-nums text-[#0F172A]">
              {formatUsers(property.total_mau)}
            </div>
            <div className="text-[10px] text-slate-400">
              CPM ₹{property.cpm_inr} · Floor ₹{property.floor_cpm_inr}
            </div>
          </div>
        </div>

        {/* Top 3 ML Lookalikes */}
        <section className="rounded-xl border border-[#E7E5E4] bg-[#F5F4EF]/70 p-3">
          <div className="mb-2 flex items-center justify-between">
            <h3 className="text-[11px] font-bold uppercase tracking-wide text-[#0F172A]">
              Top 3 ML Lookalikes (Cosine Sim.)
            </h3>
            <button
              type="button"
              onClick={() => onFilterSimilar(property)}
              className="inline-flex items-center gap-1 rounded-md bg-[#141229] px-2 py-0.5 text-[10px] font-semibold text-white hover:bg-indigo-950"
            >
              <Sparkles className="h-3 w-3 text-amber-400" />
              Filter Similar
            </button>
          </div>
          <div className="space-y-1.5">
            {property.lookalikes.map((lk) => (
              <button
                key={lk.id}
                type="button"
                onClick={() => onSelectById(lk.id)}
                className="flex w-full items-center justify-between rounded-lg border border-[#E7E5E4] bg-white px-2.5 py-1.5 text-left text-xs hover:border-indigo-300 hover:bg-indigo-50/40"
              >
                <div>
                  <div className="font-semibold text-[#0F172A]">{lk.name}</div>
                  <div className="text-[10px] text-slate-400">{lk.reason}</div>
                </div>
                <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-bold tabular-nums text-emerald-700">
                  {lk.similarity_pct}% match
                </span>
              </button>
            ))}
          </div>
        </section>

        {/* Supply & Tentpole Signals */}
        <section className="rounded-xl border border-[#E7E5E4] bg-white p-3 text-[11px]">
          <div className="font-bold uppercase tracking-wide text-slate-500">
            Programmatic Supply &amp; Tentpole Signal
          </div>
          <div className="mt-1.5 space-y-1 text-slate-700">
            <div>
              <strong>Supply:</strong> {property.supply_status}
            </div>
            <div>
              <strong>SSPs:</strong> {property.ssps.join(", ")}
            </div>
            <div>
              <strong>Tentpole Surge:</strong> {property.tentpole_signal}
            </div>
          </div>
        </section>

        {/* Gender */}
        <section>
          <div className="mb-1 flex justify-between text-[11px]">
            <span className="font-bold uppercase tracking-wide text-slate-600">Gender</span>
            <span className="text-slate-400">est. {property.audience_confidence}</span>
          </div>
          <SplitRow label="Male" pct={property.gender_split.male} baseReach={filteredReach} />
          <SplitRow label="Female" pct={property.gender_split.female} baseReach={filteredReach} />
          <SplitRow label="Unknown" pct={property.gender_split.unknown} baseReach={filteredReach} />
        </section>

        {/* Age */}
        <section>
          <div className="mb-1 flex justify-between text-[11px]">
            <span className="font-bold uppercase tracking-wide text-slate-600">Age</span>
            <span className="text-slate-400">est. {property.audience_confidence}</span>
          </div>
          {Object.entries(property.age_bands).map(([band, pct]) => (
            <SplitRow key={band} label={band} pct={pct} baseReach={filteredReach} />
          ))}
        </section>

        {/* Household Income */}
        <section>
          <div className="mb-1 flex justify-between text-[11px]">
            <span className="font-bold uppercase tracking-wide text-slate-600">
              Household Income
            </span>
            <span className="text-slate-400">
              est. {property.provenance.household_income?.confidence || "Medium"}
            </span>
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
              />
            );
          })}
        </section>

        {/* Top 8 Metros */}
        <section>
          <div className="mb-1 flex justify-between text-[11px]">
            <span className="font-bold uppercase tracking-wide text-slate-600">Top 8 Metros</span>
            <span className="text-slate-400">
              {100 - (property.metro_shares["Rest of India"] || 0)}% metro share
            </span>
          </div>
          {TOP_8_METROS.map((m) => (
            <SplitRow
              key={m}
              label={m}
              pct={property.metro_shares[m] || 0}
              baseReach={property.total_mau}
              barColor={METRO_COLORS[m]}
            />
          ))}
        </section>

        {/* Provenance Audit List */}
        <section className="rounded-xl border border-[#E7E5E4] bg-[#F5F4EF]/70 p-3">
          <h3 className="mb-2 text-[11px] font-bold uppercase tracking-wide text-slate-700">
            Data Provenance &amp; Confidence
          </h3>
          <div className="divide-y divide-stone-200">
            {Object.entries(property.provenance).map(([field, info]) => (
              <div key={field} className="flex items-start justify-between gap-2 py-1.5 text-[11px]">
                <div>
                  <span className="font-semibold text-slate-800">{field}</span>{" "}
                  <span className="rounded bg-stone-200/70 px-1 py-0.5 text-[9px] font-medium text-slate-600">
                    {info.status}
                  </span>
                  <div className="mt-0.5 text-[10px] text-slate-500">{info.method}</div>
                </div>
                <ConfidenceBadge level={info.confidence} />
              </div>
            ))}
          </div>
        </section>
      </div>
    </aside>
  );
}
