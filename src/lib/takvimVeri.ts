import type { createClient } from "@/lib/supabase/server";
import { etkinlikleriTopla, type TakvimVerisi } from "@/lib/takvim";

type Istemci = Awaited<ReturnType<typeof createClient>>;

/** [bas, son] aralığı için takvim verilerini okur ve etkinliklere dönüştürür. */
export async function takvimYukle(supabase: Istemci, bas: string, son: string) {
  // Planlanan görüşme için her öğrencinin en son görüşmesi gerekir; görüşmeler tümüyle okunur.
  const [ogrenciler, gorusmeler, denemeler, hatirlatmalar, taksitler, paketler, hedefler] = await Promise.all([
    supabase.from("students").select("id, full_name").is("archived_at", null),
    supabase.from("meetings").select("id, student_id, starts_at, next_meeting_at, topic").order("starts_at", { ascending: false }).limit(5000),
    supabase.from("exams").select("id, student_id, name, taken_on, sections(code)").gte("taken_on", bas).lte("taken_on", son),
    supabase.from("tasks").select("id, student_id, title, due_on, due_time, kind, done_at").gte("due_on", bas).lte("due_on", son),
    supabase.from("payments").select("id, amount, paid_amount, due_on, packages!payments_package_id_fkey(student_id, name)").gte("due_on", bas).lte("due_on", son),
    supabase.from("packages").select("id, student_id, name, ends_on").gte("ends_on", bas).lte("ends_on", son),
    supabase.from("goals").select("id, student_id, title, due_on, achieved_at").gte("due_on", bas).lte("due_on", son),
  ]);
  for (const r of [ogrenciler, gorusmeler, denemeler, hatirlatmalar, taksitler, paketler, hedefler]) if (r.error) throw new Error(r.error.message);
  const veri = {
    ogrenciler: ogrenciler.data, gorusmeler: gorusmeler.data, denemeler: denemeler.data, hatirlatmalar: hatirlatmalar.data,
    taksitler: taksitler.data, paketler: paketler.data, hedefler: hedefler.data,
  } as unknown as TakvimVerisi;
  return { etkinlikler: etkinlikleriTopla(veri, bas, son), ogrenciler: veri.ogrenciler };
}
