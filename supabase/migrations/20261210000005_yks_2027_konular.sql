-- YKS 2027 başlangıç konu listesi (sistem tanımı, coach_id boş).
-- Liste MEB ortaöğretim programı ve ÖSYM YKS kapsamına göre hazırlanmış bir
-- başlangıçtır; koç tarafından kontrol edilmeli. Müfredat değişince yeni bir
-- sınav yılı (exam_tracks) ve yeni migration ile güncellenir, eskisi silinmez.

create function pg_temp.konu_ekle(p_bolum text, p_ders text, p_konular text[]) returns void
language plpgsql as $$
declare v_ders uuid;
begin
  select s.id into strict v_ders
  from public.subjects s
  join public.sections b on b.id = s.section_id
  where s.coach_id is null
    and b.exam_track_id = '00000000-0000-4000-a000-000000002027'
    and b.code = p_bolum and s.name = p_ders;
  insert into public.topics (coach_id, subject_id, name, sort)
  select null, v_ders, k, n from unnest(p_konular) with ordinality as t(k, n);
end $$;

select pg_temp.konu_ekle('TYT', 'Türkçe', array[
  'Sözcükte Anlam', 'Cümlede Anlam', 'Paragraf', 'Ses Bilgisi', 'Yazım Kuralları',
  'Noktalama İşaretleri', 'Sözcükte Yapı (Kök ve Ekler)', 'İsimler', 'Sıfatlar', 'Zamirler',
  'Zarflar', 'Edat, Bağlaç, Ünlem', 'Fiiller (Kip, Kişi, Yapı)', 'Ek Fiil', 'Fiilimsiler',
  'Fiilde Çatı', 'Cümlenin Ögeleri', 'Cümle Türleri', 'Anlatım Bozuklukları']);

select pg_temp.konu_ekle('TYT', 'Sosyal Bilimler', array[
  'Tarih: Tarih ve Zaman', 'Tarih: İnsanlığın İlk Dönemleri', 'Tarih: Orta Çağ''da Dünya',
  'Tarih: İlk ve Orta Çağlarda Türk Dünyası', 'Tarih: İslam Medeniyetinin Doğuşu',
  'Tarih: İlk Türk İslam Devletleri', 'Tarih: Selçuklu Türkiyesi', 'Tarih: Beylikten Devlete Osmanlı',
  'Tarih: Dünya Gücü Osmanlı', 'Tarih: Osmanlı Kültür ve Medeniyeti', 'Tarih: Değişim Çağında Avrupa ve Osmanlı',
  'Tarih: XX. Yüzyıl Başlarında Osmanlı', 'Tarih: Milli Mücadele', 'Tarih: Atatürkçülük ve Türk İnkılabı',
  'Coğrafya: Doğa ve İnsan', 'Coğrafya: Dünya''nın Şekli ve Hareketleri', 'Coğrafya: Coğrafi Konum',
  'Coğrafya: Harita Bilgisi', 'Coğrafya: İklim Bilgisi', 'Coğrafya: İç ve Dış Kuvvetler',
  'Coğrafya: Su, Toprak ve Bitki', 'Coğrafya: Nüfus ve Göç', 'Coğrafya: Yerleşme',
  'Coğrafya: Türkiye''nin Yer Şekilleri', 'Coğrafya: Ekonomik Faaliyetler', 'Coğrafya: Bölgeler ve Ulaşım',
  'Coğrafya: Çevre ve Doğal Afetler',
  'Felsefe: Felsefenin Konusu', 'Felsefe: Bilgi Felsefesi', 'Felsefe: Varlık Felsefesi',
  'Felsefe: Ahlak Felsefesi', 'Felsefe: Sanat Felsefesi', 'Felsefe: Din Felsefesi',
  'Felsefe: Siyaset Felsefesi', 'Felsefe: Bilim Felsefesi', 'Felsefe: Felsefe Tarihi',
  'Din: Bilgi ve İnanç', 'Din: İslam ve İbadet', 'Din: Ahlak ve Değerler', 'Din: Hz. Muhammed',
  'Din: Vahiy ve Akıl', 'Din: İslam Düşüncesinde Yorumlar', 'Din: Din, Kültür ve Medeniyet']);

