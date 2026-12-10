import OgrenciFormu from "@/components/OgrenciFormu";
import { createClient } from "@/lib/supabase/server";
import { bugunTR } from "@/lib/bugun";

export default async function YeniOgrenci() {
  const supabase = await createClient();
  const { data: sinavlar } = await supabase.from("exam_tracks").select("id, code, name").eq("is_active", true).order("code", { ascending: false });
  return (
    <>
      <h1 className="m-0 text-[28px] font-bold tracking-tight">Yeni öğrenci</h1>
      <OgrenciFormu sinavlar={sinavlar ?? []} bugun={bugunTR()} />
    </>
  );
}
