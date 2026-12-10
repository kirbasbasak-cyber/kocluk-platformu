import { createClient } from "@/lib/supabase/server";
import YedekDugmesi from "@/components/YedekDugmesi";

export const dynamic = "force-dynamic";

function sureYaz(iso: string | null) {
  if (!iso) return "Henüz yedek alınmadı.";
  const t = new Date(iso);
  const gun = Math.floor((Date.now() - t.getTime()) / 86_400_000);
  const metin = t.toLocaleString("tr-TR", { timeZone: "Europe/Istanbul", dateStyle: "long", timeStyle: "short" });
  return gun < 1 ? `${metin} (bugün)` : `${metin} (${gun} gün önce)`;
}

export default async function Ayarlar() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  const { data: koc, error } = await supabase.from("coaches").select("full_name, last_backup_at").eq("id", user!.id).single();
  if (error) throw new Error(error.message);
  const gun = koc.last_backup_at ? (Date.now() - new Date(koc.last_backup_at).getTime()) / 86_400_000 : Infinity;

  return (
    <>
      <h1 className="m-0 text-[28px] font-bold tracking-tight">Ayarlar</h1>

      <section className="kart" aria-labelledby="yedek-baslik">
        <h2 id="yedek-baslik" className="m-0 text-lg font-semibold">Yedekleme</h2>
        <p className="m-0 text-sm">
          Ücretsiz planda otomatik yedek yok. <b>Haftada bir</b> yedek indirip dosyayı Google Drive, e-posta
          veya bilgisayarınız gibi güvenli bir yere kaydedin.
        </p>
        <p className={`m-0 text-sm ${gun > 7 ? "text-dikkat font-semibold" : "text-soluk"}`}>
          Son yedek: {sureYaz(koc.last_backup_at)}
        </p>
        <div className="flex flex-wrap gap-2">
          <YedekDugmesi />
          <a href="/ayarlar/ogrenci-listesi" download className="btn no-underline">Öğrenci listesi (Excel)</a>
        </div>
        <ul className="m-0 pl-5 text-sm text-soluk flex flex-col gap-1">
          <li><b>Yedek dosyası</b> bütün kayıtlarınızı içerir: öğrenciler, programlar, çalışmalar, denemeler, konular, görüşmeler, hedefler ve ödemeler.</li>
          <li>Özel notlar dosyada da şifreli kalır; açmak için not şifreniz gerekir.</li>
          <li>Dosyada öğrencilerin kişisel bilgileri var. Başkalarıyla paylaşmayın.</li>
          <li>Yedeği geri yükleme düğmesi henüz yok. Gerekirse dosyadan geri yükleme yapılabilir; bunun için yardım isteyin.</li>
        </ul>
      </section>

      <section className="kart" aria-labelledby="hesap-baslik">
        <h2 id="hesap-baslik" className="m-0 text-lg font-semibold">Hesap</h2>
        <p className="m-0 text-sm">{koc.full_name}<br /><span className="text-soluk">{user!.email}</span></p>
      </section>
    </>
  );
}
