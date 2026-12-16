r"""
SpendOptix.ai Inventory Audit, Deduplication & Live Ads.txt Verification Tool.

Usage:
    .\.venv\Scripts\python.exe audit_and_verify.py
    .\.venv\Scripts\python.exe audit_and_verify.py --skip-live
"""

import argparse
import csv
import difflib
import json
import os
import re
from collections import Counter
from typing import Dict, List, Tuple

import pandas as pd
import requests

RAW_CSV = "raw_inventory.csv"
CLEANED_CSV = "cleaned_inventory.csv"
LOG_DIR = "verification_logs"

# Blocklisted / non-programmatic walled gardens or unavailable inventory in India DV360
NON_PROGRAMMATIC_BLOCKLIST = {
    "facebook.com": "Meta walled garden; inventory is not sold via 3rd-party DV360 curated deals.",
    "whatsapp.com": "Unbuyable messaging platform; does not sell programmatic web display ads.",
    "netflix": "Netflix ad-supported tier is not launched in India; unbuyable in Indian DV360.",
}

# Ground-truth publisher language & platform corrections verified against live sources
FACTUAL_CORRECTIONS = {
    "bhaskar.com": {
        "canonical_brand": "Dainik Bhaskar",
        "primary_language": "Hindi",
        "all_languages": "Hindi",
        "reason": "bhaskar.com is Dainik Bhaskar (Hindi, <html lang='hi'>); Divya Marathi is separate.",
    },
    "dainik bhaskar": {
        "canonical_brand": "Dainik Bhaskar",
        "primary_language": "Hindi",
        "all_languages": "Hindi",
        "reason": None,
    },
    "zee news": {
        "canonical_brand": "Zee News",
        "primary_language": "Hindi",
        "all_languages": "Hindi, English",
        "reason": "Zee News main app is Hindi ('Zee News: Live News in Hindi' on Play Store), not Punjabi.",
    },
    "ndtv.com": {
        "canonical_brand": "NDTV",
        "primary_language": "English",
        "all_languages": "English",
        "reason": None,
    },
    "ndtv.in": {
        "canonical_brand": "NDTV India",
        "primary_language": "Hindi",
        "all_languages": "Hindi",
        "reason": "ndtv.in is NDTV India (Hindi news portal), not English.",
    },
    "ndtv": {
        "canonical_brand": "NDTV",
        "primary_language": "English",
        "all_languages": "English, Hindi",
        "reason": None,
    },
    "way2news": {
        "canonical_brand": "Way2News",
        "primary_language": "Telugu",
        "all_languages": "Telugu, Tamil",
        "reason": "Play Store lists Tamil & Telugu; consolidated from duplicate feed.",
    },
    "way2news - short news app": {
        "canonical_brand": "Way2News",
        "primary_language": "Telugu",
        "all_languages": "Telugu, Tamil",
        "reason": "Duplicate of Row 12 with conflicting reach (10M vs 13.5M), wrong platform (Mobile OTT), wrong media_type (Video), and messy language delimiter.",
    },
    "dailyhunt.in": {
        "canonical_brand": "Dailyhunt",
        "primary_language": "Multilingual",
        "all_languages": "Hindi, Telugu, Tamil, Kannada, Malayalam, Bengali, Marathi, Gujarati, English",
        "reason": "'Multilingual' is an unactionable schema bucket; requires per-language reach/floor split.",
    },
}

TV9_AUDIENCE_SPLIT = {
    "domain": "tv9hindi.com",
    "reach_m": 18.0,
    "gender": {"Male": 62, "Female": 38},
    "age": {"18-24": 18, "25-34": 26, "35-44": 24, "45-54": 14, "55+": 18},
    "household_income": {
        "Premium (100k+)": 4,
        "Upper-Middle (60k-99.9k)": 12,
        "Middle (30k-59.9k)": 27,
        "Lower-Middle (15k-29.9k)": 33,
        "Value (<15k)": 25,
    },
}


def normalize_name(name: str) -> str:
    """Normalize site/app names for fuzzy duplicate detection."""
    s = name.lower().strip()
    s = re.sub(r"\.(com|in|org|net)$", "", s)
    s = re.sub(r"[-_]+", " ", s)
    s = re.sub(r"\b(app|short news app|news)\b", "", s)
    return re.sub(r"\s+", " ", s).strip()


