import type { createClient } from "@/lib/supabase/server";
import { gunEkle } from "@/lib/hafta";
import type { Deneme } from "@/lib/deneme";
import type { HedefVerisi, CalismaOzeti } from "@/lib/hedef";

type Supabase = Awaited<ReturnType<typeof createClient>>;

/** Hedeflerin güncel değerleri için gereken veriler: denemeler, son 8 haftanın çalışmaları, eksik konu sayısı. */
export async function hedefVerisiYukle(supabase: Supabase, ogrenciId: string, bugun: string): Promise<HedefVerisi> {
  const [d, c, k] = await Promise.all([
    supabase.from("exams")
      .select("id, section_id, name, publisher, taken_on, score, rank, exam_results!exam_results_exam_id_fkey(subject_id, correct, wrong, blank, net)")
      .eq("student_id", ogrenciId).order("taken_on").order("created_at"),
    supabase.from("study_logs").select("studied_on, minutes, question_count")
      .eq("student_id", ogrenciId).gte("studied_on", gunEkle(bugun, -55)).lte("studied_on", bugun),
    supabase.from("student_topics").select("id", { count: "exact", head: true }).eq("student_id", ogrenciId).eq("status", "eksik"),
  ]);
  for (const s of [d, c, k]) if (s.error) throw new Error(s.error.message);
  return {
    denemeler: (d.data ?? []) as unknown as Deneme[],
    calismalar: (c.data ?? []) as CalismaOzeti[],
    eksikKonu: k.count ?? 0,
    bugun,
  };
}
