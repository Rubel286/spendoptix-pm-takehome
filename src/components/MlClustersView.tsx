"use client";

import { InventoryProperty } from "@/types/inventory";
import { formatUsers } from "@/lib/filterEngine";

interface MlClustersViewProps {
  rows: { prop: InventoryProperty; filteredReach: number; fitScore: number }[];
  onSelect: (prop: InventoryProperty) => void;
}

const ARCHETYPE_STYLES: Record<string, { border: string; badge: string; desc: string }> = {
  "Mass Cross-Screen Tentpoles": {
    border: "border-t-indigo-700",
    badge: "bg-indigo-50 text-indigo-800",
    desc: "High-scale national OTT & news networks with multi-device reach.",
  },
  "Affluent Metro CTV & FAST": {
    border: "border-t-sky-600",
    badge: "bg-sky-50 text-sky-800",
    desc: "Connected TV & OEM channels indexing heavily in Top-8 metros & ₹60K+ HH.",
  },
  "High-Efficiency Vernacular & Sports": {
    border: "border-t-emerald-600",
    badge: "bg-emerald-50 text-emerald-800",
    desc: "High reach-per-rupee regional news, sports, and finance publishers.",
  },
  "Niche & Micro-Drama Mobile": {
    border: "border-t-amber-500",
    badge: "bg-amber-50 text-amber-800",
    desc: "Focused sub-10M mobile drama, Asian OTT, and specialized apps.",
  },
};

export function MlClustersView({ rows, onSelect }: MlClustersViewProps) {
  const groups = new Map<string, typeof rows>();
  rows.forEach((r) => {
    const key = r.prop.ml_archetype;
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key)!.push(r);
  });

  const archetypes = Array.from(groups.entries());

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        {archetypes.map(([archetype, items]) => {
          const st = ARCHETYPE_STYLES[archetype] || ARCHETYPE_STYLES["Mass Cross-Screen Tentpoles"];
          const totalReach = items.reduce((a, b) => a + b.filteredReach, 0);
          const avgFloor = Math.round(
            items.reduce((a, b) => a + b.prop.floor_cpm_inr, 0) / items.length
          );

          return (
            <div
              key={archetype}
              className={`rounded-2xl border border-[#E7E5E4] border-t-4 ${st.border} bg-white p-4 shadow-[0_1px_3px_rgba(15,23,42,0.06)]`}
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <span className={`inline-block rounded-full px-2.5 py-0.5 text-[11px] font-bold ${st.badge}`}>
                    K-Means Cluster
                  </span>
                  <h3 className="font-heading mt-1.5 text-sm font-bold text-[#0F172A]">
                    {archetype}
                  </h3>
                  <p className="mt-0.5 text-xs text-slate-500">{st.desc}</p>
                </div>
                <div className="text-right">
                  <div className="font-heading text-lg font-bold tabular-nums text-[#0F172A]">
                    {items.length}
                  </div>
                  <div className="text-[10px] text-slate-400">properties</div>
                </div>
              </div>

              <div className="mt-3 flex gap-4 border-y border-stone-100 py-2 text-xs">
                <div>
                  <span className="text-slate-400">Cluster Reach:</span>{" "}
                  <strong className="tabular-nums text-[#0F172A]">{formatUsers(totalReach)}</strong>
                </div>
                <div>
                  <span className="text-slate-400">Avg Floor:</span>{" "}
                  <strong className="tabular-nums text-emerald-700">₹{avgFloor}</strong>
                </div>
              </div>

              <div className="mt-3 flex flex-wrap gap-1.5">
                {items.map(({ prop }) => (
                  <button
                    key={prop.id}
                    type="button"
                    onClick={() => onSelect(prop)}
                    className="rounded-lg border border-[#E7E5E4] bg-[#F5F4EF] px-2.5 py-1 text-xs font-medium text-slate-700 hover:border-indigo-300 hover:bg-indigo-50 hover:text-indigo-800"
                  >
                    {prop.name} <span className="text-slate-400">₹{prop.floor_cpm_inr}</span>
                  </button>
                ))}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
