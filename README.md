# SpendOptix.ai: Junior PM Take-Home Submission

## Overview & Key Audit Findings
SpendOptix.ai sells premium Indian OTT, CTV, and regional ad inventory as curated DV360 deals. An audit of the 16-row `Discover Inventory` export and the `tv9hindi.com` audience split found **13 of 16 rows had data quality, factual, or buyability issues**:
- **4 Excluded (`EXCLUDE`):** 3 unbuyable walled gardens / unavailable inventory (`facebook.com`, `whatsapp.com`, `Netflix` India) + 1 duplicate feed (`Way2News - Short News App`).
- **4 Fixed (`FIXED`):** Language mislabeling corrected via live publisher/Play Store verification (`bhaskar.com` Marathi -> Hindi, `ndtv.in` English -> Hindi, `Zee News` Punjabi -> Hindi, `Way2News` Telugu -> Telugu/Tamil).
- **5 Flagged (`NEEDS_REVIEW`):** Implausible CTV reach (`JioHotstar` `130.4M` > ~62-67M Indian CTV households / ~80M active sets), MFA/brand-safety mismatch (`sarkariresult.com`, `Roblox`), and unactionable schema (`dailyhunt.in` `"Multilingual"`, `JioHotstar` `"App, OTT"`).
- **Audience Split Math Error:** `tv9hindi.com` Household Income sums to **`101%`** (`4 + 12 + 27 + 33 + 25`).

## Submission Index
- **[SpendOptix_PM_Submission.pdf](SpendOptix_PM_Submission.pdf)**: Final 2-page executive report (Tasks 1-3 + AI Transparency Note).
- **[SpendOptix_PM_Submission.docx](SpendOptix_PM_Submission.docx)**: Editable Word document copy of the report.
- **[SpendOptix_PM_Submission.md](SpendOptix_PM_Submission.md)**: Markdown source of the report.
- **[cleaned_inventory.csv](cleaned_inventory.csv)**: Standardized, deduplicated 16-row inventory table with `audit_status`, `issues_detected`, and `cleaning_assumptions`.
- **[raw_inventory.csv](raw_inventory.csv)**: Verbatim 16-row export extracted from the assignment PDF.
- **[audit_and_verify.py](audit_and_verify.py)**: Reproducible Python script for schema checks, fuzzy deduplication, audience math validation, and live `ads.txt` / `app-ads.txt` verification.
- **[verification_logs/](verification_logs/)**: Raw HTTP snapshots (`ads.txt`, `app-ads.txt`, `sellers.json`, Google Play Store listings, publisher HTML) and `live_audit_summary.json`.

## Reproduce the Audit (Local `.venv`)
```powershell
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
.\.venv\Scripts\python.exe audit_and_verify.py
```
*(Use `--skip-live` to run offline against `raw_inventory.csv` without live HTTP checks.)*
