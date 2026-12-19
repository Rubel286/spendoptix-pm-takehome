"use client";

import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Check, Copy, Download, FileText, Sparkles, Trash2, X } from "lucide-react";
import { FilterState, InventoryProperty } from "@/types/inventory";
import { computeFilteredReach, formatUsers } from "@/lib/filterEngine";
import { PropertyLogo } from "@/components/PropertyLogo";

interface MediaPlanDrawerProps {
  open: boolean;
  shortlistedProps: InventoryProperty[];
  matchedProps: InventoryProperty[];
  appliedFilters: FilterState;
  budgetInr: number;
  onBudgetChange: (val: number) => void;
  onAutoBuildFromMatches: () => void;
  onRemove: (id: string) => void;
  onClose: () => void;
}

export function MediaPlanDrawer({
  open,
  shortlistedProps,
  matchedProps,
  appliedFilters,
  budgetInr,
  onBudgetChange,
  onAutoBuildFromMatches,
  onRemove,
  onClose,
}: MediaPlanDrawerProps) {
  const [packageName, setPackageName] = useState("Q1 HSM Women 25-34 Metro Video PMP");
  const [pricingMode, setPricingMode] = useState<"floor" | "ratecard">("floor");
  const [agencyMarginPct, setAgencyMarginPct] = useState<number>(15);
  const [dealId, setDealId] = useState<string | null>(null);
  const [goal, setGoal] = useState<"max_reach" | "balanced">("max_reach");
  const [weights, setWeights] = useState<Record<string, number>>({});
  const [copied, setCopied] = useState(false);
  const [pitchText, setPitchText] = useState<string | null>(null);

  const applyGoalWeights = (mode: "max_reach" | "balanced") => {
    setGoal(mode);
    if (shortlistedProps.length === 0) return;

    if (mode === "max_reach") {
      // Weight inversely by Floor CPM so lowest-CPM properties get highest share
      const invCpms = shortlistedProps.map((p) => 1 / Math.max(1, p.floor_cpm_inr));
      const sumInv = invCpms.reduce((a, b) => a + b, 0);
      const next: Record<string, number> = {};
      let running = 0;
      shortlistedProps.forEach((p, idx) => {
        if (idx === shortlistedProps.length - 1) {
          next[p.id] = Math.max(0, 100 - running);
        } else {
          const w = Math.round((invCpms[idx] / sumInv) * 100);
          next[p.id] = w;
          running += w;
        }
      });
      setWeights(next);
    } else {
      // Balanced split
      const equal = Math.floor(100 / shortlistedProps.length);
      const next: Record<string, number> = {};
      shortlistedProps.forEach((p, idx) => {
        next[p.id] =
          idx === shortlistedProps.length - 1
            ? 100 - equal * (shortlistedProps.length - 1)
            : equal;
      });
      setWeights(next);
    }
  };

  useEffect(() => {
    applyGoalWeights(goal);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [shortlistedProps.length]);

  if (!open) return null;

  const totalWeight = shortlistedProps.reduce((acc, p) => acc + (weights[p.id] || 0), 0);
  const agencyRevenueInr = Math.round((budgetInr * agencyMarginPct) / 100);
  const workingMediaInr = Math.max(0, budgetInr - agencyRevenueInr);

  const planRows = shortlistedProps.map((p) => {
    const w = weights[p.id] || 0;
    const normShare = totalWeight > 0 ? w / totalWeight : 0;
    const allocatedInr = Math.round(workingMediaInr * normShare);
    const activeCpm = pricingMode === "floor" ? p.floor_cpm_inr : p.cpm_inr;
    const imps = activeCpm > 0 ? Math.round((allocatedInr / activeCpm) * 1000) : 0;
    const rateCardCost = Math.round((imps / 1000) * p.cpm_inr);
    const savedInr = Math.max(0, rateCardCost - allocatedInr);
    const reach = computeFilteredReach(p, appliedFilters);
    return { prop: p, weight: w, allocatedInr, imps, savedInr, reach };
  });

  const totalImps = planRows.reduce((acc, r) => acc + r.imps, 0);
  const totalSaved = planRows.reduce((acc, r) => acc + r.savedInr, 0);
  const grossReach = planRows.reduce((acc, r) => acc + r.reach, 0);
  const overlapFactor =
    planRows.length <= 1 ? 1 : Math.max(0.62, 1 - 0.14 * ((planRows.length - 1) / planRows.length));
  const netReach = Math.round(grossReach * overlapFactor);
  const blendedNetCpm = totalImps > 0 ? Math.round((workingMediaInr / totalImps) * 1000) : 0;

  const handleGenerateDealId = () => {
    const seed = `${packageName}:${shortlistedProps.map((p) => p.id).join(",")}`;
    let h = 0;
    for (let i = 0; i < seed.length; i++) h = (h * 31 + seed.charCodeAt(i)) % 9000;
    setDealId(`SPX-DV360-IN-${1000 + Math.abs(h)}`);
  };

  const handleGeneratePitch = () => {
    const lines = [
      `SPENDOPTIX EXECUTIVE MEDIA PLAN RECOMMENDATION`,
      `Strategy: ${goal === "max_reach" ? "Maximum Reach (Lowest Floor CPM First)" : "Balanced Cross-Screen Mix (OTT + CTV + Web)"}`,
      `Budget: ₹${budgetInr.toLocaleString("en-IN")} | Working Media: ₹${workingMediaInr.toLocaleString("en-IN")} (${agencyMarginPct}% Agency Margin) | Est. Impressions: ${totalImps.toLocaleString("en-IN")} | Blended Net CPM: ₹${blendedNetCpm}`,
      `Reach: ${formatUsers(grossReach)} Gross / ~${formatUsers(netReach)} Est. Deduplicated Net Reach`,
      `PMP Savings vs. Rate Card: ₹${totalSaved.toLocaleString("en-IN")}`,
      ``,
      `Recommended Publishers:`,
      ...planRows.map(
        (r) =>
          `• ${r.prop.name} (${r.weight}% | ₹${r.allocatedInr.toLocaleString("en-IN")} | Floor ₹${r.prop.floor_cpm_inr}): ${r.prop.environment.join("/")} reach in ${r.prop.languages.slice(0, 3).join(", ")}.`
      ),
    ];
    setPitchText(lines.join("\n"));
  };

  const handleCopyBrief = () => {
    const summary = [
      `SpendOptix Media Plan (${goal === "max_reach" ? "Maximum Reach" : "Balanced Brand Impact"})`,
      `Budget: ₹${budgetInr.toLocaleString("en-IN")}`,
      `Total Est. Impressions: ${totalImps.toLocaleString("en-IN")}`,
      `Blended Net CPM: ₹${blendedNetCpm}`,
      `Deal ID: ${dealId || "DRAFT"}`,
      `Saved vs. Rate Card: ₹${totalSaved.toLocaleString("en-IN")}`,
      `Properties (${shortlistedProps.length}): ${planRows.map((r) => `${r.prop.name} (${r.weight}%)`).join(", ")}`,
    ].join("\n");
    navigator.clipboard.writeText(summary);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleExportPlan = () => {
    const headers = [
      "Property",
      "Budget Share %",
      "Allocated Budget (INR)",
      "Floor CPM (INR)",
      "Rate Card CPM (INR)",
      "Estimated Impressions",
      "Savings vs Rate Card (INR)",
    ];
    const lines = planRows.map((r) =>
      [
        `"${r.prop.name}"`,
        r.weight,
        r.allocatedInr,
        r.prop.floor_cpm_inr,
        r.prop.cpm_inr,
        r.imps,
        r.savedInr,
      ].join(",")
    );
    const blob = new Blob([[headers.join(","), ...lines].join("\n")], {
      type: "text/csv;charset=utf-8;",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "spendoptix_media_plan.csv";
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        className="fixed inset-0 z-50 flex justify-end bg-stone-900/30 backdrop-blur-[1px]"
      >
        <motion.div
          initial={{ x: "100%" }}
          animate={{ x: 0 }}
          exit={{ x: "100%" }}
          transition={{ type: "spring", damping: 28, stiffness: 280 }}
          className="flex h-full w-full max-w-lg flex-col bg-white shadow-2xl"
        >
        <div className="flex items-center justify-between border-b border-stone-200 px-6 py-4">
          <div>
            <h2 className="font-heading text-lg font-bold text-[#111827]">
              Stretch My Budget ({shortlistedProps.length})
            </h2>
            <p className="text-xs text-stone-500">
              Optimize your ₹ budget across shortlisted properties
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-stone-400 hover:bg-stone-100 hover:text-stone-700"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex-1 space-y-5 overflow-y-auto p-6">
          {/* Budget, Agency Margin & Pricing Mode */}
          <div className="space-y-3 rounded-2xl border border-[#EBD5C5] bg-[#F7EAE0]/70 p-4">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-semibold text-[#6B5347]">Package Name</label>
                <input
                  type="text"
                  value={packageName}
                  onChange={(e) => setPackageName(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-[#EBD5C5] bg-[#FFFDF9] px-2.5 py-1.5 text-xs font-semibold text-[#221814]"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-[#6B5347]">Campaign Budget (₹)</label>
                <input
                  type="number"
                  min={50000}
                  step={50000}
                  value={budgetInr}
                  onChange={(e) => onBudgetChange(Math.max(0, Number(e.target.value)))}
                  className="mt-1 w-full rounded-xl border border-[#EBD5C5] bg-[#FFFDF9] px-2.5 py-1.5 text-right text-xs font-bold tabular-nums text-[#221814]"
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex-1">
                <div className="flex justify-between text-[11px] text-[#6B5347]">
                  <span>Protected Agency Margin</span>
                  <strong className="tabular-nums text-[#221814]">{agencyMarginPct}% (₹{formatUsers(agencyRevenueInr)})</strong>
                </div>
                <input
                  type="range"
                  min={0}
                  max={25}
                  step={1}
                  value={agencyMarginPct}
                  onChange={(e) => setAgencyMarginPct(Number(e.target.value))}
                  className="mt-1 h-1.5 w-full accent-[#D45531]"
                />
              </div>
              <div className="inline-flex rounded-xl border border-[#EBD5C5] bg-[#FFFDF9] p-0.5 text-[11px]">
                <button
                  type="button"
                  onClick={() => setPricingMode("floor")}
                  className={`rounded-lg px-2.5 py-1 font-semibold ${pricingMode === "floor" ? "bg-[#D45531] text-white" : "text-[#6B5347]"}`}
                >
                  Floor PMP
                </button>
                <button
                  type="button"
                  onClick={() => setPricingMode("ratecard")}
                  className={`rounded-lg px-2.5 py-1 font-semibold ${pricingMode === "ratecard" ? "bg-[#D45531] text-white" : "text-[#6B5347]"}`}
                >
                  Rate Card
                </button>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2 pt-1">
              <div className="rounded-xl border border-[#EBD5C5] bg-[#FFFDF9] p-2.5">
                <div className="text-[10px] text-[#6B5347]">Est. Impressions</div>
                <div className="font-heading mt-0.5 text-base font-bold tabular-nums text-[#221814]">{formatUsers(totalImps)}</div>
              </div>
              <div className="rounded-xl border border-[#EBD5C5] bg-[#FFFDF9] p-2.5">
                <div className="text-[10px] text-[#6B5347]">Blended Net CPM</div>
                <div className="font-heading mt-0.5 text-base font-bold tabular-nums text-[#D45531]">₹{blendedNetCpm}</div>
              </div>
              <div className="rounded-xl border border-[#EBD5C5] bg-[#FFFDF9] p-2.5">
                <div className="text-[10px] text-[#6B5347]">Net Reach / Saved</div>
                <div className="font-heading mt-0.5 text-sm font-bold tabular-nums text-[#276756]">
                  {formatUsers(netReach)} · ₹{formatUsers(totalSaved)}
                </div>
              </div>
            </div>

            <div className="flex items-center justify-between pt-1">
              <button
                type="button"
                onClick={handleGenerateDealId}
                disabled={shortlistedProps.length === 0}
                className="inline-flex items-center gap-1 rounded-lg bg-[#D45531] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#B84322] disabled:opacity-40"
              >
                <Sparkles className="h-3.5 w-3.5" />
                Generate DV360 Deal ID
              </button>
              {dealId && (
                <span className="rounded-full bg-[#E4F1EC] px-2.5 py-1 text-xs font-bold text-[#276756]">
                  {dealId}
                </span>
              )}
            </div>
          </div>

          {shortlistedProps.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-stone-300 p-8 text-center">
              <p className="text-sm text-stone-600">No properties in your Media Plan yet.</p>
              {matchedProps.length > 0 && (
                <button
                  type="button"
                  onClick={onAutoBuildFromMatches}
                  className="mt-3 inline-flex items-center gap-1.5 rounded-xl bg-teal-700 px-4 py-2 text-xs font-semibold text-white hover:bg-teal-800"
                >
                  <Sparkles className="h-3.5 w-3.5" />
                  Auto-Build Plan from Top Matches
                </button>
              )}
            </div>
          ) : (
            <div className="space-y-2.5">
              {planRows.map(({ prop, weight, allocatedInr, imps }) => (
                <div
                  key={prop.id}
                  className="flex items-center justify-between gap-3 rounded-xl border border-stone-200 bg-white p-3.5"
                >
                  <div className="flex items-center gap-3">
                    <PropertyLogo
                      name={prop.name}
                      domain={prop.domain}
                      brandColor={prop.brand_color}
                    />
                    <div>
                      <div className="text-sm font-semibold text-[#111827]">{prop.name}</div>
                      <div className="text-xs tabular-nums text-stone-500">
                        Floor ₹{prop.floor_cpm_inr} · ₹{allocatedInr.toLocaleString("en-IN")} ·{" "}
                        {formatUsers(imps)} imps
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <input
                      type="number"
                      min={0}
                      max={100}
                      value={weight}
                      onChange={(e) =>
                        setWeights((prev) => ({
                          ...prev,
                          [prop.id]: Math.max(0, Math.min(100, Number(e.target.value))),
                        }))
                      }
                      className="w-14 rounded-lg border border-stone-300 px-2 py-1 text-right text-xs font-semibold tabular-nums"
                    />
                    <span className="text-xs text-stone-400">%</span>
                    <button
                      type="button"
                      onClick={() => onRemove(prop.id)}
                      className="rounded-lg p-1.5 text-stone-400 hover:bg-rose-50 hover:text-rose-600"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
          {pitchText && (
            <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-3.5 text-xs text-emerald-950">
              <div className="mb-1.5 flex items-center justify-between font-bold text-emerald-800">
                <span>Client Pitch Brief</span>
                <button
                  type="button"
                  onClick={() => {
                    navigator.clipboard.writeText(pitchText);
                    setCopied(true);
                    setTimeout(() => setCopied(false), 2000);
                  }}
                  className="inline-flex items-center gap-1 rounded bg-emerald-700 px-2 py-0.5 text-[10px] text-white"
                >
                  {copied ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
                  {copied ? "Copied" : "Copy"}
                </button>
              </div>
              <pre className="whitespace-pre-wrap font-sans text-[11px] leading-relaxed">{pitchText}</pre>
            </div>
          )}
        </div>

        <div className="flex items-center justify-between gap-2 border-t border-stone-200 bg-[#FAF9F5] px-6 py-4">
          <button
            type="button"
            onClick={handleGeneratePitch}
            disabled={shortlistedProps.length === 0}
            className="inline-flex items-center gap-1.5 rounded-xl border border-stone-300 bg-white px-3.5 py-2 text-xs font-semibold text-stone-700 hover:bg-stone-50 disabled:opacity-40"
          >
            <FileText className="h-3.5 w-3.5 text-emerald-700" />
            Generate Client Pitch
          </button>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={handleCopyBrief}
              disabled={shortlistedProps.length === 0}
              className="inline-flex items-center gap-1.5 rounded-xl border border-stone-300 bg-white px-3 py-2 text-xs font-semibold text-stone-700 hover:bg-stone-50 disabled:opacity-40"
            >
              {copied ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5" />}
              {copied ? "Copied" : "Copy"}
            </button>
            <button
              type="button"
              onClick={handleExportPlan}
              disabled={shortlistedProps.length === 0}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#065F46] px-4 py-2 text-xs font-semibold text-white hover:bg-[#047857] disabled:opacity-40"
            >
              <Download className="h-3.5 w-3.5" />
              Export CSV
            </button>
          </div>
        </div>
        </motion.div>
      </motion.div>
    </AnimatePresence>
  );
}
