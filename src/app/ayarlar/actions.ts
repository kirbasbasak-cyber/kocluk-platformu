"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { yedegiCoz, yedegiGeriYukle } from "@/lib/geriYukle";

export type GeriYukleDurum = { tamam?: string; hata?: string };

/** Yüklenen yedek dosyasını doğrular ve mevcut koç hesabına geri yükler. */
export async function yedegiYukle(_onceki: GeriYukleDurum, form: FormData): Promise<GeriYukleDurum> {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { hata: "Önce giriş yapmanız gerekiyor." };

  const dosya = form.get("dosya");
  if (!(dosya instanceof File) || dosya.size === 0) return { hata: "Bir yedek dosyası seçin." };
  if (dosya.size > 20 * 1024 * 1024) return { hata: "Dosya çok büyük (20 MB üstü). Yardım isteyin." };

  const { yedek, hata } = yedegiCoz(await dosya.text());
  if (hata || !yedek) return { hata: hata ?? "Dosya okunamadı." };

  // Başka bir koçun yedeği kendi hesabına geri yüklenemez.
  if (yedek.koc?.id && yedek.koc.id !== user.id) {
    return { hata: "Bu yedek başka bir hesaba ait. Yalnızca kendi yedeğinizi geri yükleyebilirsiniz." };
  }

  const sonuc = await yedegiGeriYukle(supabase, user.id, yedek);
  if (sonuc.hata) {
    return {
      hata: `Geri yükleme "${sonuc.kalanTablo}" bölümünde durdu. ${sonuc.toplam} kayıt yüklenmişti. `
        + "Lütfen tekrar deneyin; sorun sürerse yardım isteyin.",
    };
  }

  revalidatePath("/", "layout");
  const gun = yedek.olusturulma
    ? new Date(yedek.olusturulma).toLocaleDateString("tr-TR", { timeZone: "Europe/Istanbul", dateStyle: "long" })
    : "";
  return {
    tamam: `${sonuc.toplam} kayıt geri yüklendi${gun ? ` (${gun} tarihli yedek)` : ""}. `
      + "Özel notları açmak için not şifreniz gerekir.",
  };
}
