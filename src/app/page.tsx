import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { ALANLAR, tarih } from "@/lib/tanimlar";
import { bugunTR } from "@/lib/bugun";

export default async function AnaEkran() {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("students")
    .select("id, full_name, grade, field, start_date, exam_tracks(code), consents!consents_student_id_fkey(kind)")
    .is("archived_at", null)
    .order("created_at", { ascending: false });
  if (error) throw new Error(error.message);
  type Satir = { id: string; full_name: string; grade: string | null; field: keyof typeof ALANLAR | null; start_date: string; exam_tracks: { code: string } | null; consents: { kind: string }[] };
  const ogrenciler = (data ?? []) as unknown as Satir[];
  const say = (k: string) => ogrenciler.filter((o) => o.exam_tracks?.code === k).length;
  const onaysiz = ogrenciler.filter((o) => !o.consents.some((c) => c.kind === "aydinlatma"));

  return (
    <>
      <div>
        <p className="m-0 mb-1 text-sm text-soluk">{tarih(bugunTR())}</p>
        <h1 className="m-0 text-[28px] font-bold tracking-tight">Ana ekran</h1>
      </div>

      <div className="grid gap-3 grid-cols-[repeat(auto-fit,minmax(140px,1fr))]">
        {[["Aktif öğrenci", ogrenciler.length], ["YKS", say("YKS")], ["LGS", say("LGS")], ["KPSS", say("KPSS")]].map(([e, n]) => (
          <div key={e} className="kart gap-1 p-4"><span className="text-[13px] text-soluk">{e}</span><b className="text-[28px]">{n}</b></div>
        ))}
      </div>

      {onaysiz.length > 0 && (
        <section className="kart border-[#F0C27B] bg-[#FFF8EC]">
          <h2 className="m-0 text-base font-semibold text-dikkat">{onaysiz.length} öğrencinin KVKK onayı eksik</h2>
          <div className="flex flex-wrap gap-2">
            {onaysiz.map((o) => <Link key={o.id} href={`/ogrenciler/${o.id}/duzenle`} className="text-sm font-semibold">{o.full_name}</Link>)}
          </div>
        </section>
      )}

      <section className="kart">
        <div className="flex justify-between items-center gap-3 flex-wrap">
          <h2 className="m-0 text-base font-semibold">Öğrencilerim</h2>
          <Link className="btn" href="/ogrenciler/yeni">+ Öğrenci</Link>
        </div>
        {ogrenciler.length === 0 ? (
          <p className="m-0 text-sm text-soluk">Henüz öğrenci yok. <Link href="/ogrenciler/yeni">İlk öğrencinizi ekleyin.</Link></p>
        ) : (
          <div className="grid gap-2.5 grid-cols-[repeat(auto-fill,minmax(230px,1fr))]">
            {ogrenciler.map((o) => (
              <Link key={o.id} href={`/ogrenciler/${o.id}`} className="flex flex-col gap-1.5 p-3.5 border border-cizgi rounded-lg no-underline text-metin hover:border-cizgi-koyu">
                <span className="flex justify-between gap-2"><b className="text-[15px]">{o.full_name}</b><span className="etiket bg-[#EAF0FA] text-lacivert">{o.exam_tracks?.code}</span></span>
                <span className="text-[13px] text-soluk">{[o.grade, o.field ? ALANLAR[o.field] : null].filter(Boolean).join(" · ")}</span>
                <span className="text-[13px] text-soluk">Başlangıç: {tarih(o.start_date)}</span>
              </Link>
            ))}
          </div>
        )}
      </section>
      <p className="m-0 text-xs text-soluk">Görüşmeler, görevler, yaklaşan denemeler, ödemeler ve akıllı uyarılar ilgili modüllerle birlikte bu ekrana eklenecek.</p>
    </>
  );
}
