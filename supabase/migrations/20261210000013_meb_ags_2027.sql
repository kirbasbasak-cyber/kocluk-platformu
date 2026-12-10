-- MEB Akademi Giriş Sınavı (MEB-AGS) sistem tanımı: AGS ve Öğretmenlik Alan Bilgisi Testi (ÖABT).
-- Kaynak: ÖSYM 2026-MEB-AGS Kılavuzu (Tablo-1, testlerin kapsamları). Soru sayıları kılavuzdaki
-- yaklaşık ağırlıklardan hesaplandı (AGS 80 soru, her ÖABT testi 50 soru; 4 yanlış 1 doğruyu götürür).
-- Sınav her yıl yapılır; 2027 kılavuzu yayımlanınca kontrol edilmeli.

alter table public.exam_tracks drop constraint exam_tracks_code_check;
alter table public.exam_tracks add constraint exam_tracks_code_check check (code in ('YKS', 'LGS', 'KPSS', 'AGS'));

-- AGS öğrencisinin "alan" bilgisi ÖABT branşını tutar.
alter table public.students drop constraint students_field_check;
alter table public.students add constraint students_field_check check (field in (
  'SAY', 'EA', 'SOZ', 'DIL',
  'LISANS', 'ONLISANS', 'ORTAOGRETIM', 'AGRUBU',
  'AGS_YALNIZ', 'OABT_TURKCE', 'OABT_ILKMAT', 'OABT_FEN', 'OABT_SOSYAL', 'OABT_TDE', 'OABT_TARIH',
  'OABT_COG', 'OABT_MAT', 'OABT_FIZIK', 'OABT_KIMYA', 'OABT_BIYO', 'OABT_DIN', 'OABT_REHBER',
  'OABT_SINIF', 'OABT_OKULONCESI', 'OABT_BEDEN', 'OABT_OZEL'));

insert into public.exam_tracks (id, coach_id, code, name, year)
values ('00000000-0000-4000-a000-000000022027', null, 'AGS', 'MEB-AGS 2027', 2027);

insert into public.sections (id, coach_id, exam_track_id, code, name, wrong_per_correct, sort) values
  ('00000000-0000-4000-a300-000000000001', null, '00000000-0000-4000-a000-000000022027', 'AGS', 'Akademi Giriş Sınavı', 4, 1),
  ('00000000-0000-4000-a300-000000000002', null, '00000000-0000-4000-a000-000000022027', 'ÖABT', 'Öğretmenlik Alan Bilgisi Testi', 4, 2);

insert into public.subjects (coach_id, section_id, name, question_count, fields, sort) values
  -- AGS (80 soru, herkes)
  (null, '00000000-0000-4000-a300-000000000001', 'Sözel Yetenek', 15, null, 1),
  (null, '00000000-0000-4000-a300-000000000001', 'Sayısal Yetenek', 15, null, 2),
  (null, '00000000-0000-4000-a300-000000000001', 'Tarih', 6, null, 3),
  (null, '00000000-0000-4000-a300-000000000001', 'Türkiye Coğrafyası', 6, null, 4),
  (null, '00000000-0000-4000-a300-000000000001', 'Eğitim Bilimleri ve Türk Millî Eğitim Sistemi', 30, null, 5),
  (null, '00000000-0000-4000-a300-000000000001', 'Mevzuat', 8, null, 6),
  -- ÖABT (her branş 50 soru; öğrenci yalnızca kendi branşını görür)
  (null, '00000000-0000-4000-a300-000000000002', 'Türkçe', 50, array['OABT_TURKCE'], 1),
  (null, '00000000-0000-4000-a300-000000000002', 'İlköğretim Matematik', 50, array['OABT_ILKMAT'], 2),
  (null, '00000000-0000-4000-a300-000000000002', 'Fen Bilimleri', 50, array['OABT_FEN'], 3),
  (null, '00000000-0000-4000-a300-000000000002', 'Sosyal Bilgiler', 50, array['OABT_SOSYAL'], 4),
  (null, '00000000-0000-4000-a300-000000000002', 'Türk Dili ve Edebiyatı', 50, array['OABT_TDE'], 5),
  (null, '00000000-0000-4000-a300-000000000002', 'Tarih', 50, array['OABT_TARIH'], 6),
  (null, '00000000-0000-4000-a300-000000000002', 'Coğrafya', 50, array['OABT_COG'], 7),
  (null, '00000000-0000-4000-a300-000000000002', 'Matematik', 50, array['OABT_MAT'], 8),
  (null, '00000000-0000-4000-a300-000000000002', 'Fizik', 50, array['OABT_FIZIK'], 9),
  (null, '00000000-0000-4000-a300-000000000002', 'Kimya/Kimya Teknolojisi', 50, array['OABT_KIMYA'], 10),
  (null, '00000000-0000-4000-a300-000000000002', 'Biyoloji', 50, array['OABT_BIYO'], 11),
  (null, '00000000-0000-4000-a300-000000000002', 'Din Kültürü ve Ahlâk Bilgisi', 50, array['OABT_DIN'], 12),
  (null, '00000000-0000-4000-a300-000000000002', 'Rehberlik', 50, array['OABT_REHBER'], 13),
  (null, '00000000-0000-4000-a300-000000000002', 'Sınıf Öğretmenliği', 50, array['OABT_SINIF'], 14),
  (null, '00000000-0000-4000-a300-000000000002', 'Okul Öncesi', 50, array['OABT_OKULONCESI'], 15),
  (null, '00000000-0000-4000-a300-000000000002', 'Beden Eğitimi', 50, array['OABT_BEDEN'], 16),
  (null, '00000000-0000-4000-a300-000000000002', 'Özel Eğitim', 50, array['OABT_OZEL'], 17);

