import { notFound } from "next/navigation";
import OgrenciFormu from "@/components/OgrenciFormu";
import { createClient } from "@/lib/supabase/server";
import { bugunTR } from "@/lib/bugun";
import type { Ogrenci } from "@/lib/tanimlar";

export default async function OgrenciDuzenle({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const supabase = await createClient();
  const [{ data: ogrenci }, { data: sinavlar }, { data: veli }, { data: onaylar }] = await Promise.all([
    supabase.from("students").select("*").eq("id", id).maybeSingle(),
    supabase.from("exam_tracks").select("id, code, name").eq("is_active", true).order("code", { ascending: false }),
    supabase.from("guardians").select("full_name, relation, phone, email").eq("student_id", id).limit(1).maybeSingle(),
    supabase.from("consents").select("kind").eq("student_id", id),
  ]);
  if (!ogrenci) notFound();
  return (
    <>
      <h1 className="m-0 text-[28px] font-bold tracking-tight">{ogrenci.full_name}: bilgileri düzenle</h1>
      <OgrenciFormu sinavlar={sinavlar ?? []} ogrenci={ogrenci as Ogrenci} veli={veli} onaylar={(onaylar ?? []).map((o) => o.kind)} bugun={bugunTR()} />
    </>
  );
}