select pg_temp.konu_ekle('TYT', 'Temel Matematik', array[
  'Temel Kavramlar', 'Sayı Basamakları', 'Bölme ve Bölünebilme', 'EBOB - EKOK', 'Rasyonel Sayılar',
  'Basit Eşitsizlikler', 'Mutlak Değer', 'Üslü Sayılar', 'Köklü Sayılar', 'Çarpanlara Ayırma',
  'Oran - Orantı', 'Denklem Çözme', 'Problemler: Sayı ve Kesir', 'Problemler: Yaş',
  'Problemler: İşçi ve Havuz', 'Problemler: Hareket', 'Problemler: Yüzde, Kâr ve Zarar',
  'Problemler: Karışım', 'Problemler: Grafik', 'Mantık', 'Kümeler', 'Fonksiyonlar', 'Polinomlar',
  '2. Dereceden Denklemler', 'Permütasyon', 'Kombinasyon', 'Olasılık', 'Veri ve İstatistik',
  'Geometri: Doğruda ve Üçgende Açılar', 'Geometri: Dik ve Özel Üçgenler', 'Geometri: Açıortay ve Kenarortay',
  'Geometri: Üçgende Alan', 'Geometri: Üçgende Benzerlik', 'Geometri: Çokgenler', 'Geometri: Dörtgenler',
  'Geometri: Çember ve Daire', 'Geometri: Analitik Geometri', 'Geometri: Katı Cisimler']);

select pg_temp.konu_ekle('TYT', 'Fen Bilimleri', array[
  'Fizik: Fizik Bilimine Giriş', 'Fizik: Madde ve Özellikleri', 'Fizik: Hareket ve Kuvvet', 'Fizik: Enerji',
  'Fizik: Isı ve Sıcaklık', 'Fizik: Elektrostatik', 'Fizik: Elektrik ve Manyetizma',
  'Fizik: Basınç ve Kaldırma Kuvveti', 'Fizik: Dalgalar', 'Fizik: Optik',
  'Kimya: Kimya Bilimi', 'Kimya: Atom ve Periyodik Sistem', 'Kimya: Kimyasal Türler Arası Etkileşimler',
  'Kimya: Maddenin Halleri', 'Kimya: Doğa ve Kimya', 'Kimya: Kimyanın Temel Kanunları',
  'Kimya: Kimyasal Hesaplamalar', 'Kimya: Karışımlar', 'Kimya: Asitler, Bazlar ve Tuzlar', 'Kimya: Kimya Her Yerde',
  'Biyoloji: Canlıların Ortak Özellikleri', 'Biyoloji: Canlıların Temel Bileşenleri', 'Biyoloji: Hücre ve Organeller',
  'Biyoloji: Hücre Zarından Madde Geçişi', 'Biyoloji: Canlıların Sınıflandırılması', 'Biyoloji: Hücre Bölünmeleri',
  'Biyoloji: Üreme', 'Biyoloji: Kalıtım', 'Biyoloji: Ekosistem Ekolojisi', 'Biyoloji: Güncel Çevre Sorunları']);

select pg_temp.konu_ekle('AYT', 'Matematik', array[
  'Fonksiyonlar', 'Polinomlar', '2. Dereceden Denklemler', 'Eşitsizlikler', 'Parabol',
  'Permütasyon, Kombinasyon, Olasılık', 'Karmaşık Sayılar', 'Logaritma', 'Diziler', 'Trigonometri',
  'Limit ve Süreklilik', 'Türev', 'İntegral',
  'Geometri: Üçgenler', 'Geometri: Çokgenler ve Dörtgenler', 'Geometri: Çember ve Daire',
  'Geometri: Analitik Geometri', 'Geometri: Çemberin Analitik İncelenmesi', 'Geometri: Dönüşüm Geometrisi',
  'Geometri: Katı Cisimler']);

