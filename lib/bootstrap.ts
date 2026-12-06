import "server-only";
import { pool } from "./db";
import { SCHEMA_SQL, SEED_SQL } from "./schema-sql";

declare global {
  // eslint-disable-next-line no-var
  var __dbReady: Promise<void> | undefined;
}

/** បង្កើតតារាង + ទិន្នន័យដើម ដោយស្វ័យប្រវត្តិ ពេលបើកលើកដំបូង (Neon ទទេ) */
export function ensureDb(): Promise<void> {
  if (!global.__dbReady) {
    global.__dbReady = (async () => {
      const r = await pool().query("SELECT to_regclass('public.transactions') AS t");
      if (!r.rows[0].t) {
        await pool().query(SCHEMA_SQL);
        await pool().query(SEED_SQL);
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
