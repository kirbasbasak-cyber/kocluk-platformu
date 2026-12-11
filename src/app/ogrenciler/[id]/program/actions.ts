"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { gecerliTarih, gunEkle, pazartesi } from "@/lib/hafta";
import { DURUMLAR, type GorevDurumu } from "@/lib/program";
import { ogrenciDersleri } from "@/lib/dersler";
import type { Ogrenci } from "@/lib/tanimlar";

export type IslemSonucu = { hata?: string; tamam?: string };

const yenile = (ogrenciId: string) => {
  revalidatePath(`/ogrenciler/${ogrenciId}/program`);
  revalidatePath("/ben", "layout");
};

function sayiAl(f: FormData, k: string, ad: string): number {
  const v = String(f.get(k) ?? "").trim();
  if (v === "") return 0;
  const n = Number(v);
  if (!Number.isInteger(n) || n < 0 || n > 10000) throw new Error(`${ad} 0 veya pozitif bir tam sayı olmalı.`);
  return n;
}

/** Haftanın planını getirir; yoksa oluşturur. */
async function planId(supabase: Awaited<ReturnType<typeof createClient>>, ogrenciId: string, hafta: string) {
  const { data: var_ } = await supabase.from("weekly_plans").select("id").eq("student_id", ogrenciId).eq("week_start", hafta).maybeSingle();
  if (var_) return var_.id as string;
  const { data, error } = await supabase.from("weekly_plans").insert({ student_id: ogrenciId, week_start: hafta }).select("id").single();
  if (error) throw new Error("Hafta planı oluşturulamadı.");
  return data.id as string;
}

export async function gorevEkle(ogrenciId: string, hafta: string, _: IslemSonucu, f: FormData): Promise<IslemSonucu> {
  if (!gecerliTarih(hafta) || pazartesi(hafta) !== hafta) return { hata: "Geçersiz hafta." };
  const gun = Number(f.get("day_index"));
  const description = String(f.get("description") ?? "").trim();
  const subject_id = String(f.get("subject_id") ?? "") || null;
  const topic_id = String(f.get("topic_id") ?? "") || null;
  if (!Number.isInteger(gun) || gun < 0 || gun > 6) return { hata: "Gün seçin." };
  if (!subject_id) return { hata: "Ders seçin." };
  if (!description) return { hata: "Yapılacak çalışmayı yazın." };
  if (description.length > 200) return { hata: "Yapılacak çalışma en fazla 200 karakter olabilir." };

  let target_questions: number, target_minutes: number;
  try {
    target_questions = sayiAl(f, "target_questions", "Soru hedefi");
    target_minutes = sayiAl(f, "target_minutes", "Süre");
  } catch (e) {
    return { hata: (e as Error).message };
  }
  if (!target_minutes && !target_questions) return { hata: "Süre veya soru hedefinden en az birini girin." };

  const supabase = await createClient();
  try {
    const plan_id = await planId(supabase, ogrenciId, hafta);
    const { count } = await supabase.from("plan_tasks").select("id", { count: "exact", head: true }).eq("plan_id", plan_id).eq("day_index", gun);
    const { error } = await supabase.from("plan_tasks").insert({
      plan_id, day_index: gun, subject_id, topic_id, description,
      target_questions, target_minutes, is_review: f.get("is_review") === "on", sort: count ?? 0,
    });
    if (error) return { hata: "Görev kaydedilemedi." };
  } catch (e) {
    return { hata: (e as Error).message };
  }
  yenile(ogrenciId);
  return { tamam: "Görev eklendi." };
}

