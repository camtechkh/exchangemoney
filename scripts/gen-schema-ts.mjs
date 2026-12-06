// បង្កើត lib/schema-sql.ts ពី db/schema.sql + db/seed.sql  (ដំណើរការក្រោយកែ SQL: node scripts/gen-schema-ts.mjs)
import fs from "node:fs";
const esc = (s) => s.replace(/\\/g, "\\\\").replace(/`/g, "\\`").replace(/\$\{/g, "\\${");
const cur = fs.readFileSync("lib/schema-sql.ts", "utf8").match(/SCHEMA_VERSION = (\d+)/);
const v = cur ? cur[1] : "1";
const out = `// បង្កើតពី db/schema.sql និង db/seed.sql — បើកែ SQL សូមកែនៅទីនោះ ហើយដំណើរការ node scripts/gen-schema-ts.mjs (បង្កើន SCHEMA_VERSION)
export const SCHEMA_VERSION = ${v};

export const SCHEMA_SQL = \`${esc(fs.readFileSync("db/schema.sql", "utf8"))}\`;

export const SEED_SQL = \`${esc(fs.readFileSync("db/seed.sql", "utf8"))}\`;
`;
fs.writeFileSync("lib/schema-sql.ts", out);
console.log("lib/schema-sql.ts updated (version " + v + ")");
