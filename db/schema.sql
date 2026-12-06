-- =====================================================================
-- ប្រព័ន្ធគ្រប់គ្រងការប្ដូរប្រាក់ និងផ្ញើប្រាក់  (MoneyX)
-- PostgreSQL / Neon schema — អាចដំណើរការម្ដងទៀតបានដោយសុវត្ថិភាព (idempotent)
-- =====================================================================

CREATE TABLE IF NOT EXISTS users (
  id            SERIAL PRIMARY KEY,
  username      TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  full_name     TEXT NOT NULL DEFAULT '',
  role          TEXT NOT NULL DEFAULT 'staff' CHECK (role IN ('admin','staff')),
  active        BOOLEAN NOT NULL DEFAULT TRUE,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- រូបិយប័ណ្ណ: rate_per_usd = ចំនួនឯកតា ក្នុង 1 USD (ឧ. KHR 4100, THB 33)
CREATE TABLE IF NOT EXISTS currencies (
  code          TEXT PRIMARY KEY,
  name_kh       TEXT NOT NULL DEFAULT '',
  name_en       TEXT NOT NULL DEFAULT '',
  symbol        TEXT NOT NULL DEFAULT '',
  rate_per_usd  NUMERIC(20,8) NOT NULL DEFAULT 1 CHECK (rate_per_usd > 0),
  decimals      INT NOT NULL DEFAULT 2,
  active        BOOLEAN NOT NULL DEFAULT TRUE,
  sort_order    INT NOT NULL DEFAULT 100,
  updated_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ប្រទេស / តំបន់
CREATE TABLE IF NOT EXISTS countries (
  code          TEXT PRIMARY KEY,               -- ISO-2 ឧ. KH, TH
  name_kh       TEXT NOT NULL DEFAULT '',
  name_en       TEXT NOT NULL DEFAULT '',
  region        TEXT NOT NULL DEFAULT '',       -- ឧ. ASEAN, East Asia, Europe
  currency_code TEXT REFERENCES currencies(code) ON UPDATE CASCADE,
  active        BOOLEAN NOT NULL DEFAULT TRUE
);

-- អតិថិជន / ភ្នាក់ងារ ក្នុង-ក្រៅប្រទេស
CREATE TABLE IF NOT EXISTS agents (
  id            SERIAL PRIMARY KEY,
  code          TEXT NOT NULL UNIQUE,
  kind          TEXT NOT NULL DEFAULT 'agent' CHECK (kind IN ('agent','customer')),
  scope         TEXT NOT NULL DEFAULT 'local' CHECK (scope IN ('local','international')),
  full_name     TEXT NOT NULL,
  gender        TEXT NOT NULL DEFAULT '' CHECK (gender IN ('','M','F','O')),
  phone         TEXT NOT NULL DEFAULT '',
  phone2        TEXT NOT NULL DEFAULT '',
  email         TEXT NOT NULL DEFAULT '',
  id_type       TEXT NOT NULL DEFAULT '',
  id_number     TEXT NOT NULL DEFAULT '',
  address       TEXT NOT NULL DEFAULT '',
  city          TEXT NOT NULL DEFAULT '',
  country_code  TEXT REFERENCES countries(code) ON UPDATE CASCADE,
  bank_name     TEXT NOT NULL DEFAULT '',
  bank_account  TEXT NOT NULL DEFAULT '',
  note          TEXT NOT NULL DEFAULT '',
  active        BOOLEAN NOT NULL DEFAULT TRUE,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS agents_name_idx    ON agents (lower(full_name));
CREATE INDEX IF NOT EXISTS agents_phone_idx   ON agents (phone);
CREATE INDEX IF NOT EXISTS agents_country_idx ON agents (country_code);

-- ច្បាប់កម្រៃជើងសារ: អាទិភាព  ភ្នាក់ងារ > ប្រទេស > តំបន់ > ទូទៅ
-- កម្រៃ = ចំនួនទឹកប្រាក់ × percent% + fixed_usd (បម្លែងទៅរូបិយប័ណ្ណដើម)
-- កំណត់កម្រៃអប្បបរមា/អតិបរមា (USD) និងចន្លោះចំនួនទឹកប្រាក់ (USD) បាន
CREATE TABLE IF NOT EXISTS commission_rules (
  id            SERIAL PRIMARY KEY,
  name          TEXT NOT NULL DEFAULT '',
  scope         TEXT NOT NULL CHECK (scope IN ('default','region','country','agent')),
  region        TEXT,
  country_code  TEXT REFERENCES countries(code) ON UPDATE CASCADE ON DELETE CASCADE,
  agent_id      INT REFERENCES agents(id) ON DELETE CASCADE,
  tx_type       TEXT CHECK (tx_type IS NULL OR tx_type IN ('exchange','send','receive')),
  percent       NUMERIC(10,4) NOT NULL DEFAULT 0 CHECK (percent >= 0),
  fixed_usd     NUMERIC(20,4) NOT NULL DEFAULT 0 CHECK (fixed_usd >= 0),
  min_fee_usd   NUMERIC(20,4),
  max_fee_usd   NUMERIC(20,4),
  amount_from_usd NUMERIC(20,4),
  amount_to_usd   NUMERIC(20,4),
  active        BOOLEAN NOT NULL DEFAULT TRUE,
  note          TEXT NOT NULL DEFAULT '',
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ប្រតិបត្តិការ
-- លុយចូល (IN)  = total_in   ជា from_currency   (ចំនួនដែលទទួលពីអតិថិជន)
-- លុយចេញ (OUT) = to_amount  ជា to_currency     (ចំនួនដែលបង់/ផ្ញើចេញ)
-- ចំណេញ = commission_usd + fx_profit_usd
CREATE TABLE IF NOT EXISTS transactions (
  id               BIGSERIAL PRIMARY KEY,
  tx_no            TEXT NOT NULL UNIQUE,
  ref_code         TEXT NOT NULL,                     -- លេខកូដប្រតិបត្តិការធនាគារ
  agent_id         INT NOT NULL REFERENCES agents(id),
  tx_type          TEXT NOT NULL CHECK (tx_type IN ('exchange','send','receive')),
  tx_date          DATE NOT NULL,
  tx_time          TIME NOT NULL,
  from_currency    TEXT NOT NULL REFERENCES currencies(code) ON UPDATE CASCADE,
  from_amount      NUMERIC(20,4) NOT NULL CHECK (from_amount > 0),
  to_currency      TEXT NOT NULL REFERENCES currencies(code) ON UPDATE CASCADE,
  rate             NUMERIC(20,8) NOT NULL CHECK (rate > 0),  -- 1 from = rate to
  market_rate      NUMERIC(20,8) NOT NULL,
  fee_mode         TEXT NOT NULL DEFAULT 'deduct' CHECK (fee_mode IN ('deduct','add')),
  commission_rule_id INT REFERENCES commission_rules(id) ON DELETE SET NULL,
  commission_percent NUMERIC(10,4) NOT NULL DEFAULT 0,
  commission_amount  NUMERIC(20,4) NOT NULL DEFAULT 0,      -- ជា from_currency
  commission_usd     NUMERIC(20,4) NOT NULL DEFAULT 0,
  net_amount       NUMERIC(20,4) NOT NULL,                  -- ចំនួនដែលបម្លែង (from)
  total_in         NUMERIC(20,4) NOT NULL,                  -- ចំនួនទទួលសរុប (from)
  to_amount        NUMERIC(20,4) NOT NULL,
  in_usd           NUMERIC(20,4) NOT NULL,
  out_usd          NUMERIC(20,4) NOT NULL,
  fx_profit_usd    NUMERIC(20,4) NOT NULL DEFAULT 0,
  profit_usd       NUMERIC(20,4) NOT NULL DEFAULT 0,
  counterparty_name  TEXT NOT NULL DEFAULT '',             -- អ្នកផ្ញើ/អ្នកទទួល
  counterparty_phone TEXT NOT NULL DEFAULT '',
  note             TEXT NOT NULL DEFAULT '',
  status           TEXT NOT NULL DEFAULT 'completed' CHECK (status IN ('completed','pending','cancelled')),
  created_by       INT REFERENCES users(id) ON DELETE SET NULL,
  created_at       TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at       TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS tx_date_idx     ON transactions (tx_date DESC, tx_time DESC);
CREATE INDEX IF NOT EXISTS tx_agent_idx    ON transactions (agent_id, tx_date);
CREATE INDEX IF NOT EXISTS tx_ref_idx      ON transactions (ref_code);
CREATE INDEX IF NOT EXISTS tx_status_idx   ON transactions (status);

-- លេខរៀងប្រតិបត្តិការប្រចាំថ្ងៃ
CREATE TABLE IF NOT EXISTS counters (
  key   TEXT PRIMARY KEY,
  value BIGINT NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS settings (
  key   TEXT PRIMARY KEY,
  value TEXT NOT NULL DEFAULT ''
);

-- ===== Migrations v2 (សុវត្ថិភាពសម្រាប់មូលដ្ឋានទិន្នន័យចាស់) =====
ALTER TABLE currencies ADD COLUMN IF NOT EXISTS rate_locked BOOLEAN NOT NULL DEFAULT FALSE;  -- មិនឲ្យ sync ជាន់អត្រាកែដោយដៃ
ALTER TABLE currencies ADD COLUMN IF NOT EXISTS rate_source TEXT NOT NULL DEFAULT '';

-- ===== Migrations v3: ទិន្នន័យគំរូ (អាចលុបចេញវិញបាន) =====
ALTER TABLE agents ADD COLUMN IF NOT EXISTS is_sample BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE transactions ADD COLUMN IF NOT EXISTS is_sample BOOLEAN NOT NULL DEFAULT FALSE;

-- ===== Migrations v4: ទូរស័ព្ទអ្នកប្រើ (ប្រើជាអ្នកផ្ញើ/អ្នកទទួលលំនាំដើម) =====
ALTER TABLE users ADD COLUMN IF NOT EXISTS phone TEXT NOT NULL DEFAULT '';
