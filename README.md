# SpendOptix.ai: Junior Product Manager Take-Home

> Inventory data audit, live ads.txt / sellers.json verification, and planner search ranking design for curated DV360 deals.

## Overview & Key Findings

SpendOptix.ai sells premium Indian OTT, CTV, and regional ad inventory as curated DV360 deals. An audit of the 16-row `Discover Inventory` export and the `tv9hindi.com` audience split uncovered **13 distinct rows with data quality, factual, or buyability issues**:

| 13 / 16 Rows Flawed | 4 Excluded (`EXCLUDE`) | 4 Fixed (`FIXED`) | 5 Flagged (`NEEDS_REVIEW`) |
| :--- | :--- | :--- | :--- |
| Only 3 rows clean (`Dainik Bhaskar` App, `ndtv.com`, `NDTV` App) | 3 unbuyable walled gardens (`facebook.com`, `whatsapp.com`, `Netflix` India) + duplicate `Way2News - Short News App` | Language mislabeling corrected via live verification (`bhaskar.com` Hindi, `ndtv.in` Hindi, `Zee News` Hindi, `Way2News` Telugu/Tamil) | Implausible CTV reach (`JioHotstar` 130.4M), MFA/brand-safety mismatch (`sarkariresult.com`, `Roblox`), and unactionable schema (`dailyhunt.in`, `JioHotstar`) |

- **Audience Split Math Bug:** `tv9hindi.com` Household Income sums to **`101%`** (`4 + 12 + 27 + 33 + 25 = 101%`).
- **Live Verification:** Confirmed `ads.txt`, `app-ads.txt`, `sellers.json` (PubMatic & Magnite), Google Play Store listings, and publisher HTML for `ndtv.com`, `bhaskar.com`, `whatsapp.com`, and `Way2News`.

## Deliverables

| Deliverable | Type | What It Covers |
| :--- | :--- | :--- |
| **[SpendOptix_PM_Submission.pdf](SpendOptix_PM_Submission.pdf)** | 2-Page Executive Memo | Task 1 (top 5 ranked issues & assumptions), Task 2 (live verification), Task 3 (planner search & ranking design), and AI transparency note. |
| **[cleaned_inventory.csv](cleaned_inventory.csv)** | Cleaned Dataset (16x13) | Standardized, deduplicated inventory with `audit_status`, `issues_detected`, and `cleaning_assumptions`. |
| **[raw_inventory.csv](raw_inventory.csv)** | Raw Dataset (16x8) | Verbatim 16-row export extracted from the assignment PDF. |
| **[audit_and_verify.py](audit_and_verify.py)** | Python Audit Script | Automated schema checks, fuzzy duplicate detection, audience math validation, and live `ads.txt` / `app-ads.txt` parser. |
| **[requirements.txt](requirements.txt)** | Dependencies | Python packages required to run `audit_and_verify.py` inside a local `.venv`. |
| **[verification_logs/](verification_logs/)** | Raw Evidence (20 files) | Saved HTTP snapshots (`ads.txt`, `app-ads.txt`, `sellers.json`, Play Store listings, publisher HTML) and `live_audit_summary.json`. |

## Reproduce the Audit

Run the audit script inside an isolated local `.venv` virtual environment:

```powershell
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
.\.venv\Scripts\python.exe audit_and_verify.py
```

*(Pass `--skip-live` to run offline against `raw_inventory.csv` without live HTTP requests.)*