/** Görevin içeriğini (gün, ders, konu, çalışma, hedefler) günceller; durum ve gerçekleşen değerlere dokunmaz. */
export async function gorevIcerikGuncelle(ogrenciId: string, gorevId: string, _: IslemSonucu, f: FormData): Promise<IslemSonucu> {
  const gun = Number(f.get("day_index"));
  const description = String(f.get("description") ?? "").trim();
  const subject_id = String(f.get("subject_id") ?? "") || null;
  const topic_id = String(f.get("topic_id") ?? "") || null;
  if (!Number.isInteger(gun) || gun < 0 || gun > 6) return { hata: "Gün seçin." };
  if (!subject_id) return { hata: "Ders seçin." };
  if (!description) return { hata: "Yapılacak çalışmayı yazın." };
  if (description.length > 200) return { hata: "Yapılacak çalışma en fazla 200 karakter olabilir." };

  let target_questions: number, target_minutes: number;
  try {
    target_questions = sayiAl(f, "target_questions", "Soru hedefi");
    target_minutes = sayiAl(f, "target_minutes", "Süre");
  } catch (e) {
    return { hata: (e as Error).message };
  }
  if (!target_minutes && !target_questions) return { hata: "Süre veya soru hedefinden en az birini girin." };

  const supabase = await createClient();
  const { data: degisen, error } = await supabase.from("plan_tasks").update({
    day_index: gun, subject_id, topic_id, description, target_questions, target_minutes, is_review: f.get("is_review") === "on",
  }).eq("id", gorevId).select("id");
  if (error) return { hata: "Görev güncellenemedi." };
  if (!degisen?.length) return { hata: "Bu görevi düzenleyemezsiniz." };
  yenile(ogrenciId);
  return { tamam: "Görev güncellendi." };
}

export async function gorevGuncelle(
  ogrenciId: string,
  gorevId: string,
  deger: { status: GorevDurumu; actual_minutes: number | null; actual_questions: number | null },
): Promise<IslemSonucu> {
  if (!(deger.status in DURUMLAR)) return { hata: "Geçersiz durum." };
  for (const n of [deger.actual_minutes, deger.actual_questions])
    if (n != null && (!Number.isInteger(n) || n < 0 || n > 10000)) return { hata: "Gerçekleşen değerler 0 veya pozitif tam sayı olmalı." };
  // Planlandı veya yapılmadı durumunda gerçekleşen değer tutulmaz.
  const sifirla = deger.status === "planlandi" || deger.status === "yapilmadi";
  const supabase = await createClient();
  const { error } = await supabase.from("plan_tasks").update({
    status: deger.status,
    actual_minutes: sifirla ? null : deger.actual_minutes,
    actual_questions: sifirla ? null : deger.actual_questions,
  }).eq("id", gorevId);
  if (error) return { hata: "Görev güncellenemedi." };
  yenile(ogrenciId);
  return {};
}

export async function gorevSil(ogrenciId: string, gorevId: string): Promise<IslemSonucu> {
  const supabase = await createClient();
  const { error } = await supabase.from("plan_tasks").delete().eq("id", gorevId);
  if (error) return { hata: "Görev silinemedi." };
  yenile(ogrenciId);
  return {};
}

/** Önceki haftanın görevlerini bu haftaya "planlandı" olarak kopyalar. */
export async function oncekiHaftayiKopyala(ogrenciId: string, hafta: string): Promise<IslemSonucu> {
  if (!gecerliTarih(hafta) || pazartesi(hafta) !== hafta) return { hata: "Geçersiz hafta." };
  const supabase = await createClient();
  const { data: onceki } = await supabase.from("weekly_plans").select("id").eq("student_id", ogrenciId).eq("week_start", gunEkle(hafta, -7)).maybeSingle();
  if (!onceki) return { hata: "Önceki haftanın programı yok." };
  const { data: gorevler } = await supabase.from("plan_tasks")
    .select("day_index, subject_id, topic_id, description, target_questions, target_minutes, is_review, sort")
    .eq("plan_id", onceki.id);
  if (!gorevler?.length) return { hata: "Önceki haftanın programı boş." };
  try {
    const plan_id = await planId(supabase, ogrenciId, hafta);
    const { count } = await supabase.from("plan_tasks").select("id", { count: "exact", head: true }).eq("plan_id", plan_id);
    if (count) return { hata: "Bu haftada zaten görev var; kopyalama yalnızca boş haftaya yapılır." };
    const { error } = await supabase.from("plan_tasks").insert(gorevler.map((g) => ({ ...g, plan_id })));
    if (error) return { hata: "Görevler kopyalanamadı." };
  } catch (e) {
    return { hata: (e as Error).message };
  }
  yenile(ogrenciId);
  return { tamam: `${gorevler.length} görev kopyalandı.` };
}

