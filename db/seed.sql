-- ទិន្នន័យដើម (មិនជាន់ទិន្នន័យដែលមានស្រាប់)
INSERT INTO currencies (code, name_kh, name_en, symbol, rate_per_usd, decimals, sort_order) VALUES
 ('USD','ដុល្លារអាមេរិក','US Dollar','$',1,2,1),
 ('KHR','រៀល','Cambodian Riel','៛',4100,0,2),
 ('THB','បាត','Thai Baht','฿',33,2,3),
 ('VND','ដុង','Vietnamese Dong','₫',25400,0,4),
 ('CNY','យាន','Chinese Yuan','¥',7.2,2,5),
 ('KRW','វ៉ុន','Korean Won','₩',1380,0,6),
 ('JPY','យ៉េន','Japanese Yen','¥',150,0,7),
 ('EUR','អឺរ៉ូ','Euro','€',0.92,2,8),
 ('SGD','ដុល្លារសិង្ហបុរី','Singapore Dollar','S$',1.34,2,9),
 ('MYR','រីងហ្គីត','Malaysian Ringgit','RM',4.4,2,10),
 ('LAK','គីប','Lao Kip','₭',21500,0,11),
 ('AUD','ដុល្លារអូស្ត្រាលី','Australian Dollar','A$',1.52,2,12)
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
 ('base_currency','USD')
ON CONFLICT (key) DO NOTHING;

-- ច្បាប់កម្រៃទូទៅ (ប្រសិនបើមិនទាន់មាន)
INSERT INTO commission_rules (name, scope, percent, fixed_usd, note)
SELECT 'Default 1%', 'default', 1, 0, 'ច្បាប់ទូទៅ'
WHERE NOT EXISTS (SELECT 1 FROM commission_rules WHERE scope = 'default');
