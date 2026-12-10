-- KPSS sistem tanımı (coach_id boş): oturumlar, dersler, soru sayıları ve başlangıç konu listesi.
-- KPSS Lisans, Ön Lisans ve Ortaöğretim çift yıllarda yapılır; 2026'dan sonraki sınav 2028'dir.
-- Soru sayıları son sınavların dağılımına göre başlangıç değeridir; ÖSYM kılavuzu yayımlandığında kontrol edilmeli.
-- ÖABT ve MEB-AGS (Eğitim Bilimleri) bu dosyada yok; biçimleri netleşince ayrı migration ile eklenecek.

-- Öğrencinin "alan" bilgisi KPSS'de sınav düzeyini tutar.
alter table public.students drop constraint students_field_check;
alter table public.students add constraint students_field_check
  check (field in ('SAY', 'EA', 'SOZ', 'DIL', 'LISANS', 'ONLISANS', 'ORTAOGRETIM', 'AGRUBU'));

insert into public.exam_tracks (id, coach_id, code, name, year)
values ('00000000-0000-4000-a000-000000012028', null, 'KPSS', 'KPSS 2028', 2028);

insert into public.sections (id, coach_id, exam_track_id, code, name, wrong_per_correct, sort) values
  ('00000000-0000-4000-a200-000000000001', null, '00000000-0000-4000-a000-000000012028', 'GY-GK', 'Genel Yetenek - Genel Kültür', 4, 1),
  ('00000000-0000-4000-a200-000000000002', null, '00000000-0000-4000-a000-000000012028', 'Alan', 'Alan Bilgisi (A Grubu)', 4, 2);

insert into public.subjects (coach_id, section_id, name, question_count, fields, sort) values
  -- GY-GK (120 soru; Lisans, Ön Lisans ve Ortaöğretimde aynı dağılım)
  (null, '00000000-0000-4000-a200-000000000001', 'Türkçe', 30, null, 1),
  (null, '00000000-0000-4000-a200-000000000001', 'Matematik', 30, null, 2),
  (null, '00000000-0000-4000-a200-000000000001', 'Tarih', 27, null, 3),
  (null, '00000000-0000-4000-a200-000000000001', 'Coğrafya', 18, null, 4),
  (null, '00000000-0000-4000-a200-000000000001', 'Vatandaşlık', 9, null, 5),
  (null, '00000000-0000-4000-a200-000000000001', 'Güncel Bilgiler', 6, null, 6),
  -- Alan Bilgisi (her test 40 soru; yalnızca A Grubu adayları)
  (null, '00000000-0000-4000-a200-000000000002', 'Hukuk', 40, array['AGRUBU'], 1),
  (null, '00000000-0000-4000-a200-000000000002', 'İktisat', 40, array['AGRUBU'], 2),
  (null, '00000000-0000-4000-a200-000000000002', 'Maliye', 40, array['AGRUBU'], 3),
  (null, '00000000-0000-4000-a200-000000000002', 'Muhasebe', 40, array['AGRUBU'], 4),
  (null, '00000000-0000-4000-a200-000000000002', 'İşletme', 40, array['AGRUBU'], 5),
  (null, '00000000-0000-4000-a200-000000000002', 'İstatistik', 40, array['AGRUBU'], 6),
  (null, '00000000-0000-4000-a200-000000000002', 'Kamu Yönetimi', 40, array['AGRUBU'], 7),
  (null, '00000000-0000-4000-a200-000000000002', 'Uluslararası İlişkiler', 40, array['AGRUBU'], 8),
  (null, '00000000-0000-4000-a200-000000000002', 'Çalışma Ekonomisi ve Endüstri İlişkileri', 40, array['AGRUBU'], 9);

create function pg_temp.konu_ekle(p_bolum text, p_ders text, p_konular text[]) returns void
language plpgsql as $$
declare v_ders uuid;
begin
  select s.id into strict v_ders
  from public.subjects s
  join public.sections b on b.id = s.section_id
  where s.coach_id is null
    and b.exam_track_id = '00000000-0000-4000-a000-000000012028'
    and b.code = p_bolum and s.name = p_ders;
  insert into public.topics (coach_id, subject_id, name, sort)
  select null, v_ders, k, n from unnest(p_konular) with ordinality as t(k, n);
end $$;

select pg_temp.konu_ekle('GY-GK', 'Türkçe', array[
  'Sözcükte Anlam', 'Cümlede Anlam', 'Paragrafta Anlam', 'Paragrafta Yapı', 'Sözel Mantık',
  'Ses Bilgisi', 'Yazım Kuralları', 'Noktalama İşaretleri', 'Sözcükte Yapı', 'Sözcük Türleri',
  'Fiiller ve Fiilimsiler', 'Cümlenin Ögeleri', 'Cümle Türleri', 'Anlatım Bozuklukları']);

select pg_temp.konu_ekle('GY-GK', 'Matematik', array[
  'Temel Kavramlar', 'Sayı Basamakları', 'Bölme ve Bölünebilme', 'Asal Çarpanlar, EBOB-EKOK',
  'Rasyonel ve Ondalık Sayılar', 'Basit Eşitsizlikler', 'Mutlak Değer', 'Üslü Sayılar', 'Köklü Sayılar',
  'Çarpanlara Ayırma', 'Oran Orantı', 'Denklem Çözme', 'Sayı Problemleri', 'Kesir Problemleri',
  'Yaş Problemleri', 'İşçi ve Havuz Problemleri', 'Yüzde, Kâr-Zarar Problemleri', 'Karışım Problemleri',
  'Hareket Problemleri', 'Kümeler', 'Fonksiyonlar', 'İşlem ve Modüler Aritmetik',
  'Permütasyon, Kombinasyon, Olasılık', 'Tablo ve Grafik Yorumlama', 'Sayısal Mantık',
  'Geometri: Açılar ve Üçgenler', 'Geometri: Çokgenler ve Dörtgenler', 'Geometri: Çember ve Daire',
  'Geometri: Analitik Geometri', 'Geometri: Katı Cisimler']);

