import { NextResponse } from "next/server";

export interface LiveTrendItem {
  id: string;
  category: string;
  headline: string;
  signal: string;
  matchingProperties: string[];
  filterPreset: {
    categories?: string[];
    languages?: string[];
    environments?: string[];
    maxFloorCpm?: number;
  };
}

let cachedResponse: { updatedAt: string; source: string; trends: LiveTrendItem[] } | null = null;
let lastFetchedAt = 0;
const CACHE_TTL_MS = 5 * 60 * 1000;

const FALLBACK_TRENDS: LiveTrendItem[] = [
  {
    id: "cricket-sports",
    category: "Live Cricket & Sports",
    headline: "India Cricket Series & Domestic T20 Action Drives Peak Mobile Video",
    signal: "High Sports Demand · +28% Live Stream Concurrency",
    matchingProperties: ["JioHotstar", "cricbuzz.com", "Aaj Tak"],
    filterPreset: { categories: ["Sports"], maxFloorCpm: 200 },
  },
  {
    id: "markets-finance",
    category: "Markets & Personal Finance",
    headline: "Nifty, RBI Policy & Year-End Tax Planning Boost Business News",
    signal: "Affluent Metro Surge · High ₹1L+ HH Index",
    matchingProperties: ["moneycontrol.com", "hindustantimes.com"],
    filterPreset: { categories: ["Finance", "News"], maxFloorCpm: 100 },
  },
  {
    id: "ott-entertainment",
    category: "Bollywood & OTT Releases",
    headline: "December Festive OTT Premieres & Regional Blockbusters",
    signal: "Prime-Time CTV & Mobile OTT Binge",
    matchingProperties: ["JioHotstar", "ZEE5", "Sun NXT"],
    filterPreset: { categories: ["Entertainment", "Regional"], environments: ["OTT", "CTV"] },
  },
  {
    id: "national-news",
    category: "Breaking National News",
    headline: "Parliament Session & State Updates Lift Vernacular News Reach",
    signal: "High-Frequency Hindi & Telugu News",
    matchingProperties: ["Aaj Tak", "jagran.com", "eenadu.net"],
    filterPreset: { categories: ["News"], maxFloorCpm: 80 },
  },
];

function classifyHeadline(title: string): {
  category: string;
  signal: string;
  matchingProperties: string[];
  filterPreset: LiveTrendItem["filterPreset"];
} {
  const lower = title.toLowerCase();
  if (/(cricket|ipl|bcci|kohli|rohit|test match|t20|football|sports)/.test(lower)) {
    return {
      category: "Live Cricket & Sports",
      signal: "High Sports Demand · Live Concurrency",
      matchingProperties: ["JioHotstar", "cricbuzz.com"],
      filterPreset: { categories: ["Sports"] },
    };
  }
  if (/(market|sensex|nifty|rbi|rupee|stock|ipo|tax|budget|finance|bank)/.test(lower)) {
    return {
      category: "Markets & Personal Finance",
      signal: "Affluent Metro Surge · High ₹1L+ HH Index",
      matchingProperties: ["moneycontrol.com", "hindustantimes.com"],
      filterPreset: { categories: ["Finance", "News"] },
    };
  }
  if (/(bollywood|movie|film|ott|series|trailer|actor|box office|music)/.test(lower)) {
    return {
      category: "Bollywood & OTT Releases",
      signal: "Festive OTT & CTV Binge Peak",
      matchingProperties: ["JioHotstar", "ZEE5", "Sun NXT"],
      filterPreset: { categories: ["Entertainment"], environments: ["OTT", "CTV"] },
    };
  }
  return {
    category: "Breaking National News",
    signal: "High-Frequency News & Regional Reach",
    matchingProperties: ["Aaj Tak", "jagran.com", "hindustantimes.com"],
    filterPreset: { categories: ["News"], maxFloorCpm: 80 },
  };
}

export async function GET() {
  const now = Date.now();
  if (cachedResponse && now - lastFetchedAt < CACHE_TTL_MS) {
    return NextResponse.json(cachedResponse);
  }

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 5000);
    const res = await fetch(
      "https://news.google.com/rss?hl=en-IN&gl=IN&ceid=IN:en",
      { signal: controller.signal, next: { revalidate: 300 } }
    );
    clearTimeout(timer);

    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const xml = await res.text();

    const titles: string[] = [];
    const itemRegex = /<item>[\s\S]*?<title>(?:<!\[CDATA\[)?(.*?)(?:\]\]>)?<\/title>/g;
    let match: RegExpExecArray | null;
    while ((match = itemRegex.exec(xml)) !== null && titles.length < 8) {
      const clean = match[1].replace(/&amp;/g, "&").replace(/&quot;/g, '"').trim();
      if (clean && !clean.toLowerCase().includes("google news")) {
        titles.push(clean);
      }
    }

    if (titles.length === 0) throw new Error("No headlines parsed");

    const seenCats = new Set<string>();
    const trends: LiveTrendItem[] = [];
    titles.forEach((headline, idx) => {
      const info = classifyHeadline(headline);
      if (!seenCats.has(info.category) || trends.length < 4) {
        seenCats.add(info.category);
        trends.push({
          id: `live-${idx}`,
          headline,
          ...info,
        });
      }
    });

    cachedResponse = {
      updatedAt: new Date().toISOString(),
      source: "Google News India Live RSS",
      trends: trends.slice(0, 4),
    };
    lastFetchedAt = now;
    return NextResponse.json(cachedResponse);
  } catch {
    const fallback = {
      updatedAt: new Date().toISOString(),
      source: "Google News India Live RSS (Seasonal Fallback)",
      trends: FALLBACK_TRENDS,
    };
    return NextResponse.json(fallback);
  }
}