export type OneriSatiri = {
  day_index: number; subject_id: string | null; topic_id: string | null; description: string;
  target_minutes: number; target_questions: number; is_review: boolean;
};

/** Koçun seçip düzenlediği öneri görevlerini haftaya ekler. */
export async function oneriyiEkle(ogrenciId: string, hafta: string, satirlar: OneriSatiri[]): Promise<IslemSonucu> {
  if (!gecerliTarih(hafta) || pazartesi(hafta) !== hafta) return { hata: "Geçersiz hafta." };
  if (!Array.isArray(satirlar) || !satirlar.length) return { hata: "En az bir görev seçin." };
  if (satirlar.length > 40) return { hata: "Bir seferde en fazla 40 görev eklenebilir." };

  const supabase = await createClient();
  const { data: o } = await supabase.from("students").select("*").eq("id", ogrenciId).maybeSingle();
  if (!o) return { hata: "Öğrenci bulunamadı." };
  if (o.archived_at) return { hata: "Öğrenci arşivde." };
  const { secenekler } = await ogrenciDersleri(supabase, o as Ogrenci);
  const dersKonulari = new Map(secenekler.map((d) => [d.id, new Set(d.konular.map((k) => k.id))]));

  const temiz: OneriSatiri[] = [];
  for (const [i, s] of satirlar.entries()) {
    const no = `${i + 1}. görev`;
    const description = String(s.description ?? "").trim();
    if (!Number.isInteger(s.day_index) || s.day_index < 0 || s.day_index > 6) return { hata: `${no}: gün geçersiz.` };
    if (!description || description.length > 200) return { hata: `${no}: yapılacak çalışma 1–200 karakter olmalı.` };
    for (const n of [s.target_minutes, s.target_questions])
      if (!Number.isInteger(n) || n < 0 || n > 10000) return { hata: `${no}: süre ve soru 0 veya pozitif tam sayı olmalı.` };
    if (!s.target_minutes && !s.target_questions) return { hata: `${no}: süre veya sorudan en az biri girilmeli.` };
    if (s.subject_id && !dersKonulari.has(s.subject_id)) return { hata: `${no}: ders bu öğrencinin sınavına ait değil.` };
    if (s.topic_id && (!s.subject_id || !dersKonulari.get(s.subject_id)!.has(s.topic_id))) return { hata: `${no}: konu derse ait değil.` };
    temiz.push({ day_index: s.day_index, subject_id: s.subject_id || null, topic_id: s.topic_id || null, description,
      target_minutes: s.target_minutes, target_questions: s.target_questions, is_review: !!s.is_review });
  }

  try {
    const plan_id = await planId(supabase, ogrenciId, hafta);
    const { data: var_ } = await supabase.from("plan_tasks").select("day_index").eq("plan_id", plan_id);
    const sira = Array(7).fill(0) as number[];
    for (const v of var_ ?? []) sira[v.day_index]++;
    const { error } = await supabase.from("plan_tasks").insert(temiz.map((s) => ({ ...s, plan_id, sort: sira[s.day_index]++ })));
    if (error) return { hata: "Görevler kaydedilemedi." };
  } catch (e) {
    return { hata: (e as Error).message };
  }
  yenile(ogrenciId);
  return { tamam: `${temiz.length} görev programa eklendi.` };
}