select pg_temp.konu_ekle('GY-GK', 'Tarih', array[
  'İslamiyet Öncesi Türk Tarihi', 'İlk Türk-İslam Devletleri', 'Osmanlı Devleti Kuruluş Dönemi',
  'Osmanlı Devleti Yükselme Dönemi', 'Osmanlı Kültür ve Medeniyeti', 'Osmanlı Devleti Duraklama Dönemi',
  'Osmanlı Devleti Gerileme Dönemi', 'Osmanlı Devleti Dağılma Dönemi', 'XX. Yüzyıl Başlarında Osmanlı Devleti',
  'Kurtuluş Savaşı Hazırlık Dönemi', 'Kurtuluş Savaşı Muharebeler Dönemi', 'Atatürk İlke ve İnkılapları',
  'Atatürk Dönemi Türk Dış Politikası', 'Çağdaş Türk ve Dünya Tarihi']);

select pg_temp.konu_ekle('GY-GK', 'Coğrafya', array[
  'Türkiye''nin Coğrafi Konumu', 'Türkiye''nin Yer Şekilleri', 'Türkiye''nin İklimi ve Bitki Örtüsü',
  'Türkiye''de Nüfus ve Yerleşme', 'Türkiye''de Tarım', 'Türkiye''de Hayvancılık',
  'Türkiye''de Madenler ve Enerji Kaynakları', 'Türkiye''de Sanayi', 'Türkiye''de Ulaşım',
  'Türkiye''de Ticaret ve Turizm', 'Türkiye''nin Bölgesel Coğrafyası', 'Doğal Afetler ve Çevre']);

select pg_temp.konu_ekle('GY-GK', 'Vatandaşlık', array[
  'Hukukun Temel Kavramları', 'Devlet Biçimleri ve Hükümet Sistemleri', 'Anayasa Hukuku ve Türk Anayasa Tarihi',
  '1982 Anayasası Temel İlkeleri', 'Temel Hak ve Ödevler', 'Yasama', 'Yürütme', 'Yargı', 'İdare Hukuku']);

select pg_temp.konu_ekle('GY-GK', 'Güncel Bilgiler', array[
  'Ulusal Güncel Gelişmeler', 'Uluslararası Güncel Gelişmeler', 'Uluslararası Kuruluşlar',
  'Bilim, Teknoloji ve Ödüller', 'Kültür, Sanat ve Spor']);

select pg_temp.konu_ekle('Alan', 'Hukuk', array[
  'Anayasa Hukuku', 'İdare Hukuku ve İdari Yargı', 'Ceza Hukuku', 'Borçlar Hukuku', 'Medeni Hukuk',
  'Ticaret Hukuku', 'İcra ve İflas Hukuku']);

select pg_temp.konu_ekle('Alan', 'İktisat', array[
  'Mikro İktisat', 'Makro İktisat', 'Para, Banka ve Kredi', 'Uluslararası İktisat',
  'Büyüme ve Kalkınma', 'Türkiye Ekonomisi', 'İktisadi Düşünceler Tarihi']);

select pg_temp.konu_ekle('Alan', 'Maliye', array[
  'Maliye Teorisi', 'Kamu Harcamaları', 'Kamu Gelirleri', 'Türk Vergi Sistemi ve Vergi Hukuku',
  'Kamu Borçlanması', 'Bütçe', 'Maliye Politikası']);

select pg_temp.konu_ekle('Alan', 'Muhasebe', array[
  'Genel Muhasebe', 'Bilanço Analizi', 'Maliyet Muhasebesi', 'Mali Tablolar Analizi', 'Muhasebe Denetimi']);

select pg_temp.konu_ekle('Alan', 'İşletme', array[
  'İşletme Bilimine Giriş', 'Yönetim ve Organizasyon', 'Pazarlama', 'Üretim Yönetimi',
  'Finansal Yönetim', 'İnsan Kaynakları Yönetimi', 'Muhasebe ve Maliyet Esasları']);

select pg_temp.konu_ekle('Alan', 'İstatistik', array[
  'Tanımlayıcı İstatistik', 'Olasılık', 'Rassal Değişkenler ve Dağılımlar', 'Örnekleme',
  'Tahmin ve Güven Aralıkları', 'Hipotez Testleri', 'Regresyon ve Korelasyon', 'Zaman Serileri ve İndeksler']);

select pg_temp.konu_ekle('Alan', 'Kamu Yönetimi', array[
  'Siyaset Bilimi', 'Yönetim Bilimleri', 'Kentleşme ve Çevre Sorunları', 'Türk Siyasal Hayatı',
  'Türk İdare Tarihi', 'Yönetim Hukuku', 'Kamu Politikası']);

select pg_temp.konu_ekle('Alan', 'Uluslararası İlişkiler', array[
  'Uluslararası İlişkiler Teorileri', 'Siyasi Tarih', 'Türk Dış Politikası',
  'Uluslararası Hukuk', 'Uluslararası Örgütler', 'Güncel Uluslararası Sorunlar']);

select pg_temp.konu_ekle('Alan', 'Çalışma Ekonomisi ve Endüstri İlişkileri', array[
  'Çalışma Ekonomisi', 'İş Hukuku', 'Sosyal Güvenlik Hukuku', 'Sosyal Politika',
  'Endüstri İlişkileri', 'Toplu İş İlişkileri', 'İnsan Kaynakları ve Çalışma Psikolojisi']);
