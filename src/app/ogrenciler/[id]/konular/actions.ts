"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { bugunTR } from "@/lib/bugun";
import { gecerliTarih, gunEkle } from "@/lib/hafta";
import { ILK_TEKRAR_GUN, KONU_DURUMLARI, sonrakiTekrar, type KonuDurumu } from "@/lib/konu";

export type IslemSonucu = { hata?: string };

type Guncelleme = {
  status: KonuDurumu;
  first_studied_on: string | null;
  test_score: number | null;
  last_review_on: string | null;
  next_review_on: string | null;
};

const yenile = (ogrenciId: string) => revalidatePath(`/ogrenciler/${ogrenciId}/konular`);

export async function konuKaydet(ogrenciId: string, topicId: string, d: Guncelleme): Promise<IslemSonucu> {
  if (!(d.status in KONU_DURUMLARI)) return { hata: "Geçersiz durum." };
  for (const t of [d.first_studied_on, d.last_review_on, d.next_review_on])
    if (t != null && !gecerliTarih(t)) return { hata: "Geçersiz tarih." };
  if (d.test_score != null && (!Number.isFinite(d.test_score) || d.test_score < 0 || d.test_score > 100))
    return { hata: "Konu testi sonucu 0 ile 100 arasında olmalı." };
  if (d.last_review_on && d.last_review_on > bugunTR()) return { hata: "Son tekrar tarihi ileri bir gün olamaz." };

  const supabase = await createClient();
  const { data: onceki } = await supabase.from("student_topics").select("status, next_review_on")
    .eq("student_id", ogrenciId).eq("topic_id", topicId).maybeSingle();

  // İlk kez "Tamamlandı" işaretlenen konunun ilk tekrarı kendiliğinden planlanır.
  let next_review_on = d.next_review_on;
  if (d.status === "tamamlandi" && onceki?.status !== "tamamlandi" && !next_review_on)
    next_review_on = gunEkle(bugunTR(), ILK_TEKRAR_GUN);

  const { error } = await supabase.from("student_topics").upsert(
    { student_id: ogrenciId, topic_id: topicId, ...d, next_review_on, updated_at: new Date().toISOString() },
    { onConflict: "student_id,topic_id" },
  );
  if (error) return { hata: "Konu kaydedilemedi." };
  yenile(ogrenciId);
  return {};
}

/** Tekrar yapıldı: son tekrar bugün olur, sonraki tekrar aralığı ikiye katlanır. */
export async function tekrarYapildi(ogrenciId: string, topicId: string): Promise<IslemSonucu> {
  const bugun = bugunTR();
  const supabase = await createClient();
  const { data: k } = await supabase.from("student_topics").select("status, last_review_on, next_review_on")
    .eq("student_id", ogrenciId).eq("topic_id", topicId).maybeSingle();
  const { error } = await supabase.from("student_topics").upsert(
    {
      student_id: ogrenciId, topic_id: topicId,
      // "Tekrar edilmeli" durumundaki konu tekrar edilince tamamlandıya döner.
      status: !k || k.status === "tekrar" || k.status === "baslanmadi" ? "tamamlandi" : k.status,
      last_review_on: bugun,
      next_review_on: sonrakiTekrar(bugun, k?.last_review_on ?? null, k?.next_review_on ?? null),
      updated_at: new Date().toISOString(),
    },
    { onConflict: "student_id,topic_id" },
  );
  if (error) return { hata: "Tekrar kaydedilemedi." };
  yenile(ogrenciId);
  return {};
}
