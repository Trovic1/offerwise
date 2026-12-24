const usd0 = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 });

export const usd = (v: number) => usd0.format(Math.round(v));

export const pct = (v: number, digits = 1) => `${(v * 100).toFixed(digits).replace(/\.0+$/, "")}%`;

/** "12,500" / "$12,500" / "12.5k" -> 12500. Empty -> 0. */
export function parseMoney(s: string): number {
  const t = s.trim().toLowerCase().replace(/[$,\s]/g, "");
  if (!t) return 0;
  const k = t.endsWith("k");
  const v = parseFloat(k ? t.slice(0, -1) : t);
  if (!Number.isFinite(v) || v < 0) return 0;
  return Math.round(k ? v * 1000 : v);
}

export const grouped = (v: number) => (v ? Math.round(v).toLocaleString("en-US") : "");

export const uid = () => Math.random().toString(36).slice(2, 9);
