"use server";

import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { OGRENCI_ANA } from "@/lib/ogrenciGirisi";

export type SifreDurumu = { hata?: string };

export async function sifreBelirle(_: SifreDurumu, f: FormData): Promise<SifreDurumu> {
  const sifre = String(f.get("password") ?? "");
  const tekrar = String(f.get("password2") ?? "");
  if (sifre.length < 10) return { hata: "Şifre en az 10 karakter olmalı." };
  if (sifre !== tekrar) return { hata: "Şifreler aynı değil." };
  const supabase = await createClient();
  const { error } = await supabase.auth.updateUser({ password: sifre, data: { sifre_belirlendi: true } });
  if (error) return { hata: /same|different/i.test(error.message) ? "Yeni şifre eskisinden farklı olmalı." : /weak|short/i.test(error.message) ? "Şifre çok zayıf; daha uzun bir şifre seçin." : "Şifre kaydedilemedi. Bağlantının süresi dolmuş olabilir; koçunuzdan yeni bağlantı isteyin." };
  redirect(OGRENCI_ANA);
}
