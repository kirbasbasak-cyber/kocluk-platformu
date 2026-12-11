"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { gecerliTarih } from "@/lib/hafta";
import { TURLER } from "@/lib/gunluk";
import { bugunTR } from "@/lib/bugun";

export type IslemSonucu = { hata?: string; tamam?: string };

function sayi(f: FormData, k: string, ad: string): number | null {
  const v = String(f.get(k) ?? "").trim();
  if (v === "") return null;
  const n = Number(v);
  if (!Number.isInteger(n) || n < 0 || n > 10000) throw new Error(`${ad} 0 veya pozitif bir tam sayı olmalı.`);
  return n;
}

export async function calismaEkle(ogrenciId: string, _: IslemSonucu, f: FormData): Promise<IslemSonucu> {
  const studied_on = String(f.get("studied_on") ?? "");
  const kind = String(f.get("kind") ?? "");
  const subject_id = String(f.get("subject_id") ?? "") || null;
  const topic_id = String(f.get("topic_id") ?? "") || null;
  if (!gecerliTarih(studied_on)) return { hata: "Geçerli bir tarih seçin." };
  if (studied_on > bugunTR()) return { hata: "İleri bir tarihe çalışma kaydı girilemez." };
  if (!(kind in TURLER)) return { hata: "Çalışma türünü seçin." };
  if (!subject_id) return { hata: "Ders seçin." };

  let minutes, soru, correct, wrong, blank;
  try {
    minutes = sayi(f, "minutes", "Süre") ?? 0;
    soru = sayi(f, "question_count", "Soru sayısı");
    correct = sayi(f, "correct", "Doğru") ?? 0;
    wrong = sayi(f, "wrong", "Yanlış") ?? 0;
    blank = sayi(f, "blank", "Boş");
  } catch (e) {
    return { hata: (e as Error).message };
  }
  // Soru sayısı boşsa doğru + yanlış + boştan bulunur; boş alanı boşsa kalan soru sayısıdır.
  const question_count = soru ?? correct + wrong + (blank ?? 0);
  const bos = blank ?? Math.max(question_count - correct - wrong, 0);
  if (correct + wrong + bos > question_count) return { hata: `Doğru + yanlış + boş (${correct + wrong + bos}) soru sayısını (${question_count}) geçemez.` };
  if (!minutes && !question_count) return { hata: "Süre veya soru sayısından en az birini girin." };

  const supabase = await createClient();
  const { error } = await supabase.from("study_logs").insert({
    student_id: ogrenciId, studied_on, kind, subject_id, topic_id, minutes, question_count, correct, wrong, blank: bos,
  });
  if (error) return { hata: "Kayıt eklenemedi." };
  revalidatePath(`/ogrenciler/${ogrenciId}/gunluk`);
  revalidatePath("/ben", "layout");
  return { tamam: "Çalışma kaydedildi." };
}

export async function calismaGuncelle(ogrenciId: string, kayitId: string, _: IslemSonucu, f: FormData): Promise<IslemSonucu> {
  const studied_on = String(f.get("studied_on") ?? "");
  const kind = String(f.get("kind") ?? "");
  const subject_id = String(f.get("subject_id") ?? "") || null;
  const topic_id = String(f.get("topic_id") ?? "") || null;
  if (!gecerliTarih(studied_on)) return { hata: "Geçerli bir tarih seçin." };
  if (studied_on > bugunTR()) return { hata: "İleri bir tarihe çalışma kaydı girilemez." };
  if (!(kind in TURLER)) return { hata: "Çalışma türünü seçin." };
  if (!subject_id) return { hata: "Ders seçin." };

  let minutes, soru, correct, wrong, blank;
  try {
    minutes = sayi(f, "minutes", "Süre") ?? 0;
    soru = sayi(f, "question_count", "Soru sayısı");
    correct = sayi(f, "correct", "Doğru") ?? 0;
    wrong = sayi(f, "wrong", "Yanlış") ?? 0;
    blank = sayi(f, "blank", "Boş");
  } catch (e) {
    return { hata: (e as Error).message };
  }
  const question_count = soru ?? correct + wrong + (blank ?? 0);
  const bos = blank ?? Math.max(question_count - correct - wrong, 0);
  if (correct + wrong + bos > question_count) return { hata: `Doğru + yanlış + boş (${correct + wrong + bos}) soru sayısını (${question_count}) geçemez.` };
  if (!minutes && !question_count) return { hata: "Süre veya soru sayısından en az birini girin." };

  const supabase = await createClient();
  const { data: degisen, error } = await supabase.from("study_logs")
    .update({ studied_on, kind, subject_id, topic_id, minutes, question_count, correct, wrong, blank: bos })
    .eq("id", kayitId).select("id");
  if (error) return { hata: "Kayıt güncellenemedi." };
  if (!degisen?.length) return { hata: "Bu kaydı düzenleyemezsiniz." };
  revalidatePath(`/ogrenciler/${ogrenciId}/gunluk`);
  revalidatePath("/ben", "layout");
  return { tamam: "Çalışma güncellendi." };
}

export async function calismaSil(ogrenciId: string, kayitId: string): Promise<IslemSonucu> {
  const supabase = await createClient();
  const { data: silinen, error } = await supabase.from("study_logs").delete().eq("id", kayitId).select("id");
  if (error) return { hata: "Kayıt silinemedi." };
  if (!silinen?.length) return { hata: "Bu kaydı silemezsiniz (yalnızca kendi girdiğiniz kayıtlar silinebilir)." };
  revalidatePath(`/ogrenciler/${ogrenciId}/gunluk`);
  revalidatePath("/ben", "layout");
  return {};
}
