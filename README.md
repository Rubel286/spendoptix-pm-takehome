# SpendOptix.ai — Curated DV360 Inventory Explorer

> An interactive Next.js (TypeScript + Tailwind CSS + Framer Motion) media-planning console for Indian OTT, CTV, App, and Web ad inventory—backed by a reproducible Python `.venv` data enrichment and deduplication pipeline.

- **Local Quickstart:** `npm install && npm run dev` (opens on `http://localhost:3000`, zero login required)

---

## Visual Walkthrough

| Explorer Overview | Publisher-Branded Detail Drawer (`JioHotstar`) |
| :---: | :---: |
| ![Explorer Overview](docs/screenshots/01-explorer-overview.png) | ![Publisher Detail Drawer](docs/screenshots/02-publisher-detail-drawer.png) |

| Head-to-Head Branded Compare Modal | DV360 Curated Deal Builder & Margin Simulator |
| :---: | :---: |
| ![Branded Compare Modal](docs/screenshots/03-branded-compare-modal.png) | ![DV360 Deal Builder](docs/screenshots/04-dv360-deal-builder.png) |

---

## Data Deduplication & Audit (30 Raw Rows → 26 Canonical Properties)

Running `scripts/build_inventory.py` against [SpendOptix inventory sample.csv](SpendOptix%20inventory%20sample.csv) cleans and consolidates duplicate variants into [src/data/inventory.json](src/data/inventory.json) and [public/spendoptix_cleaned_inventory.csv](public/spendoptix_cleaned_inventory.csv):

| Canonical Property | Merged Raw Rows | Consolidation & Pricing Decision |
| :--- | :--- | :--- |
| **JioHotstar** | `JioHotstar` (OTT, ₹155, 350M) + `JioHotstar` (CTV, ₹220, 35M) | Deduplicated at `350,000,000` India MAU; blended `₹175` Rate Card CPM, `₹135` Floor PMP CPM. |
| **ZEE5** | `ZEE5: Movies, TV Shows, Series` (OTT, ₹180, 79M) + CTV (₹235, 7.5M) | Deduplicated at `79,000,000` India MAU; blended `₹190` Rate Card CPM, `₹145` Floor PMP CPM. |
| **JioTV+** | `JioTV+: LiveTV & OTTs` (OTT, ₹155, 18M) + `Jiotv+` (CTV, ₹165, 18M) | Merged case/label variant at `18,000,000` India MAU; blended `₹160` CPM, `₹125` Floor. |
| **Aaj Tak** | `Hindi News:Aaj Tak Live TV App` (OTT, ₹110, 15M) + `aajtak.in` (Web, ₹70, 70M) | Deduplicated at `75,000,000` India MAU; blended `₹85` CPM, `₹65` Floor. |
| **Jio Setup Box** | `Jio Setup Box` (CTV, ₹165, 15M) | Kept distinct from `JioTV+` as CTV launcher/OS-level inventory. |
| **Niche & Outliers** | `DramaBox`, `Soda Reels`, `Fun Drama`, `Viki`, `Plex`, `SAMSUNG TV PLUS` | Sub-scale/micro-drama apps badged `Standard / Niche` (excluded from `Premium` video); `SAMSUNG TV PLUS` (`₹330` CPM) flagged as OEM CTV CPM outlier. |

---

## Heuristic & Provenance Methodology

Every derived field in [src/data/inventory.json](src/data/inventory.json) carries explicit provenance (`Known` vs `Estimated`), heuristic method, and `High / Medium / Low` confidence inside the Property Detail Drawer:

| Derived Field | Heuristic Rule | Confidence |
| :--- | :--- | :--- |
| **Platform, Media Type & Environment** | Mapped from Google Play / App Store listings, CTV OEM specs, and web/mWeb presence (`OTT`, `CTV`, `App`, `Web/mWeb`). | `High` |
| **Geography & Languages** | Mapped from publisher language editions & store listings (`JioHotstar`, `ZEE5`, `JioTV+`, `Sun NXT` all surface for `Tamil` and `Telugu`). | `High` |
| **Floor CPM (₹)** | Derived at ~74–80% of indicative Rate Card CPM based on Indian programmatic PMP floor norms (strictly `< cpm_inr`). | `Medium` |
| **Gender, Age & Household Income** | Unique, property-specific splits summing to **100%** (e.g., `cricbuzz.com` 78% Male; `moneycontrol.com` 36% ₹1L+ HH; `Viki`/`DramaBox` 60–66% Female). | `Medium` / `Low` |
| **Top-8 Metro Shares & Filtered Reach** | City-by-city metro shares (`Mumbai`–`Ahmedabad` + `Rest of India` = 100%) multiplied by active demographic filters, floored at `1,000` users (never `0`). | `Medium` |
| **Cross-Screen Net Reach** | Applies a progressive cross-publisher overlap discount (`1 - 0.16 * (n-1)/n`, floored at `0.58`) when aggregating multiple properties. | `Medium` |

---

## Key Product Features

1. **Two-Row Filter Console & Test Brief Preset:** Multi-select OR-within / AND-across filters (`Platform`, `Media type`, `Environment`, `Geography`, `Content category`, `Language`, `Floor CPM`, `Quality Tier`, `Affinity`, `Gender`, `Age`, `Household income`), 1-click **Run Test Brief** (*"Women 25–34, Top 8 metros, Hindi & English, Premium Video, CPM ≤ ₹250"*), natural-language **Paste Brief** parser, removable filter chips, and smart empty-state diagnostics.
2. **Publisher-Branded Detail Drawer:** Clicking any row opens a `framer-motion` slide-over drawer dynamically styled with that publisher's multi-stop brand gradient (`JioHotstar`, `ZEE5`, `Aaj Tak`, `Cricbuzz`, `Hindustan Times`, `Moneycontrol`, etc.), showing exact user counts + `%`, Top-8 Metro bars, Similar Alternatives, **Ping Live Domain** (`/api/verify-property`), and field-level provenance.
3. **Side-by-Side Branded Compare Modal:** Selecting 2–3 properties surfaces a floating bar to launch a head-to-head comparison with each property's own brand theme column and automatic **Lowest Floor CPM**, **Highest Metro Reach**, and **Top Audience Fit** winners.
4. **Demand Surge & Arbitrage Radar (`/api/demand-radar`):** Checks live GARM brand-safe category demand signals and surfaces actionable CPM arbitrage bundles loadable into the Deal Builder in 1 click.
5. **DV360 Curated Deal Builder & Margin Simulator:** Set campaign budget in `₹`, toggle **Floor PMP vs. Rate Card**, adjust **Protected Agency Margin (0–25%)**, auto-weight allocations, generate a deterministic **DV360 Deal ID** (`SPX-DV360-IN-XXXX`), and copy a formatted client pitch or export CSV.

---

## Quickstart & Reproducibility

### Run the Web App
```bash
npm install && npm run dev
```

### Re-run the Python Data Pipeline (`.venv`)
```bash
python -m venv .venv
# macOS / Linux: source .venv/bin/activate
# Windows PowerShell: .\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
python scripts/build_inventory.py
```
