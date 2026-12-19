import { NextRequest, NextResponse } from "next/server";

export interface DemandOpportunity {
  id: string;
  wave: string;
  rateImpact: string;
  arbitragePlay: string;
  primaryProperties: string[];
  bundleIds: string[];
  liveSignalVerified: boolean;
}

const GARM_BLOCKLIST =
  /\b(dead|death|die|killed|kill|blast|explosion|crash|accident|murder|rape|assault|crime|terror|attack|war|bomb|flood|earthquake|disaster|cyclone|fire|tragedy|scam|fraud|arrest|jail|court|protest|riot|strike|suicide|hospital|injured|collapse|mine|disease|outbreak|virus)\b/i;

let cachedRadar: { updatedAt: string; source: string; opportunities: DemandOpportunity[] } | null = null;
let cachedAt = 0;
const TTL_MS = 15 * 60 * 1000;

const BASE_OPPORTUNITIES: DemandOpportunity[] = [
  {
    id: "cricket-wave",
    wave: "Live Cricket Broadcast Surge",
    rateImpact: "+25% to +35% Open-Auction CPM Spike",
    arbitragePlay:
      "Lock Floor PMP on JioHotstar & cricbuzz.com at ₹52–₹135 before spot rates surge, OR shift spillover 25-34 metro budget to ZEE5 & Aaj Tak for 2.3x more impressions per ₹1L.",
    primaryProperties: ["JioHotstar", "cricbuzz.com", "ZEE5", "Aaj Tak"],
    bundleIds: ["zee5", "aajtak", "cricbuzz"],
    liveSignalVerified: false,
  },
  {
    id: "retail-tech-wave",
    wave: "Year-End Retail & Consumer Tech Wave",
    rateImpact: "+18% to +24% CTV Avails Pressure",
    arbitragePlay:
      "Avoid ₹330+ OEM home-screen CPMs; blend Jio Setup Box (₹130 Floor) & JioTV+ (₹125 Floor) to capture affluent Smart TV households at 45% lower CPM.",
    primaryProperties: ["SAMSUNG TV PLUS", "Jio Setup Box", "JioTV+"],
    bundleIds: ["jio_setup_box", "jiotv_plus", "xiaomi_tv_plus"],
    liveSignalVerified: false,
  },
  {
    id: "bfsi-wave",
    wave: "Market & BFSI Investor Activity",
    rateImpact: "+15% to +22% Business News CPM Lift",
    arbitragePlay:
      "Combine moneycontrol.com (₹65 Floor) with hindustantimes.com (₹54 Floor) for ₹1L+ metro professionals at a blended ₹59 Floor CPM.",
    primaryProperties: ["moneycontrol.com", "hindustantimes.com"],
    bundleIds: ["moneycontrol", "hindustantimes"],
    liveSignalVerified: false,
  },
  {
    id: "ott-premiere-wave",
    wave: "Weekend OTT & Cinema Premiere Window",
    rateImpact: "+20% to +28% Prime-Time Video Demand",
    arbitragePlay:
      "Capture high women 25-34 co-viewing across ZEE5 (₹145 Floor) and Sun NXT (₹185 Floor) with full Tamil, Telugu & Hindi coverage.",
    primaryProperties: ["ZEE5", "Sun NXT", "JioHotstar"],
    bundleIds: ["zee5", "sun_nxt", "jiohotstar"],
    liveSignalVerified: false,
  },
];

const TOPIC_FEEDS = [
  "https://news.google.com/rss/headlines/section/topic/SPORTS?hl=en-IN&gl=IN&ceid=IN:en",
  "https://news.google.com/rss/headlines/section/topic/TECHNOLOGY?hl=en-IN&gl=IN&ceid=IN:en",
  "https://news.google.com/rss/headlines/section/topic/BUSINESS?hl=en-IN&gl=IN&ceid=IN:en",
  "https://news.google.com/rss/headlines/section/topic/ENTERTAINMENT?hl=en-IN&gl=IN&ceid=IN:en",
];

async function checkTopicLive(url: string): Promise<boolean> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 4000);
  try {
    const res = await fetch(url, { signal: controller.signal, cache: "no-store" });
    clearTimeout(timer);
    if (!res.ok) return false;
    const xml = await res.text();
    const itemRegex = /<item>[\s\S]*?<title>(?:<!\[CDATA\[)?(.*?)(?:\]\]>)?<\/title>/g;
    let m: RegExpExecArray | null;
    while ((m = itemRegex.exec(xml)) !== null) {
      const clean = m[1].trim();
      if (clean && !GARM_BLOCKLIST.test(clean)) return true;
    }
    return false;
  } catch {
    clearTimeout(timer);
    return false;
  }
}

export async function GET(req: NextRequest) {
  const refresh = req.nextUrl.searchParams.get("refresh") === "1";
  const now = Date.now();
  if (!refresh && cachedRadar && now - cachedAt < TTL_MS) {
    return NextResponse.json(cachedRadar);
  }

  const signals = await Promise.all(TOPIC_FEEDS.map(checkTopicLive));
  const opportunities = BASE_OPPORTUNITIES.map((op, i) => ({
    ...op,
    liveSignalVerified: Boolean(signals[i]),
  }));

  cachedRadar = {
    updatedAt: new Date().toISOString(),
    source: signals.some(Boolean)
      ? "Live Commercial Category Signals (GARM Brand-Safe)"
      : "Seasonal Commercial Baseline (Dec 2026)",
    opportunities,
  };
  cachedAt = now;
  return NextResponse.json(cachedRadar);
}
