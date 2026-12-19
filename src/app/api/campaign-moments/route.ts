import { NextRequest, NextResponse } from "next/server";

export interface CampaignMoment {
  id: string;
  category: string;
  headline: string;
  source: string;
  audienceAngle: string;
  matchingProperties: string[];
  cpmPressure: "Moderate" | "Peak Demand";
  spilloverTip: string;
  filterPreset: {
    categories?: string[];
    languages?: string[];
    environments?: string[];
    maxFloorCpm?: number;
  };
}

const GARM_BLOCKLIST =
  /\b(dead|death|die|killed|kill|blast|explosion|crash|accident|murder|rape|assault|crime|terror|attack|war|bomb|flood|earthquake|disaster|cyclone|fire|tragedy|scam|fraud|arrest|jail|court|protest|riot|strike|suicide|hospital|injured|collapse|mine|disease|outbreak|virus)\b/i;

let cachedPayload: { updatedAt: string; source: string; moments: CampaignMoment[] } | null = null;
let cachedAt = 0;
const TTL_MS = 15 * 60 * 1000;

const SEASONAL_FALLBACK: CampaignMoment[] = [
  {
    id: "sports-moment",
    category: "Live Cricket & Sports Action",
    headline: "India International Cricket & T20 League Momentum",
    source: "Google News India Sports",
    audienceAngle: "High male 18-34 engagement on live scorecards & video highlights",
    matchingProperties: ["cricbuzz.com", "JioHotstar", "JioTV+"],
    cpmPressure: "Peak Demand",
    spilloverTip: "Pair cricbuzz.com (₹52 Floor) with Aaj Tak / ZEE5 to keep blended CPM under ₹120.",
    filterPreset: { categories: ["Sports"], maxFloorCpm: 190 },
  },
  {
    id: "ott-moment",
    category: "Weekend OTT & Cinema Releases",
    headline: "Festive Blockbuster Streaming Premieres Across Hindi & South Languages",
    source: "Google News India Entertainment",
    audienceAngle: "Strong women 25-34 & family co-viewing on OTT and Smart TVs",
    matchingProperties: ["JioHotstar", "ZEE5", "Sun NXT"],
    cpmPressure: "Peak Demand",
    spilloverTip: "Use ZEE5 & Sun NXT for regional metro reach at ₹145–₹185 Floor CPM.",
    filterPreset: { categories: ["Entertainment", "Regional"], environments: ["OTT", "CTV"] },
  },
  {
    id: "finance-moment",
    category: "Market & Personal Finance Momentum",
    headline: "Year-End Tax Planning, Equity Markets & BFSI Product Discovery",
    source: "Google News India Business",
    audienceAngle: "Affluent metro professionals (₹1,00,000+ HH income)",
    matchingProperties: ["moneycontrol.com", "hindustantimes.com"],
    cpmPressure: "Moderate",
    spilloverTip: "Bundle moneycontrol.com (₹65 Floor) with Hindustan Times (₹54 Floor) for high-income reach.",
    filterPreset: { categories: ["Finance", "News"], maxFloorCpm: 80 },
  },
  {
    id: "tech-moment",
    category: "Year-End Retail & Consumer Tech Demand",
    headline: "Smart TV Upgrades & Holiday Consumer Electronics Shopping",
    source: "Google News India Technology",
    audienceAngle: "Metro Smart TV households & young tech-savvy buyers",
    matchingProperties: ["SAMSUNG TV PLUS", "Xiaomi TV+: Watch Live TV", "Jio Setup Box"],
    cpmPressure: "Moderate",
    spilloverTip: "Blend Jio Setup Box (₹130 Floor) with Xiaomi TV+ for efficient CTV scale.",
    filterPreset: { environments: ["CTV"], maxFloorCpm: 200 },
  },
];

