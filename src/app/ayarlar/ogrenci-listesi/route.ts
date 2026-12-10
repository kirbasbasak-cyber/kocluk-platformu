import { createClient } from "@/lib/supabase/server";
import { ALANLAR } from "@/lib/tanimlar";
import { csvYaz } from "@/lib/yedek";

export const dynamic = "force-dynamic";

/** Öğrenci listesini Excel'de açılabilen bir CSV dosyası olarak indirir. */
export async function GET() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return new Response("Giriş yapmanız gerekiyor.", { status: 401 });

  const { data, error } = await supabase.from("students")
    .select("full_name, phone, email, grade, field, target_university, target_program, target_score, target_rank, start_date, meeting_frequency, archived_at, exam_tracks(code), guardians!guardians_student_id_fkey(full_name, relation, phone)")
    .order("full_name");
  if (error) {
    console.error("Öğrenci listesi alınamadı", error);
    return new Response("Liste alınamadı. Lütfen tekrar deneyin.", { status: 500 });
  }
  type Satir = {
    full_name: string; phone: string | null; email: string | null; grade: string | null; field: string | null;
    target_university: string | null; target_program: string | null; target_score: number | null; target_rank: number | null; start_date: string | null; meeting_frequency: string | null;
    archived_at: string | null; exam_tracks: { code: string } | null;
    guardians: { full_name: string; relation: string | null; phone: string | null }[];
  };
  const satirlar = ((data ?? []) as unknown as Satir[]).map((o) => {
    const v = o.guardians[0];
    return [
      o.full_name, o.exam_tracks?.code, o.grade, o.field ? (ALANLAR as Record<string, string>)[o.field] ?? o.field : "",
      o.target_university, o.target_program, o.target_score, o.target_rank, o.phone, o.email, o.start_date, o.meeting_frequency,
      v?.full_name, v?.relation, v?.phone, o.archived_at ? "Arşivde" : "Aktif",
    ];
  });
  const csv = csvYaz(["Ad soyad", "Sınav", "Sınıf", "Alan", "Hedef üniversite", "Hedef bölüm", "Hedef puan", "Hedef sıralama", "Telefon", "E-posta",
    "Başlangıç", "Görüşme sıklığı", "Veli", "Yakınlık", "Veli telefonu", "Durum"], satirlar);
  const gun = new Date().toLocaleDateString("sv-SE", { timeZone: "Europe/Istanbul" });
  return new Response(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="ogrenci-listesi-${gun}.csv"`,
      "Cache-Control": "no-store",
    },
  });
}