select pg_temp.konu_ekle('AYT', 'Fizik', array[
  'Vektörler', 'Bağıl Hareket', 'Newton''un Hareket Yasaları', 'Bir Boyutta Sabit İvmeli Hareket',
  'İki Boyutta Hareket (Atışlar)', 'Enerji ve Hareket', 'İtme ve Momentum', 'Tork ve Denge', 'Kütle Merkezi',
  'Basit Makineler', 'Elektriksel Kuvvet ve Alan', 'Elektriksel Potansiyel', 'Düzgün Elektrik Alan ve Sığa',
  'Manyetizma ve Elektromanyetik İndüksiyon', 'Alternatif Akım ve Transformatörler', 'Çembersel Hareket',
  'Dönme ve Açısal Momentum', 'Kütle Çekim ve Kepler Yasaları', 'Basit Harmonik Hareket', 'Dalga Mekaniği',
  'Atom Fiziği ve Radyoaktivite', 'Modern Fizik', 'Modern Fiziğin Teknolojideki Uygulamaları']);

select pg_temp.konu_ekle('AYT', 'Kimya', array[
  'Modern Atom Teorisi', 'Gazlar', 'Sıvı Çözeltiler ve Çözünürlük', 'Kimyasal Tepkimelerde Enerji',
  'Kimyasal Tepkimelerde Hız', 'Kimyasal Tepkimelerde Denge', 'Asit-Baz Dengesi', 'Çözünürlük Dengesi',
  'Kimya ve Elektrik', 'Karbon Kimyasına Giriş', 'Organik Bileşikler', 'Enerji Kaynakları ve Bilimsel Gelişmeler']);

select pg_temp.konu_ekle('AYT', 'Biyoloji', array[
  'Sinir Sistemi', 'Endokrin Sistem', 'Duyu Organları', 'Destek ve Hareket Sistemi', 'Sindirim Sistemi',
  'Dolaşım ve Bağışıklık Sistemi', 'Solunum Sistemi', 'Boşaltım Sistemi', 'Üreme Sistemi ve Embriyonik Gelişim',
  'Komünite ve Popülasyon Ekolojisi', 'Nükleik Asitler', 'Genetik Şifre ve Protein Sentezi',
  'Biyoteknoloji ve Gen Mühendisliği', 'Canlılık ve Enerji', 'Fotosentez ve Kemosentez', 'Hücresel Solunum',
  'Bitki Biyolojisi', 'Canlılar ve Çevre']);

select pg_temp.konu_ekle('AYT', 'Türk Dili ve Edebiyatı', array[
  'Anlam Bilgisi', 'Dil Bilgisi', 'Güzel Sanatlar ve Edebiyat', 'Metinlerin Sınıflandırılması',
  'Şiir Bilgisi (Nazım Birimi, Ölçü, Uyak)', 'Edebi Sanatlar', 'İslamiyet Öncesi Türk Edebiyatı',
  'Geçiş Dönemi Eserleri', 'Halk Edebiyatı', 'Divan Edebiyatı', 'Tanzimat Edebiyatı',
  'Servet-i Fünun Edebiyatı', 'Fecr-i Ati Edebiyatı', 'Milli Edebiyat', 'Cumhuriyet Dönemi Edebiyatı',
  'Edebi Akımlar', 'Dünya Edebiyatı', 'Roman, Hikâye ve Tiyatro', 'Öğretici Metinler']);

select pg_temp.konu_ekle('AYT', 'Tarih-1', array[
  'Tarih ve Zaman', 'İnsanlığın İlk Dönemleri', 'Orta Çağ''da Dünya', 'İlk ve Orta Çağlarda Türk Dünyası',
  'İslam Medeniyetinin Doğuşu', 'İlk Türk İslam Devletleri', 'Selçuklu Türkiyesi', 'Beylikten Devlete Osmanlı',
  'Dünya Gücü Osmanlı', 'Osmanlı Kültür ve Medeniyeti', 'Değişim Çağında Avrupa ve Osmanlı',
  'Uluslararası İlişkilerde Denge Stratejisi (1774-1914)', 'XX. Yüzyıl Başlarında Osmanlı', 'Milli Mücadele',
  'Atatürkçülük ve Türk İnkılabı']);

