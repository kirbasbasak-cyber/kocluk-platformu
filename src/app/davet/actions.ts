"use server";

import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { OGRENCI_ANA } from "@/lib/ogrenciGirisi";

export type DavetDurumu = { hata?: string };

/**
 * Davet bağlantısı yalnızca burada, öğrenci şifresini gönderdiğinde kullanılır.
 * Bağlantıyı açmak (ör. WhatsApp önizlemesi) tek kullanımlık kodu harcamaz.
 */
export async function davetiTamamla(_: DavetDurumu, f: FormData): Promise<DavetDurumu> {
  const t = String(f.get("t") ?? "");
  const sifre = String(f.get("password") ?? "");
  const tekrar = String(f.get("password2") ?? "");
  if (!t) return { hata: "Bağlantı eksik. Koçundan gelen bağlantıyı tam olarak aç." };
  if (sifre.length < 10) return { hata: "Şifre en az 10 karakter olmalı." };
  if (sifre !== tekrar) return { hata: "Şifreler aynı değil." };

  const supabase = await createClient();
  await supabase.auth.signOut({ scope: "local" });
  const { error } = await supabase.auth.verifyOtp({ type: "recovery", token_hash: t });
  if (error) return { hata: "Bu bağlantı geçersiz veya süresi dolmuş. Koçundan yeni bir bağlantı iste." };
  const { error: sifreHata } = await supabase.auth.updateUser({ password: sifre, data: { sifre_belirlendi: true } });
  if (sifreHata) {
    return { hata: /weak|short|pwned/i.test(sifreHata.message) ? "Şifre çok zayıf; daha uzun ve tahmin edilmesi zor bir şifre seç." : "Şifre kaydedilemedi. Koçundan yeni bir bağlantı iste." };
  }
  redirect(OGRENCI_ANA);
}
