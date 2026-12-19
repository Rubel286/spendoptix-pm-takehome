"use client";

import { motion } from "framer-motion";
import { Award, X } from "lucide-react";
import { FilterState, InventoryProperty } from "@/types/inventory";
import { computeAudienceFitScore, computeFilteredReach, formatUsers } from "@/lib/filterEngine";
import { PropertyLogo } from "@/components/PropertyLogo";

interface CompareModalProps {
  properties: InventoryProperty[];
  appliedFilters: FilterState;
  onClose: () => void;
}

export function CompareModal({
  properties,
  appliedFilters,
  onClose,
}: CompareModalProps) {
  if (properties.length < 2) return null;

  const bestFloor = Math.min(...properties.map((p) => p.floor_cpm_inr));
  const bestMetro = Math.max(...properties.map((p) => 100 - (p.metro_shares["Rest of India"] || 0)));
  const bestFit = Math.max(...properties.map((p) => computeAudienceFitScore(p, appliedFilters)));

  const rows: {
    label: string;
    render: (p: InventoryProperty) => string;
    pctBar?: (p: InventoryProperty) => number;
    winnerId?: string;
    winnerBadge?: string;
  }[] = [
    { label: "Quality Tier", render: (p) => p.quality_tier },
    { label: "Environments", render: (p) => p.environment.join(", ") },
    { label: "Media Types", render: (p) => p.media_type.join(", ") },
    {
      label: "Filtered Reach (MAU)",
      render: (p) => formatUsers(computeFilteredReach(p, appliedFilters)),
    },
    { label: "Total India MAU", render: (p) => formatUsers(p.total_mau) },
    { label: "Rate Card CPM", render: (p) => `₹${p.cpm_inr}` },
    {
      label: "Floor PMP CPM",
      render: (p) => `₹${p.floor_cpm_inr}`,
      winnerId: properties.find((p) => p.floor_cpm_inr === bestFloor)?.id,
      winnerBadge: "Lowest Floor CPM",
    },
    {
      label: "Audience Fit Score",
      render: (p) => `${computeAudienceFitScore(p, appliedFilters)}%`,
      pctBar: (p) => computeAudienceFitScore(p, appliedFilters),
      winnerId: properties.find((p) => computeAudienceFitScore(p, appliedFilters) === bestFit)?.id,
      winnerBadge: "Top Audience Fit",
    },
    {
      label: "Top 8 Metro Share",
      render: (p) => `${100 - (p.metro_shares["Rest of India"] || 0)}%`,
      pctBar: (p) => 100 - (p.metro_shares["Rest of India"] || 0),
      winnerId: properties.find((p) => 100 - (p.metro_shares["Rest of India"] || 0) === bestMetro)?.id,
      winnerBadge: "Highest Metro Reach",
    },
    {
      label: "Female Share %",
      render: (p) => `${p.gender_split.female}%`,
      pctBar: (p) => p.gender_split.female,
    },
    {
      label: "Age 25-34 Share",
      render: (p) => `${p.age_bands["25-34"] || 0}%`,
      pctBar: (p) => p.age_bands["25-34"] || 0,
    },
    { label: "Languages", render: (p) => p.languages.join(", ") },
  ];

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#221814]/35 p-4 backdrop-blur-[2px]"
    >
      <motion.div
        initial={{ scale: 0.96, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        transition={{ duration: 0.18 }}
        onClick={(e) => e.stopPropagation()}
        className="max-h-[90vh] w-full max-w-5xl overflow-hidden rounded-2xl border border-[#EBD5C5] bg-[#FFFDF9] shadow-2xl"
      >
        <div className="flex items-center justify-between border-b border-[#EBD5C5] bg-[#F7EAE0] px-6 py-4">
          <div>
            <h2 className="font-heading text-base font-bold text-[#221814]">
              Head-to-Head Property Comparison ({properties.length})
            </h2>
            <p className="text-xs text-[#6B5347]">
              Contrasting pricing, reach, metro share, and audience fit across selected publishers
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-[#6B5347] hover:bg-[#FBE2D0] hover:text-[#221814]"
            aria-label="Close comparison"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="max-h-[calc(90vh-76px)] overflow-auto p-6">
          <table className="w-full border-collapse text-left text-xs">
            <thead>
              <tr>
                <th className="w-44 rounded-tl-xl border border-[#EBD5C5] bg-[#F7EAE0] px-4 py-3 font-bold text-[#6B5347]">
                  Metric
                </th>
                {properties.map((p) => (
                  <th
                    key={p.id}
                    style={{ background: p.brand_theme.headerBg, color: p.brand_theme.headerText }}
                    className="min-w-[200px] border border-[#EBD5C5] px-4 py-3"
                  >
                    <div className="flex items-center gap-2.5">
                      <PropertyLogo name={p.name} domain={p.domain} brandColor={p.brand_color} />
                      <div>
                        <div className="font-heading text-sm font-bold">{p.name}</div>
                        <div className="text-[11px] font-normal opacity-80">{p.domain}</div>
                      </div>
                    </div>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.label}>
                  <td className="border border-[#EBD5C5] bg-[#F7EAE0]/50 px-4 py-2.5 font-semibold text-[#6B5347]">
                    {row.label}
                  </td>
                  {properties.map((p) => {
                    const isWinner = row.winnerId === p.id;
                    const barPct = row.pctBar ? row.pctBar(p) : null;
                    return (
                      <td
                        key={p.id}
                        style={{ backgroundColor: p.brand_theme.drawerBg, borderColor: p.brand_theme.cardBorder }}
                        className="border px-4 py-2.5 font-medium tabular-nums text-[#221814]"
                      >
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="font-bold">{row.render(p)}</span>
                          {isWinner && row.winnerBadge && (
                            <span className="inline-flex items-center gap-1 rounded-full bg-[#E4F1EC] px-2 py-0.5 text-[10px] font-bold text-[#276756]">
                              <Award className="h-3 w-3" />
                              {row.winnerBadge}
                            </span>
                          )}
                        </div>
                        {barPct !== null && (
                          <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-black/10">
                            <div
                              className="h-full rounded-full"
                              style={{ width: `${Math.max(4, barPct)}%`, background: p.brand_theme.barFill }}
                            />
                          </div>
                        )}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </motion.div>
    </motion.div>
  );
}
