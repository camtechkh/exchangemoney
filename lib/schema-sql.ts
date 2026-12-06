// បង្កើតពី db/schema.sql និង db/seed.sql — បើកែ SQL សូមកែនៅទីនោះ ហើយដំណើរការ node scripts/gen-schema-ts.mjs (បង្កើន SCHEMA_VERSION)
export const SCHEMA_VERSION = 4;

export const SCHEMA_SQL = `-- =====================================================================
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
`;

export const SEED_SQL = `-- ទិន្នន័យដើម (មិនជាន់ទិន្នន័យដែលមានស្រាប់)
-- រូបិយប័ណ្ណទាំងអស់លើពិភពលោក (ISO 4217) — ធីក «ប្រើ» នៅទំព័ររូបិយប័ណ្ណ
INSERT INTO currencies (code, name_kh, name_en, symbol, rate_per_usd, decimals, sort_order, active) VALUES
 ('USD','ដុល្លារអាមេរិក','US Dollar','$',1,2,1,TRUE),
 ('KHR','រៀល','Cambodian Riel','៛',4080,0,2,TRUE),
 ('THB','បាតថៃ','Thai Baht','฿',34,2,3,TRUE),
 ('VND','ដុងវៀតណាម','Vietnamese Dong','₫',26000,0,4,TRUE),
 ('CNY','យាន់ចិន','Chinese Yuan','¥',7.1,2,5,TRUE),
 ('KRW','វ៉ុនកូរ៉េ','South Korean Won','₩',1380,0,6,TRUE),
 ('JPY','យ៉េនជប៉ុន','Japanese Yen','¥',150,0,7,TRUE),
 ('EUR','អឺរ៉ូ','Euro','€',0.92,2,8,TRUE),
 ('SGD','ដុល្លារសិង្ហបុរី','Singapore Dollar','S$',1.33,2,9,TRUE),
 ('MYR','រីងហ្គីតម៉ាឡេស៊ី','Malaysian Ringgit','RM',4.3,2,10,TRUE),
 ('LAK','គីបឡាវ','Lao Kip','₭',21500,0,11,TRUE),
 ('AUD','ដុល្លារអូស្ត្រាលី','Australian Dollar','A$',1.52,2,12,TRUE),
 ('GBP','ផោនអង់គ្លេស','British Pound','£',0.78,2,13,FALSE),
 ('CAD','ដុល្លារកាណាដា','Canadian Dollar','C$',1.37,2,14,FALSE),
 ('CHF','ហ្វ្រង់ស្វីស','Swiss Franc','CHF',0.85,2,15,FALSE),
 ('HKD','ដុល្លារហុងកុង','Hong Kong Dollar','HK$',7.8,2,16,FALSE),
 ('TWD','ដុល្លារតៃវ៉ាន់','New Taiwan Dollar','NT$',31,2,17,FALSE),
 ('NZD','ដុល្លារនូវែលហ្សេឡង់','New Zealand Dollar','NZ$',1.68,2,18,FALSE),
 ('INR','រូពីឥណ្ឌា','Indian Rupee','₹',85,2,19,FALSE),
 ('IDR','រូពីយ៉ាឥណ្ឌូនេស៊ី','Indonesian Rupiah','Rp',16000,0,20,FALSE),
 ('PHP','ប៉េសូហ្វីលីពីន','Philippine Peso','₱',57,2,21,FALSE),
 ('MMK','ចាតមីយ៉ាន់ម៉ា','Myanmar Kyat','K',2100,0,22,FALSE),
 ('BND','ដុល្លារប្រ៊ុយណេ','Brunei Dollar','B$',1.33,2,23,FALSE),
 ('MOP','ប៉ាតាកាម៉ាកាវ','Macanese Pataca','MOP$',8,2,24,FALSE),
 ('RUB','រូប្លិ៍រុស្ស៊ី','Russian Ruble','₽',90,2,25,FALSE),
 ('AED','ឌៀរហាមអេមីរ៉ាត','UAE Dirham','د.إ',3.6725,2,26,FALSE),
 ('SAR','រីយ៉ាល់អារ៉ាប៊ីសាអូឌីត','Saudi Riyal','﷼',3.75,2,27,FALSE),
 ('QAR','រីយ៉ាល់កាតា','Qatari Riyal','﷼',3.64,2,28,FALSE),
 ('KWD','ឌីណាគុយវ៉ែត','Kuwaiti Dinar','د.ك',0.307,3,29,FALSE),
 ('BHD','ឌីណាបារ៉ែន','Bahraini Dinar','.د.ب',0.376,3,30,FALSE),
 ('OMR','រីយ៉ាល់អូម៉ង់','Omani Rial','﷼',0.3845,3,31,FALSE),
 ('JOD','ឌីណាហ្ស៊កដានី','Jordanian Dinar','JD',0.709,3,32,FALSE),
 ('ILS','សេកែលអ៊ីស្រាអែល','Israeli New Shekel','₪',3.7,2,33,FALSE),
 ('TRY','លីរ៉ាទួរគី','Turkish Lira','₺',40,2,34,FALSE),
 ('PKR','រូពីប៉ាគីស្ថាន','Pakistani Rupee','₨',280,2,35,FALSE),
 ('BDT','តាកាបង់ក្លាដែស','Bangladeshi Taka','৳',120,2,36,FALSE),
 ('LKR','រូពីស្រីលង្កា','Sri Lankan Rupee','Rs',300,2,37,FALSE),
 ('NPR','រូពីនេប៉ាល់','Nepalese Rupee','Rs',136,2,38,FALSE),
 ('MVR','រូហ្វីយ៉ាម៉ាល់ឌីវ','Maldivian Rufiyaa','Rf',15.4,2,39,FALSE),
 ('BTN','ងុលទ្រុមប៊ូតាន','Bhutanese Ngultrum','Nu.',85,2,40,FALSE),
 ('MNT','ទូក្រិកម៉ុងហ្គោលី','Mongolian Tugrik','₮',3450,2,41,FALSE),
 ('KZT','តេងហ្គេកាហ្សាក់ស្ថាន','Kazakhstani Tenge','₸',500,2,42,FALSE),
 ('UZS','សូមអ៊ូសបេគីស្ថាន','Uzbekistani Som','soʻm',12700,2,43,FALSE),
 ('KGS','','Kyrgyzstani Som','с',87,2,44,FALSE),
 ('TJS','','Tajikistani Somoni','SM',10.5,2,45,FALSE),
 ('TMT','','Turkmenistani Manat','m',3.5,2,46,FALSE),
 ('AFN','','Afghan Afghani','؋',70,2,47,FALSE),
 ('IRR','រីយ៉ាល់អ៊ីរ៉ង់','Iranian Rial','﷼',42000,0,48,FALSE),
 ('IQD','ឌីណាអ៊ីរ៉ាក់','Iraqi Dinar','ع.د',1310,0,49,FALSE),
 ('SYP','','Syrian Pound','£S',13000,0,50,FALSE),
 ('LBP','','Lebanese Pound','ل.ل',89500,0,51,FALSE),
 ('YER','','Yemeni Rial','﷼',250,0,52,FALSE),
 ('AZN','','Azerbaijani Manat','₼',1.7,2,53,FALSE),
 ('GEL','','Georgian Lari','₾',2.7,2,54,FALSE),
 ('AMD','','Armenian Dram','֏',390,2,55,FALSE),
 ('SEK','ក្រូណាស៊ុយអែត','Swedish Krona','kr',10.5,2,56,FALSE),
 ('NOK','ក្រូណេន័រវេស','Norwegian Krone','kr',10.8,2,57,FALSE),
 ('DKK','ក្រូណេដាណឺម៉ាក','Danish Krone','kr',6.9,2,58,FALSE),
 ('ISK','','Icelandic Krona','kr',138,0,59,FALSE),
 ('PLN','ហ្សូទីប៉ូឡូញ','Polish Zloty','zł',3.9,2,60,FALSE),
 ('CZK','កូរូណាឆេក','Czech Koruna','Kč',23,2,61,FALSE),
 ('HUF','ហ្វរីនហុងគ្រី','Hungarian Forint','Ft',360,2,62,FALSE),
 ('RON','លេវរ៉ូម៉ានី','Romanian Leu','lei',4.6,2,63,FALSE),
 ('BGN','','Bulgarian Lev','лв',1.8,2,64,FALSE),
 ('RSD','','Serbian Dinar','дин',108,2,65,FALSE),
 ('MKD','','Macedonian Denar','ден',57,2,66,FALSE),
 ('ALL','','Albanian Lek','L',92,2,67,FALSE),
 ('BAM','','Bosnia-Herzegovina Mark','KM',1.8,2,68,FALSE),
 ('MDL','','Moldovan Leu','L',17.5,2,69,FALSE),
 ('UAH','ហ្រ៊ីវនាអ៊ុយក្រែន','Ukrainian Hryvnia','₴',41,2,70,FALSE),
 ('BYN','','Belarusian Ruble','Br',3.3,2,71,FALSE),
 ('MXN','ប៉េសូម៉ិកស៊ិក','Mexican Peso','$',18.5,2,72,FALSE),
 ('BRL','រៀលប្រេស៊ីល','Brazilian Real','R$',5.5,2,73,FALSE),
 ('ARS','ប៉េសូអាហ្សង់ទីន','Argentine Peso','$',1100,2,74,FALSE),
 ('CLP','ប៉េសូឈីលី','Chilean Peso','$',950,0,75,FALSE),
 ('COP','ប៉េសូកូឡុំប៊ី','Colombian Peso','$',4000,2,76,FALSE),
 ('PEN','សូលប៉េរូ','Peruvian Sol','S/',3.7,2,77,FALSE),
 ('UYU','','Uruguayan Peso','$U',40,2,78,FALSE),
 ('PYG','','Paraguayan Guarani','₲',7800,0,79,FALSE),
 ('BOB','','Bolivian Boliviano','Bs.',6.9,2,80,FALSE),
 ('VES','','Venezuelan Bolivar','Bs.S',100,2,81,FALSE),
 ('CRC','','Costa Rican Colon','₡',505,2,82,FALSE),
 ('GTQ','','Guatemalan Quetzal','Q',7.7,2,83,FALSE),
 ('HNL','','Honduran Lempira','L',26,2,84,FALSE),
 ('NIO','','Nicaraguan Cordoba','C$',36.8,2,85,FALSE),
 ('PAB','','Panamanian Balboa','B/.',1,2,86,FALSE),
 ('DOP','','Dominican Peso','RD$',60,2,87,FALSE),
 ('JMD','','Jamaican Dollar','J$',157,2,88,FALSE),
 ('TTD','','Trinidad & Tobago Dollar','TT$',6.8,2,89,FALSE),
 ('BBD','','Barbadian Dollar','Bds$',2,2,90,FALSE),
 ('BSD','','Bahamian Dollar','B$',1,2,91,FALSE),
 ('BZD','','Belize Dollar','BZ$',2,2,92,FALSE),
 ('XCD','','East Caribbean Dollar','EC$',2.7,2,93,FALSE),
 ('HTG','','Haitian Gourde','G',131,2,94,FALSE),
 ('CUP','','Cuban Peso','₱',24,2,95,FALSE),
 ('AWG','','Aruban Florin','ƒ',1.79,2,96,FALSE),
 ('ANG','','Netherlands Antillean Guilder','ƒ',1.79,2,97,FALSE),
 ('SRD','','Surinamese Dollar','$',36,2,98,FALSE),
 ('GYD','','Guyanese Dollar','G$',209,2,99,FALSE),
 ('BMD','','Bermudian Dollar','$',1,2,100,FALSE),
 ('KYD','','Cayman Islands Dollar','CI$',0.833,2,101,FALSE),
 ('ZAR','រ៉ង់អាហ្វ្រិកខាងត្បូង','South African Rand','R',18,2,102,FALSE),
 ('EGP','ផោនអេហ្ស៊ីប','Egyptian Pound','E£',49,2,103,FALSE),
 ('NGN','ណៃរ៉ានីហ្សេរីយ៉ា','Nigerian Naira','₦',1550,2,104,FALSE),
 ('KES','ស៊ីលីងកេនយ៉ា','Kenyan Shilling','KSh',129,2,105,FALSE),
 ('GHS','','Ghanaian Cedi','₵',15,2,106,FALSE),
 ('MAD','ឌៀរហាមម៉ារ៉ុក','Moroccan Dirham','د.م.',9.5,2,107,FALSE),
 ('DZD','','Algerian Dinar','د.ج',134,2,108,FALSE),
 ('TND','','Tunisian Dinar','د.ت',3.1,3,109,FALSE),
 ('LYD','','Libyan Dinar','ل.د',4.8,3,110,FALSE),
 ('ETB','','Ethiopian Birr','Br',125,2,111,FALSE),
 ('TZS','','Tanzanian Shilling','TSh',2600,2,112,FALSE),
 ('UGX','','Ugandan Shilling','USh',3700,0,113,FALSE),
 ('RWF','','Rwandan Franc','FRw',1400,0,114,FALSE),
 ('BIF','','Burundian Franc','FBu',2950,0,115,FALSE),
 ('XOF','','West African CFA Franc','CFA',605,0,116,FALSE),
 ('XAF','','Central African CFA Franc','FCFA',605,0,117,FALSE),
 ('XPF','','CFP Franc','₣',110,0,118,FALSE),
 ('MUR','','Mauritian Rupee','₨',46,2,119,FALSE),
 ('SCR','','Seychellois Rupee','₨',14,2,120,FALSE),
 ('MGA','','Malagasy Ariary','Ar',4500,2,121,FALSE),
 ('MZN','','Mozambican Metical','MT',64,2,122,FALSE),
 ('ZMW','','Zambian Kwacha','ZK',27,2,123,FALSE),
 ('MWK','','Malawian Kwacha','MK',1740,2,124,FALSE),
 ('BWP','','Botswana Pula','P',13.6,2,125,FALSE),
 ('NAD','','Namibian Dollar','N$',18,2,126,FALSE),
 ('SZL','','Swazi Lilangeni','E',18,2,127,FALSE),
 ('LSL','','Lesotho Loti','L',18,2,128,FALSE),
 ('AOA','','Angolan Kwanza','Kz',915,2,129,FALSE),
 ('CDF','','Congolese Franc','FC',2850,2,130,FALSE),
 ('SDG','','Sudanese Pound','£',600,2,131,FALSE),
 ('SOS','','Somali Shilling','Sh',571,2,132,FALSE),
 ('DJF','','Djiboutian Franc','Fdj',178,0,133,FALSE),
 ('ERN','','Eritrean Nakfa','Nfk',15,2,134,FALSE),
 ('GMD','','Gambian Dalasi','D',72,2,135,FALSE),
 ('GNF','','Guinean Franc','FG',8600,0,136,FALSE),
 ('SLE','','Sierra Leonean Leone','Le',22.5,2,137,FALSE),
 ('LRD','','Liberian Dollar','L$',190,2,138,FALSE),
 ('CVE','','Cape Verdean Escudo','$',101,2,139,FALSE),
 ('STN','','Sao Tome & Principe Dobra','Db',22.5,2,140,FALSE),
 ('KMF','','Comorian Franc','CF',452,0,141,FALSE),
 ('MRU','','Mauritanian Ouguiya','UM',40,2,142,FALSE),
 ('FJD','','Fijian Dollar','FJ$',2.25,2,143,FALSE),
 ('PGK','','Papua New Guinean Kina','K',4,2,144,FALSE),
 ('SBD','','Solomon Islands Dollar','SI$',8.4,2,145,FALSE),
 ('TOP','','Tongan Pa''anga','T$',2.35,2,146,FALSE),
 ('VUV','','Vanuatu Vatu','VT',120,0,147,FALSE),
 ('WST','','Samoan Tala','WS$',2.75,2,148,FALSE),
 ('GIP','','Gibraltar Pound','£',0.78,2,149,FALSE),
 ('FKP','','Falkland Islands Pound','£',0.78,2,150,FALSE),
 ('SHP','','Saint Helena Pound','£',0.78,2,151,FALSE),
 ('KPW','','North Korean Won','₩',900,0,152,FALSE)
ON CONFLICT (code) DO NOTHING;

INSERT INTO countries (code, name_kh, name_en, region, currency_code) VALUES
 ('KH','កម្ពុជា','Cambodia','ASEAN','KHR'),
 ('TH','ថៃ','Thailand','ASEAN','THB'),
 ('VN','វៀតណាម','Vietnam','ASEAN','VND'),
 ('LA','ឡាវ','Laos','ASEAN','LAK'),
 ('MY','ម៉ាឡេស៊ី','Malaysia','ASEAN','MYR'),
 ('SG','សិង្ហបុរី','Singapore','ASEAN','SGD'),
 ('CN','ចិន','China','East Asia','CNY'),
 ('KR','កូរ៉េខាងត្បូង','South Korea','East Asia','KRW'),
 ('JP','ជប៉ុន','Japan','East Asia','JPY'),
 ('US','សហរដ្ឋអាមេរិក','United States','America','USD'),
 ('FR','បារាំង','France','Europe','EUR'),
 ('AU','អូស្ត្រាលី','Australia','Oceania','AUD')
ON CONFLICT (code) DO NOTHING;

INSERT INTO settings (key, value) VALUES
 ('company_name','ហាងប្ដូរប្រាក់ និងផ្ញើប្រាក់'),
 ('company_name_en','Money Exchange & Transfer'),
 ('company_phone',''),
 ('company_address',''),
 ('base_currency','USD'),
 ('ui_theme','blue'),
 ('ui_sidebar','brand'),
 ('ui_radius','normal'),
 ('ui_button','normal')
ON CONFLICT (key) DO NOTHING;

-- ច្បាប់កម្រៃទូទៅ (ប្រសិនបើមិនទាន់មាន)
INSERT INTO commission_rules (name, scope, percent, fixed_usd, note)
SELECT 'Default 1%', 'default', 1, 0, 'ច្បាប់ទូទៅ'
WHERE NOT EXISTS (SELECT 1 FROM commission_rules WHERE scope = 'default');
`;