create function pg_temp.konu_ekle(p_bolum text, p_ders text, p_konular text[]) returns void
language plpgsql as $$
declare v_ders uuid;
begin
  select s.id into strict v_ders
  from public.subjects s
  join public.sections b on b.id = s.section_id
  where s.coach_id is null
    and b.exam_track_id = '00000000-0000-4000-a000-000000022027'
    and b.code = p_bolum and s.name = p_ders;
  insert into public.topics (coach_id, subject_id, name, sort)
  select null, v_ders, k, n from unnest(p_konular) with ordinality as t(k, n);
end $$;

-- AGS (kılavuz Tablo-1)
select pg_temp.konu_ekle('AGS', 'Sözel Yetenek', array[
  'Sözcükte Anlam', 'Cümlede Anlam', 'Anlatımın Oluşması', 'Paragrafta Anlam', 'Sözel Mantık']);
select pg_temp.konu_ekle('AGS', 'Sayısal Yetenek', array[
  'Temel Matematik', 'Grafik ve Tablo Yorumlama', 'Mantıksal Muhakeme Problemleri']);
select pg_temp.konu_ekle('AGS', 'Tarih', array[
  'Osmanlı Öncesi Türk Devletleri Tarihi', 'Osmanlı Tarihi', 'Atatürk İlkeleri ve İnkılap Tarihi',
  'Çağdaş Türk ve Dünya Tarihi']);
select pg_temp.konu_ekle('AGS', 'Türkiye Coğrafyası', array[
  'Türkiye Fiziki Coğrafyası', 'Türkiye Beşerî ve Ekonomik Coğrafyası']);
select pg_temp.konu_ekle('AGS', 'Eğitim Bilimleri ve Türk Millî Eğitim Sistemi', array[
  'Eğitimin Tarihî, Felsefi, Toplumsal, Ekonomik ve Politik Temelleri', 'Öğretim Yöntem ve Teknikleri',
  'Sınıf Yönetimi', 'Program Okuryazarlığı', 'Eğitimde Ölçme ve Değerlendirme', 'Öğrenme Psikolojisi',
  'Gelişim Psikolojisi', 'Rehberlik', 'Eğitim ve Öğretim Teknolojileri',
  'Türk Millî Eğitim Sisteminin Genel Yapısı', 'Türkiye Yüzyılı Maarif Modeli']);
select pg_temp.konu_ekle('AGS', 'Mevzuat', array[
  'T.C. Anayasası ve İnsan Hakları Hukuku', '1739 sayılı Millî Eğitim Temel Kanunu',
  '222 sayılı İlköğretim ve Eğitim Kanunu', '7528 sayılı Öğretmenlik Mesleği Kanunu']);

