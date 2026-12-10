import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { ALANLAR, tarih, sayi, type Ogrenci } from "@/lib/tanimlar";

const SUZGECLER = ["Tümü", "YKS", "KPSS", "AGS", "LGS", "Arşiv"] as const;

export default async function Ogrenciler({ searchParams }: { searchParams: Promise<{ s?: string; q?: string }> }) {
  const { s = "Tümü", q = "" } = await searchParams;
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("students")
    .select("*, exam_tracks(code, name), consents!consents_student_id_fkey(kind)")
    .order("full_name");
  if (error) throw new Error(error.message);
  const hepsi = (data ?? []) as (Ogrenci & { consents: { kind: string }[] })[];

  const uyar = (o: Ogrenci, f: string) => (f === "Arşiv" ? !!o.archived_at : !o.archived_at && (f === "Tümü" || o.exam_tracks?.code === f));
  const aranan = q.toLocaleLowerCase("tr-TR");
  const liste = hepsi.filter((o) => uyar(o, s) && (!aranan || o.full_name.toLocaleLowerCase("tr-TR").includes(aranan)));
  const aktif = hepsi.filter((o) => !o.archived_at).length;
  const arsiv = hepsi.length - aktif;

  return (
    <>
      <div className="flex flex-wrap justify-between items-end gap-3">
        <div>
          <h1 className="m-0 text-[28px] font-bold tracking-tight">Öğrenci portföyü</h1>
          <p className="m-0 mt-1 text-sm text-soluk">{aktif} aktif, {arsiv} arşivde.</p>
        </div>
        <Link className="btn-ana" href="/ogrenciler/yeni">+ Yeni öğrenci</Link>
      </div>

      <section className="kart">
        <div className="flex flex-wrap gap-2.5 items-center justify-between">
          <nav aria-label="Süzgeç" className="flex gap-1.5 flex-wrap">
            {SUZGECLER.map((f) => {
              const n = hepsi.filter((o) => uyar(o, f)).length;
              const secili = f === s;
              return (
                <Link key={f} href={{ pathname: "/ogrenciler", query: { s: f, ...(q ? { q } : {}) } }} aria-current={secili ? "page" : undefined}
                  className={`inline-flex items-center min-h-9 px-3.5 rounded-full border border-lacivert text-[13px] font-semibold no-underline ${secili ? "bg-lacivert text-white" : "bg-white text-lacivert"}`}>
                  {f} · {n}
                </Link>
              );
            })}
          </nav>
          <form className="flex gap-2">
            <input type="hidden" name="s" value={s} />
            <input className="girdi w-60" type="search" name="q" defaultValue={q} placeholder="Öğrenci ara" aria-label="Öğrenci ara" />
          </form>
        </div>

        {hepsi.length === 0 ? (
          <div className="text-center py-10 flex flex-col items-center gap-3">
            <p className="m-0 text-lg font-semibold">Henüz öğrenci yok</p>
            <p className="m-0 text-sm text-soluk">İlk öğrencinizi ekleyerek başlayın.</p>
            <Link className="btn-ana" href="/ogrenciler/yeni">+ Yeni öğrenci</Link>
          </div>
        ) : liste.length === 0 ? (
          <p className="m-0 text-sm text-soluk">Bu süzgece uyan öğrenci yok.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] border-separate border-spacing-0 text-sm">
              <thead>
                <tr className="text-left text-xs text-soluk">
                  {["Öğrenci", "Sınav · alan", "Düzey", "Hedef", "Hedef sıralama", "Başlangıç", "KVKK"].map((h) => (
                    <th key={h} scope="col" className="font-semibold px-2.5 py-2.5 bg-[#F8FAFC] border-b border-cizgi">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {liste.map((o) => {
                  const onayVar = o.consents.some((c) => c.kind === "aydinlatma");
                  return (
                    <tr key={o.id} className="hover:bg-[#F8FAFC]">
                      <th scope="row" className="text-left px-2.5 py-3 border-b border-[#EEF1F5]">
                        <Link href={`/ogrenciler/${o.id}`} className="font-semibold text-lacivert no-underline hover:underline">{o.full_name}</Link>
                      </th>
                      <td className="px-2.5 py-3 border-b border-[#EEF1F5]"><span className="etiket bg-[#EAF0FA] text-lacivert">{o.exam_tracks?.code}</span> {o.field ? ALANLAR[o.field] : ""}</td>
                      <td className="px-2.5 py-3 border-b border-[#EEF1F5] text-[#3E4C63]">{o.grade ?? "—"}</td>
                      <td className="px-2.5 py-3 border-b border-[#EEF1F5]">{o.target_program ?? "—"}</td>
                      <td className="px-2.5 py-3 border-b border-[#EEF1F5] text-right">{sayi(o.target_rank)}</td>
                      <td className="px-2.5 py-3 border-b border-[#EEF1F5] whitespace-nowrap">{tarih(o.start_date)}</td>
                      <td className={`px-2.5 py-3 border-b border-[#EEF1F5] font-semibold ${onayVar ? "text-iyi" : "text-dikkat"}`}>{onayVar ? "Var" : "Eksik"}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
        <p className="m-0 text-xs text-soluk">Net, program uyumu ve ödeme sütunları ilgili modüller eklendikçe gelecek. Arşivdeki öğrencilerin bütün geçmişi saklanır.</p>
      </section>
    </>
  );
}
