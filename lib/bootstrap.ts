import "server-only";
import { pool } from "./db";
import { SCHEMA_SQL, SEED_SQL, SCHEMA_VERSION } from "./schema-sql";

declare global {
  // eslint-disable-next-line no-var
  var __dbReady: Promise<void> | undefined;
}

/** បង្កើត/ធ្វើបច្ចុប្បន្នភាពតារាង ដោយស្វ័យប្រវត្តិ (Neon ទទេ ឬកំណែចាស់) */
export function ensureDb(): Promise<void> {
  if (!global.__dbReady) {
    global.__dbReady = (async () => {
      const p = pool();
      const r = await p.query("SELECT to_regclass('public.settings') AS t");
      let version = 0;
      if (r.rows[0].t) {
        const v = await p.query("SELECT value FROM settings WHERE key = 'schema_version'");
        version = Number(v.rows[0]?.value || 1);
      }
      if (version >= SCHEMA_VERSION) return;
      const fresh = version === 0;
      await p.query(SCHEMA_SQL);
      await p.query(SEED_SQL);
      await p.query(
        "INSERT INTO settings (key, value) VALUES ('schema_version', $1) ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value",
        [String(SCHEMA_VERSION)]
      );
      if (fresh || version < 2) {
        // ទាញអត្រាផ្លូវការលើកដំបូង (បើបរាជ័យ ប្រើអត្រាប្រហាក់ប្រហែល)
        try {
          const { syncRates } = await import("./rates");
          // មូលដ្ឋានទិន្នន័យចាស់: មិនជាន់អត្រាដែលកំពុងប្រើ — ធ្វើតែរូបិយប័ណ្ណថ្មីដែលមិនទាន់ប្រើ
          await syncRates(fresh ? "all" : "inactive");
        } catch { /* offline */ }
      }
      if (version < 3) {
        // បង្កើតទិន្នន័យគំរូ ១០ ប្រតិបត្តិការ បើមិនទាន់មានប្រតិបត្តិការណាមួយ
        const n = await p.query("SELECT count(*)::int n FROM transactions");
        if (n.rows[0].n === 0) {
          try {
            const { insertSampleData } = await import("./sample");
            await insertSampleData(null);
          } catch { /* ignore */ }
        }
      }
    })().catch((e) => {
      global.__dbReady = undefined;
      throw e;
    });
  }
  return global.__dbReady;
}

export async function hasUsers(): Promise<boolean> {
  await ensureDb();
  const r = await pool().query("SELECT EXISTS (SELECT 1 FROM users) AS e");
  return r.rows[0].e;
}