-- ÖABT (kılavuz Tablo-1)
select pg_temp.konu_ekle('ÖABT', 'Türkçe', array[
  'Anlama ve Anlatma Teknikleri', 'Dil Bilgisi ve Dil Bilimi', 'Çocuk Edebiyatı', 'Türk Halk Edebiyatı',
  'Eski Türk Edebiyatı', 'Yeni Türk Edebiyatı', 'Edebiyat Bilgi ve Kuramları']);
select pg_temp.konu_ekle('ÖABT', 'İlköğretim Matematik', array['Analiz', 'Cebir', 'Geometri', 'Uygulamalı Matematik']);
select pg_temp.konu_ekle('ÖABT', 'Matematik', array['Analiz', 'Cebir', 'Geometri', 'Uygulamalı Matematik']);
select pg_temp.konu_ekle('ÖABT', 'Fen Bilimleri', array[
  'Fizik', 'Kimya', 'Biyoloji', 'Jeoloji (Yer Bilimi)', 'Astronomi', 'Çevre Bilimi']);
select pg_temp.konu_ekle('ÖABT', 'Sosyal Bilgiler', array[
  'Tarih', 'Coğrafya', 'Siyaset Bilimi', 'Diğer Sosyal Bilim Alanları']);
select pg_temp.konu_ekle('ÖABT', 'Türk Dili ve Edebiyatı', array[
  'Eski Türk Dili ve Yeni Türk Dili', 'Türk Halk Edebiyatı', 'Eski Türk Edebiyatı', 'Yeni Türk Edebiyatı']);
select pg_temp.konu_ekle('ÖABT', 'Tarih', array[
  'Tarih Metodolojisi', 'Osmanlı Türkçesi', 'Eski Çağ Tarihi', 'İlk Türk Devletleri Tarihi',
  'Orta Çağ İslam Tarihi', 'Osmanlı Tarihi', 'Türkiye Cumhuriyeti Tarihi',
  'Orta Çağ''dan XX. Yüzyıl''a Dünya Tarihi', 'XX. Yüzyıl Türk ve Dünya Tarihi']);
select pg_temp.konu_ekle('ÖABT', 'Coğrafya', array[
  'Fiziki Coğrafya', 'Beşerî ve Ekonomik Coğrafya', 'Kıtalar ve Ülkeler Coğrafyası']);
select pg_temp.konu_ekle('ÖABT', 'Fizik', array[
  'Mekanik', 'Elektrik ve Manyetizma', 'Maddenin Mekanik ve Isıl Özellikleri', 'Dalgalar ve Optik', 'Modern Fizik']);
select pg_temp.konu_ekle('ÖABT', 'Kimya/Kimya Teknolojisi', array[
  'Temel Kimya', 'Analitik Kimya', 'Anorganik Kimya', 'Organik Kimya', 'Fizikokimya']);
select pg_temp.konu_ekle('ÖABT', 'Biyoloji', array[
  'Hücre ve Metabolizma', 'Bitki Biyolojisi', 'İnsan ve Hayvan Biyolojisi', 'Ekoloji',
  'Canlıların Sınıflandırılması', 'Genetik']);
select pg_temp.konu_ekle('ÖABT', 'Din Kültürü ve Ahlâk Bilgisi', array[
  'Kur''an-ı Kerim ve Tecvid', 'Tefsir', 'Hadis', 'Fıkıh', 'Akaid', 'Kelam', 'İslam Mezhepleri ve Akımları',
  'Siyer', 'İslam Tarihi, Kültür ve Medeniyeti', 'İslam Felsefesi', 'Din Felsefesi', 'Din Sosyolojisi',
  'Din Psikolojisi', 'Din Eğitimi', 'Dinler Tarihi']);
select pg_temp.konu_ekle('ÖABT', 'Rehberlik', array[
  'Temel Psikolojik Kavramlar', 'Psikolojik Danışma Kuram, İlke ve Teknikleri', 'Davranış ve Uyum Problemleri',
  'Bireyi Tanıma Teknikleri', 'Bireyle ve Grupla Psikolojik Danışma', 'Mesleki Rehberlik ve Kariyer Danışmanlığı',
  'PDR''de Araştırma ve Program Geliştirme', 'Meslek Etiği ve Yasal Konular']);
