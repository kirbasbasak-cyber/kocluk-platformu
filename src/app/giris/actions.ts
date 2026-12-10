"use server";

import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export type GirisDurumu = { hata?: string };

export async function girisYap(_: GirisDurumu, form: FormData): Promise<GirisDurumu> {
  const email = String(form.get("email") ?? "").trim();
  const password = String(form.get("password") ?? "");
  if (!email || !password) return { hata: "E-posta ve şifre gerekli." };

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) return { hata: "E-posta veya şifre hatalı." };
  redirect("/");
}

export async function cikisYap() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/giris");
}
