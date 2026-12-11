"use server";

import { headers } from "next/headers";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { yoneticiBaglantisi } from "@/lib/supabase/admin";
import { OGRENCI_ROLU, davetOnayEksigi } from "@/lib/ogrenciGirisi";
import { bugunTR } from "@/lib/bugun";

export type DavetSonucu = { hata?: string; baglanti?: string; tamam?: string };

/** Öğrencinin giriş yapan koça ait olduğunu koçun kendi oturumuyla (RLS) doğrular. */
async function kendiOgrencim(ogrenciId: string) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user || user.app_metadata?.role === OGRENCI_ROLU) return { hata: "Bu işlemi yalnızca koç yapabilir." } as const;
  const { data: o } = await supabase.from("students")
    .select("id, full_name, email, user_id, archived_at, consents!consents_student_id_fkey(kind)")
    .eq("id", ogrenciId).maybeSingle();
  if (!o) return { hata: "Öğrenci bulunamadı." } as const;
  return { supabase, o: o as unknown as { id: string; full_name: string; email: string | null; user_id: string | null; archived_at: string | null; consents: { kind: string }[] } };
}

async function siteAdresi() {
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host");
  const proto = h.get("x-forwarded-proto") ?? (host?.startsWith("localhost") ? "http" : "https");
  return `${proto}://${host}`;
}

/**
 * Öğrenciye giriş açar (hesap yoksa oluşturur) ve 24 saat geçerli, tek kullanımlık bir
 * şifre belirleme bağlantısı üretir. E-posta gönderilmez; koç bağlantıyı kendisi iletir.
 */
export async function davetBaglantisiOlustur(ogrenciId: string, ogrenciRizasi: boolean): Promise<DavetSonucu> {
  const k = await kendiOgrencim(ogrenciId);
  if ("hata" in k) return { hata: k.hata };
  const { supabase, o } = k;
  if (o.archived_at) return { hata: "Öğrenci arşivde; önce arşivden çıkarın." };
  const email = o.email?.trim().toLowerCase();
  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return { hata: "Önce öğrencinin e-posta adresini kaydedin (Düzenle)." };

  const onaylar = o.consents.map((c) => c.kind);
  if (ogrenciRizasi && !onaylar.includes("ogrenci_acik_riza")) {
    const { error } = await supabase.from("consents").insert({
      student_id: o.id, kind: "ogrenci_acik_riza", given_at: bugunTR(), given_by: o.full_name,
    });
    if (error) return { hata: "Öğrencinin açık rızası kaydedilemedi." };
    onaylar.push("ogrenci_acik_riza");
  }
  const eksik = davetOnayEksigi(onaylar);
  if (eksik) return { hata: `${eksik} KVKK gereği davet oluşturulamaz.` };

  let admin;
  try {
    admin = yoneticiBaglantisi();
  } catch (e) {
    return { hata: (e as Error).message };
  }

  let hesapEposta = email;
  if (!o.user_id) {
    const { data, error } = await admin.auth.admin.createUser({
      email, email_confirm: true,
      app_metadata: { role: OGRENCI_ROLU },
      user_metadata: { full_name: o.full_name },
    });
    if (error || !data.user) {
      return { hata: /already|registered|exists/i.test(error?.message ?? "")
        ? "Bu e-posta başka bir hesapta kullanılıyor. Öğrenci için farklı bir e-posta girin."
        : "Öğrenci hesabı oluşturulamadı." };
    }
    const { error: bagHata } = await admin.from("students").update({ user_id: data.user.id }).eq("id", o.id);
    if (bagHata) {
      await admin.auth.admin.deleteUser(data.user.id);
      return { hata: "Öğrenci hesabı bağlanamadı." };
    }
  } else {
    const { data } = await admin.auth.admin.getUserById(o.user_id);
    if (!data.user || data.user.app_metadata?.role !== OGRENCI_ROLU) return { hata: "Öğrenci hesabı bulunamadı." };
    hesapEposta = data.user.email ?? email;
  }

  const { data: link, error: linkHata } = await admin.auth.admin.generateLink({ type: "recovery", email: hesapEposta });
  if (linkHata || !link.properties?.hashed_token) return { hata: "Davet bağlantısı oluşturulamadı." };
  revalidatePath(`/ogrenciler/${o.id}`);
  return { baglanti: `${await siteAdresi()}/davet?t=${encodeURIComponent(link.properties.hashed_token)}` };
}

/** Öğrencinin girişini kapatır: hesap silinir, öğrencinin kayıtları koçta kalır. */
export async function ogrenciGirisiniKapat(ogrenciId: string): Promise<DavetSonucu> {
  const k = await kendiOgrencim(ogrenciId);
  if ("hata" in k) return { hata: k.hata };
  if (!k.o.user_id) return { tamam: "Giriş zaten kapalı." };
  let admin;
  try {
    admin = yoneticiBaglantisi();
  } catch (e) {
    return { hata: (e as Error).message };
  }
  const { data } = await admin.auth.admin.getUserById(k.o.user_id);
  if (data.user && data.user.app_metadata?.role !== OGRENCI_ROLU) return { hata: "Bu hesap bir öğrenci hesabı değil." };
  if (data.user) {
    const { error } = await admin.auth.admin.deleteUser(k.o.user_id);
    if (error) return { hata: "Giriş kapatılamadı." };
  }
  await k.supabase.from("students").update({ user_id: null }).eq("id", k.o.id);
  revalidatePath(`/ogrenciler/${k.o.id}`);
  return { tamam: "Öğrencinin girişi kapatıldı." };
}
