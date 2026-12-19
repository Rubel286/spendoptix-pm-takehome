import { NextRequest, NextResponse } from "next/server";

export async function GET(req: NextRequest) {
  const domain = req.nextUrl.searchParams.get("domain");
  if (!domain || !/^[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/.test(domain)) {
    return NextResponse.json({ ok: false, error: "Invalid domain" }, { status: 400 });
  }

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 4000);
    const res = await fetch(`https://www.${domain}/ads.txt`, {
      signal: controller.signal,
      headers: { "User-Agent": "SpendOptixExplorer/1.0" },
    });
    clearTimeout(timer);

    if (res.ok) {
      const text = await res.text();
      const lines = text.split("\n").filter((l) => l.trim() && !l.startsWith("#")).length;
      return NextResponse.json({
        ok: true,
        domain,
        status: res.status,
        adsTxtFound: lines > 0,
        adsTxtLines: lines,
      });
    }
    return NextResponse.json({
      ok: true,
      domain,
      status: res.status,
      adsTxtFound: false,
      adsTxtLines: 0,
    });
  } catch {
    return NextResponse.json({
      ok: false,
      domain,
      status: 0,
      adsTxtFound: false,
      adsTxtLines: 0,
    });
  }
}