select pg_temp.konu_ekle('AYT', 'Coğrafya-1', array[
  'Ekosistemler', 'Nüfus Politikaları', 'Türkiye''de Nüfus ve Yerleşme', 'Ekonomik Faaliyetler ve Doğal Kaynaklar',
  'Türkiye Ekonomisi', 'Türkiye''de Tarım, Hayvancılık ve Ormancılık', 'Türkiye''de Madenler, Enerji ve Sanayi',
  'Ulaşım, Ticaret ve Turizm', 'Bölgeler ve Ülkeler', 'Küresel Ortam', 'Çevre ve Toplum']);

select pg_temp.konu_ekle('AYT', 'Tarih-2', array[
  'Osmanlı Kültür ve Medeniyeti', 'Osmanlı''da Toplum ve Ekonomi', 'XX. Yüzyıl Başlarında Dünya',
  'İki Savaş Arası Dönem', 'II. Dünya Savaşı', 'Soğuk Savaş Dönemi', 'Yumuşama Dönemi ve Sonrası',
  'Küreselleşen Dünya', 'Türk Dış Politikası (1923 - günümüz)', 'Türk Dünyası']);

select pg_temp.konu_ekle('AYT', 'Coğrafya-2', array[
  'Biyoçeşitlilik', 'Ekosistemlerin İşleyişi', 'Şehirlerin Fonksiyonları', 'Türkiye''nin İşlevsel Bölgeleri',
  'Kalkınma Projeleri', 'Hizmet Sektörü', 'Küresel ve Bölgesel Örgütler', 'Çevre Sorunları ve Politikaları',
  'Doğal Kaynakların Sürdürülebilir Kullanımı', 'Ülkeler ve Bölgeler']);

select pg_temp.konu_ekle('AYT', 'Felsefe Grubu', array[
  'Felsefe: Bilgi, Varlık ve Ahlak Felsefesi', 'Felsefe: Felsefe Tarihi',
  'Psikoloji: Psikolojinin Temel Süreçleri', 'Psikoloji: Öğrenme, Bellek, Düşünme', 'Psikoloji: Ruh Sağlığı',
  'Sosyoloji: Birey ve Toplum', 'Sosyoloji: Toplumsal Yapı', 'Sosyoloji: Toplumsal Değişme',
  'Sosyoloji: Toplum ve Kültür', 'Sosyoloji: Toplumsal Kurumlar',
  'Mantık: Mantığa Giriş', 'Mantık: Klasik Mantık', 'Mantık: Mantık ve Dil', 'Mantık: Sembolik Mantık']);

select pg_temp.konu_ekle('AYT', 'Din Kültürü ve Ahlak Bilgisi', array[
  'Dünya ve Ahiret', 'Kur''an''a Göre Hz. Muhammed', 'Kur''an''da Bazı Kavramlar', 'İnançla İlgili Meseleler',
  'Yahudilik ve Hristiyanlık', 'Hint ve Çin Dinleri', 'İslam Düşüncesinde Yorumlar', 'Anadolu''da İslam',
  'Güncel Dini Meseleler']);

select pg_temp.konu_ekle('YDT', 'Yabancı Dil', array[
  'Kelime Bilgisi', 'Dil Bilgisi', 'Cloze Test', 'Cümle Tamamlama', 'Çeviri (Yabancı Dil - Türkçe)',
  'Çeviri (Türkçe - Yabancı Dil)', 'Okuduğunu Anlama', 'Diyalog Tamamlama', 'Anlamca En Yakın Cümle',
  'Paragraf Tamamlama', 'Anlam Bütünlüğünü Bozan Cümle']);
