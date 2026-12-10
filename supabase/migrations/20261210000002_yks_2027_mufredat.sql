-- YKS 2027 sistem tanımı: oturumlar, dersler ve soru sayıları.
-- Soru sayıları başlangıç değeridir; ÖSYM kılavuzu yayımlandığında kontrol edilmeli.
-- Konu listeleri ayrı bir migration ile eklenecek.

insert into public.exam_tracks (id, coach_id, code, name, year)
values ('00000000-0000-4000-a000-000000002027', null, 'YKS', 'YKS 2027', 2027);

insert into public.sections (id, coach_id, exam_track_id, code, name, wrong_per_correct, sort) values
  ('00000000-0000-4000-a100-000000000001', null, '00000000-0000-4000-a000-000000002027', 'TYT', 'Temel Yeterlilik Testi', 4, 1),
  ('00000000-0000-4000-a100-000000000002', null, '00000000-0000-4000-a000-000000002027', 'AYT', 'Alan Yeterlilik Testleri', 4, 2),
  ('00000000-0000-4000-a100-000000000003', null, '00000000-0000-4000-a000-000000002027', 'YDT', 'Yabancı Dil Testi', 4, 3);

insert into public.subjects (coach_id, section_id, name, question_count, fields, sort) values
  -- TYT (120 soru, herkes)
  (null, '00000000-0000-4000-a100-000000000001', 'Türkçe', 40, null, 1),
  (null, '00000000-0000-4000-a100-000000000001', 'Sosyal Bilimler', 20, null, 2),
  (null, '00000000-0000-4000-a100-000000000001', 'Temel Matematik', 40, null, 3),
  (null, '00000000-0000-4000-a100-000000000001', 'Fen Bilimleri', 20, null, 4),
  -- AYT (160 soru, alana göre)
  (null, '00000000-0000-4000-a100-000000000002', 'Matematik', 40, array['SAY', 'EA'], 1),
  (null, '00000000-0000-4000-a100-000000000002', 'Fizik', 14, array['SAY'], 2),
  (null, '00000000-0000-4000-a100-000000000002', 'Kimya', 13, array['SAY'], 3),
  (null, '00000000-0000-4000-a100-000000000002', 'Biyoloji', 13, array['SAY'], 4),
  (null, '00000000-0000-4000-a100-000000000002', 'Türk Dili ve Edebiyatı', 24, array['EA', 'SOZ'], 5),
  (null, '00000000-0000-4000-a100-000000000002', 'Tarih-1', 10, array['EA', 'SOZ'], 6),
  (null, '00000000-0000-4000-a100-000000000002', 'Coğrafya-1', 6, array['EA', 'SOZ'], 7),
  (null, '00000000-0000-4000-a100-000000000002', 'Tarih-2', 11, array['SOZ'], 8),
  (null, '00000000-0000-4000-a100-000000000002', 'Coğrafya-2', 11, array['SOZ'], 9),
  (null, '00000000-0000-4000-a100-000000000002', 'Felsefe Grubu', 12, array['SOZ'], 10),
  (null, '00000000-0000-4000-a100-000000000002', 'Din Kültürü ve Ahlak Bilgisi', 6, array['SOZ'], 11),
  -- YDT (80 soru)
  (null, '00000000-0000-4000-a100-000000000003', 'Yabancı Dil', 80, array['DIL'], 1);