select pg_temp.konu_ekle('ÖABT', 'Sınıf Öğretmenliği', array[
  'İlkokulda Temel Matematik', 'İlkokulda Temel Fen Bilimleri', 'Türk Dili', 'Türk Tarihi ve Kültürü',
  'Türkiye Coğrafyası ve Jeopolitiği', 'Çocuk Edebiyatı', 'Alan Eğitimi: Hayat Bilgisi Öğretimi',
  'Alan Eğitimi: Sosyal Bilgiler Öğretimi', 'Alan Eğitimi: Din Kültürü ve Ahlâk Bilgisi Öğretimi',
  'Alan Eğitimi: Fen Bilgisi Öğretimi', 'Alan Eğitimi: Matematik Öğretimi', 'Alan Eğitimi: İlk Okuma ve Yazma Öğretimi',
  'Alan Eğitimi: Drama, Görsel Sanatlar ve Müzik Öğretimi']);
select pg_temp.konu_ekle('ÖABT', 'Okul Öncesi', array[
  'Erken Çocukluk Eğitimine Giriş', 'Çocuk Sağlığı ve İlk Yardım', 'Erken Çocukluk Döneminde Gelişim',
  'Çocuk Ruh Sağlığı', 'Erken Çocukluk Dönemi Edebiyatı', 'Erken Çocuklukta Program, Yöntem ve Yaklaşımlar',
  'Anne-Baba Eğitimi', 'Çocuk Hakları', 'Alan Eğitimi: Fen ve Matematik Eğitimi',
  'Alan Eğitimi: Güzel Sanatlar ve Müzik Eğitimi', 'Alan Eğitimi: Oyun ve Drama',
  'Alan Eğitimi: Öğrenme Yaklaşımları, Okula Uyum ve Erken Okuryazarlık']);
select pg_temp.konu_ekle('ÖABT', 'Beden Eğitimi', array[
  'Beden Eğitimi ve Sporun Temelleri', 'İnsan Anatomisi ve Kinesiyoloji', 'Sağlık Bilgisi ve İlk Yardım',
  'Egzersiz Fizyolojisi', 'Antrenman Bilgisi', 'Fiziksel Uygunluk', 'Egzersiz ve Beslenme',
  'Engelliler İçin Beden Eğitimi ve Spor', 'Psikomotor Gelişim', 'Beden Eğitimi ve Spor Yönetimi',
  'Beceri Öğrenimi', 'Atletizm', 'Takım Sporları', 'Ritim Eğitimi ve Dans, Halk Oyunları', 'Jimnastik', 'Eğitsel Oyunlar']);
select pg_temp.konu_ekle('ÖABT', 'Özel Eğitim', array[
  'Zihin Yetersizliği ve Otizm Spektrum Bozukluğu', 'Öğrenme Güçlüğü ve Özel Yetenek', 'İşitme ve Görme Yetersizliği',
  'Erken Çocuklukta Özel Eğitim', 'Uygulamalı Davranış Analizi', 'Bireyselleştirilmiş Eğitim Programları',
  'Özel Eğitimde Değerlendirme', 'Dil ve İletişim Becerilerinin Desteklenmesi',
  'Özel Eğitim Politikaları ve Yasal Düzenlemeler', 'Alan Eğitimi: 2024 TYMM Özel Eğitim Programları',
  'Alan Eğitimi: Okuma-Yazma Öğretimi', 'Alan Eğitimi: Fen ve Sosyal Bilgiler Öğretimi',
  'Alan Eğitimi: Matematik Öğretimi', 'Alan Eğitimi: Sanatsal Beceriler, Oyun ve Müzik',
  'Alan Eğitimi: Fiziksel Eğitim ve Spor', 'Alan Eğitimi: Sosyal Uyum Becerileri', 'Alan Eğitimi: Türkçe Öğretimi',
  'Alan Eğitimi: Aile Eğitimi']);
