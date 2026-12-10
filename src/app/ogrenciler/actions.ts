"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { ALANLAR, SINAV_ALANLARI, type Alan } from "@/lib/tanimlar";

export type FormDurumu = { hata?: string };

const metin = (f: FormData, k: string) => {
  const v = String(f.get(k) ?? "").trim();
  return v === "" ? null : v;
};
const tamSayi = (f: FormData, k: string) => {
  const v = metin(f, k);
  if (v == null) return null;
  const n = Number(v.replace(/\./g, "").replace(",", "."));
  return Number.isFinite(n) ? n : NaN;
};

/** Yeni öğrenci kaydı veya mevcut öğrencinin güncellenmesi. */
export async function ogrenciKaydet(_: FormDurumu, f: FormData): Promise<FormDurumu> {
  const id = metin(f, "id");
  const full_name = metin(f, "full_name");
  const exam_track_id = metin(f, "exam_track_id");
  const field = metin(f, "field");
  const target_rank = tamSayi(f, "target_rank");
  const target_score = tamSayi(f, "target_score");

  if (!full_name) return { hata: "Ad soyad gerekli." };
  if (!exam_track_id) return { hata: "Sınav türü seçin." };
  if (field && !(field in ALANLAR)) return { hata: "Geçersiz alan." };
  if (Number.isNaN(target_rank) || (target_rank != null && (target_rank <= 0 || !Number.isInteger(target_rank))))
    return { hata: "Hedef sıralama pozitif bir tam sayı olmalı." };
  if (Number.isNaN(target_score)) return { hata: "Hedef puan sayı olmalı." };

  const supabase = await createClient();
  const { data: sinav } = await supabase.from("exam_tracks").select("code").eq("id", exam_track_id).single();
  const alanlar = SINAV_ALANLARI[sinav?.code ?? ""];
  if (alanlar && (!field || !alanlar.secenekler.includes(field as Alan)))
    return { hata: `${sinav?.code} öğrencisi için ${alanlar.etiket.toLocaleLowerCase("tr")} seçin (${alanlar.secenekler.map((k) => ALANLAR[k]).join(", ")}).` };

  const kayit = {
    full_name,
    phone: metin(f, "phone"),
    email: metin(f, "email"),
    grade: metin(f, "grade"),
    exam_track_id,
    field: alanlar ? field : null,
    target_program: metin(f, "target_program"),
    target_university: metin(f, "target_university"),
    target_score,
    target_rank,
    start_date: metin(f, "start_date") ?? undefined,
    meeting_frequency: metin(f, "meeting_frequency"),
    notes: metin(f, "notes"),
  };

  let ogrenciId = id;
  if (id) {
    const { error } = await supabase.from("students").update(kayit).eq("id", id);
    if (error) return { hata: "Kaydedilemedi: " + error.message };
  } else {
    const { data, error } = await supabase.from("students").insert(kayit).select("id").single();
    if (error || !data) return { hata: "Kaydedilemedi: " + (error?.message ?? "bilinmeyen hata") };
    ogrenciId = data.id;
  }

  // Veli bilgisi: varsa güncellenir, yoksa ad girildiyse eklenir.
  const veliAd = metin(f, "guardian_name");
  const veli = { full_name: veliAd ?? "", relation: metin(f, "guardian_relation"), phone: metin(f, "guardian_phone"), email: metin(f, "guardian_email") };
  const { data: mevcutVeli } = await supabase.from("guardians").select("id").eq("student_id", ogrenciId!).limit(1).maybeSingle();
  if (mevcutVeli && veliAd) await supabase.from("guardians").update(veli).eq("id", mevcutVeli.id);
  else if (!mevcutVeli && veliAd) await supabase.from("guardians").insert({ ...veli, student_id: ogrenciId });

  // KVKK onayları: işaretlenen ve daha önce kaydedilmemiş olanlar eklenir.
  const onayTarihi = metin(f, "consent_date");
  const onaylayan = metin(f, "consent_by");
  const istenen = (["aydinlatma", "veli_acik_riza"] as const).filter((k) => f.get("consent_" + k) === "on");
  if (istenen.length) {
    if (!onayTarihi || !onaylayan) return { hata: "Onay için tarih ve onaylayan kişinin adını girin." };
    const { data: varOlan } = await supabase.from("consents").select("kind").eq("student_id", ogrenciId!);
    const eksik = istenen.filter((k) => !varOlan?.some((v) => v.kind === k));
    if (eksik.length) {
      const { error } = await supabase.from("consents").insert(eksik.map((kind) => ({ student_id: ogrenciId, kind, given_at: onayTarihi, given_by: onaylayan })));
      if (error) return { hata: "Onay kaydedilemedi: " + error.message };
    }
  }

  revalidatePath("/", "layout");
  redirect(`/ogrenciler/${ogrenciId}`);
}

export async function arsivDurumu(id: string, arsivle: boolean) {
  const supabase = await createClient();
  await supabase.from("students").update({ archived_at: arsivle ? new Date().toISOString() : null }).eq("id", id);
  revalidatePath("/", "layout");
}
