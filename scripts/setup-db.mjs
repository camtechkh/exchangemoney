// បង្កើតតារាង + ទិន្នន័យដើម + អ្នកប្រើ admin
// ប្រើ:  DATABASE_URL=... node scripts/setup-db.mjs
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import pg from "pg";
import bcrypt from "bcryptjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

// អាន .env / .env.local ដោយខ្លួនឯង (មិនត្រូវការ dotenv)
for (const f of [".env.local", ".env"]) {
  const p = path.join(__dirname, "..", f);
  if (!fs.existsSync(p)) continue;
  for (const line of fs.readFileSync(p, "utf8").split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*"?(.*?)"?\s*$/);
    if (m && !process.env[m[1]]) process.env[m[1]] = m[2];
  }
}

const url = process.env.DATABASE_URL || process.env.POSTGRES_URL;
if (!url) {
  console.error("❌ សូមកំណត់ DATABASE_URL ក្នុង .env");
  process.exit(1);
}

const client = new pg.Client({
  connectionString: url,
  ssl: /localhost|127\.0\.0\.1/.test(url) ? false : { rejectUnauthorized: false },
});
await client.connect();

const schema = fs.readFileSync(path.join(__dirname, "..", "db", "schema.sql"), "utf8");
const seed = fs.readFileSync(path.join(__dirname, "..", "db", "seed.sql"), "utf8");
await client.query(schema);
console.log("✅ បង្កើតតារាងរួចរាល់");
await client.query(seed);
console.log("✅ បញ្ចូលទិន្នន័យដើមរួចរាល់");

const { rows } = await client.query("SELECT count(*)::int AS n FROM users");
if (rows[0].n === 0) {
  const username = process.env.ADMIN_USERNAME || "admin";
  const password = process.env.ADMIN_PASSWORD || "admin123";
  const hash = await bcrypt.hash(password, 10);
  await client.query(
    "INSERT INTO users (username, password_hash, full_name, role) VALUES ($1,$2,$3,'admin')",
    [username, hash, "Administrator"]
  );
  console.log(`✅ បង្កើតអ្នកប្រើ admin: ${username} / ${password}  (សូមប្ដូរពាក្យសម្ងាត់ក្រោយចូល)`);
} else {
  console.log("ℹ️  មានអ្នកប្រើរួចហើយ — មិនបង្កើត admin ថ្មីទេ");
}

await client.end();
console.log("🎉 រួចរាល់!");
