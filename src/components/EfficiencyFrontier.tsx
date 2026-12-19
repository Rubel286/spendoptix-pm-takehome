"use client";

import { InventoryProperty } from "@/types/inventory";
import { formatUsers } from "@/lib/filterEngine";

interface EfficiencyFrontierProps {
  rows: { prop: InventoryProperty; filteredReach: number; fitScore: number }[];
  selectedId: string | null;
  onSelect: (prop: InventoryProperty) => void;
}

const ARCHETYPE_COLORS: Record<string, string> = {
  "Mass Cross-Screen Tentpoles": "#312E81",
  "Affluent Metro CTV & FAST": "#0284C7",
  "High-Efficiency Vernacular & Sports": "#059669",
  "Niche & Micro-Drama Mobile": "#D97706",
};

export function EfficiencyFrontier({
  rows,
  selectedId,
  onSelect,
}: EfficiencyFrontierProps) {
  if (rows.length === 0) {
    return (
      <div className="rounded-2xl border border-[#E7E5E4] bg-white p-8 text-center text-xs text-slate-500">
        No properties to plot. Adjust filters to view the Efficiency Frontier.
      </div>
    );
  }

  const width = 820;
  const height = 400;
  const padL = 62;
  const padR = 24;
  const padT = 24;
  const padB = 46;

  const cpms = rows.map((r) => r.prop.floor_cpm_inr);
  const minCpm = Math.max(30, Math.min(...cpms) - 15);
  const maxCpm = Math.max(...cpms) + 20;

  const reaches = rows.map((r) => Math.log10(Math.max(1000, r.filteredReach)));
  const minR = Math.min(...reaches) - 0.25;
  const maxR = Math.max(...reaches) + 0.25;

  const xScale = (cpm: number) =>
    padL + ((cpm - minCpm) / Math.max(1, maxCpm - minCpm)) * (width - padL - padR);
  const yScale = (logR: number) =>
    height - padB - ((logR - minR) / Math.max(0.1, maxR - minR)) * (height - padT - padB);

  const midX = padL + (width - padL - padR) * 0.48;
  const midY = padT + (height - padT - padB) * 0.48;

  return (
    <div className="rounded-2xl border border-[#E7E5E4] bg-white p-5 shadow-[0_1px_3px_rgba(15,23,42,0.06)]">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="font-heading text-sm font-bold text-[#0F172A]">
            2D Price-Reach Efficiency Frontier
          </h3>
          <p className="text-xs text-slate-500">
            Floor CPM (₹) vs. Filtered Reach (log scale) · Bubble size = Audience Fit % · Click any bubble to inspect
          </p>
        </div>
        <div className="flex flex-wrap gap-3 text-[11px]">
          {Object.entries(ARCHETYPE_COLORS).map(([label, color]) => (
            <span key={label} className="inline-flex items-center gap-1.5 text-slate-600">
              <span className="inline-block h-2.5 w-2.5 rounded-full" style={{ backgroundColor: color }} />
              {label}
            </span>
          ))}
        </div>
      </div>

      <div className="w-full overflow-x-auto">
        <svg viewBox={`0 0 ${width} ${height}`} className="w-full min-w-[640px]">
          {/* Pareto-Optimal High-Reach / Low-CPM Zone */}
          <rect
            x={padL}
            y={padT}
            width={midX - padL}
            height={midY - padT}
            fill="#ECFDF5"
            opacity={0.7}
            rx={6}
          />
          <text x={padL + 10} y={padT + 18} fontSize={10} fontWeight={700} fill="#047857">
            PARETO-OPTIMAL ZONE (High Reach · Low Floor CPM)
          </text>

          {/* Axes */}
          <line x1={padL} y1={height - padB} x2={width - padR} y2={height - padB} stroke="#CBD5E1" />
          <line x1={padL} y1={padT} x2={padL} y2={height - padB} stroke="#CBD5E1" />

          {/* X Ticks */}
          {[0, 0.25, 0.5, 0.75, 1].map((t) => {
            const val = Math.round(minCpm + t * (maxCpm - minCpm));
            const x = xScale(val);
            return (
              <g key={t}>
                <line x1={x} y1={height - padB} x2={x} y2={height - padB + 4} stroke="#94A3B8" />
                <text x={x} y={height - padB + 16} fontSize={10} textAnchor="middle" fill="#64748B">
                  ₹{val}
                </text>
              </g>
            );
          })}
          <text
            x={padL + (width - padL - padR) / 2}
            y={height - 8}
            fontSize={11}
            fontWeight={600}
            textAnchor="middle"
            fill="#475569"
          >
            Floor CPM (INR) → Lower is More Efficient
          </text>

          {/* Y Label */}
          <text
            x={16}
            y={padT + (height - padT - padB) / 2}
            fontSize={11}
            fontWeight={600}
            textAnchor="middle"
            fill="#475569"
            transform={`rotate(-90 16 ${padT + (height - padT - padB) / 2})`}
          >
            Filtered Reach (MAU, log scale)
          </text>

          {/* Bubbles */}
          {rows.map(({ prop, filteredReach, fitScore }) => {
            const cx = xScale(prop.floor_cpm_inr);
            const cy = yScale(Math.log10(Math.max(1000, filteredReach)));
            const r = 6 + ((fitScore - 60) / 40) * 9;
            const color = ARCHETYPE_COLORS[prop.ml_archetype] || "#4F46E5";
            const isSel = selectedId === prop.id;

            return (
              <g
                key={prop.id}
                onClick={() => onSelect(prop)}
                className="cursor-pointer"
              >
                <circle
                  cx={cx}
                  cy={cy}
                  r={r}
                  fill={color}
                  fillOpacity={isSel ? 0.95 : 0.78}
                  stroke={isSel ? "#F59E0B" : "#FFFFFF"}
                  strokeWidth={isSel ? 3 : 1.5}
                >
                  <title>
                    {`${prop.name} | Reach: ${formatUsers(filteredReach)} | Floor: ₹${prop.floor_cpm_inr} | Fit: ${fitScore}% | ${prop.ml_archetype}`}
                  </title>
                </circle>
                <text
                  x={cx}
                  y={cy - r - 4}
                  fontSize={9.5}
                  fontWeight={isSel ? 700 : 500}
                  textAnchor="middle"
                  fill="#0F172A"
                >
                  {prop.name.length > 14 ? `${prop.name.slice(0, 12)}..` : prop.name}
                </text>
              </g>
            );
          })}
        </svg>
      </div>
    </div>
  );
}