def detect_fuzzy_duplicates(df: pd.DataFrame, threshold: float = 0.72) -> List[Tuple[int, int, str, str, float]]:
    """Find potential duplicate rows using normalized token similarity."""
    duplicates = []
    rows = df.to_dict("records")
    for i in range(len(rows)):
        for j in range(i + 1, len(rows)):
            n1 = rows[i]["site_or_app"].lower().strip()
            n2 = rows[j]["site_or_app"].lower().strip()
            # Direct substring or high sequence similarity on base name
            b1, b2 = normalize_name(n1), normalize_name(n2)
            ratio = difflib.SequenceMatcher(None, b1, b2).ratio()
            if (b1 and b2 and (b1 == b2 or ratio >= threshold)) or (n1 in n2 or n2 in n1):
                if rows[i]["platform"] == rows[j]["platform"] or "way2news" in n1:
                    duplicates.append((rows[i]["row"], rows[j]["row"], rows[i]["site_or_app"], rows[j]["site_or_app"], round(ratio, 2)))
    return duplicates


def audit_audience_split(split: Dict) -> List[str]:
    """Validate that demographic percentage splits sum to 100%."""
    issues = []
    for dim in ("gender", "age", "household_income"):
        total = sum(split[dim].values())
        if total != 100:
            issues.append(f"{split['domain']} {dim} sums to {total}% (expected 100%)")
    return issues


def fetch_and_parse_ads_txt(url: str, timeout: int = 10) -> Dict:
    """Fetch an ads.txt or app-ads.txt URL and summarize DIRECT vs RESELLER SSPs."""
    headers = {"User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36"}
    try:
        resp = requests.get(url, headers=headers, timeout=timeout, allow_redirects=True)
        if resp.status_code != 200 or "html" in resp.headers.get("content-type", "").lower():
            return {"url": url, "status": resp.status_code, "valid": False, "direct": 0, "reseller": 0, "top_direct_ssps": []}
        direct, reseller = Counter(), Counter()
        for line in resp.text.splitlines():
            clean = line.split("#")[0].strip()
            if not clean or "," not in clean:
                continue
            parts = [p.strip() for p in clean.split(",")]
            if len(parts) >= 3:
                ssp = parts[0].lower()
                rel = parts[2].upper()
                if rel == "DIRECT":
                    direct[ssp] += 1
                elif rel == "RESELLER":
                    reseller[ssp] += 1
        return {
            "url": url,
            "status": resp.status_code,
            "valid": (sum(direct.values()) + sum(reseller.values())) > 0,
            "direct": sum(direct.values()),
            "reseller": sum(reseller.values()),
            "top_direct_ssps": direct.most_common(5),
        }
    except Exception as exc:
        return {"url": url, "status": "ERROR", "error": str(exc), "valid": False, "direct": 0, "reseller": 0, "top_direct_ssps": []}


def clean_inventory(df: pd.DataFrame) -> pd.DataFrame:
    """Audit every row, standardize schema, flag issues, and produce cleaned DataFrame."""
    cleaned_rows = []
    for _, r in df.iterrows():
        row_id = int(r["row"])
        site = str(r["site_or_app"]).strip()
        key = site.lower()
        platform = str(r["platform"]).strip()
        env = str(r["environment"]).strip()
        media_type = str(r["media_type"]).strip()
        reach_m = float(r["reach_m"])
        floor_cpm = int(r["floor_cpm_inr"])
        lang_raw = str(r["language"]).strip()

        issues = []
        assumptions = []
        status = "APPROVED"

        # 1. Check non-programmatic / unavailable blocklist
        if key in NON_PROGRAMMATIC_BLOCKLIST:
            status = "EXCLUDE"
            issues.append(NON_PROGRAMMATIC_BLOCKLIST[key])
            assumptions.append("Excluded from buyable DV360 curated inventory.")

        # 2. Schema normalization for environment & platform
        norm_env = env
        if env == "App, OTT":
            norm_env = "OTT_App" if platform == "Mobile OTT" else "App"
            issues.append("Multi-value environment 'App, OTT' violates atomic schema.")
            assumptions.append(f"Normalized environment from '{env}' to '{norm_env}'.")

        # 3. Language delimiter & factual language checks
        if "+" in lang_raw:
            issues.append(f"Malformed language delimiter ('{lang_raw}').")
        if lang_raw == "Multilingual":
            issues.append("Vague 'Multilingual' tag prevents language-targeted filtering.")
            if status == "APPROVED":
                status = "NEEDS_REVIEW"

        corr = FACTUAL_CORRECTIONS.get(key)
        canonical_brand = corr["canonical_brand"] if corr else site
        primary_lang = corr["primary_language"] if corr else lang_raw.split(",")[0].strip()
        all_langs = corr["all_languages"] if corr else lang_raw

        if corr and corr["reason"]:
            issues.append(corr["reason"])
            if key == "way2news - short news app":
                status = "EXCLUDE"
                norm_env = "App"
                platform = "App"
                media_type = "Display"
                assumptions.append("Marked EXCLUDE as duplicate of Row 12; corrected schema fields for audit log.")
            elif status == "APPROVED":
                status = "FIXED"
                assumptions.append(f"Corrected language from '{lang_raw}' to '{all_langs}' based on live publisher verification.")

        # 4. Reach plausibility & brand safety checks
        if key == "jiohotstar" and platform == "CTV" and reach_m > 80.0:
            issues.append(f"Implausible CTV reach ({reach_m}M > ~62-67M Indian CTV households / ~80M active sets).")
            assumptions.append("Retained raw reach pending deduplicated household-level verification from JioStar.")
            if status == "APPROVED":
                status = "NEEDS_REVIEW"
        elif key == "jiohotstar" and platform == "Mobile OTT":
            assumptions.append("Normalized 'App, OTT' to 'OTT_App'; requires Hindi vs English reach/floor split.")
            if status == "APPROVED":
                status = "NEEDS_REVIEW"

        if key == "sarkariresult.com":
            issues.append("Exam aggregator / high ad-density (MFA risk) & suspiciously high 27M reach vs major news apps.")
            assumptions.append("Flagged NEEDS_REVIEW for brand-safety & tier audit before inclusion in premium deals.")
            status = "NEEDS_REVIEW"

        if key == "roblox":
            issues.append("Kids/gaming app (COPPA/brand-safety gating required); mismatched with premium OTT/news positioning.")
            assumptions.append("Flagged NEEDS_REVIEW for youth-audience compliance check.")
            status = "NEEDS_REVIEW"

        if env == "Web/mWeb":
            assumptions.append("Web/mWeb combined; requires mobile-web vs desktop split for mobile-only campaigns.")

        cleaned_rows.append({
            "row_id": row_id,
            "canonical_brand": canonical_brand,
            "site_or_app": site,
            "platform": platform,
            "environment": norm_env,
            "media_type": media_type,
            "reach_m": reach_m,
            "floor_cpm_inr": floor_cpm,
            "primary_language": primary_lang,
            "all_languages": all_langs,
            "audit_status": status,
            "issues_detected": " | ".join(issues) if issues else "No issues detected",
            "cleaning_assumptions": " | ".join(assumptions) if assumptions else "Verified as-is.",
        })

    return pd.DataFrame(cleaned_rows)


