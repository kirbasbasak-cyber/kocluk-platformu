import type { createClient } from "@/lib/supabase/server";
import type { Ogrenci } from "@/lib/tanimlar";

type Supabase = Awaited<ReturnType<typeof createClient>>;
type Ders = { id: string; name: string; question_count: number; fields: string[] | null; sort: number; sections: { code: string; sort: number } };
export type DersSecenegi = { id: string; ad: string; soru: number; konular: { id: string; ad: string }[] };

/** Öğrencinin sınavına ve alanına uyan dersler ve konuları (alanı boş ders herkese açık). */
export async function ogrenciDersleri(supabase: Supabase, o: Ogrenci) {
  const { data, error } = await supabase
    .from("subjects")
    .select("id, name, question_count, fields, sort, sections!inner(code, sort, exam_track_id)")
    .eq("sections.exam_track_id", o.exam_track_id);
  if (error) throw new Error(error.message);
  const dersler = ((data ?? []) as unknown as Ders[])
    .filter((d) => !d.fields || !o.field || d.fields.includes(o.field))
    .sort((a, b) => a.sections.sort - b.sections.sort || a.sort - b.sort);

  const { data: konular, error: konuHata } = dersler.length
    ? await supabase.from("topics").select("id, subject_id, name").in("subject_id", dersler.map((d) => d.id)).order("sort")
    : { data: [], error: null };
  if (konuHata) throw new Error(konuHata.message);

  const dersAdi = new Map(dersler.map((d) => [d.id, `${d.sections.code} ${d.name}`]));
  const konuAdi = new Map((konular ?? []).map((k) => [k.id as string, k.name as string]));
  const secenekler: DersSecenegi[] = dersler.map((d) => ({
    id: d.id,
    ad: dersAdi.get(d.id)!,
    soru: d.question_count,
    konular: (konular ?? []).filter((k) => k.subject_id === d.id).map((k) => ({ id: k.id, ad: k.name })),
  }));
  return { dersAdi, konuAdi, secenekler };
}
