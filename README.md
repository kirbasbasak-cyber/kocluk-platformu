# Kişisel eğitim koçluğu platformu

Başak Kırbaş Eğitim Koçluğu için öğrenci takip platformu. Tek koç için kurulur; veritabanı
ileride birden fazla koçu destekleyecek şekilde tasarlandı (her kayıt `coach_id` ile koça bağlı,
erişim kuralı veritabanında).

**Teknoloji:** Next.js (arayüz) · Supabase (PostgreSQL veritabanı, giriş, dosya deposu) · Cloudflare Workers (yayın; `main` dalına her gönderim otomatik yayınlanır)

**Adres:** https://kocluk-platformu.kirbasbasak.workers.dev

## Durum

| Modül | Durum |
| --- | --- |
| Giriş | Hazır (e-posta + şifre; iki adımlı doğrulama sonraki teslimde) |
| Öğrenci kaydı, düzenleme, arşivleme | Hazır |
| Öğrenci profili · Genel Bakış (bilgiler, veli, KVKK onayları) | Hazır |
| Ana ekran (sayılar, KVKK uyarısı, öğrenci listesi) | Hazır |
| Haftalık program (görev ekleme, durum, gerçekleşen değerler, otomatik özet, önceki haftayı kopyalama) | Hazır |
| YKS 2027 konu listesi (302 konu, başlangıç listesi) | Hazır |
| Fotoğraf ve onay belgesi yükleme | Sırada |
| Günlük çalışma (kayıt, aylık takvim, ders bazında süre grafiği, ay özeti) | Hazır |
| Konu takibi (durumlar, tekrar planı, tekrar zamanı gelen ve tamamlanmamış konular, ders bazında tamamlanma) | Hazır |
| Deneme analizi (TYT/AYT/YDT, otomatik net, gelişim grafiği, ders bazında değişim, iki deneme karşılaştırma, hedef net) | Hazır |
| Görüşme notları (görüşme kayıtları, haftalık değerlendirme, tarayıcıda şifrelenen özel notlar) | Hazır |
| Hedefler (kısa/orta/uzun vade; net, puan, sıralama, haftalık soru, günlük süre, eksik konu; güncel değer verilerden kendiliğinden, ilerleme çubuğu ve grafik) | Hazır |
| Ödeme takibi (paket, taksit planı, tam/kısmi ödeme, gecikme) ve Finans ekranı (aylık tahsilat, beklenen ve gecikmiş ödemeler, biten paketler); ana ekranda geciken ödeme uyarısı | Hazır |
| Ayarlar: yedek indirme (bütün kayıtlar, JSON) ve öğrenci listesi (Excel/CSV); ana ekranda 7 günü geçen yedek uyarısı | Hazır |
| KPSS 2028: GY-GK (Lisans, Ön Lisans, Ortaöğretim) ve A Grubu Alan Bilgisi (9 test); dersler, soru sayıları, başlangıç konu listesi; deneme, konu, program ve hedef modülleri KPSS ile çalışır | Hazır |
| MEB-AGS 2027: AGS (80 soru, 6 test) ve ÖABT (17 branş, 50 soru); ÖSYM 2026 kılavuzu Tablo-1'e göre dersler ve konular | Hazır |
| Ana ekran akıllı uyarıları: geçen haftanın programı %70 altında, bu haftanın programı yok, haftalık değerlendirme yapılmamış, 14 gündür deneme yok, planlanan görüşme geçmiş, 7 gün içinde görüşme, tekrar zamanı gelen konular, hedef tarihi geçmiş, ödeme gecikmiş, KVKK onayı eksik; bugünkü ve bu haftaki görüşme sayıları | Hazır |
| LGS 2027: 90 soru (Türkçe, Matematik, Fen 20; İnkılap, Din, İngilizce 10), net = doğru − yanlış ÷ 3, 8. sınıf ünite listesi | Hazır |
| Takvim: aylık görünüm; planlı ve yapılan görüşmeler, denemeler, ödeme vadeleri, paket bitişleri, hedef tarihleri; koçun eklediği hatırlatmalar ve sınav tarihleri; 14 günlük ajanda; ana ekranda "Bugün" listesi | Hazır |
| Tek tıkla haftalık program önerisi: geçen haftadan kalanlar, tekrar zamanı gelen, eksik, çalışılan ve sıradaki konular; haftalık süre son haftalarda gerçekleşen çalışmadan, soru sayısı haftalık soru hedefinden hesaplanır; koç seçip düzenlemeden kaydedilmez | Hazır |
| Öğrenci girişi: koç davet bağlantısı oluşturur (24 saat, tek kullanımlık; WhatsApp ile gönderilir), öğrenci şifresini belirler. Öğrenci yalnızca kendi programını işaretler, çalışma ve deneme girer, hedeflerini görür; görüşmeler, özel notlar, ödemeler, veli/onay bilgileri ve koçun öğrenci notları veritabanı düzeyinde kapalıdır. KVKK: aydınlatma + veli açık rızası (18 yaş altı) veya öğrenci açık rızası (18+) kayıtlı değilse davet oluşturulmaz | Hazır |

Veritabanı şeması bütün MVP tablolarını şimdiden içerir: `supabase/migrations/`.

## Ücretsiz plan

Her şey ücretsiz planlarda çalışır (Supabase Free, Cloudflare Workers Free, GitHub Actions).
- **Yedek:** Supabase Free otomatik yedek almaz. Ayarlar › **Yedek indir** ile haftada bir yedek alınır.
- **Uyku modu:** Supabase Free, bir hafta kullanılmayan projeyi duraklatır. `.github/workflows/canli-tut.yml`
  her gün veritabanını yoklar. Proje yine de duraklarsa veriler silinmez; Supabase panelinden **Restore** ile ücretsiz açılır.

## Kurulum

1. Supabase'de proje açın (bölge: Central EU, Frankfurt). "Grant API access automatically" kutusunu boş bırakın; yetkiler `20261210000003_api_yetkileri.sql` dosyasıyla verilir.
2. Supabase › SQL Editor'da `supabase/migrations/` klasöründeki dosyaları ad sırasıyla çalıştırın.
3. Supabase › Authentication › Users › **Add user** ile koç hesabını oluşturun.
   Ardından Authentication › Sign In / Providers bölümünde **Allow new users to sign up** seçeneğini kapatın;
   böylece başka kimse hesap açamaz.
4. `.env.example` dosyasını `.env.local` olarak kopyalayın ve Supabase › Project Settings › API
   sayfasındaki adres ve `anon` anahtarıyla doldurun.
5. `npm install` ve `npm run dev` ile http://localhost:3000 adresinde açın.

## Güvenlik notları

- Erişim kuralları (RLS) her tabloda açıktır: bir koç yalnızca kendi kayıtlarını görür ve yalnızca kendi
  öğrencisine kayıt bağlayabilir.
- Öğrenciler silinemez, arşivlenir. Her değişiklik `audit_log` tablosuna yazılır.
- Deneme netleri veritabanında hesaplanır (oturumun yanlış/doğru kuralına göre); soru sayısı aşılamaz.
- Özel notlar tarayıcıda şifrelenir (PBKDF2-SHA256, 600.000 tekrar + AES-GCM, `src/lib/sifre.ts`). Not şifresi ve anahtar sunucuya gönderilmez; şifre unutulursa notlar açılamaz.