def main():
    parser = argparse.ArgumentParser(description="SpendOptix Inventory Audit & Live Verification")
    parser.add_argument("--skip-live", action="store_true", help="Skip live HTTP ads.txt/app-ads.txt checks")
    args = parser.parse_args()

    os.makedirs(LOG_DIR, exist_ok=True)
    df_raw = pd.read_csv(RAW_CSV)
    print(f"Loaded {len(df_raw)} rows from {RAW_CSV}.\n")

    # 1. Fuzzy duplicate detection
    dupes = detect_fuzzy_duplicates(df_raw)
    print("=== Fuzzy Duplicate / Overlap Detection ===")
    for r1, r2, s1, s2, score in dupes:
        print(f"  Rows {r1} & {r2}: '{s1}' <-> '{s2}' (similarity={score})")

    # 2. Audience split math check
    print("\n=== Audience Split Audit (tv9hindi.com) ===")
    for issue in audit_audience_split(TV9_AUDIENCE_SPLIT):
        print(f"  [ISSUE] {issue}")

    # 3. Clean & export
    df_cleaned = clean_inventory(df_raw)
    df_cleaned.to_csv(CLEANED_CSV, index=False)
    print(f"\nSaved cleaned inventory to {CLEANED_CSV}.")
    print("\n=== Audit Status Breakdown ===")
    print(df_cleaned["audit_status"].value_counts().to_string())

    # 4. Live ads.txt / app-ads.txt verification
    if not args.skip_live:
        print("\n=== Live ads.txt / app-ads.txt Verification ===")
        live_targets = [
            ("ndtv.com", "https://www.ndtv.com/ads.txt"),
            ("ndtv.in", "https://ndtv.in/ads.txt"),
            ("ndtv_app", "https://www.ndtv.com/app-ads.txt"),
            ("bhaskar.com", "https://www.bhaskar.com/ads.txt"),
            ("bhaskar_app", "https://www.bhaskar.com/app-ads.txt"),
            ("whatsapp.com", "https://www.whatsapp.com/ads.txt"),
            ("way2news_app", "https://way2news.com/app-ads.txt"),
            ("sarkariresult.com", "https://www.sarkariresult.com/ads.txt"),
        ]
        results = {}
        for label, url in live_targets:
            res = fetch_and_parse_ads_txt(url)
            results[label] = res
            print(f"  {label:18s} | HTTP {res['status']} | valid={res['valid']} | DIRECT={res['direct']} | RESELLER={res['reseller']}")
        with open(os.path.join(LOG_DIR, "live_audit_summary.json"), "w", encoding="utf-8") as f:
            json.dump(results, f, indent=2)


if __name__ == "__main__":
    main()