const FEEDS = [
  {
    url: "https://news.google.com/rss/headlines/section/topic/SPORTS?hl=en-IN&gl=IN&ceid=IN:en",
    category: "Live Cricket & Sports Action",
    source: "Google News Sports",
    audienceAngle: "High male 18-34 engagement on live scorecards & video highlights",
    matchingProperties: ["cricbuzz.com", "JioHotstar", "JioTV+"],
    cpmPressure: "Peak Demand" as const,
    spilloverTip: "Pair cricbuzz.com (₹52 Floor) with Aaj Tak / ZEE5 to keep blended CPM under ₹120.",
    filterPreset: { categories: ["Sports"], maxFloorCpm: 190 },
  },
  {
    url: "https://news.google.com/rss/headlines/section/topic/ENTERTAINMENT?hl=en-IN&gl=IN&ceid=IN:en",
    category: "Weekend OTT & Cinema Releases",
    source: "Google News Entertainment",
    audienceAngle: "Strong women 25-34 & family co-viewing on OTT and Smart TVs",
    matchingProperties: ["JioHotstar", "ZEE5", "Sun NXT"],
    cpmPressure: "Peak Demand" as const,
    spilloverTip: "Use ZEE5 & Sun NXT for regional metro reach at ₹145–₹185 Floor CPM.",
    filterPreset: { categories: ["Entertainment", "Regional"], environments: ["OTT", "CTV"] },
  },
  {
    url: "https://news.google.com/rss/headlines/section/topic/BUSINESS?hl=en-IN&gl=IN&ceid=IN:en",
    category: "Market & Personal Finance Momentum",
    source: "Google News Business",
    audienceAngle: "Affluent metro professionals (₹1,00,000+ HH income)",
    matchingProperties: ["moneycontrol.com", "hindustantimes.com"],
    cpmPressure: "Moderate" as const,
    spilloverTip: "Bundle moneycontrol.com (₹65 Floor) with Hindustan Times (₹54 Floor).",
    filterPreset: { categories: ["Finance", "News"], maxFloorCpm: 80 },
  },
  {
    url: "https://news.google.com/rss/headlines/section/topic/TECHNOLOGY?hl=en-IN&gl=IN&ceid=IN:en",
    category: "Year-End Retail & Consumer Tech Demand",
    source: "Google News Technology",
    audienceAngle: "Metro Smart TV households & young tech-savvy buyers",
    matchingProperties: ["SAMSUNG TV PLUS", "Xiaomi TV+: Watch Live TV", "Jio Setup Box"],
    cpmPressure: "Moderate" as const,
    spilloverTip: "Blend Jio Setup Box (₹130 Floor) with Xiaomi TV+ for efficient CTV scale.",
    filterPreset: { environments: ["CTV"], maxFloorCpm: 200 },
  },
];

async function fetchSafeHeadline(url: string): Promise<string | null> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 4500);
  try {
    const res = await fetch(url, { signal: controller.signal, cache: "no-store" });
    clearTimeout(timer);
    if (!res.ok) return null;
    const xml = await res.text();
    const itemRegex = /<item>[\s\S]*?<title>(?:<!\[CDATA\[)?(.*?)(?:\]\]>)?<\/title>/g;
    let m: RegExpExecArray | null;
    while ((m = itemRegex.exec(xml)) !== null) {
      const clean = m[1].replace(/&amp;/g, "&").replace(/&quot;/g, '"').trim();
      if (clean && !GARM_BLOCKLIST.test(clean)) {
        return clean;
      }
    }
    return null;
  } catch {
    clearTimeout(timer);
    return null;
  }
}

export async function GET(req: NextRequest) {
  const forceRefresh = req.nextUrl.searchParams.get("refresh") === "1";
  const now = Date.now();
  if (!forceRefresh && cachedPayload && now - cachedAt < TTL_MS) {
    return NextResponse.json(cachedPayload);
  }

  const results = await Promise.all(FEEDS.map((f) => fetchSafeHeadline(f.url)));
  const moments: CampaignMoment[] = FEEDS.map((feed, idx) => ({
    id: `moment-${idx}`,
    category: feed.category,
    headline: results[idx] || SEASONAL_FALLBACK[idx].headline,
    source: feed.source,
    audienceAngle: feed.audienceAngle,
    matchingProperties: feed.matchingProperties,
    cpmPressure: feed.cpmPressure,
    spilloverTip: feed.spilloverTip,
    filterPreset: feed.filterPreset,
  }));

  cachedPayload = {
    updatedAt: new Date().toISOString(),
    source: results.some(Boolean)
      ? "Google News India Brand-Safe Topics"
      : "Seasonal Commercial Fallback (Dec 2026)",
    moments,
  };
  cachedAt = now;
  return NextResponse.json(cachedPayload);
}
