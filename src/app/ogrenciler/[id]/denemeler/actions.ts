"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { gecerliTarih } from "@/lib/hafta";
import { bugunTR } from "@/lib/bugun";

export type IslemSonucu = { hata?: string; tamam?: string };

const yol = (id: string) => `/ogrenciler/${id}/denemeler`;

function tamSayi(v: FormDataEntryValue | null, ad: string, ust: number): number | null {
  const s = String(v ?? "").trim();
  if (s === "") return null;
  const n = Number(s);
  if (!Number.isInteger(n) || n < 0 || n > ust) throw new Error(`${ad} 0 ile ${ust.toLocaleString("tr-TR")} arasında bir tam sayı olmalı.`);
  return n;
}

function ondalik(v: FormDataEntryValue | null, ad: string, ust: number): number | null {
  const s = String(v ?? "").trim().replace(",", ".");
  if (s === "") return null;
  const n = Number(s);
  if (!Number.isFinite(n) || n < 0 || n > ust) throw new Error(`${ad} 0 ile ${ust} arasında olmalı.`);
  return Math.round(n * 1000) / 1000;
}

export async function denemeEkle(ogrenciId: string, _: IslemSonucu, f: FormData): Promise<IslemSonucu> {
  const section_id = String(f.get("section_id") ?? "");
  const name = String(f.get("name") ?? "").trim();
  const taken_on = String(f.get("taken_on") ?? "");
  if (!section_id) return { hata: "Oturumu seçin." };
  if (!name) return { hata: "Deneme adını yazın." };
  if (name.length > 120) return { hata: "Deneme adı çok uzun." };
  if (!gecerliTarih(taken_on)) return { hata: "Geçerli bir tarih seçin." };
  if (taken_on > bugunTR()) return { hata: "İleri bir tarihe deneme girilemez." };

  const supabase = await createClient();
  // Koç öğrenci kartını okur; öğrenci kendi kartını yalnızca ogrenci_profilim ile görebilir.
  let ogr: { exam_track_id: string } | null = (await supabase.from("students").select("exam_track_id").eq("id", ogrenciId).maybeSingle()).data;
  if (!ogr) {
    const { data: ben } = await supabase.rpc("ogrenci_profilim");
    ogr = ((ben ?? []) as { id: string; exam_track_id: string }[]).find((x) => x.id === ogrenciId) ?? null;
  }
  if (!ogr) return { hata: "Öğrenci bulunamadı." };
  const { data: dersler, error: dersHata } = await supabase
    .from("subjects").select("id, name, question_count, sections!inner(id, exam_track_id)")
    .eq("section_id", section_id).eq("sections.exam_track_id", ogr.exam_track_id);
  if (dersHata) return { hata: "Dersler okunamadı." };
  if (!dersler?.length) return { hata: "Bu oturum öğrencinin sınavına ait değil." };

  let score, rank;
  const sonuclar: { subject_id: string; correct: number; wrong: number }[] = [];
  try {
    score = ondalik(f.get("score"), "Puan", 1000);
    rank = tamSayi(f.get("rank"), "Sıralama", 5_000_000);
    if (rank === 0) throw new Error("Sıralama 1 veya daha büyük olmalı.");
    for (const d of dersler) {
      const dogru = tamSayi(f.get(`d_${d.id}`), `${d.name} doğru`, d.question_count);
      const yanlis = tamSayi(f.get(`y_${d.id}`), `${d.name} yanlış`, d.question_count);
      if (dogru == null && yanlis == null) continue; // bu ders girilmedi
      if ((dogru ?? 0) + (yanlis ?? 0) > d.question_count)
        throw new Error(`${d.name}: doğru + yanlış ${d.question_count} soruyu geçemez.`);
      sonuclar.push({ subject_id: d.id, correct: dogru ?? 0, wrong: yanlis ?? 0 });
    }
  } catch (e) {
    return { hata: (e as Error).message };
  }
  if (!sonuclar.length) return { hata: "En az bir dersin doğru ve yanlış sayısını girin." };

  const { error } = await supabase.rpc("deneme_kaydet", {
    p_student_id: ogrenciId, p_section_id: section_id, p_name: name,
    p_publisher: String(f.get("publisher") ?? "").trim().slice(0, 80), p_taken_on: taken_on,
    p_score: score, p_rank: rank, p_results: sonuclar,
  });
  if (error) return { hata: "Deneme kaydedilemedi. " + (error.message.includes("geçemez") ? error.message : "") };
  revalidatePath(yol(ogrenciId));
  revalidatePath("/ben", "layout");
  return { tamam: "Deneme kaydedildi." };
}

