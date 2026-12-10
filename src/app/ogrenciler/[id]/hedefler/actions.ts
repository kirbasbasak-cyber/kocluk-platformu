"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { gecerliTarih } from "@/lib/hafta";
import { bugunTR } from "@/lib/bugun";
import { METRIKLER, VADELER, hedefSerisi, type Metrik } from "@/lib/hedef";
import { hedefVerisiYukle } from "@/lib/hedefVeri";

export type IslemSonucu = { hata?: string; tamam?: string };

const yollar = (id: string) => {
  revalidatePath(`/ogrenciler/${id}/hedefler`);
  revalidatePath(`/ogrenciler/${id}/denemeler`);
};

function deger(v: FormDataEntryValue | null, ad: string): number | null {
  const s = String(v ?? "").trim().replace(",", ".");
  if (s === "") return null;
  const n = Number(s);
  if (!Number.isFinite(n) || n < 0 || n > 10_000_000) throw new Error(`${ad} 0 veya pozitif bir sayı olmalı.`);
  return Math.round(n * 100) / 100;
}

function ortakAlanlar(f: FormData) {
  const title = String(f.get("title") ?? "").trim();
  const term = String(f.get("term") ?? "");
  const due_on = String(f.get("due_on") ?? "") || null;
  if (!title) throw new Error("Hedefi bir cümleyle yazın.");
  if (title.length > 160) throw new Error("Hedef en fazla 160 karakter olabilir.");
  if (!(term in VADELER)) throw new Error("Vadeyi seçin.");
  if (due_on && !gecerliTarih(due_on)) throw new Error("Hedef tarihi geçersiz.");
  const target_value = deger(f.get("target_value"), "Hedef değer");
  if (target_value == null) throw new Error("Hedef değeri girin.");
  return { title, term, due_on, target_value };
}

export async function hedefEkle(ogrenciId: string, _: IslemSonucu, f: FormData): Promise<IslemSonucu> {
  const metric = String(f.get("metric") ?? "") as Metrik;
  if (!(metric in METRIKLER)) return { hata: "Hedef türünü seçin." };
  const section_id = String(f.get("section_id") ?? "") || null;
  const subject_id = metric === "net" ? String(f.get("subject_id") ?? "") || null : null;
  let alanlar, start;
  try {
    alanlar = ortakAlanlar(f);
    start = deger(f.get("start_value"), "Başlangıç değeri");
  } catch (e) {
    return { hata: (e as Error).message };
  }
  if (metric === "net" && !section_id) return { hata: "Net hedefi için oturum seçin." };

  const supabase = await createClient();
  const { data: ogr } = await supabase.from("students").select("exam_track_id").eq("id", ogrenciId).maybeSingle();
  if (!ogr) return { hata: "Öğrenci bulunamadı." };
  const kullanilanOturum = ["net", "puan", "siralama"].includes(metric) ? section_id : null;
  if (kullanilanOturum) {
    const { data: s } = await supabase.from("sections").select("id").eq("id", kullanilanOturum).eq("exam_track_id", ogr.exam_track_id).maybeSingle();
    if (!s) return { hata: "Oturum bu öğrencinin sınavına ait değil." };
  }
  if (subject_id) {
    const { data: d } = await supabase.from("subjects").select("id").eq("id", subject_id).eq("section_id", section_id!).maybeSingle();
    if (!d) return { hata: "Ders bu oturuma ait değil." };
  }

  // Başlangıç değeri boşsa verilerden bugünkü değer alınır.
  if (start == null) {
    const veri = await hedefVerisiYukle(supabase, ogrenciId, bugunTR());
    const { guncel } = hedefSerisi({ metric, section_id: kullanilanOturum, subject_id }, veri);
    if (guncel == null) return { hata: "Henüz veri olmadığı için başlangıç değerini elle girin." };
    start = Math.round(guncel * 100) / 100;
  }

  const { error } = await supabase.from("goals").insert({
    student_id: ogrenciId, metric, section_id: kullanilanOturum, subject_id, start_value: start, ...alanlar,
  });
  if (error) return { hata: "Hedef kaydedilemedi." };
  yollar(ogrenciId);
  return { tamam: "Hedef eklendi." };
}

export async function hedefGuncelle(ogrenciId: string, hedefId: string, _: IslemSonucu, f: FormData): Promise<IslemSonucu> {
  let alanlar, start;
  try {
    alanlar = ortakAlanlar(f);
    start = deger(f.get("start_value"), "Başlangıç değeri");
  } catch (e) {
    return { hata: (e as Error).message };
  }
  if (start == null) return { hata: "Başlangıç değerini girin." };
  const supabase = await createClient();
  const { error } = await supabase.from("goals").update({ ...alanlar, start_value: start }).eq("id", hedefId).eq("student_id", ogrenciId);
  if (error) return { hata: "Hedef güncellenemedi." };
  yollar(ogrenciId);
  return { tamam: "Kaydedildi." };
}

export async function hedefDurumu(ogrenciId: string, hedefId: string, tamam: boolean): Promise<IslemSonucu> {
  const supabase = await createClient();
  const { error } = await supabase.from("goals").update({ achieved_at: tamam ? new Date().toISOString() : null })
    .eq("id", hedefId).eq("student_id", ogrenciId);
  if (error) return { hata: "Hedef güncellenemedi." };
  yollar(ogrenciId);
  return {};
}

export async function hedefSil(ogrenciId: string, hedefId: string): Promise<IslemSonucu> {
  const supabase = await createClient();
  const { error } = await supabase.from("goals").delete().eq("id", hedefId).eq("student_id", ogrenciId);
  if (error) return { hata: "Hedef silinemedi." };
  yollar(ogrenciId);
  return {};
}
