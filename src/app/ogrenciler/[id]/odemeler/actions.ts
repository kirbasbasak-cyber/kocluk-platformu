"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { gecerliTarih } from "@/lib/hafta";
import { bugunTR } from "@/lib/bugun";
import { YONTEMLER, kalanTutar, taksitPlani, tutarOku } from "@/lib/odeme";

export type IslemSonucu = { hata?: string; tamam?: string };

const yenile = (id: string) => {
  revalidatePath(`/ogrenciler/${id}/odemeler`);
  revalidatePath("/finans");
  revalidatePath("/");
};

function tutar(v: FormDataEntryValue | null, ad: string, ust = 10_000_000): number | null {
  const n = tutarOku(String(v ?? ""));
  if (n == null) return null;
  if (Number.isNaN(n) || n < 0 || n > ust) throw new Error(`${ad} geçerli bir tutar olmalı.`);
  return n;
}

export async function paketEkle(ogrenciId: string, _: IslemSonucu, f: FormData): Promise<IslemSonucu> {
  const name = String(f.get("name") ?? "").trim();
  const starts_on = String(f.get("starts_on") ?? ""), ends_on = String(f.get("ends_on") ?? "");
  const ilkVade = String(f.get("ilk_vade") ?? "") || starts_on;
  const adet = Number(f.get("installment_count"));
  if (!name) return { hata: "Paket adını yazın." };
  if (name.length > 120) return { hata: "Paket adı çok uzun." };
  if (!gecerliTarih(starts_on) || !gecerliTarih(ends_on)) return { hata: "Başlangıç ve bitiş tarihlerini seçin." };
  if (ends_on < starts_on) return { hata: "Bitiş tarihi başlangıçtan önce olamaz." };
  if (!gecerliTarih(ilkVade)) return { hata: "İlk taksit tarihi geçersiz." };
  if (!Number.isInteger(adet) || adet < 1 || adet > 36) return { hata: "Taksit sayısı 1 ile 36 arasında olmalı." };
  let toplam;
  try {
    toplam = tutar(f.get("total_amount"), "Toplam ücret");
  } catch (e) {
    return { hata: (e as Error).message };
  }
  if (toplam == null) return { hata: "Toplam ücreti girin." };
  const { tutarlar, vadeler } = taksitPlani(toplam, adet, ilkVade);
  const supabase = await createClient();
  const { error } = await supabase.rpc("paket_olustur", {
    p_student_id: ogrenciId, p_name: name, p_starts_on: starts_on, p_ends_on: ends_on,
    p_total: toplam, p_due_dates: vadeler, p_amounts: tutarlar,
  });
  if (error) return { hata: "Paket kaydedilemedi." };
  yenile(ogrenciId);
  return { tamam: "Paket ve taksitler oluşturuldu." };
}

/** Taksitin bu öğrenciye ait olduğunu doğrular (RLS zaten koçla sınırlar). */
async function taksitBul(ogrenciId: string, taksitId: string) {
  const supabase = await createClient();
  const { data } = await supabase.from("payments")
    .select("id, package_id, amount, paid_amount, packages!payments_package_id_fkey!inner(student_id)")
    .eq("id", taksitId).eq("packages.student_id", ogrenciId).maybeSingle();
  return { supabase, taksit: data };
}

export async function odemeKaydet(ogrenciId: string, taksitId: string, _: IslemSonucu, f: FormData): Promise<IslemSonucu> {
  const paid_on = String(f.get("paid_on") ?? "");
  const method = String(f.get("method") ?? "") || null;
  const note = String(f.get("note") ?? "").trim().slice(0, 300) || null;
  if (!gecerliTarih(paid_on)) return { hata: "Ödeme tarihini seçin." };
  if (paid_on > bugunTR()) return { hata: "Ödeme tarihi ileri bir tarih olamaz." };
  if (method && !(method in YONTEMLER)) return { hata: "Ödeme yöntemini seçin." };
  let miktar;
  try {
    miktar = tutar(f.get("paid_amount"), "Ödenen tutar");
  } catch (e) {
    return { hata: (e as Error).message };
  }
  if (!miktar) return { hata: "Ödenen tutarı girin." };
  const { supabase, taksit } = await taksitBul(ogrenciId, taksitId);
  if (!taksit) return { hata: "Taksit bulunamadı." };
  // Daha önce kısmi ödeme varsa yeni tutar üstüne eklenir.
  const toplamOdenen = Math.round((Number(taksit.paid_amount ?? 0) + miktar) * 100) / 100;
  if (toplamOdenen > Number(taksit.amount)) {
    return { hata: `Bu taksitte kalan tutar ${kalanTutar({ amount: Number(taksit.amount), paid_amount: taksit.paid_amount == null ? null : Number(taksit.paid_amount) }).toLocaleString("tr-TR")} TL; daha fazlası girilemez.` };
  }
  const { error } = await supabase.from("payments").update({ paid_on, paid_amount: toplamOdenen, method, note }).eq("id", taksitId);
  if (error) return { hata: "Ödeme kaydedilemedi." };
  yenile(ogrenciId);
  return { tamam: "Ödeme kaydedildi." };
}

export async function odemeGeriAl(ogrenciId: string, taksitId: string): Promise<IslemSonucu> {
  const { supabase, taksit } = await taksitBul(ogrenciId, taksitId);
  if (!taksit) return { hata: "Taksit bulunamadı." };
  const { error } = await supabase.from("payments").update({ paid_on: null, paid_amount: null, method: null, note: null }).eq("id", taksitId);
  if (error) return { hata: "Ödeme geri alınamadı." };
  yenile(ogrenciId);
  return {};
}

/** Taksitin vadesi ve tutarı değiştirilir; paketin toplam ücreti taksitlerin toplamına göre güncellenir. */
export async function taksitDuzenle(ogrenciId: string, taksitId: string, _: IslemSonucu, f: FormData): Promise<IslemSonucu> {
  const due_on = String(f.get("due_on") ?? "");
  if (!gecerliTarih(due_on)) return { hata: "Vade tarihini seçin." };
  let amount;
  try {
    amount = tutar(f.get("amount"), "Taksit tutarı");
  } catch (e) {
    return { hata: (e as Error).message };
  }
  if (amount == null) return { hata: "Taksit tutarını girin." };
  const { supabase, taksit } = await taksitBul(ogrenciId, taksitId);
  if (!taksit) return { hata: "Taksit bulunamadı." };
  if (amount < Number(taksit.paid_amount ?? 0)) return { hata: "Tutar, bu taksitte ödenmiş tutardan az olamaz." };
  const { error } = await supabase.from("payments").update({ due_on, amount }).eq("id", taksitId);
  if (error) return { hata: "Taksit güncellenemedi." };
  const { data: hepsi } = await supabase.from("payments").select("amount").eq("package_id", taksit.package_id);
  const toplam = Math.round((hepsi ?? []).reduce((t, x) => t + Number(x.amount) * 100, 0)) / 100;
  const { error: pHata } = await supabase.from("packages").update({ total_amount: toplam }).eq("id", taksit.package_id);
  if (pHata) return { hata: "Paket toplamı güncellenemedi." };
  yenile(ogrenciId);
  return { tamam: "Kaydedildi." };
}

export async function paketSil(ogrenciId: string, paketId: string): Promise<IslemSonucu> {
  const supabase = await createClient();
  const { error } = await supabase.from("packages").delete().eq("id", paketId).eq("student_id", ogrenciId);
  if (error) return { hata: "Paket silinemedi." };
  yenile(ogrenciId);
  return {};
}
