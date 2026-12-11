"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { gecerliTarih, pazartesi } from "@/lib/hafta";
import { gecerliSaat, trZaman } from "@/lib/gorusme";

export type IslemSonucu = { hata?: string; tamam?: string };

const yol = (id: string) => `/ogrenciler/${id}/gorusmeler`;

function metin(f: FormData, k: string, ad: string, ust = 4000): string | null {
  const v = String(f.get(k) ?? "").trim();
  if (v.length > ust) throw new Error(`${ad} en fazla ${ust} karakter olabilir.`);
  return v || null;
}

export async function degerlendirmeKaydet(ogrenciId: string, hafta: string, _: IslemSonucu, f: FormData): Promise<IslemSonucu> {
  if (!gecerliTarih(hafta) || pazartesi(hafta) !== hafta) return { hata: "Geçersiz hafta." };
  const verim = String(f.get("efficiency") ?? "");
  if (verim && !/^[1-5]$/.test(verim)) return { hata: "Verimlilik 1 ile 5 arasında olmalı." };
  let difficulties, next_week_goals;
  try {
    difficulties = metin(f, "difficulties", "Zorlandığı alanlar", 2000);
    next_week_goals = metin(f, "next_week_goals", "Gelecek haftanın hedefleri", 2000);
  } catch (e) {
    return { hata: (e as Error).message };
  }
  const supabase = await createClient();
  const { error } = await supabase.from("weekly_reviews").upsert({
    student_id: ogrenciId, week_start: hafta,
    efficiency: verim ? Number(verim) : null, difficulties, next_week_goals,
  }, { onConflict: "student_id,week_start" });
  if (error) return { hata: "Değerlendirme kaydedilemedi." };
  revalidatePath(yol(ogrenciId));
  return { tamam: "Değerlendirme kaydedildi." };
}

export async function gorusmeKaydet(ogrenciId: string, _: IslemSonucu, f: FormData): Promise<IslemSonucu> {
  const id = String(f.get("id") ?? "") || null;
  const tarih = String(f.get("tarih") ?? ""), saat = String(f.get("saat") ?? "");
  const sTarih = String(f.get("sonraki_tarih") ?? ""), sSaat = String(f.get("sonraki_saat") ?? "");
  if (!gecerliTarih(tarih)) return { hata: "Görüşme tarihini seçin." };
  if (!gecerliSaat(saat)) return { hata: "Görüşme saatini girin." };
  const sure = Number(f.get("duration_minutes"));
  if (!Number.isInteger(sure) || sure < 5 || sure > 600) return { hata: "Süre 5 ile 600 dakika arasında olmalı." };
  if (sTarih && !gecerliTarih(sTarih)) return { hata: "Sonraki görüşme tarihi geçersiz." };
  if (sSaat && !gecerliSaat(sSaat)) return { hata: "Sonraki görüşme saati geçersiz." };
  if (!sTarih && sSaat) return { hata: "Sonraki görüşme için tarih de seçin." };

  const starts_at = trZaman(tarih, saat);
  const next_meeting_at = sTarih ? trZaman(sTarih, sSaat || saat) : null;
  if (next_meeting_at && new Date(next_meeting_at) <= new Date(starts_at))
    return { hata: "Sonraki görüşme, bu görüşmeden sonra olmalı." };

  let alanlar;
  try {
    alanlar = {
      topic: metin(f, "topic", "Görüşme konusu", 200),
      student_agenda: metin(f, "student_agenda", "Öğrencinin gündemi"),
      academic_review: metin(f, "academic_review", "Akademik değerlendirme"),
      decisions: metin(f, "decisions", "Alınan kararlar"),
    };
  } catch (e) {
    return { hata: (e as Error).message };
  }
  const kayit = { starts_at, duration_minutes: sure, next_meeting_at, ...alanlar };
  const supabase = await createClient();
  const { error } = id
    ? await supabase.from("meetings").update(kayit).eq("id", id).eq("student_id", ogrenciId)
    : await supabase.from("meetings").insert({ student_id: ogrenciId, ...kayit });
  if (error) return { hata: "Görüşme kaydedilemedi." };
  revalidatePath(yol(ogrenciId));
  return { tamam: id ? "Görüşme güncellendi." : "Görüşme kaydedildi." };
}

export async function gorusmeSil(ogrenciId: string, gorusmeId: string): Promise<IslemSonucu> {
  const supabase = await createClient();
  const { error } = await supabase.from("meetings").delete().eq("id", gorusmeId).eq("student_id", ogrenciId);
  if (error) return { hata: "Görüşme silinemedi." };
  revalidatePath(yol(ogrenciId));
  return {};
}

const B64 = /^[A-Za-z0-9+/]+={0,2}$/;

/** Tarayıcıda şifrelenmiş notu saklar. Sunucu düz metni hiç görmez. */
export async function ozelNotEkle(ogrenciId: string, not: { ciphertext: string; iv: string; salt: string; kdf_iterations: number }): Promise<IslemSonucu> {
  const { ciphertext, iv, salt, kdf_iterations } = not;
  if (![ciphertext, iv, salt].every((s) => typeof s === "string" && B64.test(s))) return { hata: "Not şifrelenemedi." };
  if (ciphertext.length > 20000) return { hata: "Not çok uzun." };
  if (!Number.isInteger(kdf_iterations) || kdf_iterations < 100000 || kdf_iterations > 5_000_000) return { hata: "Not şifrelenemedi." };
  const supabase = await createClient();
  const { error } = await supabase.from("private_notes").insert({ student_id: ogrenciId, ciphertext, iv, salt, kdf_iterations });
  if (error) return { hata: "Not kaydedilemedi." };
  revalidatePath(yol(ogrenciId));
  return { tamam: "Not şifrelenip kaydedildi." };
}

export async function ozelNotGuncelle(ogrenciId: string, notId: string, not: { ciphertext: string; iv: string; salt: string; kdf_iterations: number }): Promise<IslemSonucu> {
  const { ciphertext, iv, salt, kdf_iterations } = not;
  if (![ciphertext, iv, salt].every((s) => typeof s === "string" && B64.test(s))) return { hata: "Not şifrelenemedi." };
  if (ciphertext.length > 20000) return { hata: "Not çok uzun." };
  if (!Number.isInteger(kdf_iterations) || kdf_iterations < 100000 || kdf_iterations > 5_000_000) return { hata: "Not şifrelenemedi." };
  const supabase = await createClient();
  const { data: degisen, error } = await supabase.from("private_notes")
    .update({ ciphertext, iv, salt, kdf_iterations }).eq("id", notId).eq("student_id", ogrenciId).select("id");
  if (error) return { hata: "Not güncellenemedi." };
  if (!degisen?.length) return { hata: "Bu notu düzenleyemezsiniz." };
  revalidatePath(yol(ogrenciId));
  return { tamam: "Not güncellendi." };
}

export async function ozelNotSil(ogrenciId: string, notId: string): Promise<IslemSonucu> {
  const supabase = await createClient();
  const { error } = await supabase.from("private_notes").delete().eq("id", notId).eq("student_id", ogrenciId);
  if (error) return { hata: "Not silinemedi." };
  revalidatePath(yol(ogrenciId));
  return {};
}