export async function denemeGuncelle(ogrenciId: string, denemeId: string, _: IslemSonucu, f: FormData): Promise<IslemSonucu> {
  const name = String(f.get("name") ?? "").trim();
  const taken_on = String(f.get("taken_on") ?? "");
  if (!name) return { hata: "Deneme adını yazın." };
  if (name.length > 120) return { hata: "Deneme adı çok uzun." };
  if (!gecerliTarih(taken_on)) return { hata: "Geçerli bir tarih seçin." };
  if (taken_on > bugunTR()) return { hata: "İleri bir tarihe deneme girilemez." };

  const supabase = await createClient();
  // Denemenin oturumu ve öğrencisi değişmez; formdan değil veritabanından okunur.
  const { data: deneme, error: dHata } = await supabase.from("exams")
    .select("section_id, student_id").eq("id", denemeId).eq("student_id", ogrenciId).maybeSingle();
  if (dHata) return { hata: "Deneme okunamadı." };
  if (!deneme) return { hata: "Bu denemeyi düzenleyemezsiniz." };

  const { data: dersler, error: dersHata } = await supabase
    .from("subjects").select("id, name, question_count").eq("section_id", deneme.section_id);
  if (dersHata) return { hata: "Dersler okunamadı." };
  if (!dersler?.length) return { hata: "Oturumun dersleri bulunamadı." };

  let score, rank;
  const sonuclar: { subject_id: string; correct: number; wrong: number }[] = [];
  try {
    score = ondalik(f.get("score"), "Puan", 1000);
    rank = tamSayi(f.get("rank"), "Sıralama", 5_000_000);
    if (rank === 0) throw new Error("Sıralama 1 veya daha büyük olmalı.");
    for (const d of dersler) {
      const dogru = tamSayi(f.get(`d_${d.id}`), `${d.name} doğru`, d.question_count);
      const yanlis = tamSayi(f.get(`y_${d.id}`), `${d.name} yanlış`, d.question_count);
      if (dogru == null && yanlis == null) continue;
      if ((dogru ?? 0) + (yanlis ?? 0) > d.question_count)
        throw new Error(`${d.name}: doğru + yanlış ${d.question_count} soruyu geçemez.`);
      sonuclar.push({ subject_id: d.id, correct: dogru ?? 0, wrong: yanlis ?? 0 });
    }
  } catch (e) {
    return { hata: (e as Error).message };
  }
  if (!sonuclar.length) return { hata: "En az bir dersin doğru ve yanlış sayısını girin." };

  const { error } = await supabase.rpc("deneme_guncelle", {
    p_exam_id: denemeId, p_name: name,
    p_publisher: String(f.get("publisher") ?? "").trim().slice(0, 80), p_taken_on: taken_on,
    p_score: score, p_rank: rank, p_results: sonuclar,
  });
  if (error) return { hata: "Deneme güncellenemedi. " + (error.message.includes("geçemez") ? error.message : "") };
  revalidatePath(yol(ogrenciId));
  revalidatePath("/ben", "layout");
  return { tamam: "Deneme güncellendi." };
}

export async function denemeSil(ogrenciId: string, denemeId: string): Promise<IslemSonucu> {
  const supabase = await createClient();
  const { data: silinen, error } = await supabase.from("exams").delete().eq("id", denemeId).eq("student_id", ogrenciId).select("id");
  if (error) return { hata: "Deneme silinemedi." };
  if (!silinen?.length) return { hata: "Bu denemeyi silemezsiniz (yalnızca kendi girdiğiniz kayıtlar silinebilir)." };
  revalidatePath(yol(ogrenciId));
  revalidatePath("/ben", "layout");
  return {};
}

/** Oturum için hedef net: Hedefler'de "uzun vadeli, net" hedefi olarak saklanır. */
export async function hedefNetKaydet(ogrenciId: string, sectionId: string, kod: string, sonNet: number | null, _: IslemSonucu, f: FormData): Promise<IslemSonucu> {
  let hedef;
  try {
    hedef = ondalik(f.get("hedef"), "Hedef net", 200);
  } catch (e) {
    return { hata: (e as Error).message };
  }
  const supabase = await createClient();
  const { data: mevcut, error: okuma } = await supabase.from("goals").select("id, title, target_value")
    .eq("student_id", ogrenciId).eq("metric", "net").eq("section_id", sectionId)
    .is("subject_id", null).is("achieved_at", null).limit(1).maybeSingle();
  if (okuma) return { hata: "Hedef okunamadı." };
  if (hedef == null) {
    if (mevcut) {
      const { error } = await supabase.from("goals").delete().eq("id", mevcut.id);
      if (error) return { hata: "Hedef kaldırılamadı." };
    }
  } else if (mevcut) {
    // Hedef cümlesinde eski sayı geçiyorsa yenisiyle değiştirilir ("TYT netini 70 yapmak" → "... 90 ...").
    const eski = Number(mevcut.target_value).toLocaleString("tr-TR", { maximumFractionDigits: 2, useGrouping: false });
    const yeni = hedef.toLocaleString("tr-TR", { maximumFractionDigits: 2, useGrouping: false });
    const title = mevcut.title.replace(new RegExp(`(^|[^\\d,])${eski.replace(",", "\\,")}(?![\\d,])`), `$1${yeni}`);
    const { error } = await supabase.from("goals").update({ target_value: hedef, title }).eq("id", mevcut.id);
    if (error) return { hata: "Hedef kaydedilemedi." };
  } else {
    const { error } = await supabase.from("goals").insert({
      student_id: ogrenciId, term: "uzun", title: `${kod} hedef neti`, metric: "net",
      section_id: sectionId, start_value: Math.round((sonNet ?? 0) * 100) / 100, target_value: hedef,
    });
    if (error) return { hata: "Hedef kaydedilemedi." };
  }
  revalidatePath(yol(ogrenciId));
  revalidatePath("/ben", "layout");
  return { tamam: "Kaydedildi." };
}
