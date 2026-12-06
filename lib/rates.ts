import "server-only";
import { q } from "./db";

export type RateFeed = { rates: Record<string, number>; source: string; time: string };

async function getJson(url: string, ms = 8000) {
  const r = await fetch(url, { cache: "no-store", signal: AbortSignal.timeout(ms) });
  if (!r.ok) throw new Error(`${url} → HTTP ${r.status}`);
  return r.json();
}

/** អត្រាទូទាំងពិភពលោក (ធៀប 1 USD) — ExchangeRate-API (ធ្វើបច្ចុប្បន្នភាពប្រចាំថ្ងៃ), បម្រុង: ECB/Frankfurter */
export async function fetchWorldRates(): Promise<RateFeed> {
  try {
    const j = await getJson("https://open.er-api.com/v6/latest/USD");
    if (j.result === "success" && j.rates) return { rates: j.rates, source: "ExchangeRate-API", time: j.time_last_update_utc };
  } catch { /* try fallback */ }
  const j = await getJson("https://api.frankfurter.app/latest?from=USD");
  return { rates: { USD: 1, ...j.rates }, source: "ECB (Frankfurter)", time: j.date };
}

/** អត្រាផ្លូវការធនាគារជាតិនៃកម្ពុជា (KHR/USD) — បើទាញមិនបាន ត្រឡប់ null */
export async function fetchNbcKhr(): Promise<number | null> {
  try {
    const r = await fetch("https://www.nbc.gov.kh/english/economic_research/exchange_rate.php", {
      cache: "no-store", signal: AbortSignal.timeout(8000), headers: { "User-Agent": "Mozilla/5.0" },
    });
    if (!r.ok) return null;
    const html = (await r.text()).replace(/<[^>]+>/g, " ").replace(/&nbsp;/g, " ");
    const m = html.match(/Official\s+Exchange\s+Rate[^0-9]{0,120}([\d,]{4,7}(?:\.\d+)?)/i);
    if (!m) return null;
    const v = Number(m[1].replace(/,/g, ""));
    return v > 3000 && v < 6000 ? v : null;
  } catch {
    return null;
  }
}

/** ធ្វើបច្ចុប្បន្នភាពអត្រាក្នុងមូលដ្ឋានទិន្នន័យ (រំលងរូបិយប័ណ្ណដែលចាក់សោ) */
export async function syncRates(scope: "all" | "active" | "inactive" = "all") {
  const [feed, nbc] = await Promise.all([fetchWorldRates(), fetchNbcKhr()]);
  const rates = { ...feed.rates };
  const sources: Record<string, string> = {};
  if (nbc) { rates.KHR = nbc; sources.KHR = "NBC (ធនាគារជាតិ)"; }
  const cur = await q<{ code: string; active: boolean; rate_locked: boolean }>("SELECT code, active, rate_locked FROM currencies");
  let n = 0;
  for (const c of cur) {
    if (c.code === "USD" || c.rate_locked || (scope === "active" && !c.active) || (scope === "inactive" && c.active)) continue;
    const v = rates[c.code];
    if (!v || !(v > 0)) continue;
    await q("UPDATE currencies SET rate_per_usd = $2, rate_source = $3, updated_at = now() WHERE code = $1",
      [c.code, v, sources[c.code] ?? feed.source]);
    n++;
  }
  await q(`INSERT INTO settings (key, value) VALUES ('rates_synced_at', $1), ('rates_source', $2)
           ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value`, [new Date().toISOString(), feed.source + (nbc ? " + NBC" : "")]);
  return { n, source: feed.source, time: feed.time, nbc };
}
