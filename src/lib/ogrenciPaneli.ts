import type { createClient } from "@/lib/supabase/server";
import type { Ogrenci } from "@/lib/tanimlar";

type Supabase = Awaited<ReturnType<typeof createClient>>;
export type Profilim = {
  id: string; full_name: string; grade: string | null; exam_track_id: string; field: string | null;
  target_program: string | null; target_university: string | null; target_rank: number | null; koc: string | null;
};

/** Giriş yapan öğrencinin güvenli profili (koçun notları yok). Bağlı öğrenci kaydı yoksa null. */
export async function benimProfilim(supabase: Supabase): Promise<Profilim | null> {
  const { data, error } = await supabase.rpc("ogrenci_profilim");
  if (error) throw new Error(error.message);
  return ((data ?? []) as Profilim[])[0] ?? null;
}

/** Ortak yardımcılar (ders listesi vb.) Ogrenci tipini bekler; yalnızca gereken alanlar doldurulur. */
export const ogrenciGibi = (p: Profilim) => ({ id: p.id, exam_track_id: p.exam_track_id, field: p.field } as unknown as Ogrenci);
