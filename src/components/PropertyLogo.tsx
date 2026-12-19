"use client";

import { useState } from "react";

interface PropertyLogoProps {
  name: string;
  domain: string;
  brandColor: string;
  size?: "sm" | "md";
}

export function PropertyLogo({
  name,
  domain,
  brandColor,
  size = "sm",
}: PropertyLogoProps) {
  const [imgError, setImgError] = useState(false);

  const initials = name
    .replace(/[^a-zA-Z0-9\s]/g, "")
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() || "")
    .join("") || name.slice(0, 2).toUpperCase();

  const dimClass = size === "md" ? "h-11 w-11 text-sm" : "h-10 w-10 text-xs";

  if (imgError || !domain) {
    return (
      <div
        className={`${dimClass} flex shrink-0 items-center justify-center rounded-xl font-bold text-white shadow-xs`}
        style={{ backgroundColor: brandColor || "#312E81" }}
        aria-hidden="true"
      >
        {initials}
      </div>
    );
  }

  return (
    <div
      className={`${dimClass} flex shrink-0 items-center justify-center overflow-hidden rounded-xl border border-stone-200/80 bg-white p-1 shadow-xs`}
    >
      <img
        src={`https://www.google.com/s2/favicons?domain=${encodeURIComponent(domain)}&sz=128`}
        alt={`${name} logo`}
        className="h-full w-full object-contain"
        onError={() => setImgError(true)}
      />
    </div>
  );
}
