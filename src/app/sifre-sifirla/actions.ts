"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { OGRENCI_ANA, OGRENCI_ROLU } from "@/lib/ogrenciGirisi";

export type EpostaDurumu = { hata?: string; tamam?: boolean };
export type SifreDurumu = { hata?: string };

async function siteAdresi() {
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host");
  const proto = h.get("x-forwarded-proto") ?? (host?.startsWith("localhost") ? "http" : "https");
  return `${proto}://${host}`;
}

/** Şifre sıfırlama e-postası ister. Enumeration'ı önlemek için her durumda "gönderildi" döner. */
export async function sifirlamaEpostasiGonder(_: EpostaDurumu, f: FormData): Promise<EpostaDurumu> {
  const email = String(f.get("email") ?? "").trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return { hata: "Geçerli bir e-posta adresi girin." };
  const supabase = await createClient();
  const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo: `${await siteAdresi()}/sifre-sifirla/dogrula` });
  if (error && /rate|limit|too many|saniye|second/i.test(error.message)) {
    return { hata: "Çok fazla deneme oldu. Birkaç dakika sonra tekrar deneyin." };
  }
  return { tamam: true };
}

/** Doğrulama sonrası (oturum açık) yeni şifreyi kaydeder ve role göre yönlendirir. */
export async function yeniSifreyiKaydet(_: SifreDurumu, f: FormData): Promise<SifreDurumu> {
  const sifre = String(f.get("password") ?? "");
  const tekrar = String(f.get("password2") ?? "");
  if (sifre.length < 10) return { hata: "Şifre en az 10 karakter olmalı." };
  if (sifre !== tekrar) return { hata: "Şifreler aynı değil." };
  const supabase = await createClient();
  const { data: { user: mevcut } } = await supabase.auth.getUser();
  if (!mevcut) return { hata: "Oturum bulunamadı. Bağlantının süresi dolmuş olabilir; yeniden şifre sıfırlama isteyin." };
  const { data: { user }, error } = await supabase.auth.updateUser({ password: sifre });
  if (error) return { hata: /weak|short|pwned/i.test(error.message) ? "Şifre çok zayıf; daha uzun bir şifre seçin." : "Şifre kaydedilemedi. Yeniden şifre sıfırlama isteyin." };
  redirect(user?.app_metadata?.role === OGRENCI_ROLU ? OGRENCI_ANA : "/");
}
