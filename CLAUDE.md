# Proje notları (Claude için)

- Kullanıcı yazılımcı değil; açıklamalar Türkçe, sade ve kısa olmalı.
- Arayüz dili Türkçe. Kod içi adlar Türkçe veya İngilizce olabilir; veritabanı sütunları İngilizce.
- Çalışmayan bir özelliği çalışıyormuş gibi gösterme: hazır olmayan menü ve sekmeler "yakında" olarak, tıklanamaz kalır.
- Şema değişikliği yalnızca yeni bir dosyayla yapılır: `supabase/migrations/<tarih>_<ad>.sql`. Eski migration dosyaları değiştirilmez.
- Her yeni tabloda `coach_id` ve RLS kuralı olmalı; öğrenciye bağlı tablolarda `(student_id, coach_id)` bileşik yabancı anahtarı kullanılır.
- Tasarım: lacivert #13294B, beyaz, açık gri #F3F5F8; ortak sınıflar `src/app/globals.css` içinde (`kart`, `btn`, `btn-ana`, `alan`, `girdi`, `etiket`).
- Kontrol: `npx tsc --noEmit`, `npm run lint`, `npm run build`.
- Öğrenci hesabı: `app_metadata.role = "ogrenci"`, `students.user_id` ile bağlı. Öğrenci erişimi yalnızca `ogrenci_kimligi()` kullanan "öğrenci:" RLS kurallarıyla; öğrenci `students` tablosunu okuyamaz, profili `ogrenci_profilim()` verir. Öğrenci paneli `/ben` altında; middleware rolü ayırır.
- `SUPABASE_SECRET_KEY` yalnızca `src/lib/supabase/admin.ts` içinde (server-only) ve yalnızca öğrenci hesabı açma/kapatma için kullanılır; Cloudflare'de gizli değişkendir. Yöneticinin tablo yetkisi yalnızca `students(id, user_id)`.
