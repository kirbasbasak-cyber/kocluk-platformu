"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { gecerliTarih } from "@/lib/hafta";

export type IslemSonucu = { hata?: string; tamam?: string };

const yenile = () => { revalidatePath("/takvim"); revalidatePath("/"); };

/** Yeni hatırlatma veya sınav tarihi. Öğrenci seçmek isteğe bağlıdır. */
export async function hatirlatmaEkle(_: IslemSonucu, f: FormData): Promise<IslemSonucu> {
  const title = String(f.get("title") ?? "").trim();
  const due_on = String(f.get("due_on") ?? "");
  const saat = String(f.get("due_time") ?? "").trim();
  const kind = String(f.get("kind") ?? "hatirlatma");
  const student_id = String(f.get("student_id") ?? "") || null;
  if (!title) return { hata: "Hatırlatma metnini yazın." };
  if (title.length > 200) return { hata: "Hatırlatma en fazla 200 karakter olabilir." };
  if (!gecerliTarih(due_on)) return { hata: "Geçerli bir tarih seçin." };
  if (saat && !/^([01]\d|2[0-3]):[0-5]\d$/.test(saat)) return { hata: "Saat SS:DD biçiminde olmalı." };
  if (kind !== "hatirlatma" && kind !== "sinav") return { hata: "Geçersiz tür." };

  const supabase = await createClient();
  if (student_id) {
    const { data } = await supabase.from("students").select("id").eq("id", student_id).maybeSingle();
    if (!data) return { hata: "Öğrenci bulunamadı." };
  }
  const { error } = await supabase.from("tasks").insert({ title, due_on, due_time: saat || null, kind, student_id });
  if (error) return { hata: "Kaydedilemedi." };
  yenile();
  return { tamam: kind === "sinav" ? "Sınav tarihi eklendi." : "Hatırlatma eklendi." };
}

export async function hatirlatmaDurumu(id: string, tamam: boolean): Promise<IslemSonucu> {
  const supabase = await createClient();
  const { data, error } = await supabase.from("tasks").update({ done_at: tamam ? new Date().toISOString() : null }).eq("id", id).select("id");
  if (error || !data?.length) return { hata: "Güncellenemedi." };
  yenile();
  return {};
}

export async function hatirlatmaSil(id: string): Promise<IslemSonucu> {
  const supabase = await createClient();
  const { data, error } = await supabase.from("tasks").delete().eq("id", id).select("id");
  if (error || !data?.length) return { hata: "Silinemedi." };
  yenile();
  return {};
}
