-- LGS 2027 sistem tanımı (coach_id boş). 90 soru: Sözel oturum (Türkçe 20, İnkılap Tarihi 10,
-- Din Kültürü 10, Yabancı Dil 10) ve Sayısal oturum (Matematik 20, Fen Bilimleri 20).
-- Net = doğru − yanlış ÷ 3. Konular 8. sınıf öğretim programının üniteleridir; başlangıç listesidir,
-- MEB'in 2027 kılavuzu yayımlanınca kontrol edilmeli.

insert into public.exam_tracks (id, coach_id, code, name, year)
values ('00000000-0000-4000-a000-000000032027', null, 'LGS', 'LGS 2027', 2027);

insert into public.sections (id, coach_id, exam_track_id, code, name, wrong_per_correct, sort) values
  ('00000000-0000-4000-a400-000000000001', null, '00000000-0000-4000-a000-000000032027', 'LGS', 'Liselere Geçiş Sistemi Merkezî Sınavı', 3, 1);

insert into public.subjects (coach_id, section_id, name, question_count, fields, sort) values
  (null, '00000000-0000-4000-a400-000000000001', 'Türkçe', 20, null, 1),
  (null, '00000000-0000-4000-a400-000000000001', 'Matematik', 20, null, 2),
  (null, '00000000-0000-4000-a400-000000000001', 'Fen Bilimleri', 20, null, 3),
  (null, '00000000-0000-4000-a400-000000000001', 'T.C. İnkılap Tarihi ve Atatürkçülük', 10, null, 4),
  (null, '00000000-0000-4000-a400-000000000001', 'Din Kültürü ve Ahlak Bilgisi', 10, null, 5),
  (null, '00000000-0000-4000-a400-000000000001', 'İngilizce', 10, null, 6);

create function pg_temp.konu_ekle(p_ders text, p_konular text[]) returns void
language plpgsql as $$
declare v_ders uuid;
begin
  select s.id into strict v_ders from public.subjects s
  where s.coach_id is null and s.section_id = '00000000-0000-4000-a400-000000000001' and s.name = p_ders;
  insert into public.topics (coach_id, subject_id, name, sort)
  select null, v_ders, k, n from unnest(p_konular) with ordinality as t(k, n);
end $$;

select pg_temp.konu_ekle('Türkçe', array[
  'Sözcükte Anlam', 'Cümlede Anlam', 'Paragrafta Anlam', 'Fiilimsiler', 'Cümlenin Ögeleri', 'Fiilde Çatı',
  'Cümle Türleri', 'Yazım Kuralları', 'Noktalama İşaretleri', 'Anlatım Bozuklukları', 'Söz Sanatları',
  'Metin Türleri', 'Sözel Mantık ve Görsel Okuma']);
select pg_temp.konu_ekle('Matematik', array[
  'Çarpanlar ve Katlar', 'Üslü İfadeler', 'Kareköklü İfadeler', 'Veri Analizi', 'Basit Olayların Olma Olasılığı',
  'Cebirsel İfadeler ve Özdeşlikler', 'Doğrusal Denklemler', 'Eşitsizlikler', 'Üçgenler', 'Eşlik ve Benzerlik',
  'Dönüşüm Geometrisi', 'Geometrik Cisimler']);
select pg_temp.konu_ekle('Fen Bilimleri', array[
  'Mevsimler ve İklim', 'DNA ve Genetik Kod', 'Basınç', 'Madde ve Endüstri', 'Basit Makineler',
  'Enerji Dönüşümleri ve Çevre Bilimi', 'Elektrik Yükleri ve Elektrik Enerjisi']);
select pg_temp.konu_ekle('T.C. İnkılap Tarihi ve Atatürkçülük', array[
  'Bir Kahraman Doğuyor', 'Millî Uyanış: Bağımsızlık Yolunda Atılan Adımlar', 'Millî Bir Destan: Ya İstiklal Ya Ölüm!',
  'Atatürkçülük ve Çağdaşlaşan Türkiye', 'Demokratikleşme Çabaları', 'Atatürk Dönemi Türk Dış Politikası',
  'Atatürk''ün Ölümü ve Sonrası']);
select pg_temp.konu_ekle('Din Kültürü ve Ahlak Bilgisi', array[
  'Kader İnancı', 'Zekât ve Sadaka', 'Din ve Hayat', 'Hz. Muhammed''in Örnekliği', 'Kur''an-ı Kerim ve Özellikleri']);
select pg_temp.konu_ekle('İngilizce', array[
  'Friendship', 'Teen Life', 'In the Kitchen', 'On the Phone', 'The Internet', 'Adventures', 'Tourism',
  'Chores', 'Science', 'Natural Forces']);
