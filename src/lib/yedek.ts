/** Yedekleme: koçun bütün kayıtlarını dışa aktarma. */
import type { createClient } from "@/lib/supabase/server";

type Istemci = Awaited<ReturnType<typeof createClient>>;

/** Koça ait kayıtları tutan tablolar. Müfredat tablolarından yalnızca koçun kendi eklediği satırlar alınır. */
export const YEDEK_TABLOLARI = [
  "students", "guardians", "consents", "student_topics", "study_logs",
  "weekly_plans", "plan_tasks", "weekly_reviews", "exams", "exam_results",
  "meetings", "private_notes", "goals", "packages", "payments", "tasks",
  "exam_tracks", "sections", "subjects", "topics",
] as const;

const SAYFA = 1000;

/** Bir tablonun koça ait bütün satırlarını sayfa sayfa okur. */
export async function tabloyuOku(supabase: Istemci, tablo: string, koc: string) {
  const satirlar: Record<string, unknown>[] = [];
  for (let bas = 0; ; bas += SAYFA) {
    const { data, error } = await supabase.from(tablo).select("*").eq("coach_id", koc)
      .order("id").range(bas, bas + SAYFA - 1);
    if (error) throw new Error(`${tablo}: ${error.message}`);
    satirlar.push(...((data ?? []) as Record<string, unknown>[]));
    if (!data || data.length < SAYFA) return satirlar;
  }
}

/** Excel'in Türkçe karakterleri doğru açması için BOM ve ; ayırıcı kullanılır. */
export function csvYaz(basliklar: string[], satirlar: (string | number | null | undefined)[][]) {
  const hucre = (v: string | number | null | undefined) => {
    const s = v == null ? "" : String(v);
    // Formül olarak çalıştırılmasın diye =,+,-,@ ile başlayan metinlerin başına ' eklenir.
    const guvenli = /^[=+\-@\t\r]/.test(s) ? `'${s}` : s;
    return /[";\n\r]/.test(guvenli) ? `"${guvenli.replace(/"/g, '""')}"` : guvenli;
  };
  return "﻿" + [basliklar, ...satirlar].map((r) => r.map(hucre).join(";")).join("\r\n") + "\r\n";
}
